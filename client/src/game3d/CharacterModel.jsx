import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { weaponById } from "../data/armory.js";

useGLTF.preload("/assets/models/Soldier.glb");
useGLTF.preload("/assets/models/Michelle.glb");
useGLTF.preload("/assets/models/Xbot.glb");

/**
 * Renders a real rigged MIT-licensed 3D human character (Mixamo skeletal mesh)
 * with smooth crossfaded animation transitions (idle, walk, run, sprint, crouch,
 * aim, shoot, reload, jump, interact, hit, victory, defeat) and attached 3D firearm.
 */
export function CharacterModel({
  archetype = "male-operator",
  animState = "idle",
  aimPitch = 0,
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
  const weaponMeshRef = useRef(null);

  const modelUrl =
    archetype === "female-sentinel"
      ? "/assets/models/Michelle.glb"
      : isHostile
        ? "/assets/models/Xbot.glb"
        : "/assets/models/Soldier.glb";

  const gltf = useGLTF(modelUrl);
  const xbotAnimGltf = useGLTF("/assets/models/Xbot.glb");
  const soldierAnimGltf = useGLTF("/assets/models/Soldier.glb");

  const { clonedScene, rightHandBone, spineBone, rightArmBone, headBone } = useMemo(() => {
    const clone = SkeletonUtils.clone(gltf.scene);
    let rHand = null;
    let spine = null;
    let rArm = null;
    let head = null;

    clone.traverse((child) => {
      if (child.isBone) {
        if (/RightHand$/i.test(child.name)) rHand = child;
        if (/Spine1$/i.test(child.name)) spine = child;
        if (/RightArm$/i.test(child.name)) rArm = child;
        if (/Head$/i.test(child.name)) head = child;
      }
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          child.material = child.material.clone();
          if (isHostile) {
            if (/surface|alpha|body/i.test(child.name) || /body|vest|cloth/i.test(child.material.name || "")) {
              child.material.color?.lerp(new THREE.Color("#6B2626"), 0.55);
            } else {
              child.material.color?.lerp(new THREE.Color("#2A2F38"), 0.4);
            }
          } else if (archetype === "male-operator") {
            child.material.color?.lerp(new THREE.Color(outfitHex), 0.35);
          }
        }
      }
    });

    return {
      clonedScene: clone,
      rightHandBone: rHand,
      spineBone: spine,
      rightArmBone: rArm,
      headBone: head,
    };
  }, [gltf.scene, archetype, outfitHex, isHostile]);

  // Build unified Mixamo skeletal AnimationMixer combining Soldier + Xbot clips cleanly
  useEffect(() => {
    const mixer = new THREE.AnimationMixer(clonedScene);
    mixerRef.current = mixer;

    const allClips = [
      ...(gltf.animations || []),
      ...(soldierAnimGltf.animations || []),
      ...(xbotAnimGltf.animations || []),
    ];

    const byName = {};
    for (const clip of allClips) {
      const key = clip.name.toLowerCase();
      if (!byName[key]) {
        // Filter tracks that exist in clonedScene to avoid Three warnings on height/hand extras
        const filteredTracks = clip.tracks.filter((tr) => {
          const boneName = tr.name.split(".")[0];
          return Boolean(clonedScene.getObjectByName(boneName));
        });
        if (filteredTracks.length > 0) {
          const boundClip = new THREE.AnimationClip(clip.name, clip.duration, filteredTracks);
          byName[key] = mixer.clipAction(boundClip);
        }
      }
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
  }, [clonedScene, gltf.animations, soldierAnimGltf.animations, xbotAnimGltf.animations]);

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
  }, [animState]);

  const weapon = weaponById(weaponId);

  // Per-frame skeletal mixer step + procedural combat aiming/recoil + bone-mounted weapon placement
  useFrame((state, delta) => {
    if (mixerRef.current) {
      mixerRef.current.update(Math.min(delta, 0.05));
    }

    const t = state.clock.elapsedTime;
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
  });

  // Soldier.glb naturally faces -Z; Michelle/Xbot face +Z -> align all to +Z forward cleanly
  const modelFacingY = archetype === "male-operator" && !isHostile ? Math.PI : 0;

  return (
    <group ref={groupRef} scale={scale}>
      <group rotation={[0, modelFacingY, 0]}>
        <primitive object={clonedScene} />
      </group>

      {/* Bone-attached 3D Tactical Firearm */}
      <group ref={weaponMeshRef}>
        <group position={[0, 0.02, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.055, 0.09, weapon.length]} />
            <meshStandardMaterial color={weapon.color} metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.04, -weapon.length * 0.25]} castShadow>
            <boxGeometry args={[0.032, 0.04, weapon.length * 0.4]} />
            <meshStandardMaterial color={accentHex} metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.07, 0.05]} castShadow>
            <boxGeometry args={[0.036, 0.11, 0.05]} />
            <meshStandardMaterial color="#181C22" metalness={0.5} roughness={0.5} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
