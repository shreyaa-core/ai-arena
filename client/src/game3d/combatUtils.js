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
    cooldownMs: 380,
    animMs: 360,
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
    animMs: 440,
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
