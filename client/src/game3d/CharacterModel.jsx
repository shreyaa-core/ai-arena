import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { weaponById } from "../data/armory.js";

useGLTF.preload("/assets/models/HumanMale.glb");
useGLTF.preload("/assets/models/HumanFemale.glb");
useGLTF.preload("/assets/models/HostileHuman.glb");

const EYE_IGNORE_BONES = new Set([
  "LeftEye",
  "LeftEye_end",
  "LeftEye_end_end",
  "RightEye",
  "RightEye_end",
  "RightEye_end_end",
]);

const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _vWorldAxis = new THREE.Vector3();
const _qGroupWorld = new THREE.Quaternion();
const _qParentWorld = new THREE.Quaternion();
const _qBoneWorld = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();

/**
 * Applies a rotation delta specified in the character group's canonical coordinate frame
 * (+Z forward, +Y up, +X left) onto any nested skeletal bone regardless of rest axes.
 */
function applyCharSpaceBoneRotation(bone, groupObj, localAxis, angleRad) {
  if (!bone || !bone.parent || !groupObj || Math.abs(angleRad) < 0.001) return;
  groupObj.getWorldQuaternion(_qGroupWorld);
  _vWorldAxis.copy(localAxis).normalize().applyQuaternion(_qGroupWorld);
  _qDelta.setFromAxisAngle(_vWorldAxis, angleRad);
  bone.parent.getWorldQuaternion(_qParentWorld);
  bone.getWorldQuaternion(_qBoneWorld);
  _qBoneWorld.premultiply(_qDelta);
  bone.quaternion.copy(_qParentWorld.invert().multiply(_qBoneWorld));
  bone.updateMatrixWorld(true);
}

/**
 * Retargets Mixamo FBX clips (exported at cm scale with Reference root) onto VALID human GLB meshes.
 */
function retargetValidHumanClip(skinnedMesh, clip, targetName, options = {}) {
  if (!skinnedMesh?.skeleton || !clip) return null;
  const bones = skinnedMesh.skeleton.bones || [];
  const boneSet = new Set(bones.map((b) => b.name));
  const positionMultiplier = options.positionMultiplier ?? 0.01;
  const positionOffset = options.positionOffset ?? 0;
  const removeHipsForward = Boolean(options.removeHipsForwardAnimation);
  const tracks = [];

  for (const track of clip.tracks) {
    const [rawBone, prop] = track.name.split(".");
    const boneName = rawBone === "Reference" ? "Armature" : rawBone;
    if (EYE_IGNORE_BONES.has(boneName)) continue;
    if (boneName !== "Armature" && !boneSet.has(boneName)) continue;

    if (track instanceof THREE.VectorKeyframeTrack && prop === "position" && boneName === "Hips") {
      const scaled = track.values.map((v, idx) => {
        let out = v * positionMultiplier;
        if (removeHipsForward && idx % 3 === 1) out = 0;
        if (positionOffset !== 0 && idx % 3 === 2) out += positionOffset;
        return out;
      });
      tracks.push(new THREE.VectorKeyframeTrack(`${boneName}.${prop}`, track.times, scaled));
    } else if (track instanceof THREE.QuaternionKeyframeTrack) {
      tracks.push(new THREE.QuaternionKeyframeTrack(`${boneName}.${prop}`, track.times, track.values.slice()));
    }
  }

  return new THREE.AnimationClip(targetName, clip.duration, tracks);
}

/**
 * Renders normal, realistically proportioned 3D human operators & hostile personnel
 * (VALID realistic human GLBs with Mixamo mocap clips, tactical gear, and CQC punch/kick solver).
 */
