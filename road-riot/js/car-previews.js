// High-Definition Vector Showroom Previews for VALIXIS Supercars (Apex GT & Valkyrie SV)

export const CAR_PREVIEWS = {
  apex: `
    <svg viewBox="0 0 280 120" xmlns="http://www.w3.org/2000/svg" class="car-preview-svg">
      <defs>
        <linearGradient id="apex-body" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ff2a3b"/>
          <stop offset="50%" stop-color="#d71920"/>
          <stop offset="100%" stop-color="#7a080d"/>
        </linearGradient>
        <linearGradient id="apex-glass" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#00d9ff" stop-opacity="0.8"/>
          <stop offset="100%" stop-color="#061220" stop-opacity="0.95"/>
        </linearGradient>
        <radialGradient id="apex-wheel" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="35%" stop-color="#94a3b8"/>
          <stop offset="70%" stop-color="#334155"/>
          <stop offset="100%" stop-color="#0f172a"/>
        </radialGradient>
        <filter id="apex-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="blur"/>
          <feComposite in="SourceGraphic" in2="blur" operator="over"/>
        </filter>
      </defs>
      <ellipse cx="140" cy="104" rx="122" ry="10" fill="#000000" opacity="0.75" filter="blur(4px)"/>
      <ellipse cx="68" cy="103" rx="22" ry="4" fill="#000000" opacity="0.9"/>
      <ellipse cx="214" cy="103" rx="22" ry="4" fill="#000000" opacity="0.9"/>
      <path d="M 230 46 L 260 44 L 262 50 L 232 52 Z" fill="#181a20"/>
      <path d="M 240 52 L 244 68 L 240 68 Z" fill="#0f172a"/>
      <path d="M 18 84 C 28 80 44 76 68 76 C 88 76 102 62 120 48 C 142 34 186 35 218 52 C 242 64 256 70 264 78 C 266 82 264 90 256 92 L 242 92 C 238 82 228 75 214 75 C 200 75 190 82 186 92 L 96 92 C 92 82 82 75 68 75 C 54 75 44 82 40 92 L 14 92 C 10 92 10 86 18 84 Z" fill="url(#apex-body)"/>
      <path d="M 10 90 L 38 90 L 42 94 L 8 94 Z" fill="#090d16"/>
      <path d="M 94 92 L 188 92 L 186 95 L 96 95 Z" fill="#090d16"/>
      <path d="M 116 52 C 130 40 162 40 188 48 C 206 54 216 62 216 65 L 126 65 Z" fill="url(#apex-glass)"/>
      <circle cx="152" cy="74" r="12" fill="#ffffff" stroke="#000" stroke-width="1.2"/>
      <text x="152" y="78" font-family="'Rajdhani', sans-serif" font-size="11" font-weight="900" fill="#000000" text-anchor="middle">64</text>
      <polygon points="16,84 32,80 34,83 18,87" fill="#00f0ff" filter="url(#apex-glow)"/>
      <polygon points="258,78 264,80 263,84 257,82" fill="#ff2a3b"/>
      <circle cx="68" cy="91" r="17" fill="#0f172a"/>
      <circle cx="68" cy="91" r="13" fill="url(#apex-wheel)"/>
      <circle cx="68" cy="91" r="5" fill="#d71920"/>
      <circle cx="214" cy="91" r="17" fill="#0f172a"/>
      <circle cx="214" cy="91" r="13" fill="url(#apex-wheel)"/>
      <circle cx="214" cy="91" r="5" fill="#d71920"/>
    </svg>
  `,

  valkyrie: `
    <svg viewBox="0 0 280 120" xmlns="http://www.w3.org/2000/svg" class="car-preview-svg">
      <defs>
        <linearGradient id="valk-body" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ff4757"/>
          <stop offset="45%" stop-color="#ff1744"/>
          <stop offset="100%" stop-color="#570014"/>
        </linearGradient>
        <linearGradient id="valk-wing" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#2d3436"/>
          <stop offset="100%" stop-color="#090a0c"/>
        </linearGradient>
        <radialGradient id="valk-wheel" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffea00"/>
          <stop offset="40%" stop-color="#d63031"/>
          <stop offset="100%" stop-color="#1e272e"/>
        </radialGradient>
      </defs>
      <ellipse cx="140" cy="105" rx="124" ry="10" fill="#000000" opacity="0.8" filter="blur(4px)"/>
      <ellipse cx="140" cy="103" rx="95" ry="6" fill="#ffea00" opacity="0.5" filter="blur(7px)"/>
      <path d="M 232 40 L 268 38 L 270 46 L 234 48 Z" fill="url(#valk-wing)"/>
      <path d="M 242 48 L 246 66 L 240 66 Z" fill="#090a0c"/>
      <path d="M 16 86 C 26 80 44 74 68 74 C 92 74 110 56 130 42 C 154 28 190 30 216 46 C 238 56 254 66 262 76 C 266 80 264 88 254 90 L 240 90 C 236 78 226 72 212 72 C 198 72 188 78 184 90 L 96 90 C 92 78 82 72 68 72 C 54 72 44 78 40 90 L 14 90 C 10 90 10 86 16 86 Z" fill="url(#valk-body)"/>
      <path d="M 124 46 C 142 32 178 32 200 42 C 214 48 220 56 220 60 L 130 60 Z" fill="#1e272e" stroke="#ffea00" stroke-width="0.8"/>
      <path d="M 50 78 L 220 78" stroke="#ffea00" stroke-width="2.2" stroke-linecap="round"/>
      <polygon points="12,88 38,88 36,92 8,92" fill="#090a0c"/>
      <circle cx="68" cy="90" r="18" fill="#090a0c"/>
      <circle cx="68" cy="90" r="14" fill="url(#valk-wheel)"/>
      <circle cx="68" cy="90" r="5" fill="#ffea00"/>
      <circle cx="212" cy="90" r="18" fill="#090a0c"/>
      <circle cx="212" cy="90" r="14" fill="url(#valk-wheel)"/>
      <circle cx="212" cy="90" r="5" fill="#ffea00"/>
    </svg>
  `
};

export function getCarPreviewSvg(carId) {
  return CAR_PREVIEWS[carId] || CAR_PREVIEWS.apex;
}
