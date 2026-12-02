import { useMemo, useState } from "react";
import { Cpu, Flame, ScanLine, ShieldAlert, Sparkles, Wrench, Zap } from "lucide-react";
import { CRITERION_LABEL } from "../../data/domains.js";
import { evaluateRubric } from "../../engine/scoring.js";
import { MascotBot } from "../game/MascotBot.jsx";
import { Button } from "../ui/button.jsx";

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
 * Live visual AI machine, Boss HP meter, and Mini-Robot Mascot assistant that
 * scans drafts, highlights missing rules, and performs helper auto-fix passes.
 */
export function LiveMachinePanel({
  challenge,
  response,
  streak = 0,
  onInsertSnippet,
  onAutoFixWorkflow,
  disabled = false,
}) {
  const [mascotTaskState, setMascotTaskState] = useState("idle"); // idle | scanning | fixing
  const [scanNote, setScanNote] = useState("");

  const liveEval = useMemo(() => {
    try {
      return evaluateRubric(challenge, response);
    } catch {
      return { score: 0, criteria: [], improvements: [], strengths: [] };
    }
  }, [challenge, response]);

  const power = liveEval.score || 0;
  const bossHp = Math.max(0, 100 - power);
  const isBoss = Boolean(challenge?.isBoss);
  const chips = challenge?.type === "image-prompt" ? IMAGE_CHIPS : PROMPT_CHIPS;

  const derivedMood =
    mascotTaskState !== "idle"
      ? mascotTaskState
      : power >= 80
        ? "happy"
        : power > 0 && power < 35
          ? "warning"
          : "idle";

  const nextTip = liveEval.improvements?.[0];
  const mascotSpeech =
    scanNote ||
    (power >= 85
      ? isBoss
        ? "Boss shield nearly shattered! Hit Submit Solution to restore the sector!"
        : "Overdrive ready! All core signals look sharp — fire when ready!"
      : nextTip
        ? `Scan hint: ${nextTip}`
        : "I'm NOVA-Bit! Start drafting or press Scan / Auto-Fix and I'll inspect your setup.");

  const handleMascotScan = () => {
    setMascotTaskState("scanning");
    const missing = liveEval.improvements?.slice(0, 2).join(" • ");
    setScanNote(
      missing
        ? `Diagnostics complete (${power}% power): ${missing}`
        : `Diagnostics complete: ${power}% charged — strong coverage!`,
    );
    setTimeout(() => setMascotTaskState("idle"), 900);
  };

  const handleMascotAutoFix = () => {
    setMascotTaskState("fixing");
    if (challenge?.payload?.kind === "text" && onInsertSnippet) {
      const additions = [];
      if (challenge.type === "image-prompt") {
        additions.push("clean stylized illustration, isometric three-quarter framing, dramatic rim lighting, no text, no letters, no watermark.");
      } else {
        additions.push("You are an expert assistant. Use plain-language bullets under 180 words, cite real sources, flag uncertainty, and do not invent facts.");
      }
      onInsertSnippet(additions.join(" "));
      setScanNote("Auto-Fix applied! I added role, structure, and grounding constraints — customize them to match the exact scenario.");
    } else if (challenge?.payload?.kind === "workflow" && onAutoFixWorkflow) {
      const msg = onAutoFixWorkflow();
      if (msg) setScanNote(msg);
    }
    setTimeout(() => setMascotTaskState("idle"), 950);
  };

  const canAutoFix =
    !disabled && (challenge?.payload?.kind === "text" || challenge?.payload?.kind === "workflow");

  return (
    <div className="space-y-3 rounded-xl border border-teal-500/35 bg-slate-950/75 p-3.5">
      {/* Mini-Robot Mascot Live Companion Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700/80 bg-slate-900/75 p-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <MascotBot mood={derivedMood} size="md" />
          <div className="min-w-0 flex-1">
            <p className="font-mono text-xs uppercase tracking-wider text-teal-400">
              NOVA-Bit Helper Robot · {mascotTaskState === "idle" ? "Online" : mascotTaskState}
            </p>
            <p className="mt-0.5 text-sm leading-snug text-slate-100">{mascotSpeech}</p>
          </div>
        </div>

        {!disabled && (
          <div className="flex shrink-0 flex-wrap gap-1.5">
            <Button type="button" size="sm" variant="outline" onClick={handleMascotScan}>
              <ScanLine className="mr-1.5 h-3.5 w-3.5 text-sky-400" />
              Mascot Scan
            </Button>
            {canAutoFix && (
              <Button type="button" size="sm" variant="default" onClick={handleMascotAutoFix}>
                <Wrench className="mr-1.5 h-3.5 w-3.5" />
                Mascot Auto-Fix
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Reactor / Boss HP Header */}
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

      {/* Quick Prompt Building Block Chips */}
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