export function CharacterModel({
  archetype = "male-operator",
  animState = "idle",
  aimPitch = 0,
  outfitHex = "#4A5842",
  accentHex = "#D99B26",
  weaponId = "weapon-mk18",
  scopeId = null,
  isHostile = false,
  isAiming = false,
  isShooting = false,
  scale = 1,
}) {
  const groupRef = useRef(null);
  const mixerRef = useRef(null);
  const actionsRef = useRef({});
  const currentClipRef = useRef("");
  const meleeClockRef = useRef(0);
  const weaponMeshRef = useRef(null);
  const packMeshRef = useRef(null);

  const isFemale = !isHostile && archetype === "female-sentinel";
  const modelUrl = isHostile
    ? "/assets/models/HostileHuman.glb"
    : isFemale
      ? "/assets/models/HumanFemale.glb"
      : "/assets/models/HumanMale.glb";

  const gltf = useGLTF(modelUrl);
  const idleFbx = useLoader(FBXLoader, "/assets/anims/BreathingIdle.fbx");
  const walkFbx = useLoader(FBXLoader, "/assets/anims/Walking.fbx");
  const dieFbx = useLoader(FBXLoader, "/assets/anims/Dying.fbx");

  const {
    clonedScene,
    skinnedMesh,
    rightHandBone,
    spineBone,
    rightArmBone,
    rightForeArmBone,
    leftArmBone,
    leftForeArmBone,
    rightUpLegBone,
    rightLegBone,
    headBone,
  } = useMemo(() => {
    const clone = SkeletonUtils.clone(gltf.scene);
    clone.name = "Armature";

    let bodySkinned = null;
    let rHand = null;
    let spine = null;
    let rArm = null;
    let rForeArm = null;
    let lArm = null;
    let lForeArm = null;
    let rUpLeg = null;
    let rLeg = null;
    let head = null;

    clone.traverse((child) => {
      if (child.isBone) {
        if (/^RightHand$/i.test(child.name)) rHand = child;
        if (/^Spine1$/i.test(child.name)) spine = child;
        if (/^RightArm$/i.test(child.name)) rArm = child;
        if (/^RightForeArm$/i.test(child.name)) rForeArm = child;
        if (/^LeftArm$/i.test(child.name)) lArm = child;
        if (/^LeftForeArm$/i.test(child.name)) lForeArm = child;
        if (/^RightUpLeg$/i.test(child.name)) rUpLeg = child;
        if (/^RightLeg$/i.test(child.name)) rLeg = child;
        if (/^Head$/i.test(child.name)) head = child;
      }
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.frustumCulled = false;
        if (child.isSkinnedMesh && child.name === "H_DDS_HighRes") {
          bodySkinned = child;
        }
      }
    });

    return {
      clonedScene: clone,
      skinnedMesh: bodySkinned,
      rightHandBone: rHand,
      spineBone: spine,
      rightArmBone: rArm,
      rightForeArmBone: rForeArm,
      leftArmBone: lArm,
      leftForeArmBone: lForeArm,
      rightUpLegBone: rUpLeg,
      rightLegBone: rLeg,
      headBone: head,
    };
  }, [gltf.scene]);

  // Bind Mixamo FBX mocap clips retargeted cleanly onto VALID human skeleton
  useEffect(() => {
    const mixer = new THREE.AnimationMixer(clonedScene);
    mixerRef.current = mixer;

    const yOffset = isFemale ? -0.168 : -0.1;
    const byName = {};

    const idleClip = retargetValidHumanClip(skinnedMesh, idleFbx?.animations?.[0], "idle", {
      positionMultiplier: 0.01,
      positionOffset: yOffset,
    });
    const walkClip = retargetValidHumanClip(skinnedMesh, walkFbx?.animations?.[0], "walk", {
      positionMultiplier: 0.01,
      positionOffset: yOffset,
      removeHipsForwardAnimation: true,
    });
    const dieClip = retargetValidHumanClip(skinnedMesh, dieFbx?.animations?.[0], "defeat", {
      positionMultiplier: 0.01,
      positionOffset: 0,
    });

    if (idleClip) byName.idle = mixer.clipAction(idleClip);
    if (walkClip) byName.walk = mixer.clipAction(walkClip);
    if (dieClip) {
      const act = mixer.clipAction(dieClip);
      act.setLoop(THREE.LoopOnce, 1);
      act.clampWhenFinished = true;
      byName.defeat = act;
    }

    actionsRef.current = byName;
    if (byName.idle) {
      byName.idle.play();
      currentClipRef.current = "idle";
    }

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(clonedScene);
    };
  }, [clonedScene, skinnedMesh, isFemale, idleFbx, walkFbx, dieFbx]);

  // Smooth cross-faded locomotion / combat transitions
  useEffect(() => {
    const actions = actionsRef.current;
    if (!actions || Object.keys(actions).length === 0) return;

    const clipPriority = {
      idle: ["idle"],
      walk: ["walk", "idle"],
      run: ["walk", "idle"],
      sprint: ["walk", "idle"],
      jump: ["walk", "idle"],
      crouch: ["idle"],
      aim: ["idle"],
      shoot: ["idle"],
      punch: ["idle"],
      kick: ["idle"],
      reload: ["idle"],
      inspect: ["idle"],
      interact: ["idle"],
      hit: ["idle"],
      victory: ["idle"],
      defeat: ["defeat", "idle"],
    };

    const candidates = clipPriority[animState] || ["idle"];
    const nextKey = candidates.find((k) => Boolean(actions[k])) || "idle";
    const nextAction = actions[nextKey] || Object.values(actions)[0];
    if (!nextAction) return;

    const prevAction = actions[currentClipRef.current];
    if (prevAction !== nextAction) {
      if (prevAction) prevAction.fadeOut(0.18);
      nextAction.reset();
      nextAction.fadeIn(0.18).play();
      currentClipRef.current = nextKey;
    }

    nextAction.timeScale =
      animState === "sprint" ? 1.85 : animState === "run" ? 1.45 : animState === "crouch" ? 0.75 : 1.0;
    if (animState === "punch" || animState === "kick") {
      meleeClockRef.current = 0;
    }
  }, [animState]);

  const weapon = weaponById(weaponId);

  useFrame((state, delta) => {
    const stepDt = Math.min(delta, 0.05);
    if (mixerRef.current) {
      mixerRef.current.update(stepDt);
    }

    const t = state.clock.elapsedTime;
    if (animState === "punch" || animState === "kick") {
      meleeClockRef.current += stepDt;
      const dur = animState === "kick" ? 0.6 : 0.5;
      const tNorm = Math.min(1, meleeClockRef.current / dur);
      const phase =
        tNorm < 0.18 ? tNorm / 0.18 : tNorm < 0.8 ? 1.0 : Math.max(0, (1 - tNorm) / 0.2);
      if (groupRef.current) {
        groupRef.current.updateWorldMatrix(true, true);
        if (animState === "punch") {
          applyCharSpaceBoneRotation(spineBone, groupRef.current, _axisX, 0.34 * phase);
          applyCharSpaceBoneRotation(spineBone, groupRef.current, _axisY, -0.82 * phase);
          applyCharSpaceBoneRotation(leftArmBone, groupRef.current, _axisZ, -0.25 * phase);
          applyCharSpaceBoneRotation(leftArmBone, groupRef.current, _axisX, -1.65 * phase);
          applyCharSpaceBoneRotation(leftArmBone, groupRef.current, _axisY, 0.45 * phase);
          applyCharSpaceBoneRotation(leftForeArmBone, groupRef.current, _axisX, -0.22 * phase);
          applyCharSpaceBoneRotation(rightArmBone, groupRef.current, _axisX, -0.62 * phase);
        } else {
          applyCharSpaceBoneRotation(spineBone, groupRef.current, _axisX, -0.34 * phase);
          applyCharSpaceBoneRotation(spineBone, groupRef.current, _axisZ, 0.28 * phase);
          applyCharSpaceBoneRotation(spineBone, groupRef.current, _axisY, 0.48 * phase);
          applyCharSpaceBoneRotation(rightUpLegBone, groupRef.current, _axisX, -1.82 * phase);
          applyCharSpaceBoneRotation(rightUpLegBone, groupRef.current, _axisZ, -0.58 * phase);
          applyCharSpaceBoneRotation(rightLegBone, groupRef.current, _axisX, 0.22 * phase);
          applyCharSpaceBoneRotation(leftArmBone, groupRef.current, _axisX, -0.85 * phase);
          applyCharSpaceBoneRotation(rightArmBone, groupRef.current, _axisX, -0.65 * phase);
        }
      }
    } else if (groupRef.current) {
      groupRef.current.updateWorldMatrix(true, true);
      if (animState === "crouch") {
        applyCharSpaceBoneRotation(spineBone, groupRef.current, _axisX, 0.28);
      } else if (animState === "reload") {
        applyCharSpaceBoneRotation(rightArmBone, groupRef.current, _axisX, -0.85 + Math.sin(t * 10) * 0.22);
      } else if (animState === "inspect") {
        // Lobby tactical gun-check & perimeter scan cycle: raise firearm across chest, inspect receiver/scope, look around
        const inspectWave = 0.5 - 0.5 * Math.cos(t * 1.45);
        const tiltWave = Math.sin(t * 2.1);
        const scanHead = Math.sin(t * 0.95);
        applyCharSpaceBoneRotation(spineBone, groupRef.current, _axisY, scanHead * 0.14);
        applyCharSpaceBoneRotation(rightArmBone, groupRef.current, _axisX, -0.58 - 0.52 * inspectWave);
        applyCharSpaceBoneRotation(rightArmBone, groupRef.current, _axisY, 0.28 + 0.22 * tiltWave);
        applyCharSpaceBoneRotation(rightForeArmBone, groupRef.current, _axisX, -0.45 - 0.35 * inspectWave);
        applyCharSpaceBoneRotation(leftArmBone, groupRef.current, _axisX, -0.62 - 0.42 * inspectWave);
        applyCharSpaceBoneRotation(leftArmBone, groupRef.current, _axisY, -0.36);
        applyCharSpaceBoneRotation(leftForeArmBone, groupRef.current, _axisX, -0.38 - 0.28 * inspectWave);
        applyCharSpaceBoneRotation(headBone, groupRef.current, _axisX, 0.22 * inspectWave);
        applyCharSpaceBoneRotation(headBone, groupRef.current, _axisY, scanHead * 0.26);
      }
      if (animState !== "reload" && (isAiming || isShooting)) {
        const recoil = isShooting ? Math.sin(t * 46) * 0.14 : 0;
        applyCharSpaceBoneRotation(spineBone, groupRef.current, _axisX, aimPitch * 0.35);
        applyCharSpaceBoneRotation(rightArmBone, groupRef.current, _axisX, -1.48 - aimPitch * 0.35 + recoil);
        applyCharSpaceBoneRotation(leftArmBone, groupRef.current, _axisX, -1.05 - aimPitch * 0.25);
        applyCharSpaceBoneRotation(leftArmBone, groupRef.current, _axisZ, -0.35);
      }
      if (headBone && animState === "hit") {
        applyCharSpaceBoneRotation(headBone, groupRef.current, _axisZ, Math.sin(t * 28) * 0.24);
      }
    }

    // Mount rifle cleanly to RightHand bone in character space
    if (weaponMeshRef.current && rightHandBone && groupRef.current) {
      const wPos = new THREE.Vector3();
      const wQuat = new THREE.Quaternion();
      rightHandBone.getWorldPosition(wPos);
      rightHandBone.getWorldQuaternion(wQuat);
      groupRef.current.worldToLocal(wPos);
      weaponMeshRef.current.position.copy(wPos);
      weaponMeshRef.current.quaternion.copy(wQuat);
    }

    // Mount contoured tactical chest/back pack onto Spine1 bone
    if (packMeshRef.current && spineBone && groupRef.current) {
      const sPos = new THREE.Vector3();
      const sQuat = new THREE.Quaternion();
      spineBone.getWorldPosition(sPos);
      spineBone.getWorldQuaternion(sQuat);
      groupRef.current.worldToLocal(sPos);
      packMeshRef.current.position.copy(sPos);
      packMeshRef.current.quaternion.copy(sQuat);
    }
  });

  const packColor = isHostile ? "#7F1D1D" : "#333A36";

  return (
    <group ref={groupRef} scale={scale}>
      <group rotation={[0, 0, 0]}>
        <primitive object={clonedScene} />
      </group>

      {/* Contoured Tactical Field Backpack & Hostile Shoulder Indicator */}
      <group ref={packMeshRef}>
        <group scale={isFemale ? 0.8 : 0.88} position={[0, 0.04, -0.16]}>
          <mesh castShadow>
            <boxGeometry args={[0.24, 0.34, 0.12]} />
            <meshStandardMaterial color={packColor} roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.05, -0.07]} castShadow>
            <boxGeometry args={[0.18, 0.16, 0.05]} />
            <meshStandardMaterial color={isHostile ? "#450A0A" : "#272D26"} roughness={0.78} />
          </mesh>
          {isHostile && (
            <mesh position={[0, 0.2, 0.12]}>
              <boxGeometry args={[0.28, 0.04, 0.04]} />
              <meshStandardMaterial color="#EF4444" emissive="#991B1B" emissiveIntensity={0.6} />
            </mesh>
          )}
          <mesh position={[0.09, 0.24, -0.04]} castShadow>
            <cylinderGeometry args={[0.006, 0.006, 0.22, 6]} />
            <meshStandardMaterial color="#181C22" />
          </mesh>
        </group>
      </group>

      {/* Contoured Tactical Firearm mounted cleanly along Right Hand */}
      <group ref={weaponMeshRef}>
        <group position={[0, 0.03, 0.1]} rotation={[Math.PI * 0.48, 0, 0]}>
          {/* Receiver body */}
          <mesh castShadow>
            <boxGeometry
              args={[
                weapon.kind === "pistol" ? 0.032 : 0.044,
                weapon.kind === "pistol" ? 0.048 : 0.072,
                weapon.length * 0.78,
              ]}
            />
            <meshStandardMaterial color={weapon.color || "#222730"} metalness={0.72} roughness={0.32} />
          </mesh>
          {/* Extended barrel */}
          <mesh position={[0, 0.012, -weapon.length * 0.45]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry
              args={[
                weapon.kind === "shotgun" ? 0.015 : 0.011,
                weapon.kind === "shotgun" ? 0.016 : 0.013,
                weapon.length * 0.4,
                8,
              ]}
            />
            <meshStandardMaterial color="#161A20" metalness={0.82} roughness={0.26} />
          </mesh>
          {/* Pump action tube for Shotgun */}
          {weapon.kind === "shotgun" && (
            <mesh position={[0, -0.02, -weapon.length * 0.32]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.018, 0.018, 0.24, 8]} />
              <meshStandardMaterial color="#5C4028" roughness={0.75} />
            </mesh>
          )}
          {/* Top Optical Scopes & Sights mounted per selected Scope Option or weapon default */}
          {weapon.kind === "pistol" ? (
            <mesh position={[0, 0.036, -0.02]} castShadow>
              <boxGeometry args={[0.02, 0.018, 0.04]} />
              <meshStandardMaterial color="#181C22" metalness={0.75} roughness={0.3} />
            </mesh>
          ) : scopeId === "scope-sniper" || (!scopeId && weapon.kind === "marksman") ? (
            <group position={[0, 0.064, -0.04]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.02, 0.024, 0.3, 12]} />
                <meshStandardMaterial color="#0F172A" metalness={0.85} roughness={0.22} />
              </mesh>
              <mesh position={[0, 0, -0.15]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.022, 0.022, 0.02, 10]} />
                <meshBasicMaterial color="#38BDF8" />
              </mesh>
            </group>
          ) : scopeId === "scope-acog" ? (
            <group position={[0, 0.06, -0.03]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.018, 0.021, 0.21, 10]} />
                <meshStandardMaterial color="#16212C" metalness={0.82} roughness={0.24} />
              </mesh>
              <mesh position={[0, 0, -0.105]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.018, 0.018, 0.016, 8]} />
                <meshBasicMaterial color="#4ADE80" />
              </mesh>
            </group>
          ) : scopeId === "scope-iron" ? (
            <mesh position={[0, 0.048, -0.02]} castShadow>
              <boxGeometry args={[0.018, 0.018, 0.05]} />
              <meshStandardMaterial color="#1E242B" metalness={0.78} roughness={0.28} />
            </mesh>
          ) : scopeId === "scope-reddot" || (!scopeId && weapon.kind !== "rifle") ? (
            <group position={[0, 0.056, -0.02]}>
              <mesh castShadow>
                <boxGeometry args={[0.028, 0.028, 0.075]} />
                <meshStandardMaterial color="#11161C" metalness={0.8} roughness={0.28} />
              </mesh>
              <mesh position={[0, 0.002, -0.04]}>
                <sphereGeometry args={[0.009, 6, 6]} />
                <meshBasicMaterial color="#EF4444" />
              </mesh>
            </group>
          ) : (
            <group position={[0, 0.058, -0.02]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.016, 0.018, 0.16, 10]} />
                <meshStandardMaterial color="#11161C" metalness={0.82} roughness={0.25} />
              </mesh>
              <mesh position={[0, 0, -0.082]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.014, 0.014, 0.014, 8]} />
                <meshBasicMaterial color="#38BDF8" />
              </mesh>
            </group>
          )}
          {/* Vertical foregrip for SMG */}
          {weapon.kind === "smg" && (
            <mesh position={[0, -0.06, -0.14]} castShadow>
              <boxGeometry args={[0.024, 0.09, 0.028]} />
              <meshStandardMaterial color="#181C22" roughness={0.68} />
            </mesh>
          )}
          {/* Buttstock (omitted on compact sidearms) */}
          {weapon.kind !== "pistol" && (
            <mesh position={[0, -0.01, weapon.length * 0.42]} castShadow>
              <boxGeometry args={[0.038, 0.095, 0.18]} />
              <meshStandardMaterial color="#1A1E24" roughness={0.68} />
            </mesh>
          )}
          {/* Grip / Magazine */}
          <mesh position={[0, -0.08, -0.05]} rotation={[0.16, 0, 0]} castShadow>
            <boxGeometry args={[0.028, weapon.kind === "smg" ? 0.16 : 0.12, 0.052]} />
            <meshStandardMaterial color={accentHex} roughness={0.62} />
          </mesh>
          {/* Active Muzzle Flash burst while firing */}
          {isShooting && (
            <mesh position={[0, 0.014, -weapon.length * 0.68]}>
              <sphereGeometry args={[0.065, 8, 8]} />
              <meshBasicMaterial color="#FDE047" transparent opacity={0.92} />
            </mesh>
          )}
        </group>
      </group>
    </group>
  );
}
