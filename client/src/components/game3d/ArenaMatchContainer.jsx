import React, { useCallback, useEffect, useRef, useState } from "react";
import { Award, CheckCircle2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { useGame } from "../../context/GameContext.jsx";
import { ArenaWorld3D } from "../../game3d/ArenaWorld3D.jsx";
import { api } from "../../services/apiClient.js";
import { getSocket } from "../../services/socketService.js";
import { playMatchOutcome, playRewardSound, startAmbientMusic, stopAmbientMusic } from "../../utils/audio3d.js";
import { Button } from "../ui/button.jsx";
import { ChallengeTerminalModal } from "./ChallengeTerminalModal.jsx";
import { GameHud3D } from "./GameHud3D.jsx";

class MatchViewportGuard extends React.Component {
  constructor(props) {
    super(props);
    this.state = { err: false };
  }
  static getDerivedStateFromError() {
    return { err: true };
  }
  render() {
    if (this.state.err) {
      return (
        <div className="flex h-full items-center justify-center bg-[#0D1014] text-xs uppercase tracking-widest text-[#8F9AA8]">
          3D Arena Simulation Active
        </div>
      );
    }
    return this.props.children;
  }
}

export function ArenaMatchContainer() {
  const {
    selectedMode,
    loadout,
    unlockedItemIds,
    settings,
    activeMission,
    multiplayerRoom,
    setMultiplayerRoom,
    setScreen,
    recordMatchOutcome,
    applyRewardDelta,
    updateLoadout,
  } = useGame();

  const [hud, setHud] = useState({
    hp: 100,
    maxHp: 100,
    shield: 50,
    maxShield: 50,
    mag: 30,
    reserve: 120,
    reloading: false,
    kills: 0,
    aliveCount: 7,
    playerPos: { x: 0, y: 0, z: 20 },
    headingRad: Math.PI,
    nearestTask: null,
    enemies: [],
    zoneRadius: 78,
    measuredFps: 60,
    sprinting: false,
  });

  const [elapsedSec, setElapsedSec] = useState(0);
  const [paused, setPaused] = useState(false);
  const [showInventory, setShowInventory] = useState(false);
  const [showControlsGuide, setShowControlsGuide] = useState(false);
  const [showFullMap, setShowFullMap] = useState(false);
  const [mapZoom, setMapZoom] = useState(1);
  const [activeChallenge, setActiveChallenge] = useState(null);
  const [pendingTask, setPendingTask] = useState(null);
  const [unlockedTaskIds, setUnlockedTaskIds] = useState([]);
  const [damageMultiplier, setDamageMultiplier] = useState(1);
  const [hitmarkerVisible, setHitmarkerVisible] = useState(false);
  const [challengeToast, setChallengeToast] = useState("");
  const [aeiHistory, setAeiHistory] = useState([]);
  const [matchResult, setMatchResult] = useState(null);
  const [matchRunKey, setMatchRunKey] = useState(0);
  const [remotePlayers, setRemotePlayers] = useState([]);
  const combatActionsRef = useRef(null);

  useEffect(() => {
    startAmbientMusic();
    return () => stopAmbientMusic();
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      if (!paused && !activeChallenge && !matchResult) {
        setElapsedSec((s) => s + 1);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [paused, activeChallenge, matchResult]);

  // Escape, Tab, Controls Guide (H/F1), Map (M), & Map Zoom ([ / ]) key listeners
  useEffect(() => {
    const onKey = (e) => {
      if (e.code === "Escape" && !activeChallenge && !matchResult) {
        if (showControlsGuide) {
          setShowControlsGuide(false);
          return;
        }
        if (showFullMap) {
          setShowFullMap(false);
          return;
        }
        setPaused((p) => !p);
      }
      if (e.code === (settings.keybindings?.inventory || "Tab") && !activeChallenge && !matchResult) {
        e.preventDefault();
        setShowInventory((v) => !v);
      }
      if (
        (e.code === "KeyH" || e.code === "F1" || (e.key || "").toLowerCase() === "h") &&
        !activeChallenge &&
        !matchResult &&
        !paused
      ) {
        e.preventDefault();
        setShowControlsGuide((v) => !v);
      }
      if (
        (e.code === (settings.keybindings?.map || "KeyM") || (e.key || "").toLowerCase() === "m") &&
        !activeChallenge &&
        !matchResult &&
        !paused
      ) {
        e.preventDefault();
        setShowFullMap((v) => !v);
      }
      if (e.code === "BracketRight" || e.key === "=" || e.key === "+") {
        setMapZoom((z) => Math.min(4, +(z + 0.5).toFixed(1)));
      }
      if (e.code === "BracketLeft" || e.key === "-") {
        setMapZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeChallenge, matchResult, paused, showFullMap, showControlsGuide, settings.keybindings]);

  // Socket multiplayer state sync
  useEffect(() => {
    if (!multiplayerRoom?.code) return;
    const sock = getSocket();
    const onRoomUpdate = (room) => {
      setRemotePlayers((room.players || []).filter((p) => p.socketId !== sock.id));
    };
    const onPlayerMoved = (mv) => {
      setRemotePlayers((prev) =>
        prev.map((p) => (p.socketId === mv.socketId ? { ...p, pos: mv.pos, rotY: mv.rotY, animState: mv.animState } : p)),
      );
    };
    const onRoomEvent = (ev) => {
      if (ev?.type === "task_unlocked") {
        setChallengeToast(`${ev.alias} authorized ${ev.taskType}`);
      }
    };
    sock.on("room:update", onRoomUpdate);
    sock.on("player:moved", onPlayerMoved);
    sock.on("room:event", onRoomEvent);
    return () => {
      sock.off("room:update", onRoomUpdate);
      sock.off("player:moved", onPlayerMoved);
      sock.off("room:event", onRoomEvent);
    };
  }, [multiplayerRoom?.code]);

  const handleRequestTaskChallenge = useCallback(
    async (taskObj) => {
      if (!taskObj || activeChallenge || matchResult) return;
      try {
        const res = await api.requestChallenge({
          taskType: taskObj.taskType,
          taskTargetId: taskObj.id,
          mode: selectedMode,
          combatContext: `${taskObj.label} · HP ${hud.hp} · Kills ${hud.kills}`,
        });
        setPendingTask(taskObj);
        setActiveChallenge(res.challenge);
      } catch (err) {
        toast.error(err?.message || "Unable to open AI Clearance Terminal.");
      }
    },
    [activeChallenge, matchResult, selectedMode, hud.hp, hud.kills],
  );

  const finalizeMatch = useCallback(
    async ({ won, reason }) => {
      if (matchResult) return;
      playMatchOutcome(won);
      if (document.pointerLockElement) document.exitPointerLock?.();

      const avgAei =
        aeiHistory.length > 0
          ? Math.round(aeiHistory.reduce((s, r) => s + r.overallAei, 0) / aeiHistory.length)
          : 0;

      const summary = {
        mode: selectedMode,
        won,
        reason,
        kills: hud.kills,
        tasksUnlocked: unlockedTaskIds.length,
        survivedSeconds: elapsedSec,
        aeiMatchScore: avgAei,
        aeiHistory,
        xpEarned: hud.kills * 20 + unlockedTaskIds.length * 15 + (won ? 80 : 25),
        creditsEarned: hud.kills * 10 + unlockedTaskIds.length * 10 + (won ? 50 : 15),
      };

      setMatchResult(summary);
      await recordMatchOutcome(summary);
    },
    [matchResult, aeiHistory, selectedMode, hud.kills, unlockedTaskIds.length, elapsedSec, recordMatchOutcome],
  );

  const handleChallengeSuccess = async (submitRes) => {
    const taskObj = pendingTask;
    if (!taskObj) return;

    try {
      // Enforce server unlock token consumption before granting gameplay privilege
      await api.consumeUnlock({
        unlockToken: submitRes.unlockToken,
        taskType: taskObj.taskType,
        taskTargetId: taskObj.id,
      });

      setUnlockedTaskIds((prev) => Array.from(new Set([...prev, taskObj.id])));
      if (submitRes.aei) {
        setAeiHistory((prev) => [...prev, submitRes.aei]);
      }
      applyRewardDelta({
        xp: submitRes.earnedXp || 40,
        credits: submitRes.earnedCredits || 25,
        aeiScore: submitRes.aei?.overallAei,
        aeiBand: submitRes.aei?.band,
      });

      playRewardSound();
      if (taskObj.taskType === "unlock_supply_crate") combatActionsRef.current?.refillSupply?.();
      if (taskObj.taskType === "repair_equipment") combatActionsRef.current?.repairFull?.();
      if (taskObj.taskType === "upgrade_equipment") setDamageMultiplier((m) => Math.min(1.8, m + 0.35));
      if (taskObj.taskType === "obtain_equipment") {
        updateLoadout({ primaryWeaponId: "weapon-m24" });
        combatActionsRef.current?.restoreWeaponSwap?.();
      }
      if (taskObj.taskType === "access_intel") {
        applyRewardDelta({ credits: 80 });
      }
      if (taskObj.taskType === "unlock_vehicle") {
        applyRewardDelta({ credits: 60 });
      }
      if (taskObj.taskType === "unlock_extraction") {
        setActiveChallenge(null);
        setPendingTask(null);
        finalizeMatch({ won: true, reason: "Extraction Authorized & Secured" });
        return;
      }

      if (multiplayerRoom?.code) {
        getSocket().emit("player:task_unlocked", { code: multiplayerRoom.code, taskType: taskObj.taskType });
      }

      setChallengeToast(`${taskObj.label} Unlocked (+${submitRes.earnedXp} XP)`);
      setTimeout(() => setChallengeToast(""), 3500);
      setActiveChallenge(null);
      setPendingTask(null);
    } catch (err) {
      toast.error(err?.message || "Server unlock verification failed.");
    }
  };

  const requiredTreasureKills = hud.treasure?.requiredKills ?? (selectedMode === "training-ground" ? 1 : 3);
  const treasureReady = Boolean(hud.treasure?.unlocked);
  const objectiveText =
    activeMission?.objectiveSummary ||
    (treasureReady
      ? "GOLDEN KALASH UNLOCKED! Follow the Golden Beacon to North Chowk and press [E] to claim it!"
      : selectedMode === "training-ground"
        ? `Pokhran Drill (${hud.kills}/${requiredTreasureKills} kill), collect Loots & claim the Golden Kalash [E].`
        : `Mission: Defeat hostiles (${hud.kills}/${requiredTreasureKills}) to unlock the Golden Kalash Treasure, loot guns/mags & stay inside shrinking zone.`);

  const isSimulationPaused =
    paused || showInventory || showFullMap || showControlsGuide || Boolean(activeChallenge) || Boolean(matchResult);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0D1014]">
      <MatchViewportGuard>
        <ArenaWorld3D
          key={matchRunKey}
          mode={selectedMode}
          loadout={loadout}
          unlockedItemIds={unlockedItemIds}
          settings={settings}
          paused={isSimulationPaused}
          unlockedTaskIds={unlockedTaskIds}
          damageMultiplier={damageMultiplier}
          onHudUpdate={setHud}
          onRequestTaskChallenge={handleRequestTaskChallenge}
          onHitEnemy={() => {
            setHitmarkerVisible(true);
            setTimeout(() => setHitmarkerVisible(false), 120);
          }}
          onMatchEnd={finalizeMatch}
          combatActionsRef={combatActionsRef}
          multiplayerRoom={multiplayerRoom}
          remotePlayers={remotePlayers}
        />
      </MatchViewportGuard>

      {!matchResult && (
        <GameHud3D
          mode={selectedMode}
          loadout={loadout}
          settings={settings}
          hud={hud}
          elapsedSec={elapsedSec}
          objectiveText={objectiveText}
          hitmarkerVisible={hitmarkerVisible}
          challengeToast={challengeToast}
          paused={paused}
          showInventory={showInventory}
          showControlsGuide={showControlsGuide}
          showFullMap={showFullMap}
          mapZoom={mapZoom}
          onZoomMap={(delta) => setMapZoom((z) => Math.max(1, Math.min(4, +(z + delta).toFixed(1))))}
          onSetMapZoom={setMapZoom}
          onToggleMap={() => setShowFullMap((v) => !v)}
          onToggleControls={() => setShowControlsGuide((v) => !v)}
          onTogglePause={() => setPaused((p) => !p)}
          onToggleInventory={() => setShowInventory((v) => !v)}
          onTriggerNearestTask={() => handleRequestTaskChallenge(hud.nearestTask)}
          onInteractOrClaim={() => combatActionsRef.current?.interactOrClaim?.()}
          onMeleeAction={(kind) => combatActionsRef.current?.[kind]?.()}
          onFireAction={() => combatActionsRef.current?.fireShot?.()}
          onReloadAction={() => combatActionsRef.current?.reloadMag?.()}
          onToggleScope={() => combatActionsRef.current?.toggleScope?.()}
          onToggleSprint={() => combatActionsRef.current?.toggleSprint?.()}
          onSelectWeapon={(slotIdx) => combatActionsRef.current?.switchWeapon?.(slotIdx)}
          onExitMatch={() => {
            setMultiplayerRoom(null);
            setScreen("lobby");
          }}
        />
      )}

      {/* Server-Validated AI Efficiency Terminal Overlay */}
      {activeChallenge && !matchResult && (
        <ChallengeTerminalModal
          challenge={activeChallenge}
          onSuccessUnlock={handleChallengeSuccess}
          onRerequest={() => handleRequestTaskChallenge(pendingTask)}
          onClose={() => {
            setActiveChallenge(null);
            setPendingTask(null);
          }}
        />
      )}

      {/* Post-Match Performance & Separate 6-Dimension AEI Summary */}
      {matchResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true">
          <div className="tactical-panel w-full max-w-xl border-[#D99B26] p-6">
            <div className="flex items-center justify-between border-b border-[#2C3542] pb-3">
              <div>
                <p className="font-mono text-xs uppercase text-[#D99B26]">
                  {matchResult.won ? "Operation Complete" : "Operation Terminated"}
                </p>
                <h2 className="font-display text-2xl font-bold uppercase text-white">
                  {matchResult.won ? "Extraction Victory" : "Operator Down"}
                </h2>
              </div>
              <Award className={`h-9 w-9 ${matchResult.won ? "text-[#D99B26]" : "text-[#64748B]"}`} />
            </div>

            <p className="mt-3 text-xs text-[#94A3B8]">{matchResult.reason}</p>

            {/* Separated Scores: Combat Performance vs AI Efficiency Index */}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="border border-[#28313D] bg-[#10141A] p-3.5">
                <h3 className="font-mono text-xs uppercase text-[#8F9AA8]">Combat Performance</h3>
                <div className="mt-2 space-y-1 text-xs text-white">
                  <div className="flex justify-between"><span>Hostiles Neutralized</span><strong>{matchResult.kills}</strong></div>
                  <div className="flex justify-between"><span>Tasks Authorized</span><strong>{matchResult.tasksUnlocked}</strong></div>
                  <div className="flex justify-between"><span>Time Elapsed</span><strong>{matchResult.survivedSeconds}s</strong></div>
                </div>
              </div>

              <div className="border border-[#3F4A3C] bg-[#131914] p-3.5">
                <h3 className="font-mono text-xs uppercase text-[#D99B26]">AI Efficiency Index (AEI)</h3>
                <div className="mt-1 font-mono text-3xl font-bold text-white">{matchResult.aeiMatchScore}/100</div>
                <p className="mt-1 text-[11px] text-[#94A3B8]">
                  Scored across Accuracy (35%), Quality (25%), Tools (15%), Tokens (10%), Speed (10%), Responsible AI (5%).
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border border-[#28313D] bg-[#141A21] px-4 py-2.5 font-mono text-xs">
              <span className="flex items-center gap-1.5 text-[#4ADE80]">
                <CheckCircle2 className="h-4 w-4" /> Rewards Credited
              </span>
              <span className="text-[#D99B26]">+{matchResult.xpEarned} XP · +{matchResult.creditsEarned} Credits</span>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setScreen("lobby")}>
                Return to Lobby
              </Button>
              <Button
                variant="hero"
                onClick={() => {
                  setMatchResult(null);
                  setUnlockedTaskIds([]);
                  setAeiHistory([]);
                  setElapsedSec(0);
                  setPaused(false);
                  setMatchRunKey((k) => k + 1);
                }}
              >
                <RotateCcw className="h-4 w-4" /> Deploy Again
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
