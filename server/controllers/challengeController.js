import { z } from "zod";
import { issueTaskChallenge, submitTaskChallenge, verifyAndConsumeUnlock } from "../services/ai/challengeEngine.js";

const requestChallengeSchema = z.object({
  taskType: z
    .enum([
      "unlock_supply_crate",
      "obtain_equipment",
      "enter_restricted_building",
      "access_mission_terminal",
      "repair_equipment",
      "unlock_vehicle",
      "rescue_teammate",
      "upgrade_equipment",
      "access_intel",
      "complete_objective",
      "unlock_extraction",
    ])
    .default("unlock_supply_crate"),
  taskTargetId: z.string().min(1).max(80).default("default"),
  matchId: z.string().uuid().nullable().optional(),
  mode: z
    .enum(["solo-survival", "training-ground", "battle-royale", "squad", "ranked", "mission"])
    .default("solo-survival"),
  difficulty: z.enum(["Beginner", "Intermediate", "Advanced", "Expert", "Master"]).optional(),
  combatContext: z.string().max(400).optional(),
  preferAi: z.boolean().optional(),
});

const submitChallengeSchema = z.object({
  instanceId: z.string().min(8).max(80),
  answer: z.union([z.string().max(4000), z.array(z.string().max(40))]),
  timeSpentMs: z.number().int().min(0).max(600000).default(10000),
  hintsUsed: z.number().int().min(0).max(10).default(0),
});

const consumeUnlockSchema = z.object({
  unlockToken: z.string().min(10).max(128),
  taskType: z.string().min(1).max(48),
  taskTargetId: z.string().max(80).optional(),
});

function actorKey(req) {
  return req.user?.id || req.ip || "anon";
}

export async function requestTaskChallenge(req, res) {
  const parsed = requestChallengeSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid task challenge request", details: parsed.error.flatten() });
  }
  const challenge = await issueTaskChallenge({
    userId: req.user?.id || null,
    actorKey: actorKey(req),
    ...parsed.data,
  });
  return res.json({ challenge });
}

export async function submitTaskChallengeAnswer(req, res) {
  const parsed = submitChallengeSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid challenge submission payload" });
  }
  const result = await submitTaskChallenge({
    userId: req.user?.id || null,
    actorKey: actorKey(req),
    ...parsed.data,
  });
  if (!result.ok) {
    return res.status(result.status || 400).json({ error: result.error });
  }
  return res.json(result);
}

export async function consumeTaskUnlock(req, res) {
  const parsed = consumeUnlockSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid unlock payload" });
  }
  const result = await verifyAndConsumeUnlock({
    userId: req.user?.id || null,
    actorKey: actorKey(req),
    ...parsed.data,
  });
  if (!result.ok) {
    return res.status(result.status || 403).json({ error: result.error });
  }
  return res.json(result);
}
