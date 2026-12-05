import { useState } from "react";
import { Shield, Heart, Crosshair, Pause, Package, Compass, Target, Settings, X } from "lucide-react";
import { buildMatchArsenal, weaponById } from "../../data/armory.js";
import { SettingsPanel } from "../lobby/LobbyModals.jsx";
import { Button } from "../ui/button.jsx";

function compassLabel(rad) {
  const deg = (((-rad * 180) / Math.PI) % 360 + 360) % 360;
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return `${dirs[Math.round(deg / 45) % 8]} ${Math.round(deg)}°`;
}

function formatTimer(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function GameHud3D({
  mode,
  loadout,
  settings,
  hud,
  elapsedSec,
  objectiveText,
  hitmarkerVisible,
  challengeToast,
  paused,
  onTogglePause,
  onToggleInventory,
  onTriggerNearestTask,
  onMeleeAction,
  onFireAction,
  onSelectWeapon,
  onExitMatch,
  showInventory,
}) {
  const [showInMatchSettings, setShowInMatchSettings] = useState(false);
  const weapon = weaponById(hud.activeWeaponId || loadout.primaryWeaponId);
  const weaponSlots =
    hud.weaponSlots && hud.weaponSlots.length > 0
      ? hud.weaponSlots
      : buildMatchArsenal(loadout).map((id, idx) => {
          const def = weaponById(id);
          return { id, slot: idx + 1, name: def.name, kind: def.kind, mag: def.magSize, reserve: def.reserveMax };
        });

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-4">
      {/* Top Row: Objective, Compass + Timer, Mini-Map Radar */}
      <div className="flex items-start justify-between gap-4">
        {/* Top Left: Objective & Match State */}
        <div className="tactical-panel max-w-xs px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#D99B26]">
            <Target className="h-3.5 w-3.5" /> Objective
          </div>
          <p className="mt-1 font-medium text-white">{objectiveText}</p>
          {settings.showFps && (
            <p className="mt-1 font-mono text-[11px] text-[#4ADE80]">FPS: {hud.measuredFps}</p>
          )}
        </div>

        {/* Top Center: Compass & Timer */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="tactical-panel flex items-center gap-4 px-4 py-1.5 font-mono text-xs">
            <span className="flex items-center gap-1 text-[#D99B26]">
              <Compass className="h-3.5 w-3.5" /> {compassLabel(hud.headingRad || 0)}
            </span>
            <span className="text-white">{formatTimer(elapsedSec)}</span>
            <span className="text-[#CBD5E1]">KILLS: <strong>{hud.kills}</strong></span>
            {mode === "battle-royale" && (
              <span className="text-[#38BDF8]">ALIVE: <strong>{hud.aliveCount}</strong></span>
            )}
          </div>

          {challengeToast && (
            <div className="border border-[#D99B26] bg-[#151B22]/95 px-3 py-1 font-mono text-xs text-[#FBBF24]">
              {challengeToast}
            </div>
          )}
        </div>

        {/* Top Right: Mini-Map & Pause */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="tactical-panel p-1.5">
            <div className="relative h-28 w-28 overflow-hidden bg-[#0E1319]" aria-label="Tactical Mini-Map">
              {mode === "battle-royale" && (
                <div
                  className="absolute rounded-full border border-[#38BDF8]/70"
                  style={{
                    left: "50%",
                    top: "50%",
                    width: `${(hud.zoneRadius / 85) * 100}%`,
                    height: `${(hud.zoneRadius / 85) * 100}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                />
              )}
              {(hud.enemies || []).map(
                (en) =>
                  en.alive && (
                    <span
                      key={en.id}
                      className="absolute h-1.5 w-1.5 rounded-full bg-[#EF4444]"
                      style={{
                        left: `${((en.x + 85) / 170) * 100}%`,
                        top: `${((en.z + 85) / 170) * 100}%`,
                        transform: "translate(-50%, -50%)",
                      }}
                    />
                  ),
              )}
              <span
                className="absolute h-2.5 w-2.5 rounded-full border border-white bg-[#4ADE80]"
                style={{
                  left: `${(((hud.playerPos?.x || 0) + 85) / 170) * 100}%`,
                  top: `${(((hud.playerPos?.z || 0) + 85) / 170) * 100}%`,
                  transform: "translate(-50%, -50%)",
                }}
              />
            </div>
          </div>

          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" onClick={onToggleInventory} aria-label="Toggle Inventory">
              <Package className="h-3.5 w-3.5" /> Tab
            </Button>
            <Button size="sm" variant="outline" onClick={onTogglePause} aria-label="Pause Game">
              <Pause className="h-3.5 w-3.5" /> Esc
            </Button>
          </div>
        </div>
      </div>

      {/* Center Reticle + Melee Status + Interaction Prompt */}
      <div className="pointer-events-none flex flex-col items-center justify-center">
        <div className="relative flex h-8 w-8 items-center justify-center">
          <Crosshair className={`h-5 w-5 ${hitmarkerVisible ? "text-[#F59E0B]" : "text-white/75"}`} />
        </div>
        {hud.meleeAction && (
          <div
            data-testid="melee-feedback"
            className={`mt-2 border px-3 py-0.5 font-mono text-xs font-bold uppercase tracking-widest ${
              hud.meleeAction.hit
                ? "border-[#F97316] bg-[#1C120B]/95 text-[#FDBA74]"
                : "border-[#38BDF8]/70 bg-[#10161F]/90 text-[#93C5FD]"
            }`}
          >
            {hud.meleeAction.label}
            {hud.meleeAction.hit ? ` -${hud.meleeAction.damage} HP${hud.meleeAction.ko ? " · KO!" : ""}` : " STRIKE"}
          </div>
        )}
        {hud.nearestTask && !paused && (
          <button
            type="button"
            onClick={onTriggerNearestTask}
            className="pointer-events-auto mt-10 border border-[#D99B26] bg-[#10141A]/95 px-4 py-1.5 font-mono text-xs uppercase tracking-wider text-white hover:bg-[#1B222C]"
          >
            [E] {hud.nearestTask.label} — AI Clearance ({hud.nearestTask.rewardHint})
          </button>
        )}
      </div>

      {/* Bottom Row: Health & Shield (Left) | Weapon & Ammo (Right) */}
      <div className="flex items-end justify-between gap-4">
        <div className="tactical-panel w-60 space-y-2 p-3">
          <div>
            <div className="mb-1 flex justify-between font-mono text-[11px] text-[#93C5FD]">
              <span className="flex items-center gap-1"><Shield className="h-3 w-3" /> SHIELD</span>
              <span>{hud.shield}/{hud.maxShield}</span>
            </div>
            <div className="h-2 w-full bg-[#0D1014]">
              <div className="h-full bg-[#38BDF8] transition-all" style={{ width: `${(hud.shield / Math.max(1, hud.maxShield)) * 100}%` }} />
            </div>
          </div>
          <div>
            <div className="mb-1 flex justify-between font-mono text-[11px] text-[#FCA5A5]">
              <span className="flex items-center gap-1"><Heart className="h-3 w-3" /> HEALTH</span>
              <span>{hud.hp}/{hud.maxHp}</span>
            </div>
            <div className="h-2 w-full bg-[#0D1014]">
              <div className="h-full bg-[#22C55E] transition-all" style={{ width: `${(hud.hp / Math.max(1, hud.maxHp)) * 100}%` }} />
            </div>
          </div>
        </div>

        <div className="tactical-panel min-w-64 p-3 text-right">
          <div className="flex items-center justify-end gap-2">
            <span className="border border-[#D99B26]/50 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#FBBF24]">
              {weapon.kind || "rifle"}
            </span>
            <span className="font-mono text-[11px] uppercase text-[#D99B26]">{weapon.name}</span>
          </div>
          <div className="font-mono text-2xl font-bold text-white">
            {hud.reloading ? "RELOADING" : `${hud.mag} / ${hud.reserve}`}
          </div>

          {/* Interactive 3-Slot Weapon Switcher ([1] [2] [3] or Q) */}
          <div className="pointer-events-auto mt-1.5 flex flex-wrap justify-end gap-1" role="group" aria-label="Weapon Slots">
            {weaponSlots.map((slotItem, idx) => {
              const isActive = (hud.activeWeaponId || weapon.id) === slotItem.id;
              return (
                <button
                  key={slotItem.id}
                  type="button"
                  onClick={() => onSelectWeapon?.(idx)}
                  className={`border px-2 py-0.5 font-mono text-[10px] uppercase transition-colors ${
                    isActive
                      ? "border-[#D99B26] bg-[#3F4A3C] text-white"
                      : "border-[#2B3440] bg-[#141920] text-[#94A3B8] hover:border-[#64748B]"
                  }`}
                >
                  [{slotItem.slot}] {slotItem.name.split(" ")[0]}
                </button>
              );
            })}
          </div>

          {/* Clickable Shoot + Melee Actions */}
          <div className="pointer-events-auto mt-1.5 flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => onFireAction?.()}
              className="border border-[#FBBF24]/70 bg-[#251E10] px-2 py-0.5 font-mono text-[10px] uppercase text-[#FDE047] hover:bg-[#3A2E14]"
            >
              [F] Shoot
            </button>
            <button
              type="button"
              onClick={() => onMeleeAction?.("punch")}
              className="border border-[#F97316]/60 bg-[#181D24] px-2 py-0.5 font-mono text-[10px] uppercase text-[#FDBA74] hover:bg-[#2A221B]"
            >
              [P] Punch
            </button>
            <button
              type="button"
              onClick={() => onMeleeAction?.("kick")}
              className="border border-[#38BDF8]/60 bg-[#181D24] px-2 py-0.5 font-mono text-[10px] uppercase text-[#7DD3FC] hover:bg-[#192836]"
            >
              [K] Kick
            </button>
          </div>
          <div className="mt-1 font-mono text-[10px] text-[#8F9AA8]">LMB / F Shoot · RMB Aim · 1-3 / Q Weapon · P Punch · K Kick · R Reload</div>
        </div>
      </div>

      {/* Quick In-Game Inventory Drawer */}
      {showInventory && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
          <div className="tactical-panel w-full max-w-md space-y-3 p-5">
            <h3 className="font-display text-lg font-bold uppercase text-white">Field Inventory</h3>
            <div className="space-y-2 text-xs text-[#CBD5E1]">
              <div className="flex justify-between border-b border-[#252E39] pb-1.5">
                <span>Equipped Rifle</span>
                <strong className="text-white">{weapon.name}</strong>
              </div>
              <div className="flex justify-between border-b border-[#252E39] pb-1.5">
                <span>Ammunition</span>
                <strong className="text-[#D99B26]">{hud.mag} loaded / {hud.reserve} reserve</strong>
              </div>
              <div className="flex justify-between">
                <span>Shield Plating</span>
                <strong className="text-[#38BDF8]">{hud.shield}/{hud.maxShield}</strong>
              </div>
            </div>
            <Button variant="hero" className="w-full" onClick={onToggleInventory}>Resume Combat</Button>
          </div>
        </div>
      )}

      {/* Pause Menu */}
      {paused && !showInventory && !showInMatchSettings && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="tactical-panel w-full max-w-sm space-y-3 p-5 text-center">
            <h2 className="font-display text-xl font-bold uppercase text-white">Deployment Paused</h2>
            <p className="font-mono text-xs text-[#8F9AA8]">Click anywhere in the arena to lock mouse aim.</p>
            <Button variant="hero" className="w-full" onClick={onTogglePause}>Resume Match</Button>
            <Button variant="outline" className="w-full" onClick={() => setShowInMatchSettings(true)}>
              <Settings className="h-4 w-4" /> Settings &amp; Avatars
            </Button>
            <Button variant="destructive" className="w-full" onClick={onExitMatch}>Return to Lobby</Button>
          </div>
        </div>
      )}

      {/* In-Match Settings, Navigations & Live Avatar Switcher */}
      {paused && showInMatchSettings && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true">
          <div className="tactical-panel flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#2C3542] bg-[#10141A] px-5 py-3.5">
              <div>
                <h2 className="font-display text-lg font-bold uppercase tracking-wider text-white">Settings &amp; Avatars</h2>
                <p className="font-mono text-xs text-[#8F9AA8]">All Navigations, Live Avatar Switcher, Audio &amp; Controls</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setShowInMatchSettings(false)} aria-label="Close In-Match Settings">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="overflow-y-auto p-5">
              <SettingsPanel inMatch={true} onClose={() => setShowInMatchSettings(false)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
