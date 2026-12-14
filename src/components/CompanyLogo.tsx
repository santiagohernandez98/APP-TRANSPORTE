import React, { useState } from 'react';

interface CompanyLogoProps {
  name: string;
  size?: 'sm' | 'md' | 'lg';
}

const COMPANY_IMAGE_LOGOS: Array<{
  keywords: string[];
  src: string;
  darkBg?: boolean;
}> = [
  { keywords: ['brasilia'], src: '/assets/aistudio/image_8c09af0c.png' },
  { keywords: ['bolivariano'], src: '/assets/aistudio/image_2279422e.png' },
  { keywords: ['berlinas'], src: '/assets/aistudio/image_27debffc.png' },
  { keywords: ['macarena'], src: '/assets/aistudio/image_856821c6.png' },
  { keywords: ['tolima'], src: '/assets/aistudio/image_52377052.png' },
  { keywords: ['concorde'], src: '/assets/aistudio/image_7b6ea10f.png', darkBg: true },
  { keywords: ['copetran'], src: '/assets/aistudio/image_6ee49679.png' },
  { keywords: ['velotax'], src: '/assets/aistudio/image_7a7d3974.png' },
  { keywords: ['magdalena'], src: '/assets/aistudio/image_4c69d2d0.png' },
];

const COMPANY_STYLES: Record<
  string,
  { bg: string; accent: string; text: string; initials: string; shape: 'shield' | 'wing' | 'crest' }
> = {
  'Expreso Bolivariano': {
    bg: '#B91C1C',
    accent: '#FBBF24',
    text: '#FFFFFF',
    initials: 'EB',
    shape: 'wing',
  },
  'Expreso Brasilia': {
    bg: '#DC2626',
    accent: '#1D4ED8',
    text: '#FFFFFF',
    initials: 'BR',
    shape: 'shield',
  },
  Copetran: {
    bg: '#1D4ED8',
    accent: '#FACC15',
    text: '#FFFFFF',
    initials: 'CP',
    shape: 'crest',
  },
  'Rápido Ochoa': {
    bg: '#DC2626',
    accent: '#1E293B',
    text: '#FFFFFF',
    initials: 'RO',
    shape: 'wing',
  },
  'Flota Magdalena': {
    bg: '#991B1B',
    accent: '#FDE047',
    text: '#FFFFFF',
    initials: 'FM',
    shape: 'shield',
  },
  Coomotor: {
    bg: '#1D4ED8',
    accent: '#FBBF24',
    text: '#FFFFFF',
    initials: 'CM',
    shape: 'crest',
  },
  'Berlinas del Fonce': {
    bg: '#065F46',
    accent: '#A7F3D0',
    text: '#FFFFFF',
    initials: 'BF',
    shape: 'wing',
  },
  Velotax: {
    bg: '#7E22CE',
    accent: '#FACC15',
    text: '#FFFFFF',
    initials: 'VX',
    shape: 'shield',
  },
  Libertadores: {
    bg: '#0369A1',
    accent: '#FBBF24',
    text: '#FFFFFF',
    initials: 'LB',
    shape: 'crest',
  },
  'Expreso Palmira': {
    bg: '#0F766E',
    accent: '#FDE047',
    text: '#FFFFFF',
    initials: 'EP',
    shape: 'wing',
  },
  Concorde: {
    bg: '#0F172A',
    accent: '#FACC15',
    text: '#FFFFFF',
    initials: 'CC',
    shape: 'crest',
  },
  'Flota Macarena': {
    bg: '#EA580C',
    accent: '#FDE047',
    text: '#FFFFFF',
    initials: 'MC',
    shape: 'wing',
  },
  'Rápido Tolima': {
    bg: '#EAB308',
    accent: '#1E293B',
    text: '#0F172A',
    initials: 'RT',
    shape: 'shield',
  },
  'Gómez Hernández': {
    bg: '#64748B',
    accent: '#F8FAFC',
    text: '#FFFFFF',
    initials: 'GH',
    shape: 'crest',
  },
  Cootransmayo: {
    bg: '#059669',
    accent: '#DC2626',
    text: '#FFFFFF',
    initials: 'CT',
    shape: 'shield',
  },
  Omega: {
    bg: '#CA8A04',
    accent: '#FEF08A',
    text: '#0F172A',
    initials: 'OM',
    shape: 'crest',
  },
  'Bolivariano Fronteras': {
    bg: '#991B1B',
    accent: '#FACC15',
    text: '#FFFFFF',
    initials: 'BF',
    shape: 'wing',
  },
  Cootranshuila: {
    bg: '#84CC16',
    accent: '#15803D',
    text: '#0F172A',
    initials: 'CH',
    shape: 'crest',
  },
  Transipiales: {
    bg: '#15803D',
    accent: '#FFFFFF',
    text: '#FFFFFF',
    initials: 'TP',
    shape: 'shield',
  },
  'Empresa Arauca': {
    bg: '#047857',
    accent: '#DC2626',
    text: '#FFFFFF',
    initials: 'EA',
    shape: 'crest',
  },
};

