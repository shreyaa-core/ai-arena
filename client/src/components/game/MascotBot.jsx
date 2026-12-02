/**
 * Expressive animated Mini-Robot Helper Mascot ("NOVA-Bit").
 * Supports moods: idle | scanning | happy | warning | fixing
 */
export function MascotBot({ mood = "idle", size = "md", className = "", decorative = false }) {
  const dim = size === "sm" ? 42 : size === "lg" ? 84 : 62;
  const eyeColor =
    mood === "warning"
      ? "#FB7185"
      : mood === "happy"
        ? "#34D399"
        : mood === "scanning" || mood === "fixing"
          ? "#FBBF24"
          : "#F59E0B";

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center ${
        mood === "happy" ? "animate-bounce" : "mascot-float"
      } ${className}`}
      style={{ width: dim, height: dim }}
      {...(decorative
        ? { "aria-hidden": "true" }
        : { "aria-label": `Mini-Robot Mascot (${mood})` })}
    >
      <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_6px_14px_rgba(245,158,11,0.35)]">
        {/* Hover thruster flame */}
        <ellipse cx="48" cy="86" rx="14" ry="5" fill={eyeColor} opacity="0.32" />
        <polygon points="41,77 55,77 48,89" fill="#F59E0B" opacity="0.85" />

        {/* Left articulated arm */}
        <g
          className={mood === "happy" || mood === "fixing" ? "mascot-arm-left" : ""}
          style={{ transformOrigin: "24px 56px" }}
        >
          <rect x="10" y="50" width="14" height="8" rx="4" fill="#3B291B" stroke="#D97706" strokeWidth="2" />
          <circle cx="10" cy="54" r="4" fill="#FBBF24" />
        </g>

        {/* Right articulated arm */}
        <g
          className={mood === "happy" || mood === "scanning" ? "mascot-arm-right" : ""}
          style={{ transformOrigin: "72px 56px" }}
        >
          <rect x="72" y="50" width="14" height="8" rx="4" fill="#3B291B" stroke="#D97706" strokeWidth="2" />
          <circle cx="86" cy="54" r="4" fill="#FBBF24" />
        </g>

        {/* Antenna */}
        <line x1="48" y1="8" x2="48" y2="20" stroke="#D97706" strokeWidth="3" strokeLinecap="round" />
        <circle cx="48" cy="7" r="4.5" fill={mood === "idle" ? "#F59E0B" : eyeColor} />

        {/* Metallic Temple Relic Head */}
        <rect x="22" y="18" width="52" height="34" rx="10" fill="#2A1D13" stroke="#F59E0B" strokeWidth="2.5" />
        {/* Visor Screen */}
        <rect x="27" y="23" width="42" height="24" rx="6" fill="#120D08" stroke="#D97706" strokeWidth="1.5" />

        {/* Expressive Visor Eyes */}
        {mood === "happy" ? (
          <g stroke={eyeColor} strokeWidth="3" fill="none" strokeLinecap="round">
            <path d="M 34 37 Q 39 30 44 37" />
            <path d="M 52 37 Q 57 30 62 37" />
          </g>
        ) : mood === "warning" ? (
          <g stroke={eyeColor} strokeWidth="3" strokeLinecap="round">
            <line x1="34" y1="31" x2="43" y2="38" />
            <line x1="43" y1="31" x2="34" y2="38" />
            <line x1="53" y1="31" x2="62" y2="38" />
            <line x1="62" y1="31" x2="53" y2="38" />
          </g>
        ) : (
          <g>
            <circle cx="38" cy="35" r="4.5" fill={eyeColor} />
            <circle cx="58" cy="35" r="4.5" fill={eyeColor} />
            {(mood === "scanning" || mood === "fixing") && (
              <line
                x1="29"
                y1="35"
                x2="67"
                y2="35"
                stroke="#FBBF24"
                strokeWidth="2"
                className="mascot-scan-line"
              />
            )}
          </g>
        )}

        {/* Torso Chassis */}
        <rect x="25" y="54" width="46" height="23" rx="7" fill="#231810" stroke="#F59E0B" strokeWidth="2" />
        {/* Chest Power Core */}
        <circle cx="48" cy="65" r="5.5" fill={eyeColor} stroke="#FEF3C7" strokeWidth="1.5" />
      </svg>
    </div>
  );
}
