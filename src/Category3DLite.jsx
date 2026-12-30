import React from "react";

/* Zero-WebGL, ultra-lightweight 3D-shaded relatable SVG objects (< 5 KB) for low-end devices
   and instantaneous placeholder rendering before WebGL initializes. */

export default function Category3DLite({ cat, c1, c2, className = "" }) {
  const id = `ez3d-${cat.toLowerCase()}`;
  return (
    <svg
      viewBox="0 0 160 160"
      fill="none"
      aria-hidden="true"
      className={`select-none ${className}`}
    >
      <defs>
        <linearGradient id={`${id}-metal`} x1="20" y1="15" x2="140" y2="145" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
        <linearGradient id={`${id}-body`} x1="30" y1="20" x2="130" y2="140" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2B2E4A" />
          <stop offset="100%" stopColor="#111322" />
        </linearGradient>
        <radialGradient id={`${id}-orb`} cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor={c1} />
          <stop offset="100%" stopColor="#1E1B4B" />
        </radialGradient>
      </defs>

      {cat === "Sports" && (
        <g>
          {/* Stepped Trophy Pedestal */}
          <path d="M54 134 H106 L112 142 H48 Z" fill={`url(#${id}-body)`} stroke={c1} strokeWidth="1.4" />
          <rect x="62" y="122" width="36" height="12" rx="3" fill={c2} fillOpacity="0.7" />
          <path d="M72 96 H88 L85 122 H75 Z" fill={`url(#${id}-metal)`} />
          {/* Winged Trophy Handles */}
          <path d="M52 46 C30 46 30 78 55 82" stroke={c1} strokeWidth="5.5" strokeLinecap="round" fill="none" />
          <path d="M108 46 C130 46 130 78 105 82" stroke={c2} strokeWidth="5.5" strokeLinecap="round" fill="none" />
          {/* Chalice Cup */}
          <path d="M48 36 H112 L104 76 C100 94 90 100 80 100 C70 100 60 94 56 76 Z" fill={`url(#${id}-metal)`} stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.3" />
          <ellipse cx="80" cy="36" rx="32" ry="6.5" fill="#1B1F3A" stroke={c2} strokeWidth="1.5" />
          {/* Orbiting Shaded Football */}
          <circle cx="124" cy="40" r="16" fill={`url(#${id}-orb)`} stroke="#3B336B" strokeWidth="1.2" />
          <path d="M118 30 L126 36 L122 47 L111 45 Z" fill="#1E1B4B" fillOpacity="0.55" />
          <path d="M126 36 L138 35 M122 47 L130 54" stroke="#1E1B4B" strokeOpacity="0.6" strokeWidth="1.2" />
        </g>
      )}

      {cat === "Esports" && (
        <g>
          {/* Ergonomic Dual-Grip Gamepad Shell */}
          <path
            d="M46 56 C32 56 22 72 22 98 C22 118 34 128 45 120 L58 102 H102 L115 120 C126 128 138 118 138 98 C138 72 128 56 114 56 Z"
            fill={`url(#${id}-body)`}
            stroke={`url(#${id}-metal)`}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Shoulder Triggers */}
          <rect x="38" y="49" width="24" height="7" rx="3.5" fill={c1} fillOpacity="0.65" />
          <rect x="98" y="49" width="24" height="7" rx="3.5" fill={c2} fillOpacity="0.65" />
          {/* Raised D-Pad */}
          <path d="M47 68 H55 V76 H63 V84 H55 V92 H47 V84 H39 V76 H47 Z" fill="#E9D5FF" />
          {/* ABXY Cluster */}
          <circle cx="110" cy="70" r="4.5" fill="#9BB4FF" />
          <circle cx="119" cy="79" r="4.5" fill="#F2A6D0" />
          <circle cx="110" cy="88" r="4.5" fill="#34D399" />
          <circle cx="101" cy="79" r="4.5" fill="#C4A3FF" />
          {/* Dual Thumbsticks */}
          <circle cx="62" cy="94" r="9.5" fill="#2A3052" stroke={c1} strokeWidth="2" />
          <circle cx="98" cy="94" r="9.5" fill="#2A3052" stroke={c2} strokeWidth="2" />
          <circle cx="80" cy="74" r="4.5" fill={c1} />
        </g>
      )}

      {cat === "Technical" && (
        <g>
          {/* Rotating Precision Gear Behind Bot */}
          <circle cx="48" cy="110" r="24" fill="none" stroke={c1} strokeWidth="7" strokeDasharray="8 6" strokeOpacity="0.7" />
          <circle cx="48" cy="110" r="14" fill="#0B0D13" stroke={c2} strokeWidth="2" />
          {/* Twin Robot Antennas */}
          <line x1="68" y1="42" x2="62" y2="26" stroke={c1} strokeWidth="2.5" strokeLinecap="round" />
          <line x1="104" y1="42" x2="110" y2="26" stroke={c2} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="62" cy="24" r="4.5" fill={c1} />
          <circle cx="110" cy="24" r="4.5" fill={c2} />
          {/* Robot Head & Recessed Visor */}
          <rect x="46" y="42" width="80" height="62" rx="16" fill={`url(#${id}-body)`} stroke={`url(#${id}-metal)`} strokeWidth="2.2" />
          <rect x="56" y="54" width="60" height="32" rx="10" fill="#070A14" stroke={c1} strokeOpacity="0.45" />
          {/* Glowing Cyber Eyes */}
          <rect x="65" y="63" width="12" height="14" rx="6" fill={c1} />
          <rect x="95" y="63" width="12" height="14" rx="6" fill={c1} />
          {/* Ear Nodes */}
          <rect x="38" y="62" width="8" height="22" rx="4" fill={c2} />
          <rect x="126" y="62" width="8" height="22" rx="4" fill={c2} />
        </g>
      )}

      {cat === "Cultural" && (
        <g>
          {/* Stage Stand Base & Stem */}
          <ellipse cx="64" cy="134" rx="26" ry="7" fill={`url(#${id}-body)`} stroke={c2} strokeWidth="1.8" />
          <rect x="60" y="90" width="8" height="44" rx="3" fill={`url(#${id}-metal)`} />
          {/* Swivel Yoke */}
          <path d="M38 66 C38 96 90 96 90 66" stroke={c1} strokeWidth="4" fill="none" strokeLinecap="round" />
          {/* Chrome Mic Capsule */}
          <rect x="46" y="26" width="36" height="54" rx="18" fill={`url(#${id}-metal)`} stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1.4" />
          <line x1="47" y1="44" x2="81" y2="44" stroke="#1D1833" strokeWidth="2" />
          <line x1="47" y1="53" x2="81" y2="53" stroke="#1D1833" strokeWidth="2" />
          <line x1="47" y1="62" x2="81" y2="62" stroke="#1D1833" strokeWidth="2" />
          {/* Floating Beamed Double Music Note */}
          <g transform="translate(88, 22)">
            <path d="M18 46 V10 L46 3 V39" stroke={c2} strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M18 10 L46 3" stroke={c1} strokeWidth="6.5" strokeLinecap="round" />
            <ellipse cx="12" cy="48" rx="9" ry="6.5" transform="rotate(-18 12 48)" fill={c2} />
            <ellipse cx="40" cy="41" rx="9" ry="6.5" transform="rotate(-18 40 41)" fill={c1} />
          </g>
        </g>
      )}

      {cat === "Literary" && (
        <g>
          {/* Open Hardcover Book Cover & Spine */}
          <path d="M22 64 L78 76 L134 64 L140 116 L78 130 L16 116 Z" fill={`url(#${id}-body)`} stroke={c2} strokeWidth="2" strokeLinejoin="round" />
          {/* Left & Right Arched Pages */}
          <path d="M26 56 C44 46 64 52 78 68 L78 118 C60 108 42 104 22 108 Z" fill="#F1F5FF" stroke={c1} strokeWidth="1.2" />
          <path d="M130 56 C112 46 92 52 78 68 L78 118 C96 108 114 104 134 108 Z" fill="#E4EBFF" stroke={c1} strokeWidth="1.2" />
          {/* Bookmark Ribbon */}
          <path d="M75 118 V140 L80 135 L85 140 V118 Z" fill={c1} />
          {/* Floating Metallic Fountain Quill Nib */}
          <g transform="translate(86, 18) rotate(24)">
            <path d="M14 0 C26 16 24 38 14 52 C4 38 2 16 14 0 Z" fill={`url(#${id}-metal)`} stroke="#FFFFFF" strokeOpacity="0.6" />
            <rect x="10" y="50" width="8" height="16" rx="2" fill={`url(#${id}-body)`} stroke={c1} strokeWidth="1.2" />
            <polygon points="10,66 18,66 14,82" fill={c1} />
          </g>
        </g>
      )}
    </svg>
  );
}
