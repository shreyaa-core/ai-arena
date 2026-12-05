import { Play, Compass, Swords, Settings, HelpCircle, Info, ShieldCheck, Zap, UserCheck, Coins, Crosshair } from "lucide-react";
import { Button } from "../ui/button.jsx";
import { useGame } from "../../context/GameContext.jsx";
import { playClick } from "../../utils/sound.js";
import { MascotBot } from "./MascotBot.jsx";

export function TitleScreen() {
  const {
    state,
    stats,
    hasProgress,
    t,
    recommended,
    serverHealth,
    authUser,
    setScreen,
    enterWorldMap,
    openMission,
    setActiveModal,
  } = useGame();

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 md:p-8">
      {/* Top Bar: Tactical Comms & Pilot Profile */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto hud-panel flex items-center gap-3 rounded-xl px-4 py-2 text-xs text-slate-100">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              serverHealth.groqConfigured ? "bg-emerald-400" : "bg-amber-400"
            }`}
          />
          <span>
            {serverHealth.groqConfigured ? t.liveAiReadyNotice : t.simulationModeNotice}
          </span>
          <span className="flex items-center gap-1 border-l border-slate-700 pl-3 font-mono text-amber-300">
            <Coins className="h-3.5 w-3.5" /> {state.coins ?? 100}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            playClick();
            setActiveModal({ type: "auth" });
          }}
          className="pointer-events-auto hud-panel flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400"
        >
          <UserCheck className="h-4 w-4 text-amber-400" />
          <span>{authUser ? authUser.alias : state.profile?.alias || t.accountSignIn}</span>
        </button>
      </div>

      {/* Centered PUBG / Free Fire Battlegrounds Hero Stack */}
      <div className="pointer-events-auto mx-auto my-auto flex w-full max-w-xl flex-col items-center text-center">
        <div className="mb-6 flex flex-col items-center">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border-2 border-amber-500/60 bg-[#151D28]/95 px-4 py-1 font-mono text-xs uppercase tracking-[0.2em] text-amber-300 shadow-lg">
            <Crosshair className="h-3.5 w-3.5 text-emerald-400" /> Tactical Battlegrounds · 16-Bot Survival
          </div>

          <div className="flex items-center gap-4">
            <MascotBot mood="happy" size="lg" decorative />
            <div>
              <h1 className="temple-title-crest font-display text-5xl font-bold tracking-wider text-amber-300 md:text-7xl">
                {t.gameTitle}
              </h1>
              <p className="mt-1 text-sm font-medium text-slate-200 md:text-base">
                Parachute in, answer dynamic AI Efficiency gates for every task &amp; claim #1 BOOYAH!
              </p>
            </div>
          </div>
        </div>

        {/* Primary Battlezone & Tactical Mission Launch Controls */}
        <div className="w-full max-w-md space-y-3">
          <Button
            size="lg"
            variant="hero"
            className="h-14 w-full justify-between rounded-xl px-6 text-lg tracking-wide uppercase"
            onClick={() => {
              playClick();
              setScreen("battle");
            }}
          >
            <span className="flex items-center gap-3">
              <Crosshair className="h-6 w-6" />
              PUBG / Free Fire Battlezone
            </span>
            <span className="rounded-md bg-[#0B1017]/25 px-2.5 py-0.5 font-mono text-xs font-bold">
              DROP IN!
            </span>
          </Button>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {hasProgress && (
              <Button
                size="lg"
                variant="default"
                className="justify-between text-sm"
                onClick={() => {
                  playClick();
                  enterWorldMap();
                }}
              >
                <span className="flex items-center gap-2">
                  <Compass className="h-4 w-4" />
                  {t.continueAdventure}
                </span>
                <span className="font-mono text-xs opacity-90">Lv.{stats.rank.level}</span>
              </Button>
            )}

            <Button
              size="lg"
              variant={hasProgress ? "outline" : "default"}
              className={`justify-between text-sm ${hasProgress ? "" : "sm:col-span-2"}`}
              onClick={() => {
                playClick();
                setActiveModal({ type: "onboarding" });
              }}
            >
              <span className="flex items-center gap-2">
                <Play className="h-4 w-4" />
                {hasProgress ? "Customize Fighter" : t.playGame}
              </span>
              <span className="font-mono text-xs opacity-80">Sector Missions</span>
            </Button>
          </div>

          {/* Secondary Combat & Lab Terminals */}
          <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
            <Button
              variant="outline"
              size="sm"
              className="justify-center gap-1.5"
              onClick={() => {
                playClick();
                setActiveModal({ type: "playground" });
              }}
            >
              <Zap className="h-3.5 w-3.5 text-emerald-400" />
              {t.trainingGrounds}
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="justify-center gap-1.5"
              onClick={() => {
                playClick();
                openMission(recommended, "training");
              }}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
              {t.quickChallenge}
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="justify-center gap-1.5"
              onClick={() => {
                playClick();
                setActiveModal({ type: "duel" });
              }}
            >
              <Swords className="h-3.5 w-3.5 text-sky-400" />
              {t.multiplayerArena}
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="justify-center gap-1.5"
              onClick={() => {
                playClick();
                setActiveModal({ type: "blitz" });
              }}
            >
              <Zap className="h-3.5 w-3.5 text-orange-400" />
              {t.blitzMode}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                playClick();
                setActiveModal({ type: "settings" });
              }}
            >
              <Settings className="mr-1.5 h-4 w-4" />
              {t.settings}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                playClick();
                setActiveModal({ type: "howto" });
              }}
            >
              <HelpCircle className="mr-1.5 h-4 w-4" />
              {t.howToPlay}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                playClick();
                setActiveModal({ type: "credits" });
              }}
            >
              <Info className="mr-1.5 h-4 w-4" />
              {t.credits}
            </Button>
          </div>
        </div>
      </div>

      {/* Bottom Tactical Key Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300/80">
        <span>WASD: Move · Mouse/Space: Shoot · E/H/Q/F: Dynamic AI Task Gates · G: Grenade</span>
        <span className="font-mono">AI Arena Battlegrounds · v2.0</span>
      </div>
    </div>
  );
}
