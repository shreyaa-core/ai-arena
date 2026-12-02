import { Play, Compass, Swords, Settings, HelpCircle, Info, ShieldCheck, Zap, UserCheck, Coins, Flame } from "lucide-react";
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
      {/* Top Bar: Carved Temple Relic Status & Explorer Profile */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto hud-panel flex items-center gap-3 rounded-xl px-4 py-2 text-xs text-amber-100">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              serverHealth.groqConfigured ? "bg-emerald-400" : "bg-amber-400"
            }`}
          />
          <span>
            {serverHealth.groqConfigured ? t.liveAiReadyNotice : t.simulationModeNotice}
          </span>
          <span className="flex items-center gap-1 border-l border-amber-700/50 pl-3 font-mono text-amber-300">
            <Coins className="h-3.5 w-3.5" /> {state.coins ?? 100}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            playClick();
            setActiveModal({ type: "auth" });
          }}
          className="pointer-events-auto hud-panel flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-amber-100 hover:border-amber-400"
        >
          <UserCheck className="h-4 w-4 text-amber-400" />
          <span>{authUser ? authUser.alias : state.profile?.alias || t.accountSignIn}</span>
        </button>
      </div>

      {/* Centered Temple Run Hero Emblem & Launch Stack */}
      <div className="pointer-events-auto mx-auto my-auto flex w-full max-w-xl flex-col items-center text-center">
        {/* Carved Temple Title Banner */}
        <div className="mb-6 flex flex-col items-center">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border-2 border-amber-500/60 bg-[#2A1D13]/90 px-4 py-1 font-mono text-xs uppercase tracking-[0.22em] text-amber-300 shadow-lg">
            <Flame className="h-3.5 w-3.5 text-orange-400" /> Temple of AI Mastery
          </div>

          <div className="flex items-center gap-4">
            <MascotBot mood="happy" size="lg" decorative />
            <div>
              <h1 className="temple-title-crest font-display text-5xl font-bold tracking-wider text-amber-300 md:text-7xl">
                {t.gameTitle}
              </h1>
              <p className="mt-1 text-sm font-medium text-amber-100/90 md:text-base">
                Sprint ancient AI corridors, smash skill gates &amp; restore six lost temples!
              </p>
            </div>
          </div>
        </div>

        {/* Iconic Temple Run Center Launch Stack */}
        <div className="w-full max-w-md space-y-3">
          <Button
            size="lg"
            variant="hero"
            className="h-14 w-full justify-between rounded-xl px-6 text-lg tracking-wide uppercase"
            onClick={() => {
              playClick();
              setScreen("runner");
            }}
          >
            <span className="flex items-center gap-3">
              <Zap className="h-6 w-6" />
              Temple Run: AI Sprint
            </span>
            <span className="rounded-md bg-[#1B1006]/25 px-2.5 py-0.5 font-mono text-xs font-bold">
              RUN!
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
                {hasProgress ? "Customize Explorer" : t.playGame}
              </span>
              <span className="font-mono text-xs opacity-80">Story Temples</span>
            </Button>
          </div>

          {/* Stone Relic Secondary Tablets */}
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
              <Swords className="h-3.5 w-3.5 text-amber-300" />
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

      {/* Bottom Stone Footnote */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200/75">
        <span>A/D: Switch Lanes · W/Space: Jump · S: Slide · Explore 6 Temples</span>
        <span className="font-mono">AEI Relic System · Edition 2.0</span>
      </div>
    </div>
  );
}
