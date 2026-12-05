import { outfitById, weaponById } from "../data/armory.js";

/**
 * Full-body articulated 2D human tactical operator illustration (SVG).
 * Supports Male & Female silhouettes, customizable skin tone, hair style,
 * tactical outfit camo palette, armor plate carrier, and equipped firearm.
 */
export function OperatorSprite2D({
  archetype = "male-operator",
  skinTone = "#D6A582",
  hairStyle = "tactical-short",
  outfitId = "outfit-olive-recon",
  weaponId = "weapon-mk18",
  className = "",
  scale = 1,
}) {
  const isFemale = archetype === "female-sentinel";
  const outfit = outfitById(outfitId);
  const weapon = weaponById(weaponId);

  const torsoW = isFemale ? 44 : 52;
  const shoulderW = isFemale ? 64 : 78;
  const hairColors = {
    "tactical-short": "#1E242C",
    "raven-tied": "#141619",
    "ash-buzz": "#64748B",
    "copper-fade": "#7C3F23",
  };
  const hairHex = hairColors[hairStyle] || "#1E242C";

  return (
    <svg
      viewBox="0 0 220 340"
      className={className}
      style={{ transform: `scale(${scale})` }}
      role="img"
      aria-label={isFemale ? "Aria Sato 2D Operator" : "Kaelen Vance 2D Operator"}
    >
      <defs>
        <linearGradient id={`vest-${outfit.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={outfit.primaryHex} />
          <stop offset="100%" stopColor="#14181F" />
        </linearGradient>
        <radialGradient id="opShadow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(0,0,0,0.58)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>
      </defs>

      {/* Ground Drop Shadow */}
      <ellipse cx="110" cy="322" rx="54" ry="12" fill="url(#opShadow)" />

      {/* Combat Backpack Straps & Rear Pack Edges */}
      <rect x={110 - torsoW / 2 - 7} y="92" width={torsoW + 14} height="56" rx="8" fill="#2A3128" stroke="#161A16" strokeWidth="2" />
      <line x1={110 + torsoW / 2 + 6} y1="94" x2={110 + torsoW / 2 + 12} y2="46" stroke="#181C22" strokeWidth="3" strokeLinecap="round" />

      {/* Left & Right Legs + Cargo Trousers + Knee Pads + Tactical Boots */}
      <g>
        {/* Left Leg */}
        <path d={`M ${110 - torsoW * 0.36} 184 L ${110 - torsoW * 0.45} 296 L ${110 - torsoW * 0.14} 296 L ${110 - torsoW * 0.08} 195 Z`} fill={outfit.primaryHex} stroke="#11151B" strokeWidth="2" />
        <rect x={110 - torsoW * 0.44} y="232" width="18" height="22" rx="3" fill="#1E242D" stroke="#0E1117" strokeWidth="1.5" />
        <path d={`M ${110 - torsoW * 0.48} 294 L ${110 - torsoW * 0.12} 294 L ${110 - torsoW * 0.10} 318 L ${110 - torsoW * 0.56} 318 Q ${110 - torsoW * 0.56} 304 ${110 - torsoW * 0.48} 294 Z`} fill="#191D24" stroke="#0C0F14" strokeWidth="2" />

        {/* Right Leg */}
        <path d={`M ${110 + torsoW * 0.08} 195 L ${110 + torsoW * 0.14} 296 L ${110 + torsoW * 0.45} 296 L ${110 + torsoW * 0.36} 184 Z`} fill={outfit.primaryHex} stroke="#11151B" strokeWidth="2" />
        <rect x={110 + torsoW * 0.16} y="232" width="18" height="22" rx="3" fill="#1E242D" stroke="#0E1117" strokeWidth="1.5" />
        <path d={`M ${110 + torsoW * 0.12} 294 L ${110 + torsoW * 0.48} 294 Q ${110 + torsoW * 0.56} 304 ${110 + torsoW * 0.56} 318 L ${110 + torsoW * 0.10} 318 Z`} fill="#191D24" stroke="#0C0F14" strokeWidth="2" />
      </g>

      {/* Utility Belt & Drop-Leg Holster */}
      <rect x={110 - torsoW * 0.48} y="176" width={torsoW * 0.96} height="13" rx="2" fill="#181D24" stroke="#0D1015" strokeWidth="1.5" />
      <rect x="103" y="177" width="14" height="11" rx="1.5" fill={outfit.accentHex} />

      {/* Torso Fatigues & Tactical Plate Carrier Vest */}
      <path
        d={`M ${110 - shoulderW / 2 + 8} 88 L ${110 + shoulderW / 2 - 8} 88 L ${110 + torsoW / 2} 178 L ${110 - torsoW / 2} 178 Z`}
        fill={outfit.primaryHex}
        stroke="#12171D"
        strokeWidth="2"
      />
      {/* Plate Carrier Armor */}
      <rect x={110 - torsoW / 2 + 3} y="96" width={torsoW - 6} height="72" rx="6" fill={`url(#vest-${outfit.id})`} stroke="#2B3440" strokeWidth="2" />
      {/* Magazine Pouches */}
      {[-12, 0, 12].map((dx, i) => (
        <rect key={i} x={110 + dx - 5} y="138" width="10" height="20" rx="2" fill="#232B35" stroke={outfit.accentHex} strokeWidth="1" />
      ))}

      {/* Left Arm */}
      <path
        d={`M ${110 - shoulderW / 2 + 9} 90 L ${110 - shoulderW / 2 - 8} 152 L ${110 - shoulderW / 2 + 4} 176 L ${110 - torsoW / 2 + 4} 145 Z`}
        fill={outfit.primaryHex}
        stroke="#12171D"
        strokeWidth="2"
      />
      <circle cx={110 - shoulderW / 2 + 2} cy="178" r="7" fill="#1E242D" stroke={skinTone} strokeWidth="1.5" />

      {/* Neck & Head */}
      <rect x="103" y="72" width="14" height="18" fill={skinTone} />
      <circle cx="110" cy="54" r="20" fill={skinTone} stroke="#1B212A" strokeWidth="1.8" />

      {/* Hair / Helmet & Tactical Optics */}
      {isFemale ? (
        <g>
          {/* Styled hair & tactical headset */}
          <path d="M 90 50 Q 92 27 110 27 Q 128 27 130 50 Q 122 38 110 38 Q 98 38 90 50 Z" fill={hairHex} />
          {hairStyle === "raven-tied" || hairStyle === "tactical-short" ? (
            <circle cx="88" cy="40" r="8" fill={hairHex} />
          ) : null}
          {/* Tactical Goggles & Comms Earcup */}
          <rect x="95" y="45" width="13" height="7" rx="2" fill="#14181F" stroke={outfit.accentHex} strokeWidth="1.2" />
          <rect x="112" y="45" width="13" height="7" rx="2" fill="#14181F" stroke={outfit.accentHex} strokeWidth="1.2" />
          <rect x="128" y="47" width="6" height="12" rx="2" fill="#9E2424" stroke="#181C22" strokeWidth="1" />
        </g>
      ) : (
        <g>
          {/* Ballistic Tactical Helmet & Visor */}
          <path d="M 88 50 Q 89 24 110 24 Q 131 24 132 50 Z" fill="#2A323C" stroke="#11151B" strokeWidth="2" />
          <rect x="94" y="44" width="32" height="11" rx="3" fill="#111821" stroke={outfit.accentHex} strokeWidth="1.4" />
          <line x1="98" y1="49" x2="122" y2="49" stroke="#38BDF8" strokeWidth="1.5" opacity="0.65" />
          <rect x="129" y="45" width="5" height="12" rx="1.5" fill={outfit.accentHex} />
        </g>
      )}

      {/* Equipped 2D Rifle Held Across Ready Stance */}
      <g transform="translate(88, 128) rotate(-14)">
        <rect x="0" y="6" width="84" height="11" rx="2" fill="#1B2028" stroke="#0D1014" strokeWidth="1.5" />
        <rect x="82" y="9" width="26" height="5" rx="1" fill="#11151B" />
        <rect x="-18" y="6" width="20" height="14" rx="2" fill={weapon.color} stroke="#0D1014" strokeWidth="1.5" />
        <rect x="34" y="16" width="8" height="20" rx="1.5" transform="rotate(14 34 16)" fill="#151920" />
        <rect x="28" y="0" width="16" height="6" rx="1" fill={outfit.accentHex} />
      </g>

      {/* Right Arm Foregrip */}
      <path
        d={`M ${110 + shoulderW / 2 - 9} 90 L ${110 + shoulderW / 2 + 8} 138 L ${110 + torsoW / 2 - 2} 145 L ${110 + torsoW / 2 - 12} 130 Z`}
        fill={outfit.primaryHex}
        stroke="#12171D"
        strokeWidth="2"
      />
      <circle cx={110 + torsoW / 2 - 6} cy="138" r="7" fill="#1E242D" stroke={skinTone} strokeWidth="1.5" />
    </svg>
  );
}
