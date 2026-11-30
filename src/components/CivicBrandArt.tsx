import React from 'react';

export const MpCrestEmblem: React.FC<{ className?: string }> = ({
  className = 'h-9 w-9',
}) => (
  <svg
    viewBox="0 0 64 64"
    className={className}
    role="img"
    aria-label="Madhya Pradesh Civic Emblem"
  >
    <defs>
      <radialGradient id="mp-crest-gold" cx="50%" cy="45%" r="55%">
        <stop offset="0%" stopColor="#FDE68A" />
        <stop offset="65%" stopColor="#D97706" />
        <stop offset="100%" stopColor="#92400E" />
      </radialGradient>
    </defs>
    <circle cx="32" cy="32" r="30" fill="#7C1D1D" stroke="#F59E0B" strokeWidth="2.5" />
    <circle cx="32" cy="32" r="24" fill="none" stroke="#FCD34D" strokeWidth="1.2" strokeDasharray="3 2" />
    <circle cx="32" cy="32" r="20" fill="#FFFBEB" stroke="#B45309" strokeWidth="1.5" />
    {/* Stylized Civic Pillar & Wheel */}
    <path
      d="M24 41h16M26 37h12M28 22h8l2 13H26l2-13z"
      fill="url(#mp-crest-gold)"
      stroke="#78350F"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <circle cx="32" cy="18" r="4.5" fill="#B45309" stroke="#FDE68A" strokeWidth="1" />
    <path
      d="M18 32c0-7 4-13 9-16M46 32c0-7-4-13-9-16"
      fill="none"
      stroke="#15803D"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

export const JanSetuLogoEmblem: React.FC<{ className?: string }> = ({
  className = 'h-9 w-9',
}) => (
  <svg
    viewBox="0 0 64 64"
    className={className}
    role="img"
    aria-label="JanSetu MP Sunrise Bridge Emblem"
  >
    <defs>
      <linearGradient id="js-sun" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#D97706" />
      </linearGradient>
    </defs>
    <rect x="3" y="3" width="58" height="58" rx="14" fill="#FAF8F3" stroke="#E5E0D5" strokeWidth="2" />
    {/* Saffron/Emerald bridge arcs */}
    <path
      d="M12 35a20 20 0 0 1 40 0"
      fill="none"
      stroke="#E07A2E"
      strokeWidth="4.2"
      strokeLinecap="round"
    />
    <path
      d="M17 36.5a15 15 0 0 1 30 0"
      fill="none"
      stroke="#1B6B46"
      strokeWidth="3.4"
      strokeLinecap="round"
    />
    {/* Sunrise & bridge supports */}
    <circle cx="32" cy="29" r="5.8" fill="url(#js-sun)" />
    <path
      d="M13 40h38M21 40v8.5M32 37v11.5M43 40v8.5"
      stroke="#0F353A"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <path
      d="M16 50.5c5-3.2 11-3.2 16 0 5-3.2 11-3.2 16 0"
      fill="none"
      stroke="#1F6A73"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

export const HeritagePalaceArtwork: React.FC<{ className?: string }> = ({
  className = 'w-full h-full',
}) => (
  <svg
    viewBox="0 0 900 620"
    preserveAspectRatio="xMidYMid slice"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="sky-warm" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#DCEEFF" />
        <stop offset="45%" stopColor="#FEF3C7" />
        <stop offset="100%" stopColor="#FDE68A" />
      </linearGradient>
      <linearGradient id="palace-stone" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#F8C87A" />
        <stop offset="55%" stopColor="#E39D49" />
        <stop offset="100%" stopColor="#B4682A" />
      </linearGradient>
      <linearGradient id="palace-shadow" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#D98A3E" />
        <stop offset="100%" stopColor="#8C481B" />
      </linearGradient>
      <linearGradient id="water-reflect" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#93C5FD" stopOpacity="0.6" />
        <stop offset="50%" stopColor="#FDE68A" stopOpacity="0.65" />
        <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.6" />
      </linearGradient>
    </defs>

    {/* Warm Sunlit Sky */}
    <rect width="900" height="620" fill="url(#sky-warm)" />
    <circle cx="670" cy="115" r="78" fill="#FEF08A" opacity="0.65" />
    <circle cx="670" cy="115" r="46" fill="#FDE047" opacity="0.85" />

    {/* Distant Aravalli / Vindhya Hills */}
    <path
      d="M0 320 Q180 265 360 305 T720 290 T900 315 L900 440 L0 440 Z"
      fill="#CBD5E1"
      opacity="0.45"
    />

    {/* Grand MP Sandstone Heritage Facade (Secretariat + Chhatri Domes) */}
    <g transform="translate(80, 120)">
      {/* Side Wings */}
      <rect x="20" y="130" width="170" height="150" rx="2" fill="url(#palace-shadow)" />
      <rect x="550" y="130" width="170" height="150" rx="2" fill="url(#palace-shadow)" />
      {/* Center Pavilion */}
      <rect x="175" y="95" width="390" height="185" rx="2" fill="url(#palace-stone)" />
      {/* Rooftop Chhatri Domes */}
      {[90, 225, 370, 515, 650].map((cx, i) => {
        const isCenter = i === 2;
        const r = isCenter ? 44 : 26;
        const topY = isCenter ? 32 : i === 1 || i === 3 ? 58 : 88;
        return (
          <g key={cx}>
            <rect
              x={cx - r * 0.72}
              y={topY + r * 0.6}
              width={r * 1.44}
              height={isCenter ? 46 : 34}
              fill="url(#palace-stone)"
              stroke="#92400E"
              strokeWidth="1"
            />
            <path
              d={`M${cx - r} ${topY + r * 0.65} Q${cx} ${topY - r * 0.85} ${cx + r} ${topY + r * 0.65} Z`}
              fill={isCenter ? '#F59E0B' : '#EA8C2D'}
              stroke="#78350F"
              strokeWidth="1.2"
            />
            <line
              x1={cx}
              y1={topY - r * 0.45}
              x2={cx}
              y2={topY - r * 0.1}
              stroke="#78350F"
              strokeWidth="2.5"
            />
          </g>
        );
      })}
      {/* Arched Jharokha Windows Row */}
      {[55, 115, 210, 265, 320, 370, 420, 475, 530, 585, 645].map((wx) => (
        <g key={wx}>
          <path
            d={`M${wx - 11} 175 L${wx - 11} 145 Q${wx} 130 ${wx + 11} 145 L${wx + 11} 175 Z`}
            fill="#7C2D12"
            opacity="0.72"
          />
          <path
            d={`M${wx - 11} 245 L${wx - 11} 210 Q${wx} 195 ${wx + 11} 210 L${wx + 11} 245 Z`}
            fill="#431407"
            opacity="0.78"
          />
        </g>
      ))}
      {/* Grand Front Ramparts */}
      <rect x="10" y="275" width="720" height="22" fill="#9A4C1E" />
    </g>

    {/* Upper Lake Water Reflection */}
    <rect x="0" y="405" width="900" height="75" fill="url(#water-reflect)" />
    <path d="M0 425 Q220 418 450 426 T900 422" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2" fill="none" />
    <path d="M40 448 Q280 442 520 450 T880 445" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.5" fill="none" />

    {/* Sweeping Tricolor Wave Ribbon */}
    <path
      d="M-30 495 C 210 385, 520 550, 930 415 L930 630 L-30 630 Z"
      fill="#FFFFFF"
      opacity="0.96"
    />
    <path
      d="M-30 482 C 210 370, 520 535, 930 400 L930 424 C 520 562, 210 398, -30 508 Z"
      fill="#F97316"
    />
    <path
      d="M-30 515 C 210 405, 520 568, 930 432 L930 450 C 520 584, 210 422, -30 532 Z"
      fill="#15803D"
    />
  </svg>
);

export const LoginHeroArtwork: React.FC<{ className?: string }> = ({
  className = 'w-full h-full',
}) => (
  <svg
    viewBox="0 0 620 260"
    preserveAspectRatio="xMidYMid slice"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="hero-dusk" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#264D53" />
        <stop offset="55%" stopColor="#5A5E63" />
        <stop offset="100%" stopColor="#8D7B68" />
      </linearGradient>
      <linearGradient id="hero-sandstone" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#C8A986" />
        <stop offset="100%" stopColor="#7C5E44" />
      </linearGradient>
      <linearGradient id="hero-shadow" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#A07E5B" />
        <stop offset="100%" stopColor="#5C4432" />
      </linearGradient>
    </defs>
    <rect width="620" height="260" fill="url(#hero-dusk)" />
    {/* Soft warm sunset mist */}
    <ellipse cx="380" cy="85" rx="180" ry="70" fill="#F4C794" opacity="0.22" />
    {/* Classical sandstone secretariat colonnade & central dome */}
    <rect x="20" y="135" width="580" height="125" fill="url(#hero-shadow)" />
    <rect x="130" y="105" width="240" height="155" fill="url(#hero-sandstone)" />
    {/* Central Dome */}
    <rect x="205" y="72" width="90" height="36" fill="url(#hero-sandstone)" />
    <path d="M196 74 Q250 18 304 74 Z" fill="#B8946D" stroke="#6E5038" strokeWidth="1.5" />
    <line x1="250" y1="24" x2="250" y2="42" stroke="#5C4432" strokeWidth="2.5" />
    {/* Side domes */}
    <path d="M68 135 Q92 104 116 135 Z" fill="#9E7C5B" />
    <path d="M420 135 Q444 104 468 135 Z" fill="#9E7C5B" />
    {/* Colonnade arches */}
    {[48, 82, 148, 178, 208, 238, 268, 298, 328, 392, 426, 460, 494, 528, 562].map((x) => (
      <path
        key={x}
        d={`M${x} 225 L${x} 166 Q${x + 9} 152 ${x + 18} 166 L${x + 18} 225 Z`}
        fill="#3A2D24"
        opacity="0.58"
      />
    ))}
    {/* Foreground plaza */}
    <rect x="0" y="228" width="620" height="32" fill="#2A2623" opacity="0.72" />
    <line x1="0" y1="228" x2="620" y2="228" stroke="#E8C79B" strokeOpacity="0.35" strokeWidth="1.5" />
  </svg>
);

export const SidebarSkylineArt: React.FC<{ className?: string }> = ({
  className = 'w-full h-24',
}) => (
  <svg viewBox="0 0 260 96" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="sb-sky" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#0A262A" stopOpacity="0" />
        <stop offset="100%" stopColor="#06181B" stopOpacity="0.96" />
      </linearGradient>
    </defs>
    <rect width="260" height="96" fill="url(#sb-sky)" />
    <ellipse cx="130" cy="72" rx="95" ry="20" fill="#E4A86E" opacity="0.16" />
    <path
      d="M0 96 V76 H22 V62 H42 V76 H58 V54 L68 44 L78 54 V76 H98 V50 Q114 34 130 50 V76 H154 V58 H176 V76 H196 V48 L208 40 L220 48 V76 H238 V66 H260 V96 Z"
      fill="#10363C"
      stroke="#5EEAD4"
      strokeOpacity="0.22"
      strokeWidth="0.8"
    />
    {[66, 108, 122, 136, 162, 206].map((x) => (
      <rect key={x} x={x} y="62" width="4" height="5" rx="0.5" fill="#FBBF24" opacity="0.6" />
    ))}
  </svg>
);

export const AiCircuitVisual: React.FC<{ className?: string }> = ({
  className = 'w-full h-full',
}) => (
  <svg viewBox="0 0 280 200" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="ai-glow" cx="50%" cy="50%" r="55%">
        <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.55" />
        <stop offset="60%" stopColor="#1D4ED8" stopOpacity="0.2" />
        <stop offset="100%" stopColor="#091B36" stopOpacity="0" />
      </radialGradient>
    </defs>
    <circle cx="140" cy="100" r="88" fill="url(#ai-glow)" />
    {/* Circuit traces */}
    <g stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1.5" fill="none">
      <path d="M24 52 H84 L106 74" />
      <path d="M18 100 H88" />
      <path d="M28 148 H84 L106 126" />
      <path d="M256 52 H196 L174 74" />
      <path d="M262 100 H192" />
      <path d="M252 148 H196 L174 126" />
      <path d="M140 16 V62" />
      <path d="M140 138 V184" />
    </g>
    {/* Glowing Trace Nodes */}
    {[
      [24, 52],
      [18, 100],
      [28, 148],
      [256, 52],
      [262, 100],
      [252, 148],
      [140, 16],
      [140, 184],
    ].map(([cx, cy], idx) => (
      <circle key={idx} cx={cx} cy={cy} r="3.5" fill="#7DD3FC" />
    ))}
    {/* Central AI Core */}
    <rect
      x="104"
      y="64"
      width="72"
      height="72"
      rx="14"
      fill="#0B2242"
      stroke="#38BDF8"
      strokeWidth="2.5"
    />
    <rect
      x="113"
      y="73"
      width="54"
      height="54"
      rx="9"
      fill="#163F7A"
      stroke="#93C5FD"
      strokeWidth="1"
    />
    <text
      x="140"
      y="108"
      textAnchor="middle"
      className="fill-white font-display text-[22px] font-bold tracking-wider"
    >
      AI
    </text>
  </svg>
);

export const OutcomeBeforeArt: React.FC<{ className?: string }> = ({
  className = 'w-20 h-16',
}) => (
  <svg viewBox="0 0 120 84" className={className} aria-hidden="true">
    <rect width="120" height="84" rx="6" fill="#E2E8F0" />
    <rect x="0" y="50" width="120" height="34" fill="#94A3B8" />
    {/* Waterlogged drain / warning cone */}
    <ellipse cx="62" cy="67" rx="34" ry="9" fill="#64748B" />
    <ellipse cx="62" cy="67" rx="26" ry="6" fill="#92400E" opacity="0.55" />
    <rect x="14" y="20" width="28" height="34" rx="2" fill="#CBD5E1" />
    <rect x="78" y="24" width="30" height="30" rx="2" fill="#CBD5E1" />
    <path d="M36 62 L42 42 L48 62 Z" fill="#EA580C" />
    <rect x="38" y="51" width="8" height="3" fill="#FFFFFF" />
  </svg>
);

export const OutcomeAfterArt: React.FC<{ className?: string }> = ({
  className = 'w-20 h-16',
}) => (
  <svg viewBox="0 0 120 84" className={className} aria-hidden="true">
    <rect width="120" height="84" rx="6" fill="#DCFCE7" />
    <rect x="0" y="50" width="120" height="34" fill="#64748B" />
    {/* Clean paved drainage grate + green trees */}
    <line x1="8" y1="67" x2="112" y2="67" stroke="#F8FAFC" strokeWidth="2" strokeDasharray="8 6" />
    <rect x="14" y="22" width="26" height="30" rx="2" fill="#FFFFFF" />
    <rect x="80" y="22" width="26" height="30" rx="2" fill="#FFFFFF" />
    <circle cx="52" cy="36" r="10" fill="#16A34A" />
    <rect x="50.5" y="42" width="3" height="10" fill="#78350F" />
    <circle cx="68" cy="38" r="8" fill="#15803D" />
    <rect x="66.8" y="43" width="2.5" height="9" fill="#78350F" />
  </svg>
);

export const CivicNewsCardArt: React.FC<{ variant: number }> = ({ variant }) => {
  const palettes = [
    { sky: '#DBEAFE', hill: '#93C5FD', wall: '#F59E0B', roof: '#1E3A8A' },
    { sky: '#FEF3C7', hill: '#FCD34D', wall: '#D97706', roof: '#0F172A' },
    { sky: '#D1FAE5', hill: '#6EE7B7', wall: '#0D9488', roof: '#134E4A' },
  ];
  const p = palettes[variant % palettes.length];
  return (
    <svg viewBox="0 0 280 96" className="h-24 w-full" aria-hidden="true">
      <rect width="280" height="96" fill={p.sky} />
      <path d="M0 78 Q80 56 160 74 T280 68 V96 H0 Z" fill={p.hill} opacity="0.55" />
      <rect x="44" y="40" width="192" height="44" rx="3" fill={p.wall} opacity="0.88" />
      <path d="M105 40 Q140 16 175 40 Z" fill={p.roof} />
      <path d="M58 40 Q74 25 90 40 Z" fill={p.roof} />
      <path d="M190 40 Q206 25 222 40 Z" fill={p.roof} />
      {[68, 96, 124, 152, 180, 208].map((x) => (
        <rect key={x} x={x} y="52" width="10" height="16" rx="4" fill="#FFFFFF" opacity="0.85" />
      ))}
    </svg>
  );
};
