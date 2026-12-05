import { useEffect, useRef } from "react";
import { armorById, outfitById, weaponById } from "../data/armory.js";
import { getSocket } from "../services/socketService.js";
import { playFootstep, playGunshot, playHitmarker, playReload } from "../utils/audio3d.js";
import { MAP_HEIGHT, MAP_OBSTACLES_2D, MAP_TREES_2D, MAP_WIDTH, WORLD_TASKS_2D } from "./worldData2d.js";

function createEnemies2D(mode) {
  const spawns =
    mode === "training-ground"
      ? [
          { id: "e1", x: 540, y: 240, bx: 700, by: 240 },
          { id: "e2", x: 700, y: 270, bx: 540, by: 270 },
        ]
      : [
          { id: "e1", x: 850, y: 540, bx: 1020, by: 540 },
          { id: "e2", x: 1320, y: 610, bx: 1560, by: 720 },
          { id: "e3", x: 1480, y: 900, bx: 1260, by: 1030 },
          { id: "e4", x: 780, y: 920, bx: 980, by: 1080 },
          { id: "e5", x: 1200, y: 380, bx: 1440, by: 560 },
          { id: "e6", x: 960, y: 1180, bx: 1240, by: 1180 },
        ];

  return spawns.map((s, idx) => ({
    id: s.id,
    name: `Hostile-${idx + 1}`,
    x: s.x,
    y: s.y,
    ax: s.x,
    ay: s.y,
    bx: s.bx,
    by: s.by,
    toB: true,
    angle: 0,
    hp: 100,
    maxHp: 100,
    alive: true,
    hitUntil: 0,
    nextFireAt: 1500 + idx * 350,
    stride: 0,
  }));
}

function resolveCircleRect(cx, cy, r, rect) {
  const nearestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const nearestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  const distSq = dx * dx + dy * dy;
  if (distSq >= r * r || distSq === 0) {
    if (distSq === 0) return { x: cx, y: cy - r };
    return { x: cx, y: cy };
  }
  const dist = Math.sqrt(distSq);
  const overlap = r - dist;
  return { x: cx + (dx / dist) * overlap, y: cy + (dy / dist) * overlap };
}

function segmentIntersectsRect(x1, y1, x2, y2, r) {
  const steps = 16;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return true;
  }
  return false;
}

