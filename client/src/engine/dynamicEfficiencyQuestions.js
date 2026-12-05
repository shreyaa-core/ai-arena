import { api } from "../services/apiClient.js";

const recentHashes = [];
const MAX_RECENT = 24;

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[randInt(0, arr.length - 1)];
}

function shuffleWithCorrect(correctText, distractors) {
  const pool = [
    { text: correctText, isCorrect: true },
    ...distractors.map((text) => ({ text, isCorrect: false })),
  ];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return {
    options: pool.map((p) => p.text),
    correctIndex: pool.findIndex((p) => p.isCorrect),
  };
}

const TASK_FLAVOR = {
  loot_drop: "Supply Crate Decryption",
  medkit_heal: "Medkit Nano-Heal Protocol",
  weapon_upgrade: "AWM Ballistic Optimization",
  airstrike: "Orbital Airstrike Routing",
  finisher: "Squad Ambush Execution",
  mission_clearance: "Mission Deployment Clearance",
};

const DYNAMIC_BLUEPRINTS = [
  ({ taskLabel }) => {
    const rawTokens = pick([1800, 2400, 3200, 4500, 6000]);
    const topK = pick([3, 4, 5]);
    const chunkSize = pick([220, 280, 350]);
    const ragTokens = topK * chunkSize;
    const pctSaved = Math.round(((rawTokens - ragTokens) / rawTokens) * 100);
    return {
      topic: "RAG Context Budgeting",
      question: `[${taskLabel}] Stuffing full battle logs uses ${rawTokens} input tokens per call. Retrieving only the top-${topK} relevant chunks (${chunkSize} tokens each) reduces prompt load to ${ragTokens} tokens. How does this impact AI efficiency?`,
      correct: `Cuts input tokens by ~${pctSaved}% and drops latency while reducing noise`,
      distractors: [
        `Increases hallucination because smaller context always forgets syntax`,
        `Triples GPU memory cost due to vector similarity indexing on every word`,
        `Forces temperature to 1.8 so the model can reconstruct missing logs`,
      ],
      explanation: `Targeted top-${topK} retrieval trims irrelevant context by ~${pctSaved}%, lowering token cost, latency, and "lost-in-the-middle" distraction.`,
    };
  },
  ({ taskLabel }) => {
    const fastMs = pick([140, 180, 220]);
    const heavyMs = pick([1450, 1800, 2400]);
    const simplePct = pick([70, 75, 80, 85]);
    return {
      topic: "Model Tier Routing",
      question: `[${taskLabel}] ${simplePct}% of squad callouts need simple classification (${fastMs}ms on a compact 8B model vs ${heavyMs}ms on a flagship reasoning model). What is the most efficient architecture?`,
      correct: `Route routine calls to the ${fastMs}ms 8B model and escalate edge cases`,
      distractors: [
        `Send all ${simplePct}% routine queries to the ${heavyMs}ms model for safety`,
        `Run both models in parallel on every call and average their text outputs`,
        `Disable system prompts so the ${heavyMs}ms model finishes without tokens`,
      ],
      explanation: `Tiered model routing handles ${simplePct}% of routine traffic ~${Math.round(heavyMs / fastMs)}x faster and cheaper while reserving flagship reasoning for hard cases.`,
    };
  },
  ({ taskLabel }) => {
    const repeatPct = pick([42, 55, 64, 72]);
    const fullCost = pick([120, 160, 240]);
    const savedCost = Math.round((fullCost * repeatPct) / 100);
    return {
      topic: "Semantic Prompt Caching",
      question: `[${taskLabel}] Combat telemetry shows ${repeatPct}% of tactical map lookups ask nearly identical questions, costing \$${fullCost}/day. What cuts cost and drops cache-hit latency under 30ms?`,
      correct: `Add semantic / prefix caching to reuse responses for that ${repeatPct}% traffic`,
      distractors: [
        `Increase max_tokens to 4096 so responses never need regeneration`,
        `Set top_p to 1.0 and temperature to 1.4 to avoid repeated answers`,
        `Switch from JSON output to verbose 5-paragraph Markdown essays`,
      ],
      explanation: `Prefix and semantic caching eliminates redundant inference on ${repeatPct}% of requests (~$${savedCost}/day saved) and returns cached hits in tens of milliseconds.`,
    };
  },
  ({ taskLabel }) => {
    const schemaFields = pick([4, 5, 6]);
    const tempHigh = pick(["1.1", "1.3", "1.5"]);
    return {
      topic: "Deterministic JSON Efficiency",
      question: `[${taskLabel}] Your targeting API expects strict ${schemaFields}-field JSON every turn, but at temperature ${tempHigh} 28% of outputs break parsing and trigger retries. Best fix?`,
      correct: `Lower temperature to 0.0–0.2 with schema/JSON mode enforcement`,
      distractors: [
        `Raise temperature to 2.0 and retry up to 8 times in a while loop`,
        `Ask the LLM politely twice in uppercase without constraining format`,
        `Remove field keys from the schema so downstream parsers guess them`,
      ],
      explanation: `Low temperature (0.0–0.2) plus structured JSON schema enforcement eliminates parse-retry waste on your ${schemaFields}-field payload.`,
    };
  },
  ({ taskLabel }) => {
    const toolsCount = pick([3, 4, 5]);
    const roundTripMs = pick([320, 410, 480]);
    return {
      topic: "Parallel Tool Calling",
      question: `[${taskLabel}] A scout agent needs ${toolsCount} independent lookups (ammo, radar, weather, armor), each taking ${roundTripMs}ms sequentially. Which upgrade maximizes speed & token efficiency?`,
      correct: `Batch all ${toolsCount} read-only tool calls in one parallel turn (~${roundTripMs}ms total)`,
      distractors: [
        `Re-send full conversation history in ${toolsCount} sequential turns (${toolsCount * roundTripMs}ms)`,
        `Let the LLM invent ammo and armor metrics from memory without calling tools`,
        `Sleep 2 seconds between each tool call to keep token count low`,
      ],
      explanation: `Executing independent tool calls in parallel turns ${toolsCount} serial round-trips into one, saving both latency and repeated context tokens.`,
    };
  },
  ({ taskLabel }) => {
    const shots = pick([12, 16, 20]);
    const tokensPerEx = pick([140, 180, 220]);
    const totalWaste = shots * tokensPerEx;
    return {
      topic: "Zero-Shot vs Few-Shot ROI",
      question: `[${taskLabel}] A classifier prompt currently prepends ${shots} redundant examples (${totalWaste} static tokens/call) even though 3 contrasting examples match its 96% accuracy. What should you do?`,
      correct: `Prune to 2–3 high-contrast examples, reclaiming ~${Math.round(totalWaste * 0.8)} tokens/call`,
      distractors: [
        `Double examples from ${shots} to ${shots * 2} for identical 96% accuracy`,
        `Replace examples with random noise strings to prevent overfitting`,
        `Switch to unguided CoT essays without output labels`,
      ],
      explanation: `Selecting 2–3 edge-case few-shot examples maintains accuracy while cutting ~80% of static few-shot token overhead per call.`,
    };
  },
  ({ taskLabel }) => {
    const userLen = pick([350, 500, 800]);
    return {
      topic: "Efficient Injection Defense",
      question: `[${taskLabel}] Untrusted enemy comms (${userLen} chars) are passed into a battle planner LLM. How do you guard against prompt injection with minimal token & latency overhead?`,
      correct: `Isolate untrusted text in XML/delimiter tags and validate tool calls in code`,
      distractors: [
        `Run a second 70B auditor LLM three times on every 5-word command`,
        `Concatenate untrusted text directly inside the privileged system prompt`,
        `Remove all output schemas and trust model politeness instructions`,
      ],
      explanation: `Structural delimiters plus deterministic code-side tool/schema allowlists block injections at near-zero latency cost.`,
    };
  },
  ({ taskLabel }) => {
    const contextLimit = pick([8192, 16384]);
    const turns = pick([24, 30, 40]);
    return {
      topic: "Long-Horizon Memory Compression",
      question: `[${taskLabel}] After ${turns} combat rounds, raw chat history approaches the ${contextLimit}-token ceiling, slowing TTFT dramatically. What preserves accuracy without blowing token budgets?`,
      correct: `Keep a rolling window of recent turns plus a compact state summary`,
      distractors: [
        `Send all ${turns} raw transcripts plus debug stack traces on every step`,
        `Truncate the system prompt first so user chatter fits cleanly`,
        `Clear all memory every 2 seconds including the active objective`,
      ],
      explanation: `Combining a rolling short-term window with a concise state summary bounds token growth while keeping critical mission state.`,
    };
  },
  ({ taskLabel }) => {
    const streamFirstMs = pick([180, 240]);
    const fullWaitMs = pick([2100, 2600, 3100]);
    return {
      topic: "Perceived Latency & Streaming",
      question: `[${taskLabel}] A tactical briefing takes ${fullWaitMs}ms total to complete, causing squadmates to abandon waits. Token streaming starts outputting at ${streamFirstMs}ms. Why enable SSE streaming?`,
      correct: `Drops Time-To-First-Token to ${streamFirstMs}ms while supporting early stop/cancel`,
      distractors: [
        `Compresses model weights inside the browser GPU automatically`,
        `Doubles total generated tokens so answers feel more authoritative`,
        `Eliminates server-side rate limits across all concurrent players`,
      ],
      explanation: `Streaming delivers actionable guidance at ${streamFirstMs}ms TTFT and lets clients abort bad generations early instead of paying for all ${fullWaitMs}ms.`,
    };
  },
  ({ taskLabel }) => {
    const basePromptWords = pick([260, 340, 420]);
    return {
      topic: "Constraint Clarity vs Prompt Bloat",
      question: `[${taskLabel}] A ${basePromptWords}-word rambling prompt gets 58% accuracy because the output schema and audience rule are buried in the middle. What yields an immediate accuracy + token boost?`,
      correct: `Trim fluff to ~90 crisp words with explicit role, format, and edge constraints upfront`,
      distractors: [
        `Pad to 900 words repeating "please be accurate" 15 times`,
        `Delete format constraints and infer JSON columns with regex after`,
        `Set frequency_penalty to 2.0 so no field key can appear twice`,
      ],
      explanation: `Concise, structured prompts (~70% fewer input tokens) put constraints upfront where attention weights stay strongest.`,
    };
  },
];

