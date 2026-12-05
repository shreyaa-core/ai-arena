import { useEffect, useState } from "react";
import { CheckCircle2, Cpu, RefreshCw, ShieldAlert, Sparkles, XCircle } from "lucide-react";
import { useGame } from "../../context/GameContext.jsx";
import {
  fetchDynamicEfficiencyQuestion,
  generateProceduralEfficiencyQuestion,
} from "../../engine/dynamicEfficiencyQuestions.js";
import { playClick, playResult } from "../../utils/sound.js";
import { Button } from "../ui/button.jsx";
import { MascotBot } from "./MascotBot.jsx";

const TASK_TITLES = {
  loot_drop: "Supply Airdrop Unlock",
  medkit_heal: "Medkit & Armor Nano-Heal",
  weapon_upgrade: "Weapon Targeting Calibration",
  airstrike: "Orbital Airstrike Routing",
  finisher: "Combat Finisher Overdrive",
  mission_clearance: "Mission Efficiency Clearance",
};

/**
 * Mandatory dynamic AI Efficiency Question Gate displayed before executing
 * any tactical Battlezone task or Arena Mission.
 */
export function EfficiencyGatePanel({
  taskType = "mission_clearance",
  difficulty = "standard",
  combatContext = "",
  allowRetryOnWrong = false,
  onResolved,
  decorativeMascot = false,
}) {
  const { serverHealth } = useGame();
  const [question, setQuestion] = useState(() =>
    generateProceduralEfficiencyQuestion({ taskType, difficulty }),
  );
  const [loadingLive, setLoadingLive] = useState(false);
  const [pickedIndex, setPickedIndex] = useState(null);
  const [outcome, setOutcome] = useState(null);

  const loadDynamicQuestion = async (isReroll = false) => {
    setPickedIndex(null);
    setOutcome(null);
    if (!serverHealth?.groqConfigured) {
      if (isReroll) {
        setQuestion(generateProceduralEfficiencyQuestion({ taskType, difficulty }));
      }
      return;
    }

    setLoadingLive(true);
    try {
      const q = await fetchDynamicEfficiencyQuestion({
        taskType,
        difficulty,
        combatContext,
        preferLiveAi: true,
      });
      setQuestion(q);
    } finally {
      setLoadingLive(false);
    }
  };

  useEffect(() => {
    loadDynamicQuestion(false);
  }, [taskType, difficulty]);

  const handleSelectOption = (idx) => {
    if (outcome !== null) return;
    playClick();
    setPickedIndex(idx);
    const isCorrect = idx === question.correctIndex;
    playResult(isCorrect);
    setOutcome(isCorrect ? "correct" : "wrong");

    if (!allowRetryOnWrong) {
      // Tactical Battlezone gate resolves after showing brief explanation (or via Continue button)
      return;
    }
    if (isCorrect) {
      onResolved?.({ taskType, correct: true, question });
    }
  };

  return (
    <div
      className="game-dialogue-box w-full max-w-2xl rounded-2xl border-2 border-amber-400/80 p-5 shadow-2xl"
      role="region"
      aria-label="AI Efficiency Question Gate"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <MascotBot
            mood={outcome === "wrong" ? "warning" : outcome === "correct" ? "happy" : "scanning"}
            size="sm"
            decorative={decorativeMascot}
          />
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest text-amber-300">
              ⚡ AI Efficiency Gate · {TASK_TITLES[taskType] || "Tactical Clearance"}
            </p>
            <h3 className="font-display text-lg font-bold text-slate-50">{question.topic}</h3>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${
              question.source === "live-groq"
                ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                : "border-sky-500/40 bg-sky-500/15 text-sky-300"
            }`}
          >
            <Cpu className="h-3 w-3" />
            {loadingLive ? "Generating..." : question.source === "live-groq" ? "LIVE GROQ AI" : "DYNAMIC ENGINE"}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loadingLive || outcome === "correct"}
            onClick={() => loadDynamicQuestion(true)}
            className="h-7 px-2.5 text-xs"
          >
            <RefreshCw className={`mr-1 h-3 w-3 ${loadingLive ? "animate-spin" : ""}`} />
            New Question
          </Button>
        </div>
      </div>

      <p className="mt-4 rounded-xl border border-slate-700/80 bg-slate-950/75 p-4 text-sm leading-relaxed text-slate-100 md:text-base">
        {question.question}
      </p>

      <div className="mt-4 grid gap-2.5">
        {question.options.map((opt, idx) => {
          const isPicked = pickedIndex === idx;
          const isTrueAnswer = idx === question.correctIndex;
          let tone = "border-slate-700 bg-slate-900/85 text-slate-100 hover:border-amber-400/80 hover:bg-slate-800/90";
          if (outcome !== null) {
            if (isTrueAnswer) {
              tone = "border-emerald-400 bg-emerald-500/20 text-emerald-100";
            } else if (isPicked) {
              tone = "border-rose-500 bg-rose-500/20 text-rose-100";
            } else {
              tone = "border-slate-800 bg-slate-950/50 text-slate-400";
            }
          }
          return (
            <button
              key={idx}
              type="button"
              disabled={outcome !== null}
              onClick={() => handleSelectOption(idx)}
              className={`flex items-start gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm transition ${tone}`}
            >
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-950/80 font-mono text-xs font-bold text-amber-300">
                {String.fromCharCode(65 + idx)}
              </span>
              <span className="font-medium leading-snug">{opt}</span>
            </button>
          );
        })}
      </div>

      {outcome !== null && (
        <div
          className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-sm ${
            outcome === "correct"
              ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-100"
              : "border-rose-500/50 bg-rose-500/15 text-rose-100"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {outcome === "correct" ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            ) : (
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
            )}
            <div>
              <p className="font-bold">
                {outcome === "correct"
                  ? "Efficiency Verified — Executing Tactical Task!"
                  : "Inefficient Strategy Detected!"}
              </p>
              <p className="mt-0.5 text-xs opacity-90">{question.explanation}</p>
            </div>
          </div>

          {!allowRetryOnWrong ? (
            <Button
              type="button"
              size="sm"
              variant={outcome === "correct" ? "hero" : "destructive"}
              onClick={() => onResolved?.({ taskType, correct: outcome === "correct", question })}
            >
              <Sparkles className="mr-1.5 h-4 w-4" />
              {outcome === "correct" ? "Execute Task" : "Resume Fight"}
            </Button>
          ) : (
            outcome === "wrong" && (
              <Button
                type="button"
                size="sm"
                variant="hero"
                onClick={() => loadDynamicQuestion(true)}
              >
                <ShieldAlert className="mr-1.5 h-4 w-4" /> Try Fresh Dynamic Question
              </Button>
            )
          )}
        </div>
      )}
    </div>
  );
}
