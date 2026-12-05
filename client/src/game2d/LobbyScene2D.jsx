import { outfitById } from "../data/armory.js";
import { OperatorSprite2D } from "./OperatorSprite2D.jsx";

/**
 * Animated 2D Sector Zero Brick Compound Alleyway Lobby Scene.
 * Displays the sunlit outpost street, blue garage bays, parked tactical 4x4,
 * squad wingman, and the player's customized 2D operator head-to-toe.
 */
export function LobbyScene2D({ loadout }) {
  const wingmanArch = loadout.characterArchetype === "male-operator" ? "female-sentinel" : "male-operator";
  const outfit = outfitById(loadout.outfitId);

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#16202A]">
      {/* Daylight Sector Zero Brick Alleyway SVG Backdrop */}
      <svg
        viewBox="0 0 1280 720"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="skyDay" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6C99BA" />
            <stop offset="52%" stopColor="#A9C4D6" />
            <stop offset="100%" stopColor="#C8D7DF" />
          </linearGradient>
          <pattern id="brickPattern" width="36" height="18" patternUnits="userSpaceOnUse">
            <rect width="36" height="18" fill="#52372C" />
            <rect x="1" y="1" width="16" height="7" fill="#7D4838" />
            <rect x="19" y="1" width="16" height="7" fill="#724133" />
            <rect x="-8" y="10" width="16" height="7" fill="#6F3F31" />
            <rect x="10" y="10" width="16" height="7" fill="#824B3B" />
            <rect x="28" y="10" width="16" height="7" fill="#754334" />
          </pattern>
          <linearGradient id="asphaltRoad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B424D" />
            <stop offset="100%" stopColor="#1E232A" />
          </linearGradient>
        </defs>

        {/* Sky Horizon */}
        <rect width="1280" height="420" fill="url(#skyDay)" />

        {/* Distant Pine Forest Treeline & Outpost Tower */}
        <polygon points="180,360 220,160 260,360" fill="#2A402A" />
        <polygon points="240,360 295,120 350,360" fill="#233724" />
        <polygon points="940,360 995,130 1050,360" fill="#233724" />
        <polygon points="1010,360 1060,170 1110,360" fill="#2E462E" />
        <rect x="545" y="120" width="190" height="250" fill="url(#brickPattern)" stroke="#2E221D" strokeWidth="3" />
        <rect x="580" y="155" width="44" height="58" fill="#182029" />
        <rect x="656" y="155" width="44" height="58" fill="#182029" />

        {/* Cracked Asphalt Alley Perspective */}
        <polygon points="440,350 840,350 1280,720 0,720" fill="url(#asphaltRoad)" />
        <polygon points="0,350 440,350 0,720" fill="#32412C" />
        <polygon points="840,350 1280,350 1280,720" fill="#32412C" />

        {/* Left Brick Garage Row + Blue Corrugated Doors */}
        <polygon points="0,85 455,275 455,365 0,635" fill="url(#brickPattern)" stroke="#241B17" strokeWidth="3" />
        <polygon points="0,78 458,270 455,279 0,95" fill="#464E59" />
        <polygon points="40,210 190,260 190,515 40,590" fill="#296487" stroke="#183D54" strokeWidth="3" />
        <polygon points="240,268 345,300 345,425 240,480" fill="#296487" stroke="#183D54" strokeWidth="2" />

        {/* Right Brick Garage Row + Blue Corrugated Doors */}
        <polygon points="1280,85 825,275 825,365 1280,635" fill="url(#brickPattern)" stroke="#241B17" strokeWidth="3" />
        <polygon points="1280,78 822,270 825,279 1280,95" fill="#464E59" />
        <polygon points="1090,260 1240,210 1240,590 1090,515" fill="#296487" stroke="#183D54" strokeWidth="3" />
        <polygon points="935,300 1040,268 1040,480 935,425" fill="#296487" stroke="#183D54" strokeWidth="2" />

        {/* Parked Tactical 4x4 Recon Vehicle (Right Midground) */}
        <g transform="translate(835, 315) scale(0.9)">
          <rect x="0" y="34" width="165" height="48" rx="6" fill="#445243" stroke="#1A211A" strokeWidth="2.5" />
          <polygon points="22,34 45,6 128,6 144,34" fill="#323B46" stroke="#181D24" strokeWidth="2.5" />
          <rect x="48" y="12" width="34" height="18" fill="#172430" />
          <rect x="90" y="12" width="32" height="18" fill="#172430" />
          <circle cx="34" cy="84" r="20" fill="#13161B" stroke="#363E4A" strokeWidth="4" />
          <circle cx="132" cy="84" r="20" fill="#13161B" stroke="#363E4A" strokeWidth="4" />
        </g>

        {/* Subtle Tactical Warm Amber Rim Glow */}
        <ellipse cx="640" cy="545" rx="220" ry="38" fill={outfit.accentHex} opacity="0.09" />
      </svg>

      {/* Squad Formation Layer: Wingman Left-Rear + Hero Operator Center-Left Head-to-Toe */}
      <div className="pointer-events-none absolute inset-0 flex items-end justify-center pb-24 md:pb-28">
        <div className="relative flex items-end justify-center gap-4">
          {/* Background Squad Wingman */}
          <div className="mb-10 hidden opacity-90 sm:block" style={{ width: 155, height: 245 }}>
            <OperatorSprite2D
              archetype={wingmanArch}
              outfitId="outfit-night-ops"
              weaponId="weapon-vector"
            />
          </div>

          {/* Primary Customized Playable Operator */}
          <div className="-ml-4" style={{ width: 235, height: 365 }}>
            <OperatorSprite2D
              archetype={loadout.characterArchetype}
              skinTone={loadout.skinTone}
              hairStyle={loadout.hairStyle}
              outfitId={loadout.outfitId}
              weaponId={loadout.primaryWeaponId}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
