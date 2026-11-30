import { useMemo } from "react";
import { Cpu, Flame, ShieldAlert, Sparkles, Zap } from "lucide-react";
import { CRITERION_LABEL } from "../../data/domains.js";
import { evaluateRubric } from "../../engine/scoring.js";

const PROMPT_CHIPS = [
  { label: "+ Assign Role", snippet: "You are a senior specialist acting as " },
  { label: "+ Target Audience", snippet: "Write for [reader] who needs to decide [outcome]. " },
  { label: "+ Format & Cap", snippet: "Format as crisp bullets under 180 words. " },
  { label: "+ Grounding Rule", snippet: "Cite exact sources for every claim, flag uncertainty, and do not invent facts. " },
];

const IMAGE_CHIPS = [
  { label: "+ Subject & Setting", snippet: "Centered [subject] set inside [environment], " },
  { label: "+ Camera Framing", snippet: "isometric three-quarter view, dramatic depth of field, " },
  { label: "+ Lighting Palette", snippet: "cyan rim light with warm amber highlights, " },
  { label: "+ No Text Rule", snippet: "clean illustration style, no text, no letters, no watermark." },
];

/**
 * Live visual AI machine & Boss HP meter that reacts in real time to player input.
 */
export function LiveMachinePanel({ challenge, response, streak = 0, onInsertSnippet, disabled = false }) {
  const liveEval = useMemo(() => {
    try {
      return evaluateRubric(challenge, response);
    } catch {
      return { score: 0, criteria: [] };
    }
  }, [challenge, response]);

  const power = liveEval.score || 0;
  const bossHp = Math.max(0, 100 - power);
  const isBoss = Boolean(challenge?.isBoss);
  const chips = challenge?.type === "image-prompt" ? IMAGE_CHIPS : PROMPT_CHIPS;

  return (
    <div className="space-y-2.5 rounded-xl border border-teal-500/35 bg-slate-950/70 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isBoss ? (
            <ShieldAlert className={`h-5 w-5 ${bossHp <= 25 ? "animate-bounce text-emerald-400" : "animate-pulse text-rose-400"}`} />
          ) : (
            <Cpu className={`h-5 w-5 ${power >= 75 ? "text-emerald-400" : "text-teal-400"}`} />
          )}
          <span className="font-display text-sm font-bold text-white">
            {isBoss
              ? bossHp === 0
                ? "BOSS SENTINEL NEUTRALIZED!"
                : `Boss Shield Integrity: ${bossHp}% HP`
              : `AI Machine Charge: ${power}%`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {streak > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 font-mono text-xs text-amber-300">
              <Flame className="h-3.5 w-3.5" /> {streak}x Streak
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full border border-teal-400/40 bg-teal-500/15 px-2.5 py-0.5 font-mono text-xs text-teal-300">
            <Zap className="h-3.5 w-3.5" /> {power >= 85 ? "Overdrive Ready" : power >= 55 ? "Online" : "Calibrating"}
          </span>
        </div>
      </div>

      {/* Animated Reactor / Boss HP Bar */}
      <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-800">
        {isBoss ? (
          <div
            className={`h-full transition-all duration-300 ${
              bossHp <= 25 ? "bg-emerald-400" : bossHp <= 60 ? "bg-amber-400" : "bg-rose-500"
            }`}
            style={{ width: `${bossHp}%` }}
          />
        ) : (
          <div
            className={`h-full transition-all duration-300 ${
              power >= 80 ? "bg-emerald-400" : power >= 50 ? "bg-teal-400" : "bg-amber-400"
            }`}
            style={{ width: `${power}%` }}
          />
        )}
      </div>

      {/* Live Signal Coils */}
      {liveEval.criteria?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {liveEval.criteria.map((c) => {
            const pct = c.max ? Math.round((c.score / c.max) * 100) : 0;
            const hot = pct >= 70;
            const mid = pct >= 35;
            return (
              <span
                key={c.criterion}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition ${
                  hot
                    ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                    : mid
                      ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                      : "border-slate-700 bg-slate-900 text-slate-400"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${hot ? "bg-emerald-400" : mid ? "bg-amber-400" : "bg-slate-600"}`} />
                {CRITERION_LABEL[c.criterion] || c.criterion}: {pct}%
              </span>
            );
          })}
        </div>
      )}

      {/* Quick Prompt Building Block Chips for Text Challenges */}
      {challenge?.payload?.kind === "text" && !disabled && onInsertSnippet && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" /> Power Blocks:
          </span>
          {chips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => onInsertSnippet(chip.snippet)}
              className="rounded-md border border-slate-600 bg-slate-900 px-2.5 py-1 text-xs font-medium text-teal-300 transition hover:border-teal-400 hover:bg-teal-500/15"
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
