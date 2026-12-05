import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Sky } from "@react-three/drei";
import { CapsuleCollider, Physics, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { armorById, outfitById, weaponById } from "../data/armory.js";
import { getSocket } from "../services/socketService.js";
import { playFootstep, playGunshot, playHitmarker, playKick, playPunch, playReload } from "../utils/audio3d.js";
import { CharacterModel } from "./CharacterModel.jsx";
import { evaluateMeleeStrike, MELEE_MOVES } from "./combatUtils.js";
import { WORLD_TASKS, WorldEnvironment } from "./WorldEnvironment.jsx";

function createInitialEnemies(mode) {
  const spawns =
    mode === "training-ground"
      ? [
          { id: "e1", x: -24, z: -36, patrolX: -28, patrolZ: -36, isTarget: false },
          { id: "e2", x: -30, z: -36, patrolX: -22, patrolZ: -36, isTarget: false },
        ]
      : [
          { id: "e1", x: -18, z: -18, patrolX: -6, patrolZ: -18 },
          { id: "e2", x: 16, z: -12, patrolX: 28, patrolZ: -4 },
          { id: "e3", x: 24, z: 16, patrolX: 12, patrolZ: 22 },
          { id: "e4", x: -20, z: 16, patrolX: -8, patrolZ: 24 },
          { id: "e5", x: 6, z: -34, patrolX: 22, patrolZ: -34 },
          { id: "e6", x: -4, z: 28, patrolX: 14, patrolZ: 30 },
        ];

  return spawns.map((s, idx) => ({
    id: s.id,
    name: `Hostile-${idx + 1}`,
    x: s.x,
    y: 0,
    z: s.z,
    patrolA: new THREE.Vector3(s.x, 0, s.z),
    patrolB: new THREE.Vector3(s.patrolX, 0, s.patrolZ),
    goingToB: true,
    rotY: 0,
    hp: 100,
    maxHp: 100,
    alive: true,
    animState: "walk",
    hitFlashUntil: 0,
    nextFireAt: 1.5 + idx * 0.4,
  }));
}

function WeatherParticles({ enabled }) {
  const count = 240;
  const meshRef = useRef(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const drops = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        x: (Math.random() - 0.5) * 90,
        y: Math.random() * 24 + 1,
        z: (Math.random() - 0.5) * 90,
        speed: 14 + Math.random() * 6,
      })),
    [],
  );

  useFrame((_, delta) => {
    if (!enabled || !meshRef.current) return;
    for (let i = 0; i < count; i++) {
      const d = drops[i];
      d.y -= d.speed * delta;
      if (d.y < 0) d.y = 24;
      dummy.position.set(d.x, d.y, d.z);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  if (!enabled) return null;
  return (
    <instancedMesh ref={meshRef} args={[null, null, count]}>
      <boxGeometry args={[0.02, 0.35, 0.02]} />
      <meshBasicMaterial color="#94A3B8" transparent opacity={0.35} />
    </instancedMesh>
  );
}

function TracerBeam({ start, end, color, thick = 0.025 }) {
  const { mid, len, quat } = useMemo(() => {
    const s = new THREE.Vector3(...start);
    const e = new THREE.Vector3(...end);
    const dir = new THREE.Vector3().subVectors(e, s);
    const length = Math.max(0.08, dir.length());
    dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const m = new THREE.Vector3().addVectors(s, e).multiplyScalar(0.5);
    return { mid: m.toArray(), len: length, quat: q };
  }, [start, end]);

  return (
    <mesh position={mid} quaternion={quat}>
      <boxGeometry args={[thick, len, thick]} />
      <meshBasicMaterial color={color} transparent opacity={0.85} />
    </mesh>
  );
}

function ArenaSimulation({
  mode,
  loadout,
  settings,
  paused,
  unlockedTaskIds,
  damageMultiplier,
  onHudUpdate,
  onRequestTaskChallenge,
  onHitEnemy,
  onMatchEnd,
  combatActionsRef,
  multiplayerRoom,
  remotePlayers,
}) {
  const { camera, gl } = useThree();
  const rigidRef = useRef(null);
  const playerVisualRef = useRef(null);

  const keysRef = useRef({});
  const yawRef = useRef(Math.PI);
  const pitchRef = useRef(0.18);
  const aimingRef = useRef(false);
  const shootingRef = useRef(false);
  const animStateRef = useRef("idle");
  const triggerMeleeRef = useRef(null);
  const [playerAnim, setPlayerAnim] = useState("idle");

  const weapon = weaponById(loadout.primaryWeaponId);
  const armor = armorById(loadout.armorId);
  const outfit = outfitById(loadout.outfitId);

  const gameStateRef = useRef({
    hp: 100,
    maxHp: 100,
    shield: armor.maxShield,
    maxShield: armor.maxShield,
    mag: weapon.magSize,
    reserve: weapon.reserveMax,
    reloadingUntil: 0,
    lastShotAt: 0,
    meleeUntil: 0,
    meleeType: null,
    lastMeleeAt: 0,
    meleeLungeX: 0,
    meleeLungeZ: 0,
    lastMeleeEvent: null,
    kills: 0,
    zoneRadius: 78,
    nextZoneTick: 0,
    stepTimer: 0,
    hudTimer: 0,
    netTimer: 0,
    fpsFrames: 0,
    fpsWindowStart: performance.now(),
    measuredFps: 0,
    ended: false,
  });

  const enemiesRef = useRef(createInitialEnemies(mode));
  const [enemyRenderList, setEnemyRenderList] = useState(() => enemiesRef.current);
  const [tracers, setTracers] = useState([]);
  const [zoneRadiusRender, setZoneRadiusRender] = useState(78);

  // Sync in-match equipment refill actions from unlocked tasks cleanly
  useEffect(() => {
    if (!combatActionsRef) return;
    combatActionsRef.current = {
      refillSupply: () => {
        const gs = gameStateRef.current;
        gs.reserve = Math.min(weapon.reserveMax + 60, gs.reserve + 45);
        gs.shield = Math.min(gs.maxShield, gs.shield + 35);
        gs.hp = Math.min(gs.maxHp, gs.hp + 25);
      },
      repairFull: () => {
        const gs = gameStateRef.current;
        gs.hp = gs.maxHp;
        gs.shield = gs.maxShield;
      },
      restoreWeaponSwap: () => {
        const gs = gameStateRef.current;
        gs.mag = weapon.magSize;
        gs.reserve = weapon.reserveMax;
      },
      punch: () => triggerMeleeRef.current?.("punch"),
      kick: () => triggerMeleeRef.current?.("kick"),
    };
  }, [combatActionsRef, weapon]);

  // Keyboard & Pointer controls (without ever locking input while modal/terminal is open)
  useEffect(() => {
    const onKeyDown = (e) => {
      keysRef.current[e.code] = true;
      if (e.code === settings.keybindings?.reload && !paused) {
        const gs = gameStateRef.current;
        if (gs.mag < weapon.magSize && gs.reserve > 0 && performance.now() > gs.reloadingUntil) {
          gs.reloadingUntil = performance.now() + 1150;
          playReload();
          animStateRef.current = "reload";
          setPlayerAnim("reload");
          setTimeout(() => {
            const needed = weapon.magSize - gs.mag;
            const take = Math.min(needed, gs.reserve);
            gs.mag += take;
            gs.reserve -= take;
          }, 1050);
        }
      }
      if (e.code === settings.keybindings?.interact && !paused && rigidRef.current) {
        const p = rigidRef.current.translation();
        const nearest = findNearestTask(p);
        if (nearest) {
          if (document.pointerLockElement) document.exitPointerLock?.();
          onRequestTaskChallenge(nearest);
        }
      }
      if (!paused && !e.repeat) {
        const punchKey = settings.keybindings?.punch || MELEE_MOVES.punch.keyCode;
        const kickKey = settings.keybindings?.kick || MELEE_MOVES.kick.keyCode;
        const keyLower = (e.key || "").toLowerCase();
        if (e.code === punchKey || (punchKey === "KeyP" && keyLower === "p")) {
          e.preventDefault();
          triggerMelee("punch");
        } else if (e.code === kickKey || (kickKey === "KeyK" && keyLower === "k")) {
          e.preventDefault();
          triggerMelee("kick");
        }
      }
    };

    const onKeyUp = (e) => {
      keysRef.current[e.code] = false;
    };

    const onMouseDown = (e) => {
      if (paused) return;
      if (e.button === 0) shootingRef.current = true;
      if (e.button === 2) aimingRef.current = true;
    };
    const onMouseUp = (e) => {
      if (e.button === 0) shootingRef.current = false;
      if (e.button === 2) aimingRef.current = false;
    };
    const onMouseMove = (e) => {
      if (paused) return;
      if (document.pointerLockElement === gl.domElement || e.buttons === 1 || e.buttons === 2) {
        const sens = 0.0024 * (settings.cameraSensitivity || 1);
        yawRef.current -= e.movementX * sens;
        pitchRef.current = THREE.MathUtils.clamp(pitchRef.current + e.movementY * sens, -0.35, 0.72);
      }
    };
    const onContextMenu = (e) => e.preventDefault();

    const canvasEl = gl.domElement;
    const onCanvasClick = () => {
      if (!paused && canvasEl.requestPointerLock) {
        try {
          Promise.resolve(canvasEl.requestPointerLock()).catch(() => {});
        } catch {
          // Ignore pointer lock rejection in automated browsers
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("mousemove", onMouseMove);
    canvasEl.addEventListener("click", onCanvasClick);
    canvasEl.addEventListener("contextmenu", onContextMenu);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("mousemove", onMouseMove);
      canvasEl.removeEventListener("click", onCanvasClick);
      canvasEl.removeEventListener("contextmenu", onContextMenu);
      if (document.pointerLockElement === canvasEl) {
        document.exitPointerLock?.();
      }
    };
  }, [gl.domElement, paused, settings.cameraSensitivity, settings.keybindings, onRequestTaskChallenge, weapon, damageMultiplier, onHitEnemy]);

  function triggerMelee(moveKind) {
    const cfg = MELEE_MOVES[moveKind];
    const gs = gameStateRef.current;
    const now = performance.now();
    if (!cfg || paused || gs.ended || !rigidRef.current) return;
    if (now - gs.lastMeleeAt < cfg.cooldownMs) return;

    const p = rigidRef.current.translation();
    const fwdX = -Math.sin(yawRef.current);
    const fwdZ = -Math.cos(yawRef.current);

    gs.lastMeleeAt = now;
    gs.meleeUntil = now + cfg.animMs;
    gs.meleeType = moveKind;
    gs.meleeLungeX = fwdX * cfg.lungeSpeed;
    gs.meleeLungeZ = fwdZ * cfg.lungeSpeed;

    animStateRef.current = moveKind;
    setPlayerAnim(moveKind);

    if (moveKind === "punch") playPunch();
    else playKick();

    const hit = evaluateMeleeStrike({
      playerPos: p,
      forwardX: fwdX,
      forwardZ: fwdZ,
      enemies: enemiesRef.current,
      moveKind,
      damageMultiplier,
    });

    const strikeHeight = moveKind === "kick" ? 0.85 : 1.38;
    const strikeStart = [p.x, p.y + strikeHeight, p.z];

    if (hit) {
      const en = hit.enemy;
      en.hp = Math.max(0, en.hp - hit.damage);
      en.x = hit.nextX;
      en.z = hit.nextZ;
      en.hitFlashUntil = now + 260;
      en.staggerUntil = now + hit.staggerSec * 1000;
      en.animState = en.hp <= 0 ? "defeat" : "hit";
      const isKo = en.hp <= 0;
      playHitmarker();
      onHitEnemy?.();
      if (isKo) {
        en.alive = false;
        gs.kills += 1;
        gs.reserve += 12;
      }
      gs.lastMeleeEvent = {
        id: now,
        moveKind,
        label: cfg.label.toUpperCase(),
        hit: true,
        damage: hit.damage,
        ko: isKo,
        at: now,
      };
      setEnemyRenderList([...enemiesRef.current]);
      setTracers((prev) => [
        ...prev.slice(-10),
        { id: `melee-${now}`, start: strikeStart, end: [en.x, en.y + strikeHeight, en.z], color: hit.tracerColor, thick: 0.11, born: now + 150 },
      ]);
    } else {
      gs.lastMeleeEvent = {
        id: now,
        moveKind,
        label: cfg.label.toUpperCase(),
        hit: false,
        damage: 0,
        ko: false,
        at: now,
      };
      const whiffEnd = [p.x + fwdX * (cfg.range * 0.78), p.y + strikeHeight, p.z + fwdZ * (cfg.range * 0.78)];
      setTracers((prev) => [
        ...prev.slice(-10),
        { id: `melee-${now}`, start: strikeStart, end: whiffEnd, color: cfg.tracerColor, thick: 0.08, born: now + 120 },
      ]);
    }
    gs.hudTimer = 0;
  }
  triggerMeleeRef.current = triggerMelee;

  function findNearestTask(pos) {
    let best = null;
    let bestDist = 3.8;
    for (const t of WORLD_TASKS) {
      if (unlockedTaskIds.includes(t.id) && t.taskType !== "unlock_extraction") continue;
      if (t.id === "intel-vault" && !unlockedTaskIds.includes("bunker-door")) continue;
      const d = Math.hypot(pos.x - t.pos[0], pos.z - t.pos[2]);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best;
  }

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const now = performance.now();
    const gs = gameStateRef.current;

    // Measure genuine FPS over 500ms windows
    gs.fpsFrames += 1;
    if (now - gs.fpsWindowStart >= 500) {
      gs.measuredFps = Math.round((gs.fpsFrames * 1000) / (now - gs.fpsWindowStart));
      gs.fpsFrames = 0;
      gs.fpsWindowStart = now;
    }

    if (!rigidRef.current) return;
    const pos = rigidRef.current.translation();

    // Close over-the-right-shoulder third-person camera framing (Reference Panel 3 style)
    const camDist = aimingRef.current ? 1.85 : 3.25;
    const camHeight = aimingRef.current ? 1.54 : 1.78;
    const shoulderOffset = aimingRef.current ? 0.68 : 0.6;
    const targetCamPos = new THREE.Vector3(
      pos.x + Math.sin(yawRef.current) * camDist + Math.cos(yawRef.current) * shoulderOffset,
      pos.y + camHeight + Math.sin(pitchRef.current) * 1.9,
      pos.z + Math.cos(yawRef.current) * camDist - Math.sin(yawRef.current) * shoulderOffset,
    );
    camera.position.lerp(targetCamPos, 0.28);
    const lookTarget = new THREE.Vector3(
      pos.x - Math.sin(yawRef.current) * 16 + Math.cos(yawRef.current) * 0.22,
      pos.y + 1.48 - pitchRef.current * 8,
      pos.z - Math.cos(yawRef.current) * 16 - Math.sin(yawRef.current) * 0.22,
    );
    camera.lookAt(lookTarget);

    if (paused || gs.ended) return;

    // 1. Third-Person Character Movement via Rapier Physics Impulse/Velocity
    const k = keysRef.current;
    const forward = new THREE.Vector3(-Math.sin(yawRef.current), 0, -Math.cos(yawRef.current));
    const right = new THREE.Vector3(Math.cos(yawRef.current), 0, -Math.sin(yawRef.current));
    const moveDir = new THREE.Vector3();

    if (k[settings.keybindings?.forward || "KeyW"] || k.ArrowUp) moveDir.add(forward);
    if (k[settings.keybindings?.backward || "KeyS"] || k.ArrowDown) moveDir.sub(forward);
    if (k[settings.keybindings?.right || "KeyD"] || k.ArrowRight) moveDir.add(right);
    if (k[settings.keybindings?.left || "KeyA"] || k.ArrowLeft) moveDir.sub(right);

    const isCrouch = Boolean(k[settings.keybindings?.crouch || "KeyC"]);
    const isSprint = Boolean(k[settings.keybindings?.sprint || "ShiftLeft"]) && !isCrouch && !aimingRef.current;
    const moveSpeed = isCrouch ? 3.2 : isSprint ? 8.6 : aimingRef.current ? 4.2 : 5.8;

    const curVel = rigidRef.current.linvel();
    let vx = 0;
    let vz = 0;
    if (moveDir.lengthSq() > 0.001) {
      moveDir.normalize();
      vx = moveDir.x * moveSpeed;
      vz = moveDir.z * moveSpeed;
      gs.stepTimer += dt;
      if (gs.stepTimer > (isSprint ? 0.3 : 0.45)) {
        gs.stepTimer = 0;
        playFootstep(isSprint);
      }
    }
    if (now < gs.meleeUntil) {
      vx += gs.meleeLungeX * 0.55;
      vz += gs.meleeLungeZ * 0.55;
    }

    let vy = curVel.y;
    const grounded = Math.abs(curVel.y) < 0.15;
    if (k[settings.keybindings?.jump || "Space"] && grounded && !isCrouch) {
      vy = 7.6;
    }
    rigidRef.current.setLinvel({ x: vx, y: vy, z: vz }, true);

    if (playerVisualRef.current) {
      playerVisualRef.current.position.set(pos.x, pos.y, pos.z);
      playerVisualRef.current.rotation.y = yawRef.current + Math.PI;
    }

    // Determine exact skeletal animation state cleanly
    let nextAnim = "idle";
    if (now < gs.meleeUntil && gs.meleeType) nextAnim = gs.meleeType;
    else if (now < gs.reloadingUntil) nextAnim = "reload";
    else if (!grounded) nextAnim = "jump";
    else if (isCrouch) nextAnim = "crouch";
    else if (moveDir.lengthSq() > 0.01) nextAnim = isSprint ? "sprint" : "run";
    else if (shootingRef.current) nextAnim = "shoot";
    else if (aimingRef.current) nextAnim = "aim";

    if (nextAnim !== animStateRef.current) {
      animStateRef.current = nextAnim;
      setPlayerAnim(nextAnim);
    }

    // 2. Player Shooting & Real Raycast Hit Detection against 3D Enemies
    if ((shootingRef.current || k.KeyF) && now > gs.reloadingUntil && now - gs.lastShotAt >= weapon.fireRateMs) {
      if (gs.mag > 0) {
        gs.lastShotAt = now;
        gs.mag -= 1;
        playGunshot(weapon.damage >= 50);

        const muzzleOrigin = new THREE.Vector3(pos.x, pos.y + (isCrouch ? 1.0 : 1.42), pos.z);
        const shootDir = new THREE.Vector3(
          -Math.sin(yawRef.current) + (Math.random() - 0.5) * weapon.spread,
          -pitchRef.current * 0.72 + (Math.random() - 0.5) * weapon.spread,
          -Math.cos(yawRef.current) + (Math.random() - 0.5) * weapon.spread,
        ).normalize();

        let hitPoint = muzzleOrigin.clone().addScaledVector(shootDir, weapon.range);
        let minHitDist = weapon.range;
        let struckEnemy = null;

        for (const en of enemiesRef.current) {
          if (!en.alive) continue;
          const center = new THREE.Vector3(en.x, en.y + 1.05, en.z);
          const toCenter = center.clone().sub(muzzleOrigin);
          const proj = toCenter.dot(shootDir);
          if (proj > 0 && proj < minHitDist) {
            const perpSq = toCenter.lengthSq() - proj * proj;
            if (perpSq <= 0.68 * 0.68) {
              minHitDist = proj;
              struckEnemy = en;
              hitPoint = muzzleOrigin.clone().addScaledVector(shootDir, proj);
            }
          }
        }

        if (struckEnemy) {
          const dmg = Math.round(weapon.damage * damageMultiplier);
          struckEnemy.hp = Math.max(0, struckEnemy.hp - dmg);
          struckEnemy.hitFlashUntil = now + 220;
          struckEnemy.animState = struckEnemy.hp <= 0 ? "defeat" : "hit";
          playHitmarker();
          onHitEnemy?.();
          if (struckEnemy.hp <= 0) {
            struckEnemy.alive = false;
            gs.kills += 1;
            gs.reserve += 12;
          }
          setEnemyRenderList([...enemiesRef.current]);
        }

        const tracerId = `${now}-${Math.random()}`;
        setTracers((prev) => [...prev.slice(-10), { id: tracerId, start: muzzleOrigin.toArray(), end: hitPoint.toArray(), color: "#FBBF24", born: now }]);
      } else if (gs.reserve > 0) {
        gs.reloadingUntil = now + 1150;
        playReload();
        setTimeout(() => {
          const take = Math.min(weapon.magSize, gs.reserve);
          gs.mag += take;
          gs.reserve -= take;
        }, 1050);
      }
    }

    // Expire tracers cleanly
    if (tracers.length > 0) {
      setTracers((prev) => prev.filter((tr) => now - tr.born < 110));
    }

    // 3. Battle Royale Zone Shrink
    if (mode === "battle-royale") {
      gs.zoneRadius = Math.max(16, gs.zoneRadius - 0.55 * dt);
      const radial = Math.hypot(pos.x, pos.z);
      if (radial > gs.zoneRadius && now > gs.nextZoneTick) {
        gs.nextZoneTick = now + 1000;
        gs.hp = Math.max(0, gs.hp - 5);
        if (gs.hp <= 0 && !gs.ended) {
          gs.ended = true;
          onMatchEnd({ won: false, reason: "Eliminated by containment zone", kills: gs.kills, hp: 0 });
        }
      }
    }

    // 4. Enemy AI Navigation, Detection & Combat Loop
    let enemiesChanged = false;
    const aggroRange = mode === "training-ground" ? 12 : 28;
    const fireRateScale = mode === "training-ground" ? 2.4 : 1.0;

    for (const en of enemiesRef.current) {
      if (!en.alive) continue;
      const distPlayer = Math.hypot(pos.x - en.x, pos.z - en.z);
      const prevAnim = en.animState;

      if (distPlayer < aggroRange) {
        const dx = pos.x - en.x;
        const dz = pos.z - en.z;
        en.rotY = Math.atan2(dx, dz);

        if (distPlayer > 8.5) {
          const spd = mode === "training-ground" ? 2.2 : 3.4;
          en.x += (dx / distPlayer) * spd * dt;
          en.z += (dz / distPlayer) * spd * dt;
          if (now > en.hitFlashUntil) en.animState = "run";
        } else if (now > en.hitFlashUntil) {
          en.animState = "shoot";
        }

        if (distPlayer < 22 && now > (en.staggerUntil || 0) && state.clock.elapsedTime > en.nextFireAt) {
          en.nextFireAt = state.clock.elapsedTime + (1.7 + Math.random() * 1.1) * fireRateScale;
          const accuracyRoll = Math.random();
          const hitThreshold = mode === "training-ground" ? 0.28 : 0.52;
          if (accuracyRoll < hitThreshold) {
            let dmg = mode === "training-ground" ? 4 : 9;
            if (gs.shield > 0) {
              const abs = Math.min(gs.shield, Math.ceil(dmg * 0.65));
              gs.shield -= abs;
              dmg -= abs;
            }
            gs.hp = Math.max(0, gs.hp - dmg);
            if (gs.hp <= 0 && !gs.ended) {
              gs.ended = true;
              onMatchEnd({ won: false, reason: `Eliminated by ${en.name}`, kills: gs.kills, hp: 0 });
            }
          }
          const eStart = [en.x, en.y + 1.35, en.z];
          const eEnd = [pos.x + (Math.random() - 0.5) * 1.4, pos.y + 1.1, pos.z + (Math.random() - 0.5) * 1.4];
          setTracers((prev) => [...prev.slice(-10), { id: `e-${now}-${en.id}`, start: eStart, end: eEnd, color: "#EF4444", born: now }]);
        }
        enemiesChanged = true;
      } else {
        const target = en.goingToB ? en.patrolB : en.patrolA;
        const dx = target.x - en.x;
        const dz = target.z - en.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.2) {
          en.goingToB = !en.goingToB;
        } else {
          en.x += (dx / dist) * 2.1 * dt;
          en.z += (dz / dist) * 2.1 * dt;
          en.rotY = Math.atan2(dx, dz);
        }
        if (now > en.hitFlashUntil) en.animState = "walk";
      }

      if (en.animState !== prevAnim) enemiesChanged = true;
    }
    if (enemiesChanged && now - gs.hudTimer > 90) {
      setEnemyRenderList([...enemiesRef.current]);
    }

    // 5. Sync Multiplayer Position cleanly
    if (multiplayerRoom?.code && now - gs.netTimer > 110) {
      gs.netTimer = now;
      getSocket().emit("player:state", {
        code: multiplayerRoom.code,
        pos: { x: pos.x, y: pos.y, z: pos.z },
        rotY: yawRef.current,
        animState: animStateRef.current,
      });
    }

    // 6. Push HUD snapshot smoothly (~10 Hz)
    if (now - gs.hudTimer > 100) {
      gs.hudTimer = now;
      const nearTask = findNearestTask(pos);
      if (mode === "battle-royale") setZoneRadiusRender(Math.round(gs.zoneRadius));
      onHudUpdate({
        hp: gs.hp,
        maxHp: gs.maxHp,
        shield: gs.shield,
        maxShield: gs.maxShield,
        mag: gs.mag,
        reserve: gs.reserve,
        reloading: now < gs.reloadingUntil,
        kills: gs.kills,
        aliveCount: enemiesRef.current.filter((e) => e.alive).length + 1,
        playerPos: { x: pos.x, y: pos.y, z: pos.z },
        headingRad: yawRef.current,
        nearestTask: nearTask,
        enemies: enemiesRef.current.map((e) => ({ id: e.id, x: e.x, z: e.z, alive: e.alive })),
        zoneRadius: Math.round(gs.zoneRadius),
        measuredFps: gs.measuredFps,
        meleeAction: gs.lastMeleeEvent && now - gs.lastMeleeEvent.at < 850 ? gs.lastMeleeEvent : null,
      });
    }
  });

  return (
    <>
      <color attach="background" args={["#89AEC9"]} />
      <fog attach="fog" args={["#9DB8CC", 48, 160]} />
      <Sky sunPosition={[65, 48, 35]} turbidity={5} rayleigh={1.15} />

      <ambientLight intensity={0.62} color="#E2E8F0" />
      <hemisphereLight args={["#BAE6FD", "#414D39", 0.72]} />
      <directionalLight
        position={[55, 72, 40]}
        intensity={2.15}
        castShadow={settings.graphicsPreset !== "low"}
        shadow-mapSize={settings.graphicsPreset === "ultra" ? [2048, 2048] : [1024, 1024]}
        shadow-camera-left={-80}
        shadow-camera-right={80}
        shadow-camera-top={80}
        shadow-camera-bottom={-80}
        color="#FFFDF5"
      />

      <WeatherParticles enabled={settings.graphicsPreset === "high" || settings.graphicsPreset === "ultra"} />

      {/* Physics Player Capsule (hidden mesh; real rigged model tracks cleanly) */}
      <RigidBody
        ref={rigidRef}
        position={[0, 1.2, 20]}
        colliders={false}
        enabledRotations={[false, false, false]}
        mass={1}
        linearDamping={0.5}
      >
        <CapsuleCollider args={[0.55, 0.35]} position={[0, 0.9, 0]} />
      </RigidBody>

      {/* Player Real Rigged 3D Human Character */}
      <group ref={playerVisualRef} position={[0, 0, 20]}>
        <CharacterModel
          archetype={loadout.characterArchetype}
          animState={playerAnim}
          aimPitch={pitchRef.current}
          skinTone={loadout.skinTone}
          outfitHex={outfit.primaryHex}
          accentHex={outfit.accentHex}
          weaponId={loadout.primaryWeaponId}
          isAiming={aimingRef.current}
          isShooting={shootingRef.current}
        />
      </group>

      {/* Enemy Rigged 3D Hostile Soldiers */}
      {enemyRenderList.map((en) => (
        <group key={en.id} position={[en.x, en.y, en.z]} rotation={[0, en.rotY, 0]}>
          <CharacterModel
            archetype="male-operator"
            animState={en.animState}
            weaponId="weapon-mk18"
            isHostile
          />
        </group>
      ))}

      {/* Remote Authoritative Multiplayer Operators */}
      {remotePlayers.map((rp) => (
        <group key={rp.socketId} position={[rp.pos?.x || 0, rp.pos?.y || 0, rp.pos?.z || 0]} rotation={[0, rp.rotY || 0, 0]}>
          <CharacterModel
            archetype={rp.archetype || "female-sentinel"}
            animState={rp.animState || "idle"}
            outfitHex="#38BDF8"
          />
        </group>
      ))}

      {/* Ballistic Tracer Streaks & Melee Strike Arcs */}
      {tracers.map((t) => (
        <TracerBeam key={t.id} start={t.start} end={t.end} color={t.color} thick={t.thick || 0.025} />
      ))}

      {/* Battle Royale Safe Zone Ring */}
      {mode === "battle-royale" && (
        <mesh position={[0, 6, 0]}>
          <cylinderGeometry args={[zoneRadiusRender, zoneRadiusRender, 14, 48, 1, true]} />
          <meshBasicMaterial color="#38BDF8" transparent opacity={0.18} side={THREE.DoubleSide} />
        </mesh>
      )}

      <WorldEnvironment unlockedTaskIds={unlockedTaskIds} graphicsPreset={settings.graphicsPreset} />
    </>
  );
}

export function ArenaWorld3D(props) {
  const dpr = props.settings.graphicsPreset === "low" ? [0.75, 1] : props.settings.graphicsPreset === "ultra" ? [1, 2] : [1, 1.5];

  return (
    <div className="relative h-full w-full">
      <Canvas shadows={props.settings.graphicsPreset !== "low"} dpr={dpr} gl={{ antialias: props.settings.graphicsPreset !== "low" }}>
        <Suspense fallback={null}>
          <Physics gravity={[0, -22, 0]}>
            <ArenaSimulation {...props} />
          </Physics>
        </Suspense>
      </Canvas>
    </div>
  );
}
