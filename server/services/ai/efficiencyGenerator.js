import { executeChat, sanitizeForPrompt } from "./aiGateway.js";

const TASK_CONTEXTS = {
  loot_drop: "opening an encrypted orbital Supply Airdrop Crate containing Tier-3 combat gear",
  medkit_heal: "activating a Field Medkit & Kevlar Armor Repair Nano-Station under fire",
  weapon_upgrade: "calibrating an AWM Sniper / M416 AI Targeting Barrel Module",
  airstrike: "coordinating a precision Tactical Airstrike & Recon Drone Sweep",
  finisher: "executing a high-speed tactical ambush strike against an armored squad leader",
  mission_clearance: "unlocking a tactical AI Arena field deployment mission",
};

const TOPIC_POOL = [
  "Token Budget & Prompt Compression",
  "Model Tier Routing (Small Fast vs Large Reasoning)",
  "Semantic Caching & Latency Reduction",
  "RAG Chunking & Context Window Efficiency",
  "Temperature & Determinism for Structured JSON",
  "Zero-Shot vs Few-Shot Token ROI",
  "Parallel Tool Calling vs Sequential Chaining",
  "Prompt Injection Defense with Minimal Overhead",
];

function extractJsonObject(rawText) {
  const cleaned = String(rawText || "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

/**
 * Generates a fresh, non-cached AI Efficiency multiple-choice scenario via Groq.
 * Returns status="unavailable" when Groq API key is absent so callers can seamlessly
 * drop into dynamic procedural generation without stalling gameplay.
 */
export async function generateDynamicEfficiencyQuestion({
  actorKey,
  userId = null,
  taskType = "loot_drop",
  difficulty = "standard",
  combatContext = "",
  nonce = Date.now(),
  fetchImpl = fetch,
}) {
  const topicHint = TOPIC_POOL[Math.abs(Number(nonce) || 0) % TOPIC_POOL.length];
  const taskDescription = TASK_CONTEXTS[taskType] || TASK_CONTEXTS.mission_clearance;
  const safeContext = sanitizeForPrompt(combatContext || "");

  const systemPrompt = `You are an expert AI Systems Architect designing fast tactical multiple-choice questions for a PUBG / Free Fire style competitive AI game ("AI Arena: Battlegrounds").
Return STRICT JSON ONLY (no markdown, no prose outside JSON) matching this exact schema:
{
  "topic": "short topic name",
  "question": "concrete 1-2 sentence scenario question with specific numbers (tokens, latency ms, cost, or accuracy)",
  "options": ["option A", "option B", "option C", "option D"],
  "correctIndex": 0,
  "explanation": "1 concise sentence explaining why that choice maximizes AI efficiency"
}
Rules:
- All 4 options must be plausible and concise (under 14 words each).
- correctIndex MUST be an integer 0, 1, 2, or 3, and vary position across generations.
- Focus deeply on practical AI engineering efficiency (tokens, latency, caching, routing, RAG precision, JSON determinism, or guardrails).`;

  const userPrompt = `Generate a brand-new dynamic AI Efficiency question (generation seed=${nonce}, focus="${topicHint}", difficulty="${difficulty}") for a fighter currently ${taskDescription}. ${safeContext ? `Battlefield telemetry: ${safeContext}` : ""} Make every number and scenario fresh.`;

  const res = await executeChat({
    actorKey,
    userId,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.85,
    maxTokens: 340,
    cacheKey: null,
    fetchImpl,
  });

  if (!res.ok) {
    return {
      ok: false,
      configured: res.configured,
      status: res.status || "unavailable",
      message: res.message,
    };
  }

  const parsed = extractJsonObject(res.content);
  if (
    !parsed ||
    typeof parsed.question !== "string" ||
    !Array.isArray(parsed.options) ||
    parsed.options.length !== 4 ||
    typeof parsed.correctIndex !== "number" ||
    parsed.correctIndex < 0 ||
    parsed.correctIndex > 3
  ) {
    return {
      ok: false,
      configured: true,
      status: "invalid_ai_output",
      message: "Live AI returned malformed question JSON.",
    };
  }

  return {
    ok: true,
    status: "ok",
    provider: res.provider,
    model: res.model,
    question: {
      id: `live-eff-${nonce}-${Math.random().toString(36).slice(2, 7)}`,
      topic: String(parsed.topic || topicHint).slice(0, 64),
      difficulty,
      taskType,
      question: parsed.question.trim(),
      options: parsed.options.map((opt) => String(opt).trim()),
      correctIndex: Math.trunc(parsed.correctIndex),
      explanation: String(parsed.explanation || "Minimizing wasted tokens and latency yields peak AI efficiency.").trim(),
      source: "live-groq",
    },
  };
}
