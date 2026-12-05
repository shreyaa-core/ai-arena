import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { CURATED_CHALLENGE_BANK } from "../server/services/ai/challengeBank.js";

const require = createRequire(new URL("../server/package.json", import.meta.url));
const dotenv = require("dotenv");
const { Pool } = require("pg");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const EQUIPMENT_SEED = [
  { id: "weapon-mk18", name: "MK-18 Assault Carbine", slot: "primary_weapon", tier: 1, price: 0, desc: "Balanced 5.56mm tactical rifle.", stats: { damage: 24, fireRateMs: 135, mag: 30, range: 65 } },
  { id: "weapon-vector", name: "Vector Tactical SMG", slot: "primary_weapon", tier: 2, price: 180, desc: "High-RPM close quarters submachine gun.", stats: { damage: 18, fireRateMs: 90, mag: 36, range: 45 } },
  { id: "weapon-m24", name: "M24 Marksman Rifle", slot: "primary_weapon", tier: 3, price: 320, desc: "Precision long-range bolt rifle.", stats: { damage: 64, fireRateMs: 650, mag: 8, range: 120 } },
  { id: "weapon-p226", name: "P226 Sidearm", slot: "secondary_weapon", tier: 1, price: 0, desc: "Reliable 9mm tactical sidearm.", stats: { damage: 20, fireRateMs: 260, mag: 15, range: 42 } },
  { id: "armor-kevlar-1", name: "Standard Tactical Vest", slot: "armor", tier: 1, price: 0, desc: "Lightweight chest rig (50 Shield capacity).", stats: { shield: 50 } },
  { id: "armor-plate-2", name: "Composite Plate Carrier", slot: "armor", tier: 2, price: 220, desc: "Reinforced ceramic plates (80 Shield capacity).", stats: { shield: 80 } },
  { id: "outfit-olive-recon", name: "Recon Olive Fatigues", slot: "outfit", tier: 1, price: 0, desc: "Default military olive camouflage fatigues.", stats: { primaryHex: "#4A5842", accentHex: "#D99B26" } },
  { id: "outfit-night-ops", name: "Charcoal Spec-Ops", slot: "outfit", tier: 2, price: 160, desc: "Dark matte charcoal nocturnal stealth uniform.", stats: { primaryHex: "#202630", accentHex: "#94A3B8" } },
  { id: "outfit-desert-ranger", name: "Arid Sandstorm Kit", slot: "outfit", tier: 2, price: 200, desc: "Muted coyote-tan tactical outpost fatigues.", stats: { primaryHex: "#7A6A53", accentHex: "#D99B26" } },
];

async function runSeed() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString && !process.env.PGHOST) {
    console.error("[seed] Neither DATABASE_URL nor PGHOST is configured. Check .env or DATABASE_SETUP.md.");
    process.exitCode = 1;
    return;
  }

  const pool = new Pool(
    connectionString
      ? { connectionString }
      : {
          host: process.env.PGHOST || "localhost",
          port: Number(process.env.PGPORT || 5432),
          database: process.env.PGDATABASE || "ai_arena_db",
          user: process.env.PGUSER || "postgres",
          password: process.env.PGPASSWORD || "",
        },
  );

  try {
    const seedPath = path.join(__dirname, "seeds", "seed.sql");
    await pool.query(await fs.readFile(seedPath, "utf8"));

    for (const eq of EQUIPMENT_SEED) {
      await pool.query(
        `INSERT INTO equipment_catalog (id, name, slot, tier, price_credits, description, stats_json)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, stats_json = EXCLUDED.stats_json`,
        [eq.id, eq.name, eq.slot, eq.tier, eq.price, eq.desc, JSON.stringify(eq.stats)],
      );
    }

    for (const ch of CURATED_CHALLENGE_BANK) {
      await pool.query(
        `INSERT INTO ai_challenge_bank
           (id, category, format, difficulty, task_type, title, question, context_text, options_json, correct_answer, rubric_json, explanation, hint, time_limit_sec, reward_xp, reward_credits)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11::jsonb,$12,$13,$14,$15,$16)
         ON CONFLICT (id) DO UPDATE SET question = EXCLUDED.question, options_json = EXCLUDED.options_json, correct_answer = EXCLUDED.correct_answer, explanation = EXCLUDED.explanation`,
        [
          ch.id,
          ch.category,
          ch.format,
          ch.difficulty,
          ch.taskType,
          ch.title,
          ch.question,
          ch.contextText || "",
          JSON.stringify(ch.options || []),
          ch.correctAnswer,
          JSON.stringify(ch.rubric || {}),
          ch.explanation,
          ch.hint || "",
          ch.timeLimitSec,
          ch.rewardXp,
          ch.rewardCredits,
        ],
      );
    }

    console.log(`[seed] Seeded legacy data, ${EQUIPMENT_SEED.length} equipment items, and ${CURATED_CHALLENGE_BANK.length} AI challenge bank rows cleanly.`);
  } catch (err) {
    console.error("[seed] Failed to apply seed data:", err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

runSeed();
