/**
 * AI Efficiency Index (AEI) Weighted Scoring Engine (0 - 100)
 * Initial scoring weights per specification:
 *   - Answer accuracy:            35%
 *   - Prompt and response quality: 25%
 *   - AI tool selection:          15%
 *   - Resource & token efficiency: 10%
 *   - Response time:              10%
 *   - Responsible AI usage:        5%
 * Dynamically normalizes weights over applicable criteria for each challenge format.
 */

const WEIGHTS = {
  accuracy: 0.35,
  quality: 0.25,
  tool: 0.15,
  tokenEfficiency: 0.10,
  responseTime: 0.10,
  responsibleAi: 0.05,
};

export const DIFFICULTY_TIERS = ["Beginner", "Intermediate", "Advanced", "Expert", "Master"];

export function computeResponseTimeScore(timeSpentMs, timeLimitSec = 60) {
  const limitMs = Math.max(15000, timeLimitSec * 1000);
  const ratio = Math.max(0, timeSpentMs) / limitMs;
  if (ratio <= 0.45) return 100;
  if (ratio <= 0.75) return Math.round(90 - (ratio - 0.45) * 60);
  if (ratio <= 1.0) return Math.round(72 - (ratio - 0.75) * 90);
  return 35;
}

export function computeAdaptiveDifficulty(history = []) {
  if (!Array.isArray(history) || history.length === 0) return "Beginner";
  const recent = history.slice(0, 6);
  const avg = recent.reduce((acc, row) => acc + Number(row.overall_aei ?? row.overallAei ?? 50), 0) / recent.length;
  if (avg >= 88 && recent.length >= 4) return "Master";
  if (avg >= 78 && recent.length >= 3) return "Expert";
  if (avg >= 66) return "Advanced";
  if (avg >= 52) return "Intermediate";
  return "Beginner";
}

export function aeiBandFromScore(aei) {
  if (aei >= 90) return "Master AI Tactician";
  if (aei >= 78) return "Expert Operator";
  if (aei >= 64) return "Field Strategist";
  if (aei >= 48) return "Combat Analyst";
  return "Recruit";
}

export function computeAeiScore({
  accuracy = null,
  quality = null,
  tool = null,
  tokenEfficiency = null,
  responseTime = null,
  responsibleAi = null,
  hintsUsed = 0,
  attemptsUsed = 1,
}) {
  const metrics = { accuracy, quality, tool, tokenEfficiency, responseTime, responsibleAi };
  let activeWeightSum = 0;
  let weightedSum = 0;

  for (const [key, w] of Object.entries(WEIGHTS)) {
    const val = metrics[key];
    if (typeof val === "number" && !Number.isNaN(val)) {
      const clamped = Math.max(0, Math.min(100, val));
      weightedSum += clamped * w;
      activeWeightSum += w;
    }
  }

  let overall = activeWeightSum > 0 ? weightedSum / activeWeightSum : 0;
  // Gentle fairness adjustment for excessive hints or retries without punishing zero-hint solves
  const hintPenalty = Math.min(12, Math.max(0, hintsUsed) * 4);
  const retryPenalty = Math.min(12, Math.max(0, attemptsUsed - 1) * 5);
  overall = Math.round(Math.max(0, Math.min(100, overall - hintPenalty - retryPenalty)));

  return {
    overallAei: overall,
    band: aeiBandFromScore(overall),
    breakdown: {
      accuracy: metrics.accuracy,
      quality: metrics.quality,
      tool: metrics.tool,
      tokenEfficiency: metrics.tokenEfficiency,
      responseTime: metrics.responseTime,
      responsibleAi: metrics.responsibleAi,
    },
  };
}
