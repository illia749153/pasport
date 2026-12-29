/**
 * Offline-safe SVG portrait generators as data URLs.
 * Ensures zero broken images and no external network dependencies.
 */
function buildPortraitSvg(
  initials: string,
  bgStart: string,
  bgEnd: string,
  accent: string,
  shirt: string
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="400" viewBox="0 0 320 400">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgStart}" />
        <stop offset="100%" stop-color="${bgEnd}" />
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="32%" r="55%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.32" />
        <stop offset="100%" stop-color="${accent}" stop-opacity="0" />
      </radialGradient>
    </defs>
    <rect width="320" height="400" fill="url(#bg)" />
    <rect width="320" height="400" fill="url(#glow)" />
    <g opacity="0.14" stroke="#ffffff" stroke-width="1" fill="none">
      <line x1="0" y1="80" x2="320" y2="80" />
      <line x1="0" y1="160" x2="320" y2="160" />
      <line x1="0" y1="240" x2="320" y2="240" />
      <line x1="0" y1="320" x2="320" y2="320" />
    </g>
    <circle cx="160" cy="156" r="56" fill="#d9c3b0" />
    <path d="M104 150 C104 102, 216 102, 216 150 C206 128, 184 118, 160 118 C136 118, 114 128, 104 150 Z" fill="#1e2430" />
    <path d="M58 400 C62 308, 106 266, 160 266 C214 266, 258 308, 262 400 Z" fill="${shirt}" />
    <path d="M138 258 L160 292 L182 258 L178 214 L142 214 Z" fill="#d1b7a1" />
    <path d="M128 268 L160 308 L192 268 L206 286 L160 338 L114 286 Z" fill="#e2e8f0" opacity="0.15" />
    <text x="160" y="368" text-anchor="middle" font-family="system-ui, sans-serif" font-size="22" font-weight="700" fill="rgba(255,255,255,0.45)" letter-spacing="4">${initials}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const SAMPLE_PHOTO_TARAS = buildPortraitSvg('ТШ', '#172235', '#0b1019', '#3b82f6', '#24344d');
export const SAMPLE_PHOTO_OLENA = buildPortraitSvg('ОК', '#1c2432', '#0d1118', '#14b8a6', '#2a3c47');
export const SAMPLE_PHOTO_MAKSYM = buildPortraitSvg('МБ', '#241d2e', '#0d1018', '#f59e0b', '#332c3d');
export const DEFAULT_PLACEHOLDER_PHOTO = buildPortraitSvg('ФТ', '#18202c', '#0d1117', '#64748b', '#263244');
