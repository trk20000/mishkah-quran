import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 40, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 512 512"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="شعار تطبيق مشكاة"
  >
    <defs>
      <linearGradient id="mishkah-bg" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0C3F30" />
        <stop offset="100%" stopColor="#145E48" />
      </linearGradient>
      <linearGradient id="mishkah-gold" x1="160" y1="90" x2="352" y2="420" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E9C982" />
        <stop offset="50%" stopColor="#C89B50" />
        <stop offset="100%" stopColor="#9A7030" />
      </linearGradient>
      <radialGradient id="mishkah-glow" cx="256" cy="240" r="110" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFF4D1" stopOpacity="0.95" />
        <stop offset="45%" stopColor="#E9C982" stopOpacity="0.35" />
        <stop offset="100%" stopColor="#E9C982" stopOpacity="0" />
      </radialGradient>
    </defs>
    <rect width="512" height="512" rx="112" fill="url(#mishkah-bg)" />
    <rect x="28" y="28" width="456" height="456" rx="88" stroke="url(#mishkah-gold)" strokeOpacity="0.28" strokeWidth="3" />
    <path
      d="M256 76 C210 116 124 156 124 252 L124 410 C124 422 134 432 146 432 L366 432 C378 432 388 422 388 410 L388 252 C388 156 302 116 256 76 Z"
      stroke="url(#mishkah-gold)"
      strokeWidth="10"
      fill="#082D22"
      fillOpacity="0.55"
    />
    <circle cx="256" cy="248" r="110" fill="url(#mishkah-glow)" />
    <g transform="translate(256, 248)">
      <rect x="-52" y="-52" width="104" height="104" rx="8" stroke="url(#mishkah-gold)" strokeWidth="6" fill="none" />
      <rect x="-52" y="-52" width="104" height="104" rx="8" transform="rotate(45)" stroke="url(#mishkah-gold)" strokeWidth="6" fill="none" />
      <path d="M0 -34 C14 -14 22 2 22 14 C22 26 12 36 0 36 C-12 36 -22 26 -22 14 C-22 2 -14 -14 0 -34 Z" fill="url(#mishkah-gold)" />
      <path d="M0 -14 C6 -4 10 4 10 11 C10 17 6 22 0 22 C-6 22 -10 17 -10 11 C-10 4 -6 -4 0 -14 Z" fill="#FFF8E1" />
    </g>
    <line x1="256" y1="84" x2="256" y2="170" stroke="url(#mishkah-gold)" strokeWidth="5" strokeLinecap="round" />
    <circle cx="256" cy="172" r="6" fill="#E9C982" />
    <path d="M174 378 Q215 358 256 376 Q297 358 338 378" stroke="url(#mishkah-gold)" strokeWidth="7" strokeLinecap="round" fill="none" />
    <path d="M192 396 Q224 382 256 394 Q288 382 320 396" stroke="url(#mishkah-gold)" strokeOpacity="0.65" strokeWidth="5" strokeLinecap="round" fill="none" />
  </svg>
);
