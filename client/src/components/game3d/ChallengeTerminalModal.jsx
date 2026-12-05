import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, Clock, HelpCircle, Terminal, XCircle } from "lucide-react";
import { api } from "../../services/apiClient.js";
import { playChallengeResult, playClick } from "../../utils/audio3d.js";
import { Button } from "../ui/button.jsx";
import { Textarea } from "../ui/textarea.jsx";

const TASK_DISPLAY_NAMES = {
  unlock_supply_crate: "Supply Crate Authorization",
  obtain_equipment: "Armory Equipment Access",
  enter_restricted_building: "Restricted Blast Door Override",
  access_mission_terminal: "Tactical Mission Terminal",
  repair_equipment: "Field Armor Repair Diagnostic",
  upgrade_equipment: "Ballistics Calibration Protocol",
  access_intel: "Classified Intel Decryption",
  rescue_teammate: "Squad Revive Beacon Triage",
  unlock_extraction: "Extraction Clearance Protocol",
};

/**
 * Compact In-Game Tactical AI Challenge Terminal.
 * Enforces real server validation (`POST /api/challenges/submit`) and issues
 * an authoritative `unlockToken` before protected 3D gameplay actions execute.
 */
export function ChallengeTerminalModal({
  challenge,
  onSuccessUnlock,
  onClose,
  onRerequest,
}) {
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [textAnswer, setTextAnswer] = useState("");
  const [workflowOrder, setWorkflowOrder] = useState([]);
  const [showHint, setShowHint] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const startedAtRef = useRef(Date.now());

  useEffect(() => {
    if (!challenge) return;
    startedAtRef.current = Date.now();
    setSelectedIdx(null);
    setTextAnswer("");
    setShowHint(false);
    setFeedback(null);
    setSecondsLeft(Number(challenge.timeLimitSec || 60));
    if (challenge.format === "workflow" && Array.isArray(challenge.options)) {
      setWorkflowOrder(challenge.options.map((_, i) => String(i)));
    } else {
      setWorkflowOrder([]);
    }
  }, [challenge?.instanceId]);

  useEffect(() => {
    if (!challenge || feedback?.passed) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [challenge, feedback?.passed]);

  if (!challenge) return null;

  const isTextFormat = challenge.format === "prompt-rewrite" || challenge.format === "short-answer";
  const isWorkflowFormat = challenge.format === "workflow";

  const moveStep = (idx, dir) => {
    const next = [...workflowOrder];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setWorkflowOrder(next);
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (submitting) return;

    let answerPayload = "";
    if (isTextFormat) {
      if (!textAnswer.trim()) return;
      answerPayload = textAnswer.trim();
    } else if (isWorkflowFormat) {
      answerPayload = workflowOrder;
    } else {
      if (selectedIdx === null) return;
      answerPayload = String(selectedIdx);
    }

    setSubmitting(true);
    try {
      const res = await api.submitChallenge({
        instanceId: challenge.instanceId,
        answer: answerPayload,
        timeSpentMs: Date.now() - startedAtRef.current,
        hintsUsed: showHint ? 1 : 0,
      });

      playChallengeResult(res.passed);
      setFeedback(res);

      if (res.passed && res.unlockToken) {
        onSuccessUnlock(res);
      }
    } catch (err) {
      setFeedback({
        passed: false,
        canRetry: true,
        feedback: err?.message || "Challenge submission failed.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label="AI Efficiency Challenge Terminal">
      {/* Hardware-Bezeled CRT Field Monitor Frame (Reference Panel 4) */}
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl border-8 border-[#59626C] bg-[#2D333B] p-2.5 shadow-2xl"
      >
        {/* Monitor Top Plate */}
        <div className="mb-1.5 flex items-center justify-between bg-[#1C2127] px-3 py-1 font-mono text-[11px]">
          <span className="bg-[#9E2424] px-2.5 py-0.5 font-bold uppercase tracking-widest text-white">
            RESTRICTED AREA
          </span>
          <span className="text-[#9AA5B4]">
            UNIT TERMINAL // {challenge.difficulty.toUpperCase()}
          </span>
        </div>

        {/* Recessed Phosphor Teal Screen Surface */}
        <div
          className="border-2 border-[#166D6B] bg-[#061D22] p-5 text-[#A7F3D0]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(22, 145, 140, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(22, 145, 140, 0.08) 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
        >
          {/* Terminal Screen Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#145858] pb-3">
            <div className="flex items-center gap-2.5">
              <Terminal className="h-5 w-5 text-[#2DD4BF]" />
              <div>
                <div className="font-mono text-[11px] uppercase tracking-wider text-[#EAB308]">
                  {TASK_DISPLAY_NAMES[challenge.taskType] || challenge.taskType}
                </div>
                <h2 className="font-display text-lg font-bold text-[#CCFBF1]">{challenge.title}</h2>
              </div>
            </div>

            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="border border-[#155E63] bg-[#041418] px-2.5 py-1 text-[#5EEAD4]">
                +{challenge.rewardXp} XP / +{challenge.rewardCredits} Cr
              </span>
              <span className={`flex items-center gap-1 border px-2.5 py-1 ${secondsLeft <= 12 ? "border-[#EF4444] bg-[#7F1D1D] text-white" : "border-[#EAB308] bg-[#041418] text-[#EAB308]"}`}>
                <Clock className="h-3.5 w-3.5" /> {secondsLeft}s
              </span>
            </div>
          </div>

          {/* Question & Telemetry Context */}
          <div className="mt-4 space-y-2 border border-[#145858] bg-[#041418]/90 p-4">
            {challenge.context && (
              <p className="font-mono text-xs text-[#5EEAD4]/80">&gt; {challenge.context}</p>
            )}
            <p className="text-sm font-medium leading-relaxed text-[#ECFEFF]">{challenge.question}</p>
          </div>

          {/* Interactive Selection Area with Reference Yellow Highlight Frame */}
          <div className="mt-4">
            {isTextFormat ? (
              <Textarea
                rows={4}
                value={textAnswer}
                onChange={(e) => setTextAnswer(e.target.value)}
                placeholder="Write your concise tactical prompt or evaluation..."
                className="border-2 border-[#166D6B] bg-[#031013] font-mono text-sm text-[#CCFBF1] focus:border-[#EAB308]"
              />
            ) : isWorkflowFormat ? (
              <div className="space-y-2">
                {workflowOrder.map((optIndexStr, posIdx) => (
                  <div key={optIndexStr} className="flex items-center justify-between border border-[#166D6B] bg-[#041418] px-3 py-2 text-xs text-[#CCFBF1]">
                    <span>{challenge.options[Number(optIndexStr)]}</span>
                    <div className="flex gap-1">
                      <Button type="button" size="icon" variant="outline" className="h-7 w-7" onClick={() => moveStep(posIdx, -1)} aria-label="Move Step Up">
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button type="button" size="icon" variant="outline" className="h-7 w-7" onClick={() => moveStep(posIdx, 1)} aria-label="Move Step Down">
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid gap-2">
                {(challenge.options || []).map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={Boolean(feedback?.passed)}
                    onClick={() => { playClick(); setSelectedIdx(idx); }}
                    className={`flex items-start gap-3 border-2 px-3.5 py-2.5 text-left font-mono text-xs transition-colors sm:text-sm ${
                      selectedIdx === idx
                        ? "border-[#EAB308] bg-[#EAB308]/15 text-[#FEF08A]"
                        : "border-[#145858] bg-[#041418]/90 text-[#99F6E4] hover:border-[#2DD4BF]"
                    }`}
                  >
                    <span className="mt-0.5 font-bold text-[#EAB308]">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    <span>{opt}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Hint */}
          {showHint && challenge.hint && (
            <div className="mt-3 border border-[#EAB308]/50 bg-[#041418] px-3 py-2 font-mono text-xs text-[#FDE047]">
              HINT &gt; {challenge.hint}
            </div>
          )}

          {/* Evaluation Feedback */}
          {feedback && (
            <div className={`mt-3 flex items-start gap-2.5 border-2 p-3 font-mono text-xs ${
              feedback.passed
                ? "border-[#22C55E] bg-[#052E16]/80 text-[#BBF7D0]"
                : "border-[#EF4444] bg-[#450A0A]/80 text-[#FECACA]"
            }`}>
              {feedback.passed ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />}
              <div>
                <div className="font-bold uppercase tracking-wide">
                  {feedback.passed
                    ? `ACCESS GRANTED · AEI ${feedback.aei?.overallAei ?? 0}/100`
                    : "ACCESS DENIED — REVIEW EFFICIENCY PRINCIPLE"}
                </div>
                <p className="mt-1 opacity-90">{feedback.feedback || feedback.explanation}</p>
              </div>
            </div>
          )}

          {/* Monitor Footer Key Strip */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#145858] pt-3">
            <div className="flex gap-2">
              {challenge.hint && (
                <Button type="button" size="sm" variant="outline" onClick={() => setShowHint(true)} disabled={showHint}>
                  <HelpCircle className="h-3.5 w-3.5" /> Hint
                </Button>
              )}
              <Button type="button" size="sm" variant="ghost" onClick={onClose}>
                [Esc] Cancel
              </Button>
            </div>

            <div className="flex gap-2">
              {feedback && !feedback.passed && !feedback.canRetry && (
                <Button type="button" size="sm" variant="outline" onClick={onRerequest}>
                  Request Alternate Challenge
                </Button>
              )}
              <Button type="submit" variant="hero" disabled={submitting || Boolean(feedback?.passed)}>
                {submitting ? "Verifying..." : "Submit Clearance"}
              </Button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
