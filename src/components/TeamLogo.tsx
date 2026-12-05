import React from 'react';
import { IplTeamCode } from '../types';
import { IPL_TEAM_MAP } from '../data/iplTeams';

interface TeamLogoProps {
  code: IplTeamCode;
  size?: 'xs' | 'sm' | 'md' | 'lg' | number;
  className?: string;
}

const SIZE_PIXELS: Record<'xs' | 'sm' | 'md' | 'lg', number> = {
  xs: 20,
  sm: 32,
  md: 44,
  lg: 60,
};

/**
 * Custom vector franchise crest emblems for all 10 IPL teams.
 * Guarantees crisp rendering at any resolution with zero external image failures.
 */
const TeamLogo: React.FC<TeamLogoProps> = ({ code, size = 'md', className = '' }) => {
  const team = IPL_TEAM_MAP[code];
  const px = typeof size === 'number' ? size : SIZE_PIXELS[size] || 44;
  const gradId = `crest-grad-${code}-${px}`;

  const renderEmblemMark = () => {
    switch (code) {
      case 'RCB':
        // Crowned Lion Shield accent
        return (
          <g>
            <path d="M22 18L26 12L32 16L38 12L42 18H22Z" fill={team.accentColor} />
            <circle cx="32" cy="24" r="2.2" fill={team.accentColor} />
          </g>
        );
      case 'MI':
        // Chakra / Hurricane rays
        return (
          <g stroke={team.accentColor} strokeWidth="2.2" strokeLinecap="round" fill="none">
            <circle cx="32" cy="20" r="5" />
            <path d="M32 12V15M32 25V28M24 20H27M37 20H40M26.5 14.5L28.5 16.5M35.5 23.5L37.5 25.5" />
          </g>
        );
      case 'KKR':
        // Knight Helmet Visor crest
        return (
          <path
            d="M23 23L27 13H37L41 23L32 27L23 23ZM28 19H36"
            fill={team.accentColor}
            fillOpacity="0.95"
          />
        );
      case 'RR':
        // Royal Crown
        return (
          <path
            d="M20 24L23 14L29 19L32 12L35 19L41 14L44 24H20Z"
            fill={team.accentColor}
          />
        );
      case 'GT':
        // Titan Lightning Bolt
        return (
          <path
            d="M35 11L24 22H31L29 29L40 18H33L35 11Z"
            fill={team.accentColor}
          />
        );
      case 'PBKS':
        // Twin Stars + Lion Crest
        return (
          <g fill={team.accentColor}>
            <polygon points="32,11 34,17 40,17 35,20 37,26 32,22 27,26 29,20 24,17 30,17" />
          </g>
        );
      case 'DC':
        // Three Rising Stripes / Capital Arch
        return (
          <g fill={team.accentColor}>
            <rect x="23" y="15" width="4" height="10" rx="1.5" />
            <rect x="30" y="12" width="4" height="13" rx="1.5" />
            <rect x="37" y="15" width="4" height="10" rx="1.5" />
          </g>
        );
      case 'CSK':
        // Roaring Sunburst / Crown
        return (
          <g fill="#1B1B1B">
            <path d="M21 22L25 13L32 17L39 13L43 22L32 26L21 22Z" />
          </g>
        );
      case 'SRH':
        // Rising Sun Wings
        return (
          <g>
            <path d="M19 23C23 16 41 16 45 23H19Z" fill={team.accentColor} />
            <circle cx="32" cy="21" r="4.5" fill="#FFF7ED" />
          </g>
        );
      case 'LSG':
        // Winged Bat Emblem
        return (
          <g fill={team.accentColor}>
            <path d="M18 19L29 22L22 25L18 19Z" />
            <path d="M46 19L35 22L42 25L46 19Z" />
            <rect x="30.5" y="13" width="3" height="13" rx="1.2" fill="#FFFFFF" />
          </g>
        );
    }
  };

  const textFill = code === 'CSK' ? '#111827' : '#FFFFFF';
  const strokeAccent = code === 'CSK' ? '#111827' : team.accentColor;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      title={team.name}
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 64 64"
        className="block shrink-0 drop-shadow-sm"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={team.primaryColor} />
            <stop offset="100%" stopColor={team.secondaryColor} />
          </linearGradient>
        </defs>
        {/* Outer Shield Crest */}
        <path
          d="M32 3L56 12V31C56 46.5 45.6 56.5 32 61C18.4 56.5 8 46.5 8 31V12L32 3Z"
          fill={`url(#${gradId})`}
          stroke={strokeAccent}
          strokeWidth="2.6"
        />
        {/* Inner Hairline Rim */}
        <path
          d="M32 7.5L51.5 14.8V30.8C51.5 43.4 42.9 51.8 32 55.8C21.1 51.8 12.5 43.4 12.5 30.8V14.8L32 7.5Z"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.18"
          strokeWidth="1"
        />
        {/* Franchise Top Emblem */}
        {renderEmblemMark()}
        {/* Franchise Monogram */}
        <text
          x="32"
          y="46"
          textAnchor="middle"
          fill={textFill}
          fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
          fontSize={code.length >= 4 ? '14' : '16'}
          letterSpacing="0.8"
          fontWeight="900"
        >
          {code}
        </text>
      </svg>
    </div>
  );
};

export default React.memo(TeamLogo);