export function getCompanyBrandColors(name: string) {
  const lower = name.toLowerCase();
  for (const [key, style] of Object.entries(COMPANY_STYLES)) {
    if (lower.includes(key.toLowerCase()) || key.toLowerCase().includes(lower)) {
      return style;
    }
  }
  const words = name.trim().split(/\s+/);
  const initials =
    words.length >= 2
      ? `${words[0][0] || 'C'}${words[1][0] || 'O'}`.toUpperCase()
      : name.slice(0, 2).toUpperCase();
  return {
    bg: '#334155',
    accent: '#F59E0B',
    text: '#FFFFFF',
    initials,
    shape: 'shield' as const,
  };
}

function getCompanyImageLogo(name: string) {
  const lower = name.toLowerCase();
  return COMPANY_IMAGE_LOGOS.find((item) => item.keywords.some((kw) => lower.includes(kw)));
}

export const CompanyLogo: React.FC<CompanyLogoProps> = ({ name, size = 'md' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const imageMatch = getCompanyImageLogo(name);
  const style = getCompanyBrandColors(name);

  if (imageMatch && !imgFailed) {
    const dimClass =
      size === 'sm' ? 'h-6 w-10' : size === 'lg' ? 'h-10 w-16' : 'h-7 w-12';
    return (
      <span
        className={`inline-flex items-center justify-center rounded-md overflow-hidden shrink-0 border ${
          imageMatch.darkBg
            ? 'bg-slate-950 border-slate-800 px-1 py-0.5'
            : 'bg-white border-slate-200 px-1 py-0.5'
        } ${dimClass}`}
      >
        <img
          src={imageMatch.src}
          alt={`Logo ${name}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain"
        />
      </span>
    );
  }

  const px = size === 'sm' ? 22 : size === 'lg' ? 36 : 28;

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 36 36"
      fill="none"
      aria-label={`Logo ${name}`}
      className="shrink-0"
    >
      {style.shape === 'shield' && (
        <path
          d="M5 6.5C5 5.1 6.1 4 7.5 4H28.5C29.9 4 31 5.1 31 6.5V18.2C31 25.4 24.7 30.2 18 32.5C11.3 30.2 5 25.4 5 18.2V6.5Z"
          fill={style.bg}
        />
      )}
      {style.shape === 'wing' && (
        <rect x="2" y="4" width="32" height="28" rx="8" fill={style.bg} />
      )}
      {style.shape === 'crest' && (
        <circle cx="18" cy="18" r="15" fill={style.bg} />
      )}

      <path d="M5 24.5L31 19.5V22.8L5 27.8V24.5Z" fill={style.accent} fillOpacity="0.92" />

      <text
        x="18"
        y="19.5"
        textAnchor="middle"
        fill={style.text}
        fontSize="11.5"
        fontWeight="800"
        fontFamily="Outfit, sans-serif"
        letterSpacing="0.5"
      >
        {style.initials}
      </text>
    </svg>
  );
};
