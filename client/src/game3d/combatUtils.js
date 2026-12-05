/**
 * Close-quarters melee combat definitions & cone hit-evaluation helpers
 * shared cleanly by ArenaWorld3D simulation and unit tests.
 */

export const MELEE_MOVES = {
  punch: {
    keyCode: "KeyP",
    label: "Punch",
    damage: 32,
    range: 2.75,
    cosCone: 0.35,
    cooldownMs: 420,
    animMs: 340,
    knockback: 1.6,
    lungeSpeed: 2.8,
    staggerSec: 0.45,
    tracerColor: "#F97316",
  },
  kick: {
    keyCode: "KeyK",
    label: "Kick",
    damage: 48,
    range: 3.25,
    cosCone: 0.25,
    cooldownMs: 650,
    animMs: 440,
    knockback: 3.4,
    lungeSpeed: 3.6,
    staggerSec: 0.95,
    tracerColor: "#38BDF8",
  },
};

/**
 * Finds the closest alive enemy within forward melee strike arc and computes
 * damage & clamped knockback destination.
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

    // Point-blank strikes within 0.95m connect even at tight side angles
    const dot = dist > 0.001 ? (dx / dist) * forwardX + (dz / dist) * forwardZ : 1;
    if ((dist < 0.95 || dot >= cfg.cosCone) && dist < bestDist) {
      bestDist = dist;
      bestEnemy = en;
    }
  }

  if (!bestEnemy) return null;

  const pushDirX = bestDist > 0.001 ? (bestEnemy.x - playerPos.x) / bestDist : forwardX;
  const pushDirZ = bestDist > 0.001 ? (bestEnemy.z - playerPos.z) / bestDist : forwardZ;

  return {
    enemy: bestEnemy,
    damage: Math.round(cfg.damage * damageMultiplier),
    nextX: Math.max(-78, Math.min(78, bestEnemy.x + pushDirX * cfg.knockback)),
    nextZ: Math.max(-78, Math.min(78, bestEnemy.z + pushDirZ * cfg.knockback)),
    staggerSec: cfg.staggerSec,
    tracerColor: cfg.tracerColor,
  };
}
