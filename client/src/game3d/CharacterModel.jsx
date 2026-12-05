import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { weaponById } from "../data/armory.js";

useGLTF.preload("/assets/models/HumanMale.glb");
useGLTF.preload("/assets/models/Soldier.glb");
useGLTF.preload("/assets/models/RpmIdle.glb");
useGLTF.preload("/assets/models/RpmWalk.glb");
useGLTF.preload("/assets/models/RpmRun.glb");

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
 * (+Z forward, +Y up, +X left) onto any nested Mixamo bone regardless of model rest axes.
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
 * Renders a real rigged MIT-licensed 3D human character (Mixamo skeletal mesh)
 * with smooth crossfaded animation transitions (idle, walk, run, sprint, crouch,
 * aim, shoot, reload, punch, kick, jump, interact, hit, victory, defeat) and attached 3D firearm.
 */
export function CharacterModel({
  archetype = "male-operator",
  animState = "idle",
  aimPitch = 0,
  skinTone = "#D6A582",
  outfitHex = "#4A5842",
  accentHex = "#D99B26",
  weaponId = "weapon-mk18",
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
  const helmetMeshRef = useRef(null);

  const usesSoldierModel = isHostile || archetype === "female-sentinel";
  const modelUrl = usesSoldierModel ? "/assets/models/Soldier.glb" : "/assets/models/HumanMale.glb";

  const gltf = useGLTF(modelUrl);
  const soldierAnimGltf = useGLTF("/assets/models/Soldier.glb");
  const rpmIdleGltf = useGLTF("/assets/models/RpmIdle.glb");
  const rpmWalkGltf = useGLTF("/assets/models/RpmWalk.glb");
  const rpmRunGltf = useGLTF("/assets/models/RpmRun.glb");

  const {
    clonedScene,
    rightHandBone,
    spineBone,
    rightArmBone,
    leftArmBone,
    leftForeArmBone,
    rightUpLegBone,
    rightLegBone,
    headBone,
  } = useMemo(() => {
    const clone = SkeletonUtils.clone(gltf.scene);
    let rHand = null;
    let spine = null;
    let rArm = null;
    let lArm = null;
    let lForeArm = null;
    let rUpLeg = null;
    let rLeg = null;
    let head = null;

    clone.traverse((child) => {
      if (child.isBone) {
        if (/RightHand$/i.test(child.name)) rHand = child;
        if (/Spine1$/i.test(child.name)) spine = child;
        if (/RightArm$/i.test(child.name)) rArm = child;
        if (/LeftArm$/i.test(child.name)) lArm = child;
        if (/LeftForeArm$/i.test(child.name)) lForeArm = child;
        if (/RightUpLeg$/i.test(child.name)) rUpLeg = child;
        if (/RightLeg$/i.test(child.name)) rLeg = child;
        if (/Head$/i.test(child.name)) head = child;
      }
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.frustumCulled = false;
        if (child.material) {
          child.material = child.material.clone();
          const matName = child.material.name || "";
          if (usesSoldierModel) {
            if (isHostile) {
              if (/body/i.test(matName) || /vanguard_mesh/i.test(child.name)) {
                child.material.color?.lerp(new THREE.Color("#6B2626"), 0.55);
              } else {
                child.material.color?.lerp(new THREE.Color("#2A2F38"), 0.4);
              }
            } else {
              child.material.color?.lerp(new THREE.Color(outfitHex), 0.35);
            }
          } else {
            // Normal Human (Ready Player Me) realistic tactical material tinting per body part
            if (/Outfit_Top/i.test(matName)) {
              child.material.color?.lerp(new THREE.Color(outfitHex), 0.88);
            } else if (/Headwear/i.test(matName)) {
              child.material.color?.lerp(new THREE.Color("#1E242B"), 0.85);
            } else if (/Skin/i.test(matName)) {
              child.material.color?.lerp(new THREE.Color(skinTone), 0.25);
            }
          }
        }
      }
    });

    return {
      clonedScene: clone,
      rightHandBone: rHand,
      spineBone: spine,
      rightArmBone: rArm,
      leftArmBone: lArm,
      leftForeArmBone: lForeArm,
      rightUpLegBone: rUpLeg,
      rightLegBone: rLeg,
      headBone: head,
    };
  }, [gltf.scene, usesSoldierModel, outfitHex, skinTone, isHostile]);

  // Build skeletal AnimationMixer with matching human mocap clips (RPM for HumanMale, Soldier clips for Soldier)
  useEffect(() => {
    const mixer = new THREE.AnimationMixer(clonedScene);
    mixerRef.current = mixer;

    const byName = {};
    const bindClip = (clip, targetName, stripPositions = true) => {
      if (!clip || byName[targetName]) return;
      const filteredTracks = clip.tracks.filter((tr) => {
        const [boneName, prop] = tr.name.split(".");
        if (stripPositions && prop === "position") return false;
        return Boolean(clonedScene.getObjectByName(boneName));
      });
      if (filteredTracks.length > 0) {
        const boundClip = new THREE.AnimationClip(targetName, clip.duration, filteredTracks);
        byName[targetName] = mixer.clipAction(boundClip);
      }
    };

    if (usesSoldierModel) {
      for (const clip of [...(gltf.animations || []), ...(soldierAnimGltf.animations || [])]) {
        bindClip(clip, clip.name.toLowerCase(), false);
      }
    } else {
      bindClip(rpmIdleGltf.animations?.[0], "idle", true);
      bindClip(rpmWalkGltf.animations?.[0], "walk", true);
      bindClip(rpmRunGltf.animations?.[0], "run", true);
    }

    actionsRef.current = byName;
    const defaultAction = byName.idle || Object.values(byName)[0];
    if (defaultAction) {
      defaultAction.play();
      currentClipRef.current = "idle";
    }

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(clonedScene);
    };
  }, [clonedScene, usesSoldierModel, gltf.animations, soldierAnimGltf.animations, rpmIdleGltf.animations, rpmWalkGltf.animations, rpmRunGltf.animations]);

  // Cross-fade skeletal animation clip smoothly whenever animState changes
  useEffect(() => {
    const actions = actionsRef.current;
    if (!actions || Object.keys(actions).length === 0) return;

    const clipPriority = {
      idle: ["idle"],
      walk: ["walk"],
      run: ["run", "walk"],
      sprint: ["run", "walk"],
      jump: ["run", "idle"],
      crouch: ["sneak_pose", "idle"],
      aim: ["idle"],
      shoot: ["idle"],
      punch: ["idle"],
      kick: ["idle"],
      reload: ["agree", "idle"],
      interact: ["agree", "idle"],
      hit: ["headshake", "idle"],
      victory: ["agree", "sambadance", "idle"],
      defeat: ["sad_pose", "idle"],
    };

    const candidates = clipPriority[animState] || ["idle"];
    let nextKey = candidates.find((k) => Boolean(actions[k])) || "idle";
    const nextAction = actions[nextKey] || Object.values(actions)[0];
    if (!nextAction) return;

    const prevAction = actions[currentClipRef.current];
    if (prevAction && prevAction !== nextAction) {
      prevAction.fadeOut(0.18);
    }

    nextAction.reset();
    nextAction.timeScale = animState === "sprint" ? 1.38 : animState === "crouch" ? 0.75 : 1.0;
    nextAction.fadeIn(0.18).play();
    currentClipRef.current = nextKey;
    if (animState === "punch" || animState === "kick") {
      meleeClockRef.current = 0;
    }
  }, [animState]);

  const weapon = weaponById(weaponId);

  // Per-frame skeletal mixer step + procedural combat aiming/recoil + bone-mounted weapon placement
  useFrame((state, delta) => {
    if (mixerRef.current) {
      mixerRef.current.update(Math.min(delta, 0.05));
    }

    const t = state.clock.elapsedTime;
    const stepDt = Math.min(delta, 0.05);
    if (animState === "punch" || animState === "kick") {
      meleeClockRef.current += stepDt;
      const dur = animState === "kick" ? 0.6 : 0.5;
      const tNorm = Math.min(1, meleeClockRef.current / dur);
      // Fast snap-out (0..0.18), solid full-extension hold (0.18..0.8), crisp retract (0.8..1.0)
      const phase =
        tNorm < 0.18 ? tNorm / 0.18 : tNorm < 0.8 ? 1.0 : Math.max(0, (1 - tNorm) / 0.2);
      if (groupRef.current) {
        groupRef.current.updateWorldMatrix(true, true);
        if (animState === "punch") {
          // Left-arm sweeping hook/jab silhouetted cleanly from behind-shoulder camera
          applyCharSpaceBoneRotation(spineBone, groupRef.current, _axisX, 0.34 * phase);
          applyCharSpaceBoneRotation(spineBone, groupRef.current, _axisY, -0.82 * phase);
          applyCharSpaceBoneRotation(leftArmBone, groupRef.current, _axisZ, -0.25 * phase);
          applyCharSpaceBoneRotation(leftArmBone, groupRef.current, _axisX, -1.65 * phase);
          applyCharSpaceBoneRotation(leftArmBone, groupRef.current, _axisY, 0.45 * phase);
          applyCharSpaceBoneRotation(leftForeArmBone, groupRef.current, _axisX, -0.22 * phase);
          applyCharSpaceBoneRotation(rightArmBone, groupRef.current, _axisX, -0.62 * phase);
        } else {
          // High angled front-side roundhouse kick silhouetted clearly outside the right hip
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
    } else {
      if (spineBone) {
        const pitchOffset = (isAiming || isShooting ? aimPitch * 0.45 : 0) + (animState === "crouch" ? 0.22 : 0);
        spineBone.rotation.x = THREE.MathUtils.lerp(spineBone.rotation.x, pitchOffset, 0.2);
      }

      if (rightArmBone) {
        if (animState === "reload") {
          rightArmBone.rotation.x = THREE.MathUtils.lerp(rightArmBone.rotation.x, -0.85 + Math.sin(t * 10) * 0.25, 0.25);
        } else if (isAiming || isShooting) {
          const recoil = isShooting ? Math.sin(t * 42) * 0.12 : 0;
          rightArmBone.rotation.x = THREE.MathUtils.lerp(rightArmBone.rotation.x, -0.58 - aimPitch * 0.4 + recoil, 0.35);
        }
      }
    }

    if (headBone && animState === "hit") {
      headBone.rotation.z = Math.sin(t * 28) * 0.22;
    }

    // Snap tactical 3D weapon group smoothly to right hand bone world position/orientation
    if (weaponMeshRef.current && rightHandBone && groupRef.current) {
      const wPos = new THREE.Vector3();
      const wQuat = new THREE.Quaternion();
      rightHandBone.getWorldPosition(wPos);
      rightHandBone.getWorldQuaternion(wQuat);
      groupRef.current.worldToLocal(wPos);
      weaponMeshRef.current.position.copy(wPos);
      weaponMeshRef.current.quaternion.copy(wQuat);
    }

    // Snap tactical vest & contoured backpack cleanly to chest spine bone (preserving bone rotation!)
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

  // Soldier.glb faces -Z; HumanMale.glb already faces +Z -> align all cleanly to +Z
  const modelFacingY = usesSoldierModel ? Math.PI : 0;
  const packScale = archetype === "female-sentinel" ? 0.8 : 0.86;
  const effectiveScale = archetype === "female-sentinel" && !isHostile ? scale * 0.94 : scale;

  return (
    <group ref={groupRef} scale={effectiveScale}>
      <group rotation={[0, modelFacingY, 0]}>
        <primitive object={clonedScene} />
      </group>

      {/* Sleek Contoured Combat Backpack (fitted cleanly to back without chest protrusion) */}
      <group ref={packMeshRef}>
        <group scale={packScale} position={[0, 0.04, -0.15]}>
          <mesh castShadow>
            <boxGeometry args={[0.24, 0.34, 0.12]} />
            <meshStandardMaterial color={isHostile ? "#3F2626" : "#3E4738"} roughness={0.82} />
          </mesh>
          <mesh position={[0, -0.05, -0.07]} castShadow>
            <boxGeometry args={[0.18, 0.16, 0.05]} />
            <meshStandardMaterial color="#272D26" roughness={0.78} />
          </mesh>
          <mesh position={[0.09, 0.24, -0.04]} castShadow>
            <cylinderGeometry args={[0.006, 0.006, 0.22, 6]} />
            <meshStandardMaterial color="#181C22" />
          </mesh>
        </group>
      </group>

      {/* Contoured Tactical Firearm mounted cleanly along Right Hand */}
      <group ref={weaponMeshRef}>
        <group position={[0, 0.03, 0.1]} rotation={[Math.PI * 0.48, 0, 0]}>
          {/* Receiver & Barrel */}
          <mesh castShadow>
            <boxGeometry args={[0.042, 0.068, weapon.length * 0.78]} />
            <meshStandardMaterial color="#222730" metalness={0.72} roughness={0.32} />
          </mesh>
          {/* Thin extended barrel */}
          <mesh position={[0, 0.012, -weapon.length * 0.45]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.011, 0.013, weapon.length * 0.38, 8]} />
            <meshStandardMaterial color="#161A20" metalness={0.8} roughness={0.28} />
          </mesh>
          {/* Buttstock */}
          <mesh position={[0, -0.01, weapon.length * 0.42]} castShadow>
            <boxGeometry args={[0.034, 0.085, weapon.length * 0.22]} />
            <meshStandardMaterial color={weapon.color} metalness={0.45} roughness={0.5} />
          </mesh>
          {/* Holographic Red-Dot Optic */}
          <mesh position={[0, 0.048, -0.02]} castShadow>
            <boxGeometry args={[0.026, 0.028, 0.08]} />
            <meshStandardMaterial color={accentHex} metalness={0.6} roughness={0.35} />
          </mesh>
          {/* Curved Magazine */}
          <mesh position={[0, -0.065, -0.04]} rotation={[0.2, 0, 0]} castShadow>
            <boxGeometry args={[0.028, 0.095, 0.045]} />
            <meshStandardMaterial color="#15181E" metalness={0.55} roughness={0.45} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