/**
 * Generates a fresh, non-repeating procedural AI Efficiency Question locally.
 * Guarantees varied numeric telemetry, shuffled options, and randomized correctIndex.
 */
export function generateProceduralEfficiencyQuestion({
  taskType = "loot_drop",
  difficulty = "standard",
  recentIds = recentHashes,
} = {}) {
  const taskLabel = TASK_FLAVOR[taskType] || TASK_FLAVOR.mission_clearance;
  let candidate = null;
  let hash = "";

  for (let attempt = 0; attempt < 8; attempt++) {
    const blueprint = pick(DYNAMIC_BLUEPRINTS);
    const built = blueprint({ taskType, taskLabel, difficulty });
    hash = `${built.topic}:${built.question.slice(0, 72)}`;
    candidate = built;
    if (!recentIds.includes(hash)) break;
  }

  recentIds.push(hash);
  if (recentIds.length > MAX_RECENT) recentIds.shift();

  const { options, correctIndex } = shuffleWithCorrect(candidate.correct, candidate.distractors);
  return {
    id: `proc-eff-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    topic: candidate.topic,
    difficulty,
    taskType,
    question: candidate.question,
    options,
    correctIndex,
    explanation: candidate.explanation,
    source: "dynamic-procedural",
  };
}

/**
 * Requests a live Groq-generated AI Efficiency Question when configured (with fast timeout)
 * and seamlessly falls back to the dynamic procedural generator so gameplay never stalls.
 */
export async function fetchDynamicEfficiencyQuestion({
  taskType = "loot_drop",
  difficulty = "standard",
  combatContext = "",
  preferLiveAi = false,
} = {}) {
  if (preferLiveAi) {
    try {
      const nonce = Date.now() + randInt(1, 9999);
      const livePromise = api.aiEfficiencyQuestion({
        taskType,
        difficulty,
        combatContext,
        nonce,
      });
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("AI efficiency question timeout")), 2600),
      );
      const res = await Promise.race([livePromise, timeoutPromise]);
      if (res?.question?.options?.length === 4) {
        return res.question;
      }
    } catch {
      // Seamless fallback to dynamic procedural engine
    }
  }

  return generateProceduralEfficiencyQuestion({ taskType, difficulty });
}
