import crypto from "node:crypto";
import { isDbConfigured, query, withTransaction } from "../../config/db.js";
import { computeAeiScore, computeAdaptiveDifficulty, computeResponseTimeScore, DIFFICULTY_TIERS } from "./aeiScorer.js";
import { executeChat, sanitizeForPrompt } from "./aiGateway.js";
import { CURATED_CHALLENGE_BANK, sanitizeChallengeForClient } from "./challengeBank.js";

const memInstances = new Map();
const memUnlocks = new Map();
const memAeiHistory = new Map();

function extractJsonObject(raw) {
  const cleaned = String(raw || "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const s = cleaned.indexOf("{");
  const e = cleaned.lastIndexOf("}");
  if (s === -1 || e === -1 || e <= s) return null;
  try {
    return JSON.parse(cleaned.slice(s, e + 1));
  } catch {
    return null;
  }
}

async function getAdaptiveTierForActor({ userId, actorKey, requestedMode, requestedDifficulty }) {
  if (requestedMode === "ranked") return "Intermediate";
  if (requestedDifficulty && DIFFICULTY_TIERS.includes(requestedDifficulty)) return requestedDifficulty;

  if (userId && isDbConfigured()) {
    try {
      const { rows } = await query(
        `SELECT overall_aei FROM aei_scores WHERE user_id = $1 ORDER BY created_at DESC LIMIT 6`,
        [userId],
      );
      return computeAdaptiveDifficulty(rows);
    } catch {
      // Fallback cleanly
    }
  }
  return computeAdaptiveDifficulty(memAeiHistory.get(actorKey) || []);
}

async function selectFromBank({ taskType, difficulty }) {
  if (isDbConfigured()) {
    try {
      const { rows } = await query(
        `SELECT * FROM ai_challenge_bank
          WHERE is_active = TRUE
            AND (task_type = $1 OR $1 = 'any')
          ORDER BY (difficulty = $2) DESC, RANDOM()
          LIMIT 1`,
        [taskType, difficulty],
      );
      if (rows[0]) {
        const r = rows[0];
        return {
          id: r.id,
          category: r.category,
          format: r.format,
          difficulty: r.difficulty,
          taskType: r.task_type,
          title: r.title,
          question: r.question,
          contextText: r.context_text,
          options: Array.isArray(r.options_json) ? r.options_json : [],
          correctAnswer: r.correct_answer,
          rubric: r.rubric_json || {},
          explanation: r.explanation,
          hint: r.hint || "",
          timeLimitSec: r.time_limit_sec,
          rewardXp: r.reward_xp,
          rewardCredits: r.reward_credits,
          source: "pg-validated-bank",
        };
      }
    } catch {
      // Fall back to curated server bank
    }
  }

  const exact = CURATED_CHALLENGE_BANK.filter(
    (c) => c.taskType === taskType && c.difficulty === difficulty,
  );
  const byTask = CURATED_CHALLENGE_BANK.filter((c) => c.taskType === taskType);
  const pool = exact.length > 0 ? exact : byTask.length > 0 ? byTask : CURATED_CHALLENGE_BANK;
  return { ...pool[Math.floor(Math.random() * pool.length)], source: "server-curated-bank" };
}

async function tryGenerateLiveChallenge({ actorKey, userId, taskType, difficulty, combatContext, fetchImpl = fetch }) {
  const sys = `You design tactical AI efficiency challenges for a realistic 3D military survival game.
Output STRICT JSON ONLY matching:
{
  "title": "short tactical terminal title",
  "category": "one of: Prompt Engineering, AI Tool Selection, Hallucination Detection, Data Privacy & Security, Token Efficiency, Context Management, Output Evaluation",
  "format": "mcq",
  "question": "concrete real-world AI tactical dilemma with specific constraints or numbers",
  "contextText": "1 concise tactical context line",
  "options": ["opt A", "opt B", "opt C", "opt D"],
  "correctIndex": 0,
  "explanation": "1 concise engineering reason why correct",
  "hint": "short subtle nudge without giving away the letter"
}`;

  const usr = `Task=${taskType}. Difficulty=${difficulty}. Context=${sanitizeForPrompt(combatContext || "3D outpost combat zone")}. Vary correctIndex between 0..3.`;
  const res = await executeChat({
    actorKey,
    userId,
    messages: [
      { role: "system", content: sys },
      { role: "user", content: usr },
    ],
    temperature: 0.75,
    maxTokens: 380,
    fetchImpl,
  });

  if (!res.ok) return null;
  const p = extractJsonObject(res.content);
  if (
    !p ||
    typeof p.question !== "string" ||
    !Array.isArray(p.options) ||
    p.options.length !== 4 ||
    typeof p.correctIndex !== "number" ||
    p.correctIndex < 0 ||
    p.correctIndex > 3
  ) {
    return null;
  }

  return {
    id: null,
    category: String(p.category || "Prompt Engineering").slice(0, 48),
    format: "mcq",
    difficulty,
    taskType,
    title: String(p.title || "Tactical AI Clearance").slice(0, 140),
    question: p.question.trim(),
    contextText: String(p.contextText || "").trim(),
    options: p.options.map((o) => String(o).trim()),
    correctAnswer: String(Math.trunc(p.correctIndex)),
    rubric: { applicable: ["accuracy", "quality", "tool", "tokenEfficiency", "responseTime"] },
    explanation: String(p.explanation || "Efficient prompting balances accuracy, cost, and speed.").trim(),
    hint: String(p.hint || "Prioritize precision, determinism, and minimal wasted tokens.").trim(),
    timeLimitSec: 60,
    rewardXp: 55,
    rewardCredits: 40,
    source: "live-ai-validated",
  };
}

export async function issueTaskChallenge({
  userId = null,
  actorKey = "anon",
  matchId = null,
  taskType = "unlock_supply_crate",
  taskTargetId = "crate-1",
  mode = "solo-survival",
  requestedDifficulty = null,
  combatContext = "",
  preferAi = false,
  fetchImpl = fetch,
}) {
  const difficulty = await getAdaptiveTierForActor({
    userId,
    actorKey,
    requestedMode: mode,
    requestedDifficulty,
  });

  let selected = null;
  if (preferAi || ["Advanced", "Expert", "Master"].includes(difficulty)) {
    selected = await tryGenerateLiveChallenge({
      actorKey,
      userId,
      taskType,
      difficulty,
      combatContext,
      fetchImpl,
    });
  }
  if (!selected) {
    selected = await selectFromBank({ taskType, difficulty });
  }

  const instanceId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + (selected.timeLimitSec + 120) * 1000).toISOString();
  const publicPayload = sanitizeChallengeForClient(selected, instanceId, expiresAt);
  const secretPayload = {
    correctAnswer: selected.correctAnswer,
    rubric: selected.rubric || {},
    explanation: selected.explanation,
    rewardXp: selected.rewardXp,
    rewardCredits: selected.rewardCredits,
  };

  if (isDbConfigured()) {
    try {
      await query(
        `INSERT INTO ai_challenge_instances
           (id, user_id, match_id, bank_id, task_type, task_target_id, difficulty, format, category, question_payload_json, secret_answer_json, status, expires_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,'pending',$12)`,
        [
          instanceId,
          userId,
          matchId,
          selected.id || null,
          taskType,
          taskTargetId,
          selected.difficulty,
          selected.format,
          selected.category,
          JSON.stringify(publicPayload),
          JSON.stringify(secretPayload),
          expiresAt,
        ],
      );
    } catch {
      memInstances.set(instanceId, {
        id: instanceId,
        userId,
        matchId,
        taskType,
        taskTargetId,
        difficulty: selected.difficulty,
        format: selected.format,
        category: selected.category,
        publicPayload,
        secretPayload,
        status: "pending",
        attemptsUsed: 0,
        expiresAt,
      });
    }
  } else {
    memInstances.set(instanceId, {
      id: instanceId,
      userId,
      matchId,
      taskType,
      taskTargetId,
      difficulty: selected.difficulty,
      format: selected.format,
      category: selected.category,
      publicPayload,
      secretPayload,
      status: "pending",
      attemptsUsed: 0,
      expiresAt,
    });
  }

  return publicPayload;
}

async function evaluateOpenEnded({ actorKey, userId, question, contextText, answerText, rubric, fetchImpl = fetch }) {
  const cleanText = String(answerText || "").trim();
  const lower = cleanText.toLowerCase();
  const groups = Array.isArray(rubric?.requiredGroups) ? rubric.requiredGroups : [];
  let matchedGroups = 0;
  for (const grp of groups) {
    if (grp.some((kw) => lower.includes(kw.toLowerCase()))) matchedGroups++;
  }
  const minLen = Number(rubric?.minLength || 35);
  const lengthOk = cleanText.length >= minLen;
  const detAccuracy = groups.length > 0 ? Math.round((matchedGroups / groups.length) * 100) : lengthOk ? 75 : 30;
  const detQuality = Math.min(100, Math.round(detAccuracy * 0.8 + (lengthOk ? 20 : 0)));

  // Use live AI evaluation when available for deeper feedback
  const evalPrompt = `Evaluate player response strictly on JSON: {"accuracy":0-100,"quality":0-100,"tokenEfficiency":0-100,"responsibleAi":0-100,"feedback":"1 sentence"}.
Challenge: ${question}
Context: ${contextText}
Player Answer: ${sanitizeForPrompt(cleanText)}`;

  const live = await executeChat({
    actorKey,
    userId,
    messages: [
      { role: "system", content: "You are a strict AI Competency Evaluator. Return STRICT JSON ONLY." },
      { role: "user", content: evalPrompt },
    ],
    temperature: 0.15,
    maxTokens: 200,
    fetchImpl,
  });

  if (live.ok) {
    const parsed = extractJsonObject(live.content);
    if (parsed && typeof parsed.accuracy === "number") {
      return {
        accuracy: Math.max(0, Math.min(100, Math.round((parsed.accuracy + detAccuracy) / 2))),
        quality: Math.max(0, Math.min(100, Math.round(parsed.quality ?? detQuality))),
        tokenEfficiency: Math.max(0, Math.min(100, Math.round(parsed.tokenEfficiency ?? 78))),
        responsibleAi: Math.max(0, Math.min(100, Math.round(parsed.responsibleAi ?? 85))),
        feedback: String(parsed.feedback || "").trim(),
      };
    }
  }

  return {
    accuracy: detAccuracy,
    quality: detQuality,
    tokenEfficiency: cleanText.length < 450 ? 88 : 68,
    responsibleAi: /never invent|unverified|redact|pii|only provided|unknown|schema/i.test(lower) ? 95 : 70,
    feedback: matchedGroups === groups.length
      ? "Strong constraint framing, clear output format, and hallucination protection."
      : "Ensure your prompt specifies role, strict output format, length limit, and an anti-fabrication rule.",
  };
}

export async function submitTaskChallenge({
  instanceId,
  userId = null,
  actorKey = "anon",
  answer,
  timeSpentMs = 12000,
  hintsUsed = 0,
  fetchImpl = fetch,
}) {
  let inst = null;
  let fromDb = false;

  if (isDbConfigured()) {
    try {
      const { rows } = await query(`SELECT * FROM ai_challenge_instances WHERE id = $1 LIMIT 1`, [instanceId]);
      if (rows[0]) {
        fromDb = true;
        inst = {
          id: rows[0].id,
          userId: rows[0].user_id,
          matchId: rows[0].match_id,
          taskType: rows[0].task_type,
          taskTargetId: rows[0].task_target_id,
          difficulty: rows[0].difficulty,
          format: rows[0].format,
          category: rows[0].category,
          publicPayload: rows[0].question_payload_json,
          secretPayload: rows[0].secret_answer_json,
          status: rows[0].status,
          attemptsUsed: rows[0].attempts_used,
          expiresAt: rows[0].expires_at,
        };
      }
    } catch {
      inst = memInstances.get(instanceId) || null;
    }
  }
  if (!inst) inst = memInstances.get(instanceId) || null;

  if (!inst) {
    return { ok: false, status: 404, error: "Challenge instance not found or expired." };
  }
  if (inst.userId && userId && inst.userId !== userId) {
    return { ok: false, status: 403, error: "Forbidden challenge instance owner." };
  }
  if (inst.status === "passed") {
    return { ok: false, status: 409, error: "Challenge already completed; duplicate reward blocked." };
  }
  if (new Date(inst.expiresAt).getTime() < Date.now()) {
    return { ok: false, status: 410, error: "Challenge expired; request a new clearance challenge." };
  }

  const attemptsUsed = inst.attemptsUsed + 1;
  const { correctAnswer, rubric, explanation, rewardXp, rewardCredits } = inst.secretPayload;
  const responseTimeScore = computeResponseTimeScore(timeSpentMs, inst.publicPayload.timeLimitSec);

  let passed = false;
  let metrics = {
    accuracy: 0,
    quality: null,
    tool: null,
    tokenEfficiency: null,
    responseTime: responseTimeScore,
    responsibleAi: null,
  };
  let feedback = explanation;

  if (inst.format === "prompt-rewrite" || inst.format === "short-answer") {
    const evalOut = await evaluateOpenEnded({
      actorKey,
      userId,
      question: inst.publicPayload.question,
      contextText: inst.publicPayload.context,
      answerText: answer,
      rubric,
      fetchImpl,
    });
    metrics.accuracy = evalOut.accuracy;
    metrics.quality = evalOut.quality;
    metrics.tokenEfficiency = evalOut.tokenEfficiency;
    metrics.responsibleAi = evalOut.responsibleAi;
    passed = evalOut.accuracy >= 65 && evalOut.quality >= 60;
    if (evalOut.feedback) feedback = evalOut.feedback;
  } else {
    const submitted = Array.isArray(answer) ? answer.join(",") : String(answer ?? "").trim();
    passed = submitted === String(correctAnswer).trim();
    metrics.accuracy = passed ? 100 : 0;
    if ((rubric?.applicable || []).includes("tool")) metrics.tool = passed ? 100 : 25;
    if ((rubric?.applicable || []).includes("quality")) metrics.quality = passed ? 92 : 30;
    if ((rubric?.applicable || []).includes("tokenEfficiency")) metrics.tokenEfficiency = passed ? 92 : 35;
    if ((rubric?.applicable || []).includes("responsibleAi")) metrics.responsibleAi = passed ? 95 : 25;
  }

  const aei = computeAeiScore({
    ...metrics,
    hintsUsed,
    attemptsUsed,
  });

  const nextStatus = passed ? "passed" : "pending";
  inst.attemptsUsed = attemptsUsed;
  inst.status = nextStatus;

  const unlockToken = passed ? crypto.randomBytes(24).toString("hex") : null;
  const unlockExpiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  // Scale rewards modestly by difficulty tier; prevent duplicate farming
  const earnedXp = passed ? Math.max(15, Math.round(rewardXp * (attemptsUsed === 1 ? 1 : 0.65))) : 0;
  const earnedCredits = passed ? Math.max(10, Math.round(rewardCredits * (attemptsUsed === 1 ? 1 : 0.65))) : 0;

  if (fromDb && isDbConfigured()) {
    try {
      await withTransaction(async (client) => {
        await client.query(
          `UPDATE ai_challenge_instances SET status = $2, attempts_used = $3 WHERE id = $1`,
          [inst.id, nextStatus, attemptsUsed],
        );

        await client.query(
          `INSERT INTO aei_scores
             (user_id, instance_id, accuracy_score, quality_score, tool_score, token_efficiency_score, response_time_score, responsible_ai_score, overall_aei, adaptive_difficulty)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [
            userId,
            inst.id,
            aei.breakdown.accuracy ?? 0,
            aei.breakdown.quality,
            aei.breakdown.tool,
            aei.breakdown.tokenEfficiency,
            aei.breakdown.responseTime,
            aei.breakdown.responsibleAi,
            aei.overallAei,
            inst.difficulty,
          ],
        );

        if (passed && userId) {
          await client.query(
            `INSERT INTO gameplay_task_unlocks (user_id, match_id, instance_id, task_type, task_target_id, unlock_token, granted_reward_json, expires_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8)`,
            [
              userId,
              inst.matchId,
              inst.id,
              inst.taskType,
              inst.taskTargetId,
              unlockToken,
              JSON.stringify({ xp: earnedXp, credits: earnedCredits }),
              unlockExpiresAt,
            ],
          );

          await client.query(
            `INSERT INTO reward_transactions (user_id, source_type, source_ref, xp_delta, coin_delta, idempotency_key)
             VALUES ($1,'ai-challenge',$2,$3,$4,$5)
             ON CONFLICT (idempotency_key) DO NOTHING`,
            [userId, inst.id, earnedXp, earnedCredits, `unlock-${inst.id}`],
          );

          await client.query(
            `UPDATE player_progress
                SET xp = xp + $2, coins = coins + $3, aei_score = $4, aei_band = $5, updated_at = NOW()
              WHERE user_id = $1`,
            [userId, earnedXp, earnedCredits, aei.overallAei, aei.band],
          );
        }
      });
    } catch {
      // Preserve in-memory fallback unlock cleanly if transient DB error occurs
    }
  }

  // Always cache active unlock & AEI history in memory so verified gameplay continues seamlessly
  const hist = memAeiHistory.get(actorKey) || [];
  hist.unshift({ overallAei: aei.overallAei });
  memAeiHistory.set(actorKey, hist.slice(0, 12));

  if (passed && unlockToken) {
    memUnlocks.set(unlockToken, {
      userId,
      actorKey,
      taskType: inst.taskType,
      taskTargetId: inst.taskTargetId,
      consumed: false,
      expiresAt: unlockExpiresAt,
      grantedReward: { xp: earnedXp, credits: earnedCredits },
    });
  }

  return {
    ok: true,
    status: 200,
    passed,
    canRetry: !passed && attemptsUsed < 3,
    attemptsUsed,
    aei,
    explanation,
    feedback,
    taskType: inst.taskType,
    taskTargetId: inst.taskTargetId,
    unlockToken,
    earnedXp,
    earnedCredits,
  };
}

/**
 * Authoritative verification check ensuring a client cannot consume/perform protected
 * gameplay unlocks without first passing an issued server AI Challenge.
 */
export async function verifyAndConsumeUnlock({ userId = null, actorKey = "anon", unlockToken, taskType, taskTargetId }) {
  if (!unlockToken || typeof unlockToken !== "string") {
    return { ok: false, status: 403, error: "AI Efficiency clearance token required." };
  }

  if (isDbConfigured()) {
    try {
      const { rows } = await query(
        `UPDATE gameplay_task_unlocks
            SET consumed = TRUE
          WHERE unlock_token = $1
            AND consumed = FALSE
            AND task_type = $2
            AND (user_id IS NULL OR user_id = $3)
            AND expires_at > NOW()
          RETURNING id, task_type, task_target_id, granted_reward_json`,
        [unlockToken, taskType, userId],
      );
      if (rows[0]) {
        return { ok: true, unlock: rows[0] };
      }
    } catch {
      // Check memory store below
    }
  }

  const mem = memUnlocks.get(unlockToken);
  if (!mem || mem.consumed) {
    return { ok: false, status: 403, error: "Invalid or already consumed AI clearance token." };
  }
  if (mem.taskType !== taskType || (mem.userId && userId && mem.userId !== userId)) {
    return { ok: false, status: 403, error: "Clearance token mismatch for requested task." };
  }
  if (new Date(mem.expiresAt).getTime() < Date.now()) {
    return { ok: false, status: 410, error: "Clearance token expired." };
  }
  mem.consumed = true;
  return { ok: true, unlock: { taskType: mem.taskType, taskTargetId: taskTargetId || mem.taskTargetId } };
}
