/**
 * Close-quarters melee combat definitions & cone hit-evaluation helpers
 * shared cleanly by ArenaWorld3D simulation and unit tests.
 */

export const MELEE_MOVES = {
  punch: {
    keyCode: "KeyP",
    label: "Punch",
    damage: 40,
    range: 3.3,
    pointBlankRadius: 1.65,
    cosCone: -0.05,
    cooldownMs: 420,
    animMs: 520,
    knockback: 2.0,
    lungeSpeed: 3.4,
    staggerSec: 0.55,
    tracerColor: "#F97316",
  },
  kick: {
    keyCode: "KeyK",
    label: "Kick",
    damage: 60,
    range: 3.8,
    pointBlankRadius: 1.85,
    cosCone: -0.15,
    cooldownMs: 560,
    animMs: 620,
    knockback: 4.2,
    lungeSpeed: 4.2,
    staggerSec: 1.1,
    tracerColor: "#38BDF8",
  },
};

/**
 * Finds the closest alive enemy within close grapple radius or forward melee strike arc
 * and computes damage & clamped knockback destination.
 */
export function evaluateMeleeStrike({
  playerPos,
  forwardX,
  forwardZ,
  enemies,
  moveKind,
  damageMultiplier = 1,
}) {
  const cfg = MELEE_MOVES[moveKind];
  if (!cfg) return null;

  let bestEnemy = null;
  let bestDist = cfg.range;

  for (const en of enemies) {
    if (!en.alive) continue;
    const dx = en.x - playerPos.x;
    const dz = en.z - playerPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > cfg.range) continue;

    // Close-quarters point-blank strikes connect even when enemy sidesteps beside player
    const dot = dist > 0.001 ? (dx / dist) * forwardX + (dz / dist) * forwardZ : 1;
    if ((dist <= cfg.pointBlankRadius || dot >= cfg.cosCone) && dist < bestDist) {
      bestDist = dist;
      bestEnemy = en;
    }
  }

  if (!bestEnemy) return null;

  const pushDirX = bestDist > 0.05 ? (bestEnemy.x - playerPos.x) / bestDist : forwardX;
  const pushDirZ = bestDist > 0.05 ? (bestEnemy.z - playerPos.z) / bestDist : forwardZ;

  return {
    enemy: bestEnemy,
    damage: Math.round(cfg.damage * damageMultiplier),
    nextX: Math.max(-78, Math.min(78, bestEnemy.x + pushDirX * cfg.knockback)),
    nextZ: Math.max(-78, Math.min(78, bestEnemy.z + pushDirZ * cfg.knockback)),
    staggerSec: cfg.staggerSec,
    tracerColor: cfg.tracerColor,
  };
}

/**
 * Evaluates a firearm shot (supporting single rounds and multi-pellet shotguns)
 * against alive enemies along camera-aligned yaw/pitch vectors.
 */
export function evaluateWeaponShot({
  weapon,
  origin,
  yaw,
  pitch,
  enemies,
  damageMultiplier = 1,
}) {
  const pellets = Math.max(1, weapon?.pellets || 1);
  const spread = weapon?.spread || 0.02;
  const range = weapon?.range || 60;
  const tracers = [];
  const hitsById = new Map();

  for (let pIdx = 0; pIdx < pellets; pIdx += 1) {
    let dx = -Math.sin(yaw) + (Math.random() - 0.5) * spread;
    let dy = -pitch * 0.72 + (Math.random() - 0.5) * spread;
    let dz = -Math.cos(yaw) + (Math.random() - 0.5) * spread;
    const invLen = 1 / Math.max(1e-5, Math.hypot(dx, dy, dz));
    dx *= invLen;
    dy *= invLen;
    dz *= invLen;

    let endX = origin.x + dx * range;
    let endY = origin.y + dy * range;
    let endZ = origin.z + dz * range;
    let minHitDist = range;
    let struckEnemy = null;

    for (const en of enemies) {
      if (!en.alive) continue;
      const toX = en.x - origin.x;
      const toY = en.y + 1.05 - origin.y;
      const toZ = en.z - origin.z;
      const proj = toX * dx + toY * dy + toZ * dz;
      if (proj > 0 && proj < minHitDist) {
        const lenSq = toX * toX + toY * toY + toZ * toZ;
        const perpSq = lenSq - proj * proj;
        if (perpSq <= 0.72 * 0.72) {
          minHitDist = proj;
          struckEnemy = en;
          endX = origin.x + dx * proj;
          endY = origin.y + dy * proj;
          endZ = origin.z + dz * proj;
        }
      }
    }

    tracers.push({ start: [origin.x, origin.y, origin.z], end: [endX, endY, endZ] });
    if (struckEnemy) {
      const dmg = Math.round((weapon?.damage || 20) * damageMultiplier);
      const prev = hitsById.get(struckEnemy.id) || { enemy: struckEnemy, totalDamage: 0 };
      prev.totalDamage += dmg;
      hitsById.set(struckEnemy.id, prev);
    }
  }

  return { tracers, hits: Array.from(hitsById.values()) };
}