function drawTopDownOperator(ctx, x, y, angle, opts) {
  const { isPlayer, outfitHex, accentHex, skinTone, isFemale, isHostile, isCrouch, stride, isDead } = opts;
  ctx.save();
  ctx.translate(x, y);
  if (isDead) ctx.globalAlpha = 0.35;

  // Ground shadow
  ctx.fillStyle = "rgba(0,0,0,0.42)";
  ctx.beginPath();
  ctx.ellipse(0, 6, 18, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isCrouch && !isDead) {
    ctx.strokeStyle = "rgba(217,155,38,0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.rotate(angle);

  // Walking feet animation
  if (!isDead) {
    const footOff = Math.sin(stride) * 6;
    ctx.fillStyle = "#14181F";
    ctx.fillRect(-5 + footOff, -12, 10, 6);
    ctx.fillRect(-5 - footOff, 6, 10, 6);
  }

  // Combat Backpack (behind shoulders, -X side in local coords where +X is forward aim)
  ctx.fillStyle = isHostile ? "#452323" : "#2D352B";
  ctx.strokeStyle = "#11151B";
  ctx.lineWidth = 1.5;
  ctx.fillRect(-17, -10, 10, 20);
  ctx.strokeRect(-17, -10, 10, 20);

  // Shoulders & Plate Carrier Vest
  ctx.fillStyle = isHostile ? "#7A2828" : outfitHex;
  ctx.beginPath();
  ctx.roundRect(-8, -15, 16, 30, 6);
  ctx.fill();
  ctx.stroke();

  // Arms gripping firearm forward (+X)
  ctx.fillStyle = isHostile ? "#662222" : outfitHex;
  ctx.fillRect(0, 7, 16, 6);
  ctx.fillRect(2, -11, 14, 6);

  // Detailed Rifle Barrel & Receiver
  ctx.fillStyle = "#1A1F28";
  ctx.fillRect(8, -2, 24, 5);
  ctx.fillStyle = accentHex;
  ctx.fillRect(14, -2, 6, 4);

  // Hands
  ctx.fillStyle = skinTone || "#D6A582";
  ctx.beginPath();
  ctx.arc(16, 9, 3.2, 0, Math.PI * 2);
  ctx.arc(20, 1, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Head / Helmet / Hair
  ctx.fillStyle = isHostile ? "#381C1C" : isFemale ? "#1F242D" : "#2D3540";
  ctx.beginPath();
  ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isPlayer ? "#D99B26" : "#0E1117";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Tactical Visor / Goggles facing +X
  ctx.fillStyle = isHostile ? "#EF4444" : "#38BDF8";
  ctx.fillRect(6, -5, 3, 10);

  ctx.restore();
}

export function ArenaWorld2D({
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
  const canvasRef = useRef(null);

  const propsRef = useRef({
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
    multiplayerRoom,
    remotePlayers,
  });
  propsRef.current = {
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
    multiplayerRoom,
    remotePlayers,
  };

  const armor = armorById(loadout.armorId);
  const weapon = weaponById(loadout.primaryWeaponId);

  const simRef = useRef({
    px: 1080,
    py: 1080,
    aimAngle: -Math.PI / 2,
    hp: 100,
    maxHp: 100,
    shield: armor.maxShield,
    maxShield: armor.maxShield,
    mag: weapon.magSize,
    reserve: weapon.reserveMax,
    reloadingUntil: 0,
    lastShotAt: 0,
    kills: 0,
    stride: 0,
    stepTimer: 0,
    zoneRadius: 960,
    nextZoneTick: 0,
    ended: false,
    enemies: createEnemies2D(mode),
    tracers: [],
    sparks: [],
    mouseScreenX: 640,
    mouseScreenY: 360,
    camX: 1080,
    camY: 1080,
    fpsFrames: 0,
    fpsWindowStart: performance.now(),
    measuredFps: 60,
    netTimer: 0,
    hudTimer: 0,
  });

  useEffect(() => {
    if (!combatActionsRef) return;
    combatActionsRef.current = {
      refillSupply: () => {
        const s = simRef.current;
        const w = weaponById(propsRef.current.loadout.primaryWeaponId);
        s.reserve = Math.min(w.reserveMax + 60, s.reserve + 45);
        s.shield = Math.min(s.maxShield, s.shield + 35);
        s.hp = Math.min(s.maxHp, s.hp + 25);
      },
      repairFull: () => {
        const s = simRef.current;
        s.hp = s.maxHp;
        s.shield = s.maxShield;
      },
      restoreWeaponSwap: () => {
        const s = simRef.current;
        const w = weaponById(propsRef.current.loadout.primaryWeaponId);
        s.mag = w.magSize;
        s.reserve = w.reserveMax;
      },
    };
  }, [combatActionsRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const keys = {};
    let shooting = false;
    let aiming = false;

    const handleResize = () => {
      const dpr = propsRef.current.settings.graphicsPreset === "low" ? 0.85 : Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    handleResize();
    window.addEventListener("resize", handleResize);

    const activeObstacles = () =>
      MAP_OBSTACLES_2D.filter(
        (ob) => !ob.requiresUnlock || !propsRef.current.unlockedTaskIds.includes(ob.requiresUnlock),
      );

    const findNearestTask = (x, y) => {
      let best = null;
      let bestD = 72;
      for (const t of WORLD_TASKS_2D) {
        if (propsRef.current.unlockedTaskIds.includes(t.id) && t.taskType !== "unlock_extraction") continue;
        if (t.id === "intel-vault" && !propsRef.current.unlockedTaskIds.includes("bunker-door")) continue;
        const d = Math.hypot(x - t.x, y - t.y);
        if (d < bestD) {
          bestD = d;
          best = t;
        }
      }
      return best;
    };

    const onKeyDown = (e) => {
      keys[e.code] = true;
      const { settings: curSet, paused: curPaused, loadout: curLoadout, onRequestTaskChallenge: reqTask } = propsRef.current;
      const s = simRef.current;
      const w = weaponById(curLoadout.primaryWeaponId);

      if (e.code === (curSet.keybindings?.reload || "KeyR") && !curPaused) {
        if (s.mag < w.magSize && s.reserve > 0 && performance.now() > s.reloadingUntil) {
          s.reloadingUntil = performance.now() + 1000;
          playReload();
          setTimeout(() => {
            const take = Math.min(w.magSize - s.mag, s.reserve);
            s.mag += take;
            s.reserve -= take;
          }, 950);
        }
      }
      if (e.code === (curSet.keybindings?.interact || "KeyE") && !curPaused) {
        const near = findNearestTask(s.px, s.py);
        if (near) reqTask(near);
      }
    };
    const onKeyUp = (e) => {
      keys[e.code] = false;
    };
    const onMouseMove = (e) => {
      simRef.current.mouseScreenX = e.clientX;
      simRef.current.mouseScreenY = e.clientY;
    };
    const onMouseDown = (e) => {
      if (propsRef.current.paused) return;
      if (e.button === 0) shooting = true;
      if (e.button === 2) aiming = true;
    };
    const onMouseUp = (e) => {
      if (e.button === 0) shooting = false;
      if (e.button === 2) aiming = false;
    };
    const onContext = (e) => e.preventDefault();

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    canvas.addEventListener("contextmenu", onContext);

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const s = simRef.current;
      const {
        mode: curMode,
        loadout: curLoadout,
        settings: curSet,
        paused: curPaused,
        damageMultiplier: curDmgMul,
        onHudUpdate: pushHud,
        onHitEnemy: notifyHit,
        onMatchEnd: endMatch,
        multiplayerRoom: mpRoom,
        remotePlayers: remPlayers,
      } = propsRef.current;

      const curWeapon = weaponById(curLoadout.primaryWeaponId);
      const curOutfit = outfitById(curLoadout.outfitId);
      const obstacles = activeObstacles();

      // Measure real FPS
      s.fpsFrames += 1;
      if (now - s.fpsWindowStart >= 500) {
        s.measuredFps = Math.round((s.fpsFrames * 1000) / (now - s.fpsWindowStart));
        s.fpsFrames = 0;
        s.fpsWindowStart = now;
      }

      const viewW = window.innerWidth;
      const viewH = window.innerHeight;

      if (!curPaused && !s.ended) {
        // Movement
        let mx = 0;
        let my = 0;
        if (keys[curSet.keybindings?.forward || "KeyW"] || keys.ArrowUp) my -= 1;
        if (keys[curSet.keybindings?.backward || "KeyS"] || keys.ArrowDown) my += 1;
        if (keys[curSet.keybindings?.left || "KeyA"] || keys.ArrowLeft) mx -= 1;
        if (keys[curSet.keybindings?.right || "KeyD"] || keys.ArrowRight) mx += 1;

        const isCrouch = Boolean(keys[curSet.keybindings?.crouch || "KeyC"]);
        const isSprint = Boolean(keys[curSet.keybindings?.sprint || "ShiftLeft"]) && !isCrouch && !aiming;
        const speed = isCrouch ? 135 : isSprint ? 320 : aiming ? 165 : 225;

        if (mx !== 0 || my !== 0) {
          const len = Math.hypot(mx, my);
          s.px += (mx / len) * speed * dt;
          s.py += (my / len) * speed * dt;
          s.stride += (isSprint ? 15 : 10) * dt;
          s.stepTimer += dt;
          if (s.stepTimer > (isSprint ? 0.28 : 0.42)) {
            s.stepTimer = 0;
            playFootstep(isSprint);
          }
        }

        s.px = Math.max(40, Math.min(MAP_WIDTH - 40, s.px));
        s.py = Math.max(40, Math.min(MAP_HEIGHT - 40, s.py));

        // Collision against walls & trees
        for (const ob of obstacles) {
          const res = resolveCircleRect(s.px, s.py, 17, ob);
          s.px = res.x;
          s.py = res.y;
        }
        for (const [tx, ty] of MAP_TREES_2D) {
          const dx = s.px - tx;
          const dy = s.py - ty;
          const d = Math.hypot(dx, dy);
          if (d < 31 && d > 0) {
            s.px = tx + (dx / d) * 31;
            s.py = ty + (dy / d) * 31;
          }
        }

        // Aim toward world mouse
        const worldMouseX = s.mouseScreenX - viewW / 2 + s.camX;
        const worldMouseY = s.mouseScreenY - viewH / 2 + s.camY;
        s.aimAngle = Math.atan2(worldMouseY - s.py, worldMouseX - s.px);

        // Shooting
        if ((shooting || keys.KeyF) && now > s.reloadingUntil && now - s.lastShotAt >= curWeapon.fireRateMs) {
          if (s.mag > 0) {
            s.lastShotAt = now;
            s.mag -= 1;
            playGunshot(curWeapon.damage >= 50);

            const spread = (Math.random() - 0.5) * curWeapon.spread * (aiming ? 0.45 : 1.0);
            const ang = s.aimAngle + spread;
            const rangePx = curWeapon.range * 10;
            let endX = s.px + Math.cos(ang) * rangePx;
            let endY = s.py + Math.sin(ang) * rangePx;
            let bestDist = rangePx;
            let struckEnemy = null;

            // Clamp bullet at first wall hit
            for (let d = 28; d < rangePx; d += 14) {
              const rx = s.px + Math.cos(ang) * d;
              const ry = s.py + Math.sin(ang) * d;
              if (obstacles.some((ob) => rx >= ob.x && rx <= ob.x + ob.w && ry >= ob.y && ry <= ob.y + ob.h)) {
                bestDist = d;
                endX = rx;
                endY = ry;
                s.sparks.push({ x: rx, y: ry, color: "#94A3B8", life: 0.16 });
                break;
              }
            }

            // Enemy hit detection
            for (const en of s.enemies) {
              if (!en.alive) continue;
              const ex = en.x - s.px;
              const ey = en.y - s.py;
              const proj = ex * Math.cos(ang) + ey * Math.sin(ang);
              if (proj > 0 && proj < bestDist) {
                const perp = Math.abs(-ex * Math.sin(ang) + ey * Math.cos(ang));
                if (perp <= 20) {
                  bestDist = proj;
                  struckEnemy = en;
                  endX = s.px + Math.cos(ang) * proj;
                  endY = s.py + Math.sin(ang) * proj;
                }
              }
            }

            if (struckEnemy) {
              const dmg = Math.round(curWeapon.damage * curDmgMul);
              struckEnemy.hp = Math.max(0, struckEnemy.hp - dmg);
              struckEnemy.hitUntil = now + 180;
              playHitmarker();
              notifyHit?.();
              s.sparks.push({ x: struckEnemy.x, y: struckEnemy.y, color: "#F59E0B", life: 0.22 });
              if (struckEnemy.hp <= 0) {
                struckEnemy.alive = false;
                s.kills += 1;
                s.reserve += 15;
              }
            }

            s.tracers.push({
              x1: s.px + Math.cos(ang) * 24,
              y1: s.py + Math.sin(ang) * 24,
              x2: endX,
              y2: endY,
              color: "#FBBF24",
              life: 0.08,
            });
          } else if (s.reserve > 0) {
            s.reloadingUntil = now + 1000;
            playReload();
            setTimeout(() => {
              const take = Math.min(curWeapon.magSize, s.reserve);
              s.mag += take;
              s.reserve -= take;
            }, 950);
          }
        }

        // Enemy AI patrol & combat
        const aggroDist = curMode === "training-ground" ? 210 : 420;
        for (const en of s.enemies) {
          if (!en.alive) continue;
          const dP = Math.hypot(s.px - en.x, s.py - en.y);
          const hasLos = dP < aggroDist && !obstacles.some((ob) => segmentIntersectsRect(en.x, en.y, s.px, s.py, ob));

          if (hasLos) {
            en.angle = Math.atan2(s.py - en.y, s.px - en.x);
            if (dP > 170) {
              const eSpd = curMode === "training-ground" ? 70 : 120;
              en.x += Math.cos(en.angle) * eSpd * dt;
              en.y += Math.sin(en.angle) * eSpd * dt;
              en.stride += 9 * dt;
            }
            if (now > en.nextFireAt) {
              en.nextFireAt = now + (curMode === "training-ground" ? 2400 : 1400) + Math.random() * 800;
              const hitChance = curMode === "training-ground" ? 0.25 : 0.48;
              if (Math.random() < hitChance) {
                let dmg = curMode === "training-ground" ? 4 : 9;
                if (s.shield > 0) {
                  const abs = Math.min(s.shield, Math.ceil(dmg * 0.65));
                  s.shield -= abs;
                  dmg -= abs;
                }
                s.hp = Math.max(0, s.hp - dmg);
                if (s.hp <= 0 && !s.ended) {
                  s.ended = true;
                  endMatch({ won: false, reason: `Eliminated by ${en.name}`, kills: s.kills, hp: 0 });
                }
              }
              s.tracers.push({ x1: en.x, y1: en.y, x2: s.px, y2: s.py, color: "#EF4444", life: 0.08 });
            }
          } else {
            const tx = en.toB ? en.bx : en.ax;
            const ty = en.toB ? en.by : en.ay;
            const d = Math.hypot(tx - en.x, ty - en.y);
            if (d < 10) en.toB = !en.toB;
            else {
              en.angle = Math.atan2(ty - en.y, tx - en.x);
              en.x += Math.cos(en.angle) * 85 * dt;
              en.y += Math.sin(en.angle) * 85 * dt;
              en.stride += 7 * dt;
            }
          }

          for (const ob of obstacles) {
            const res = resolveCircleRect(en.x, en.y, 17, ob);
            en.x = res.x;
            en.y = res.y;
          }
        }

        // Battle Royale zone shrink
        if (curMode === "battle-royale") {
          s.zoneRadius = Math.max(220, s.zoneRadius - 12 * dt);
          if (Math.hypot(s.px - 1100, s.py - 800) > s.zoneRadius && now > s.nextZoneTick) {
            s.nextZoneTick = now + 1000;
            s.hp = Math.max(0, s.hp - 5);
            if (s.hp <= 0 && !s.ended) {
              s.ended = true;
              endMatch({ won: false, reason: "Eliminated by containment perimeter", kills: s.kills, hp: 0 });
            }
          }
        }

        // Sync multiplayer state
        if (mpRoom?.code && now - s.netTimer > 100) {
          s.netTimer = now;
          getSocket().emit("player:state", {
            code: mpRoom.code,
            pos: { x: s.px, y: s.py, z: 0 },
            rotY: s.aimAngle,
            animState: mx || my ? "run" : "idle",
          });
        }
      }

      // Smooth camera tracking with slight mouse look-ahead
      const lookLead = aiming ? 95 : 42;
      const targetCamX = s.px + Math.cos(s.aimAngle) * lookLead;
      const targetCamY = s.py + Math.sin(s.aimAngle) * lookLead;
      s.camX += (targetCamX - s.camX) * Math.min(1, dt * 8);
      s.camY += (targetCamY - s.camY) * Math.min(1, dt * 8);

      // Update & expire FX
      for (let i = s.tracers.length - 1; i >= 0; i--) {
        s.tracers[i].life -= dt;
        if (s.tracers[i].life <= 0) s.tracers.splice(i, 1);
      }
      for (let i = s.sparks.length - 1; i >= 0; i--) {
        s.sparks[i].life -= dt;
        if (s.sparks[i].life <= 0) s.sparks.splice(i, 1);
      }

      // --- RENDER 2D TACTICAL WORLD ---
      ctx.fillStyle = "#2E3B28";
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.save();
      ctx.translate(viewW / 2 - s.camX, viewH / 2 - s.camY);

      // Subtle grass grid texture
      ctx.strokeStyle = "rgba(255,255,255,0.03)";
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= MAP_WIDTH; gx += 100) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, MAP_HEIGHT);
        ctx.stroke();
      }
      for (let gy = 0; gy <= MAP_HEIGHT; gy += 100) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(MAP_WIDTH, gy);
        ctx.stroke();
      }

      // Paved asphalt road cross & bridge deck
      ctx.fillStyle = "#292E36";
      ctx.fillRect(1025, 160, 150, 1340);
      ctx.fillRect(460, 740, 1180, 120);

      // Creek Bridge
      ctx.fillStyle = "#48515D";
      ctx.fillRect(1010, 1226, 180, 88);

      // Helipad Extraction Zone
      ctx.fillStyle = "#2D333C";
      ctx.beginPath();
      ctx.arc(1100, 1420, 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#D99B26";
      ctx.lineWidth = 3;
      ctx.stroke();

      // Solid Map Obstacles (brick walls, containers, creek water, bunker door)
      for (const ob of obstacles) {
        ctx.fillStyle = ob.color;
        ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
        ctx.strokeStyle = ob.border || "#11151B";
        ctx.lineWidth = 2;
        ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
        if (ob.label) {
          ctx.fillStyle = "rgba(255,255,255,0.55)";
          ctx.font = "bold 11px Chakra Petch, sans-serif";
          ctx.fillText(ob.label, ob.x + 8, ob.y + 18);
        }
      }

      // Interactive Task Stations
      for (const t of WORLD_TASKS_2D) {
        const unlocked = propsRef.current.unlockedTaskIds.includes(t.id);
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.fillStyle = unlocked ? "rgba(74, 222, 128, 0.16)" : "rgba(217, 155, 38, 0.16)";
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = unlocked ? "#3F4A3C" : "#181E27";
        ctx.strokeStyle = unlocked ? "#4ADE80" : t.color;
        ctx.lineWidth = 2.5;
        ctx.fillRect(-14, -14, 28, 28);
        ctx.strokeRect(-14, -14, 28, 28);
        ctx.fillStyle = "#F8FAFC";
        ctx.font = "10px Share Tech Mono, monospace";
        ctx.textAlign = "center";
        ctx.fillText(t.label, 0, -20);
        ctx.restore();
      }

      // Pine Trees
      for (const [tx, ty] of MAP_TREES_2D) {
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.beginPath();
        ctx.arc(tx + 6, ty + 8, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#2A4229";
        ctx.beginPath();
        ctx.arc(tx, ty, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#355434";
        ctx.beginPath();
        ctx.arc(tx - 4, ty - 4, 18, 0, Math.PI * 2);
        ctx.fill();
      }

      // Remote Multiplayer Players
      for (const rp of remPlayers) {
        drawTopDownOperator(ctx, rp.pos?.x || 1000, rp.pos?.y || 1000, rp.rotY || 0, {
          isPlayer: false,
          outfitHex: "#38BDF8",
          accentHex: "#D99B26",
          isFemale: rp.archetype === "female-sentinel",
          stride: 0,
        });
      }

      // Enemy Squad AI Soldiers
      for (const en of s.enemies) {
        drawTopDownOperator(ctx, en.x, en.y, en.angle, {
          isPlayer: false,
          isHostile: true,
          accentHex: "#EF4444",
          stride: en.stride,
          isDead: !en.alive,
        });
        if (en.alive) {
          ctx.fillStyle = "#0D1014";
          ctx.fillRect(en.x - 16, en.y - 26, 32, 4);
          ctx.fillStyle = "#EF4444";
          ctx.fillRect(en.x - 16, en.y - 26, (32 * en.hp) / en.maxHp, 4);
        }
      }

      // Aim Laser Guide
      if (!curPaused && !s.ended) {
        ctx.strokeStyle = aiming ? "rgba(239,68,68,0.45)" : "rgba(217,155,38,0.22)";
        ctx.lineWidth = aiming ? 1.8 : 1;
        ctx.beginPath();
        ctx.moveTo(s.px + Math.cos(s.aimAngle) * 26, s.py + Math.sin(s.aimAngle) * 26);
        ctx.lineTo(s.px + Math.cos(s.aimAngle) * 220, s.py + Math.sin(s.aimAngle) * 220);
        ctx.stroke();
      }

      // Player Operator
      drawTopDownOperator(ctx, s.px, s.py, s.aimAngle, {
        isPlayer: true,
        outfitHex: curOutfit.primaryHex,
        accentHex: curOutfit.accentHex,
        skinTone: curLoadout.skinTone,
        isFemale: curLoadout.characterArchetype === "female-sentinel",
        isCrouch: Boolean(keys[curSet.keybindings?.crouch || "KeyC"]),
        stride: s.stride,
      });

      // Tracers & Impact Sparks
      for (const tr of s.tracers) {
        ctx.strokeStyle = tr.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(tr.x1, tr.y1);
        ctx.lineTo(tr.x2, tr.y2);
        ctx.stroke();
      }
      for (const sp of s.sparks) {
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shrinking Containment Zone Ring
      if (curMode === "battle-royale") {
        ctx.strokeStyle = "#38BDF8";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(1100, 800, s.zoneRadius, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();

      // Push HUD Snapshot (~10 Hz)
      if (now - s.hudTimer > 100) {
        s.hudTimer = now;
        pushHud({
          hp: s.hp,
          maxHp: s.maxHp,
          shield: s.shield,
          maxShield: s.maxShield,
          mag: s.mag,
          reserve: s.reserve,
          reloading: now < s.reloadingUntil,
          kills: s.kills,
          aliveCount: s.enemies.filter((e) => e.alive).length + 1,
          playerPos: { x: s.px, y: s.py },
          headingRad: -s.aimAngle - Math.PI / 2,
          nearestTask: findNearestTask(s.px, s.py),
          enemies: s.enemies.map((e) => ({ id: e.id, x: e.x, y: e.y, alive: e.alive })),
          zoneRadius: Math.round(s.zoneRadius),
          measuredFps: s.measuredFps,
        });
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      canvas.removeEventListener("contextmenu", onContext);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="block h-full w-full cursor-crosshair"
      aria-label="AI Arena 2D Tactical Battlefield"
    />
  );
}
