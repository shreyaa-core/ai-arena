import { useEffect, useRef, useState } from "react";
import {
  Bomb,
  Coins,
  Crosshair,
  Heart,
  LogOut,
  Package,
  Plus,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { useGame } from "../../context/GameContext.jsx";
import { gameEvents } from "../../game/gameEvents.js";
import { recordBlitzRun } from "../../utils/storage.js";
import { Button } from "../ui/button.jsx";
import { EfficiencyGatePanel } from "./EfficiencyGatePanel.jsx";
import { MascotBot } from "./MascotBot.jsx";

export function BattleOverlayHUD() {
  const { setScreen } = useGame();
  const [hud, setHud] = useState({
    hp: 100,
    maxHp: 100,
    armor: 35,
    maxArmor: 100,
    weaponName: "P1911 Tactical",
    ammo: 42,
    medkits: 2,
    grenades: 2,
    kills: 0,
    aliveCount: 16,
    xp: 0,
    coins: 0,
    tasksCleared: 0,
    nearCrateLabel: null,
    zoneRadius: 860,
    playerPos: { x: 800, y: 600 },
    botsPos: [],
    killFeed: [],
    banner: "Parachuting into AI Battlezone — loot crates & outlast 15 bots!",
    bannerTone: "info",
    matchOver: false,
    booyah: false,
    taskPaused: false,
  });
  const [activeGate, setActiveGate] = useState(null);
  const savedMatchRef = useRef(false);

  useEffect(() => {
    const unsubHud = gameEvents.on("battle:hud", (next) => {
      setHud(next);
      if (next.matchOver && !savedMatchRef.current) {
        savedMatchRef.current = true;
        recordBlitzRun({
          id: `battle-${Date.now()}`,
          preset: next.booyah ? "Battlezone BOOYAH!" : "Battlezone Skirmish",
          count: Math.max(1, next.kills + next.tasksCleared),
          averageEfficiency: Math.min(100, 65 + next.tasksCleared * 10),
          xpEarned: Math.max(15, next.xp + next.kills * 25),
          seconds: 90,
        });
      }
    });

    const unsubGate = gameEvents.on("battle:task_gate", (payload) => {
      setActiveGate(payload);
    });

    return () => {
      unsubHud();
      unsubGate();
    };
  }, []);

  const leaveBattlezone = () => {
    if (!savedMatchRef.current && (hud.kills > 0 || hud.tasksCleared > 0)) {
      savedMatchRef.current = true;
      recordBlitzRun({
        id: `battle-${Date.now()}`,
        preset: "Battlezone Skirmish",
        count: Math.max(1, hud.kills + hud.tasksCleared),
        averageEfficiency: Math.min(100, 60 + hud.tasksCleared * 10),
        xpEarned: Math.max(10, hud.xp),
        seconds: 45,
      });
    }
    setActiveGate(null);
    setScreen("worldmap");
  };

  const restartMatch = () => {
    savedMatchRef.current = false;
    setActiveGate(null);
    gameEvents.emit("battle:action", "restart");
  };

  const handleGateResolved = (res) => {
    setActiveGate(null);
    gameEvents.emit("battle:task_result", res);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-3 md:p-5">
      {/* Top PUBG/Free Fire Tactical HUD */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto hud-panel flex flex-wrap items-center gap-3.5 rounded-xl px-4 py-2.5">
          <div className="flex items-center gap-1.5 font-mono text-sm">
            <Users className="h-4 w-4 text-sky-400" />
            <span className="text-slate-400">ALIVE</span>
            <strong className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-300">
              {hud.aliveCount}
            </strong>
          </div>
          <div className="flex items-center gap-1.5 font-mono text-sm">
            <Skull className="h-4 w-4 text-rose-400" />
            <span className="text-slate-400">KILLS</span>
            <strong className="text-white">{hud.kills}</strong>
          </div>
          <div className="flex items-center gap-1.5 font-mono text-sm text-emerald-400">
            <Heart className="h-4 w-4 fill-rose-500 text-rose-400" />
            <strong>{hud.hp} HP</strong>
          </div>
          <div className="flex items-center gap-1.5 font-mono text-sm text-sky-300">
            <Shield className="h-4 w-4" />
            <strong>{hud.armor}</strong>
          </div>
          <div className="flex items-center gap-1 font-mono text-sm text-amber-400">
            <Coins className="h-4 w-4" />
            <strong>+{hud.coins}</strong>
          </div>
          <div className="font-mono text-xs text-slate-300">
            ZONE <strong className="text-sky-300">{hud.zoneRadius}m</strong>
          </div>
        </div>

        {/* Live Kill Feed & Mascot Tactical Comms */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <div className="hud-panel hidden max-w-md items-center gap-2.5 rounded-xl px-3 py-1.5 md:flex">
              <MascotBot
                mood={hud.bannerTone === "danger" ? "warning" : hud.bannerTone === "success" ? "happy" : "idle"}
                size="sm"
                decorative
              />
              <p className="text-xs font-medium text-slate-100">{hud.banner}</p>
            </div>
            <Button
              variant="destructive"
              size="sm"
              className="pointer-events-auto font-semibold"
              onClick={leaveBattlezone}
            >
              <LogOut className="mr-1.5 h-4 w-4" /> Leave Battlezone
            </Button>
          </div>

          {/* Mini-Map Radar + Weapon Readout */}
          <div className="hud-panel hidden flex-col items-center rounded-xl p-2 sm:flex">
            <div className="relative h-24 w-32 overflow-hidden rounded-lg border border-slate-700 bg-slate-950/90">
              {/* Safe zone circle on radar */}
              <div
                className="absolute rounded-full border border-sky-400/70"
                style={{
                  left: `${(800 / 1600) * 100}%`,
                  top: `${(600 / 1200) * 100}%`,
                  width: `${((hud.zoneRadius * 2) / 1600) * 100}%`,
                  height: `${((hud.zoneRadius * 2) / 1200) * 100}%`,
                  transform: "translate(-50%, -50%)",
                }}
              />
              {/* Enemy dots */}
              {hud.botsPos.map((b, i) => (
                <span
                  key={i}
                  className={`absolute h-1.5 w-1.5 rounded-full ${
                    b.isBoss ? "bg-amber-400" : "bg-rose-500"
                  }`}
                  style={{
                    left: `${(b.x / 1600) * 100}%`,
                    top: `${(b.y / 1200) * 100}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                />
              ))}
              {/* Player dot */}
              <span
                className="absolute h-2.5 w-2.5 rounded-full border border-white bg-emerald-400 shadow"
                style={{
                  left: `${(hud.playerPos.x / 1600) * 100}%`,
                  top: `${(hud.playerPos.y / 1200) * 100}%`,
                  transform: "translate(-50%, -50%)",
                }}
              />
            </div>
            <p className="mt-1 font-mono text-[10px] text-amber-300">
              {hud.weaponName} · {hud.ammo} AMMO
            </p>
          </div>
        </div>
      </div>

      {/* Mandatory Dynamic AI Efficiency Gate Modal Before Every Battle Task */}
      {activeGate && !hud.matchOver && (
        <div className="pointer-events-auto mx-auto my-auto w-full max-w-2xl">
          <EfficiencyGatePanel
            taskType={activeGate.taskType}
            difficulty={activeGate.difficulty}
            combatContext={activeGate.combatContext}
            allowRetryOnWrong={false}
            decorativeMascot
            onResolved={handleGateResolved}
          />
        </div>
      )}

      {/* Match Complete / BOOYAH Overlay */}
      {hud.matchOver && (
        <div className="game-dialogue-box pointer-events-auto mx-auto my-auto w-full max-w-md rounded-2xl p-6 text-center shadow-2xl">
          {hud.booyah ? (
            <Trophy className="mx-auto h-12 w-12 text-amber-400" />
          ) : (
            <MascotBot mood="warning" size="lg" className="mx-auto" decorative />
          )}
          <h2 className="mt-2 font-display text-3xl font-bold text-amber-300">
            {hud.booyah ? "BOOYAH! #1 VICTORY" : "ELIMINATED!"}
          </h2>
          <p className="mt-2 text-sm text-slate-200">
            Eliminations: <strong className="text-white">{hud.kills}</strong> · AI Tasks Cleared:{" "}
            <strong className="text-emerald-400">{hud.tasksCleared}</strong> · Coins:{" "}
            <strong className="text-amber-400">+{hud.coins}</strong>
          </p>
          <p className="mt-2 inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/20 px-3 py-1 font-mono text-xs text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" /> Earned +{hud.xp} Combat XP!
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Button variant="outline" onClick={leaveBattlezone}>
              Leave to Sector Map
            </Button>
            <Button variant="hero" onClick={restartMatch}>
              <RotateCcw className="mr-1.5 h-4 w-4" /> Drop Again
            </Button>
          </div>
        </div>
      )}

      {/* Bottom Tactical Action Bar (All Tasks Trigger AI Efficiency Gate!) */}
      <div className="flex flex-col items-center gap-2">
        {hud.nearCrateLabel && !activeGate && !hud.matchOver && (
          <div className="rounded-full border border-amber-400/70 bg-slate-950/90 px-4 py-1 font-mono text-xs text-amber-300 shadow">
            Near {hud.nearCrateLabel} — Press <strong>[E]</strong> or click Supply Loot (AI Question Required)
          </div>
        )}

        <div className="hud-panel pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl px-3 py-2">
          <Button
            size="sm"
            variant="hero"
            disabled={Boolean(activeGate) || hud.matchOver}
            onClick={() => gameEvents.emit("battle:action", "task:loot_drop")}
          >
            <Package className="mr-1.5 h-4 w-4" /> Supply Loot [E]
          </Button>
          <Button
            size="sm"
            variant="default"
            disabled={Boolean(activeGate) || hud.matchOver}
            onClick={() => gameEvents.emit("battle:action", "task:medkit_heal")}
          >
            <Plus className="mr-1.5 h-4 w-4" /> Medkit ({hud.medkits}) [H]
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={Boolean(activeGate) || hud.matchOver}
            onClick={() => gameEvents.emit("battle:action", "task:airstrike")}
          >
            <Crosshair className="mr-1.5 h-4 w-4 text-sky-400" /> Airstrike [Q]
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={Boolean(activeGate) || hud.matchOver}
            onClick={() => gameEvents.emit("battle:action", "task:finisher")}
          >
            <Zap className="mr-1.5 h-4 w-4 text-amber-400" /> Finisher [F]
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={Boolean(activeGate) || hud.matchOver}
            onClick={() => gameEvents.emit("battle:action", "fire_grenade")}
          >
            <Bomb className="mr-1.5 h-4 w-4 text-orange-400" /> Frag ({hud.grenades}) [G]
          </Button>
          <span className="hidden pl-2 font-mono text-[11px] text-slate-400 lg:inline">
            WASD Move · Mouse Aim + Click/Space Shoot · Shift Dash
          </span>
        </div>
      </div>
    </div>
  );
}
