import React, { useState } from "react";
import { Crosshair, Play, Settings, Shield, Sliders, Trophy, User, Briefcase, Target, Terminal } from "lucide-react";
import { CHARACTER_ARCHETYPES, GAME_MODES, outfitById, weaponById, armorById } from "../../data/armory.js";
import { useGame } from "../../context/GameContext.jsx";
import { LobbyScene3D } from "../../game3d/LobbyScene3D.jsx";
import { playClick } from "../../utils/audio3d.js";
import { Button } from "../ui/button.jsx";
import { LobbyModals } from "./LobbyModals.jsx";

class ViewportErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div
          className="absolute inset-0 flex items-center justify-center bg-[#0D1014] text-xs uppercase tracking-widest text-[#64748B]"
          aria-label="3D Viewport Fallback"
        >
          3D Viewport Standby
        </div>
      );
    }
    return this.props.children;
  }
}

const MATRIX_ROWS = [
  "1 8 0 7 9 1 0 2 4 2 4 2 5 9 3",
  "7 7 9 8 2 9 7 1 9 7 4 8 8 1 4",
  "3 9 0 0 M C K E N N [E] 8 5 6 3",
  "7 3 1 9 6 1 0 0 4 1 4 0 2 3 1",
  "4 1 7 1 5 3 0 3 7 2 8 9 7 0 6",
];

