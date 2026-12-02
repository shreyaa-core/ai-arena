import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Coins, Heart, LogOut, RotateCcw, Sparkles } from "lucide-react";
import { useGame } from "../../context/GameContext.jsx";
import { gameEvents } from "../../game/gameEvents.js";
import { recordBlitzRun } from "../../utils/storage.js";
import { Button } from "../ui/button.jsx";
import { MascotBot } from "./MascotBot.jsx";

export function RunnerOverlayHUD() {
  const { setScreen } = useGame();
  const [hud, setHud] = useState({
    hearts: 3,
    distance: 0,
    coins: 0,
    xp: 0,
    gatesCleared: 0,
    gameOver: false,
    banner: "Dodge hazards, collect Coins, and smash the right AI Gate!",
    bannerTone: "info",
    activeGate: null,
  });
  const savedRunRef = useRef(false);

  useEffect(() => {
    const unsub = gameEvents.on("runner:hud", (next) => {
      setHud(next);
      if (next.gameOver && !savedRunRef.current) {
        savedRunRef.current = true;
        recordBlitzRun({
          id: `runner-${Date.now()}`,
          preset: "Temple Run AI Sprint",
          count: Math.max(1, next.gatesCleared),
          averageEfficiency: Math.min(100, 60 + next.gatesCleared * 10),
          xpEarned: Math.max(10, next.xp + Math.floor(next.distance / 15)),
          seconds: Math.max(10, Math.floor(next.distance / 16)),
        });
      }
    });
    return () => unsub();
  }, []);

  const leaveRun = () => {
    if (!savedRunRef.current && hud.distance > 20) {
      savedRunRef.current = true;
      recordBlitzRun({
        id: `runner-${Date.now()}`,
        preset: "Temple Run AI Sprint",
        count: Math.max(1, hud.gatesCleared),
        averageEfficiency: Math.min(100, 60 + hud.gatesCleared * 10),
        xpEarned: Math.max(5, hud.xp + Math.floor(hud.distance / 15)),
        seconds: Math.max(5, Math.floor(hud.distance / 16)),
      });
    }
    setScreen("worldmap");
  };

  const restartRun = () => {
    savedRunRef.current = false;
    gameEvents.emit("runner:action", "restart");
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-4 md:p-6">
      {/* Top Arcade HUD */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto hud-panel flex items-center gap-4 rounded-xl border-amber-500/40 px-4 py-2.5 shadow-lg">
          <div className="flex items-center gap-1" aria-label={`Hearts: ${hud.hearts}`}>
            {[0, 1, 2].map((i) => (
              <Heart
                key={i}
                className={`h-5 w-5 transition ${
                  i < hud.hearts ? "fill-rose-500 text-rose-400 drop-shadow" : "text-amber-950"
                }`}
              />
            ))}
          </div>
          <div className="font-mono text-sm">
            <span className="text-amber-300/70">DIST </span>
            <strong className="text-amber-50">{hud.distance}m</strong>
          </div>
          <div className="flex items-center gap-1 font-mono text-sm text-amber-400">
            <Coins className="h-4 w-4" />
            <strong>+{hud.coins}</strong>
          </div>
          <div className="font-mono text-sm text-emerald-400">
            <strong>+{hud.xp} XP</strong>
          </div>
        </div>

        {/* Mascot Commentary Banner */}
        <div className="hud-panel hidden max-w-md items-center gap-2.5 rounded-xl border-amber-500/40 px-3.5 py-2 md:flex">
          <MascotBot
            mood={hud.bannerTone === "danger" ? "warning" : hud.bannerTone === "success" ? "happy" : "idle"}
            size="sm"
          />
          <p className="text-xs font-medium text-amber-100">{hud.banner}</p>
        </div>

        <Button
          variant="destructive"
          size="sm"
          className="pointer-events-auto font-semibold"
          onClick={leaveRun}
        >
          <LogOut className="mr-1.5 h-4 w-4" /> Leave Run
        </Button>
      </div>

      {/* Triple-Lane AI Checkpoint Question Gate Banner */}
      {hud.activeGate && !hud.gameOver && (
        <div className="hud-panel mx-auto w-full max-w-2xl rounded-2xl border-2 border-amber-400/90 p-4 text-center shadow-2xl">
          <p className="font-mono text-xs uppercase tracking-widest text-amber-300">
            🔥 Temple Trial Gate — Steer Into the Right Lane!
          </p>
          <p className="mt-1 font-display text-lg font-bold text-amber-50">
            {hud.activeGate.question}
          </p>
          <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs font-semibold">
            {hud.activeGate.lanes.map((lbl, idx) => (
              <div
                key={idx}
                className="rounded-lg border-2 border-amber-600/60 bg-[#1B120B]/95 px-2 py-2 text-amber-100"
              >
                <span className="block font-mono text-[11px] text-amber-400">
                  {idx === 0 ? "LEFT (A / ←)" : idx === 1 ? "CENTER" : "RIGHT (D / →)"}
                </span>
                {lbl}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Game Over Modal Overlay */}
      {hud.gameOver && (
        <div className="game-dialogue-box pointer-events-auto mx-auto my-auto w-full max-w-md rounded-2xl p-6 text-center shadow-2xl">
          <MascotBot mood="happy" size="lg" className="mx-auto" />
          <h2 className="temple-title-crest mt-2 font-display text-3xl font-bold text-amber-300">Sprint Complete!</h2>
          <p className="mt-1 text-sm text-amber-100">
            Distance: <strong className="text-white">{hud.distance}m</strong> · Coins:{" "}
            <strong className="text-amber-400">+{hud.coins}</strong> · AI Gates Smashed:{" "}
            <strong className="text-emerald-400">{hud.gatesCleared}</strong>
          </p>
          <p className="mt-2 inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/20 px-3 py-1 font-mono text-xs text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" /> Earned +{hud.xp + Math.floor(hud.distance / 15)} XP Saved!
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Button variant="outline" onClick={leaveRun}>Leave to Map</Button>
            <Button variant="hero" onClick={restartRun}>
              <RotateCcw className="mr-1.5 h-4 w-4" /> Sprint Again
            </Button>
          </div>
        </div>
      )}

      {/* Bottom Touch / Mouse Arcade Pad + Key Legend */}
      <div className="hud-panel pointer-events-auto mx-auto flex flex-wrap items-center justify-center gap-2 rounded-xl px-3 py-2">
        <Button size="sm" variant="outline" onClick={() => gameEvents.emit("runner:action", "left")}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Left (A)
        </Button>
        <Button size="sm" variant="default" onClick={() => gameEvents.emit("runner:action", "jump")}>
          <ArrowUp className="mr-1 h-4 w-4" /> Jump (W / Space)
        </Button>
        <Button size="sm" variant="outline" onClick={() => gameEvents.emit("runner:action", "slide")}>
          <ArrowDown className="mr-1 h-4 w-4" /> Slide (S)
        </Button>
        <Button size="sm" variant="outline" onClick={() => gameEvents.emit("runner:action", "right")}>
          Right (D) <ArrowRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