export function LobbyScreen() {
  const {
    profile,
    loadout,
    updateLoadout,
    settings,
    selectedMode,
    setSelectedMode,
    setActiveMenu,
    launchMatch,
    multiplayerRoom,
  } = useGame();

  const [highlightRow, setHighlightRow] = useState(2);

  const currentMode = GAME_MODES.find((m) => m.id === selectedMode) || GAME_MODES[0];
  const weapon = weaponById(loadout.primaryWeaponId);
  const armor = armorById(loadout.armorId);
  const outfit = outfitById(loadout.outfitId);

  const handlePlay = () => {
    playClick();
    if (["battle-royale", "squad", "ranked"].includes(selectedMode) && !multiplayerRoom) {
      setActiveMenu("multiplayer");
      return;
    }
    launchMatch(selectedMode);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0D1014] text-[#E6EBF2]">
      {/* Live Playable Third-Person 3D Outpost Alley Landing Viewport */}
      <ViewportErrorBoundary>
        <LobbyScene3D loadout={loadout} graphicsPreset={settings.graphicsPreset} />
      </ViewportErrorBoundary>

      {/* Landing Overlay UI Shell */}
      <div className="pointer-events-none relative z-10 flex h-full flex-col justify-between p-5 md:p-7">
        {/* Top Bar: Logo, Navigation, Profile & Currency */}
        <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-4 border-b border-[#2A3340] bg-[#0D1014]/88 px-5 py-3">
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2.5">
              <Crosshair className="h-5 w-5 text-[#D99B26]" />
              <h1 className="font-display text-2xl font-bold uppercase tracking-[0.14em] text-white">
                AI ARENA
              </h1>
            </div>

            <nav className="flex flex-wrap items-center gap-1" aria-label="Lobby Navigation">
              <Button variant="ghost" size="sm" onClick={() => { playClick(); setActiveMenu("customize"); }}>
                <Sliders className="h-3.5 w-3.5" /> Customize
              </Button>
              <Button variant="ghost" size="sm" onClick={() => { playClick(); setActiveMenu("missions"); }}>
                <Target className="h-3.5 w-3.5" /> Missions
              </Button>
              <Button variant="ghost" size="sm" onClick={() => { playClick(); setActiveMenu("inventory"); }}>
                <Briefcase className="h-3.5 w-3.5" /> Inventory
              </Button>
              <Button variant="ghost" size="sm" onClick={() => { playClick(); setActiveMenu("leaderboard"); }}>
                <Trophy className="h-3.5 w-3.5" /> Leaderboard
              </Button>
              <Button variant="ghost" size="sm" onClick={() => { playClick(); setActiveMenu("settings"); }}>
                <Settings className="h-3.5 w-3.5" /> Settings
              </Button>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="border border-[#2C3542] bg-[#151B22] px-3 py-1.5 font-mono text-xs uppercase tracking-wider text-[#D99B26]">
              Credits: <strong className="text-white">{profile.credits}</strong>
            </div>

            <button
              type="button"
              onClick={() => { playClick(); setActiveMenu("auth"); }}
              className="flex items-center gap-2.5 border border-[#2C3542] bg-[#151B22] px-3.5 py-1.5 text-left hover:border-[#D99B26]"
            >
              <User className="h-4 w-4 text-[#D99B26]" />
              <div className="leading-tight">
                <div className="text-xs font-bold uppercase tracking-wide text-white">{profile.alias}</div>
                <div className="font-mono text-[11px] text-[#8F9AA8]">Lv.{profile.level}</div>
              </div>
            </button>
          </div>
        </header>

        {/* Right-Side Featured In-World CRT Restricted Area Terminal (Reference Landing Panel) */}
        <div className="my-auto flex items-center justify-between gap-6">
          {/* Left Callout Tag over Live Third-Person Gameplay */}
          <div className="hidden max-w-xs border-l-2 border-[#D99B26] bg-[#0D1014]/75 px-4 py-3 md:block">
            <div className="font-mono text-[11px] uppercase tracking-widest text-[#D99B26]">
              Actual Third-Person Gameplay
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#E2E8F0]">
              Movement, exploration, combat and mission objectives across Sector Zero Outpost.
            </p>
          </div>

          {/* Right Compact Restricted Area Terminal Display */}
          <div className="pointer-events-auto hidden w-80 border-4 border-[#59626C] bg-[#2D333B] p-1.5 shadow-2xl lg:block">
            <div className="mb-1 flex items-center justify-between bg-[#1C2127] px-2 py-0.5 font-mono text-[10px]">
              <span className="bg-[#9E2424] px-1.5 py-0.5 font-bold uppercase text-white">RESTRICTED AREA</span>
              <span className="text-[#9AA5B4]">INTEGRATED AI CHALLENGE</span>
            </div>
            <div
              className="border border-[#166D6B] bg-[#061D22] p-2.5 font-mono text-[11px] text-[#5EEAD4]"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(22, 145, 140, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(22, 145, 140, 0.08) 1px, transparent 1px)",
                backgroundSize: "14px 14px",
              }}
            >
              <div className="mb-1.5 flex items-center justify-between border-b border-[#145858] pb-1 text-[10px]">
                <span className="flex items-center gap-1 text-[#EAB308]">
                  <Terminal className="h-3 w-3" /> CLEARANCE MATRIX
                </span>
                <span>UNLOCK TASK</span>
              </div>
              <div className="space-y-0.5">
                {MATRIX_ROWS.map((row, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setHighlightRow(idx)}
                    className={`block w-full px-1.5 py-0.5 text-center tracking-widest ${
                      highlightRow === idx
                        ? "border border-[#EAB308] bg-[#EAB308]/15 font-bold text-[#FEF08A]"
                        : "text-[#5EEAD4]/75 hover:text-[#CCFBF1]"
                    }`}
                  >
                    {row}
                  </button>
                ))}
              </div>
              <p className="mt-2 border-t border-[#145858] pt-1.5 text-[10px] text-[#99F6E4]">
                Solve tactical AI efficiency questions directly at in-world field terminals to authorize equipment, doors &amp; extraction.
              </p>
            </div>
          </div>
        </div>

        {/* Lower Left Loadout Readout, Center Roster Strip & Lower Right Mode Selector + Play */}
        <div className="mt-auto flex flex-col items-stretch justify-between gap-4 lg:flex-row lg:items-end">
          {/* Compact Equipped Operator Readout */}
          <div className="pointer-events-auto w-full max-w-xs border border-[#2B3440] bg-[#12171D]/90 p-3.5 text-xs">
            <div className="mb-2 flex items-center justify-between border-b border-[#252E39] pb-1.5 font-mono text-[11px] uppercase tracking-wider text-[#8F9AA8]">
              <span>Active Loadout</span>
              <span className="text-[#D99B26]">{outfit.name}</span>
            </div>
            <div className="space-y-1 text-[#CBD5E1]">
              <div className="flex justify-between">
                <span className="text-[#8F9AA8]">Primary</span>
                <span className="font-semibold text-white">{weapon.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8F9AA8]">Armor</span>
                <span className="font-semibold text-white">{armor.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8F9AA8]">AEI Rating</span>
                <span className="font-mono text-[#D99B26]">{profile.aeiScore}/100 ({profile.aeiBand})</span>
              </div>
            </div>
          </div>

          {/* Squad Roster Selector Strip */}
          <div className="pointer-events-auto hidden items-center gap-1.5 border border-[#2B3440] bg-[#10141A]/90 p-1.5 md:flex" role="group" aria-label="Quick Operator Roster">
            {CHARACTER_ARCHETYPES.map((op) => {
              const selected = loadout.characterArchetype === op.id;
              return (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => {
                    playClick();
                    updateLoadout({ characterArchetype: op.id });
                  }}
                  className={`border px-3 py-1.5 text-left text-xs transition-colors ${
                    selected
                      ? "border-[#D99B26] bg-[#3F4A3C] text-white"
                      : "border-[#252D38] bg-[#161C24] text-[#94A3B8] hover:text-white"
                  }`}
                >
                  <div className="font-bold uppercase tracking-wide">{op.name}</div>
                  <div className="font-mono text-[10px] text-[#D99B26]">{op.gender} · {op.role}</div>
                </button>
              );
            })}
          </div>

          {/* Right Tactical Launch Panel */}
          <div className="pointer-events-auto w-full max-w-md border border-[#2E3744] bg-[#12171D]/92 p-4">
            <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-wider text-[#8F9AA8]">
              <span>Deployment Mode</span>
              <span className="font-mono text-[#D99B26]">{currentMode.capacity}</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3" role="radiogroup" aria-label="Game Mode Selector">
              {GAME_MODES.map((m) => {
                const active = m.id === selectedMode;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      playClick();
                      setSelectedMode(m.id);
                    }}
                    className={`border px-2.5 py-2 text-left text-xs font-semibold uppercase tracking-wide transition-colors ${
                      active
                        ? "border-[#D99B26] bg-[#3F4A3C] text-white"
                        : "border-[#28313D] bg-[#161C24] text-[#9AA5B4] hover:border-[#4B5842] hover:text-white"
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <p className="mt-2.5 text-xs text-[#94A3B8]">{currentMode.description}</p>

            <div className="mt-3.5 flex items-center gap-2">
              <Button variant="hero" size="lg" className="w-full" onClick={handlePlay}>
                <Play className="h-4 w-4 fill-current" /> Play {currentMode.label}
              </Button>
              {["battle-royale", "squad", "ranked"].includes(selectedMode) && (
                <Button variant="outline" size="lg" onClick={() => setActiveMenu("multiplayer")}>
                  <Shield className="h-4 w-4" /> Room
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      <LobbyModals />
    </div>
  );
}
