import React from 'react';

export interface SchoolStyleMeta {
  textClass: string;
  mutedTextClass: string;
  collarClass: string;
  underlineClass: string;
  ruleVariant: 'amber' | 'violet' | 'crimson';
  motto: string;
}

const SCHOOL_STYLES: Record<string, SchoolStyleMeta> = {
  abjuration: {
    textClass: 'text-amber-200',
    mutedTextClass: 'text-amber-300/80',
    collarClass: 'border-amber-300/30 text-amber-200',
    underlineClass: 'bg-amber-300',
    ruleVariant: 'amber',
    motto: 'Ward & Aegis'
  },
  conjuration: {
    textClass: 'text-violet-200',
    mutedTextClass: 'text-violet-300/80',
    collarClass: 'border-violet-300/30 text-violet-200',
    underlineClass: 'bg-violet-300',
    ruleVariant: 'violet',
    motto: 'Rift & Calling'
  },
  divination: {
    textClass: 'text-cyan-200',
    mutedTextClass: 'text-cyan-300/80',
    collarClass: 'border-cyan-300/30 text-cyan-200',
    underlineClass: 'bg-cyan-300',
    ruleVariant: 'amber',
    motto: 'Sight & Omen'
  },
  enchantment: {
    textClass: 'text-violet-200',
    mutedTextClass: 'text-violet-300/80',
    collarClass: 'border-violet-300/30 text-violet-200',
    underlineClass: 'bg-violet-300',
    ruleVariant: 'violet',
    motto: 'Veil & Compulsion'
  },
  evocation: {
    textClass: 'text-rose-200',
    mutedTextClass: 'text-rose-300/80',
    collarClass: 'border-rose-300/30 text-rose-200',
    underlineClass: 'bg-rose-300',
    ruleVariant: 'crimson',
    motto: 'Crucible & Force'
  },
  illusion: {
    textClass: 'text-violet-200',
    mutedTextClass: 'text-violet-300/80',
    collarClass: 'border-violet-300/30 text-violet-200',
    underlineClass: 'bg-violet-300',
    ruleVariant: 'violet',
    motto: 'Mirage & Phantasm'
  },
  necromancy: {
    textClass: 'text-rose-200',
    mutedTextClass: 'text-rose-300/80',
    collarClass: 'border-rose-300/30 text-rose-200',
    underlineClass: 'bg-rose-300',
    ruleVariant: 'crimson',
    motto: 'Ash & Reliquary'
  },
  transmutation: {
    textClass: 'text-amber-200',
    mutedTextClass: 'text-amber-300/80',
    collarClass: 'border-amber-300/30 text-amber-200',
    underlineClass: 'bg-amber-300',
    ruleVariant: 'amber',
    motto: 'Alchemy & Form'
  },
  biomancy: {
    textClass: 'text-cyan-200',
    mutedTextClass: 'text-cyan-300/80',
    collarClass: 'border-cyan-300/30 text-cyan-200',
    underlineClass: 'bg-cyan-300',
    ruleVariant: 'amber',
    motto: 'Flesh & Vessel'
  }
};

const DEFAULT_SCHOOL_STYLE: SchoolStyleMeta = {
  textClass: 'text-violet-200',
  mutedTextClass: 'text-violet-300/80',
  collarClass: 'border-amber-200/25 text-amber-200',
  underlineClass: 'bg-amber-300',
  ruleVariant: 'violet',
  motto: 'Arcane Treatise'
};

export function getSchoolStyle(school?: string | null): SchoolStyleMeta {
  const key = (school || '').toLowerCase().trim();
  return SCHOOL_STYLES[key] || DEFAULT_SCHOOL_STYLE;
}

export interface ParsedSpellComponents {
  codes: string;
  material: string | null;
  hasCost: boolean;
  isConsumed: boolean;
}

export function parseSpellComponents(raw?: string | null): ParsedSpellComponents {
  const cleaned = (raw || 'V, S').trim();
  const parenIdx = cleaned.indexOf('(');
  if (parenIdx === -1) {
    return {
      codes: cleaned,
      material: null,
      hasCost: false,
      isConsumed: false
    };
  }
  const codes = cleaned.slice(0, parenIdx).trim().replace(/,\s*$/, '');
  const endIdx = cleaned.lastIndexOf(')');
  const material = (endIdx > parenIdx
    ? cleaned.slice(parenIdx + 1, endIdx)
    : cleaned.slice(parenIdx + 1)
  ).trim();
  const lowerMat = material.toLowerCase();
  const hasCost = /\b\d[\d,]*\s*(gp|sp|cp|ep|pp)\b/.test(lowerMat) || lowerMat.includes('worth at least');
  const isConsumed = lowerMat.includes('consumes') || lowerMat.includes('consumed');

  return {
    codes: codes || 'M',
    material: material || null,
    hasCost,
    isConsumed
  };
}

export function formatShortSourceLabel(sourceType?: string | null, source?: string | null): string {
  const st = (sourceType || '').toLowerCase();
  if (st.includes('srd')) return 'SRD';
  if (st.includes('official')) return 'Supplement';
  if (st.includes('homebrew') || st.includes('campaign')) return 'Homebrew';
  if (st.includes('third-party')) return '3rd Party';
  const src = (source || '').trim();
  if (!src) return 'Archive';
  return src.length > 16 ? `${src.slice(0, 15)}…` : src;
}

interface SpellSchoolSigilProps {
  school?: string | null;
  className?: string;
}

/**
 * Fine-line copperplate geometric sigils for the nine schools of magic.
 */
export const SpellSchoolSigil: React.FC<SpellSchoolSigilProps> = ({
  school,
  className = 'w-4 h-4'
}) => {
  const key = (school || '').toLowerCase().trim();

  switch (key) {
    case 'abjuration':
      // Concentric ward ring & kite-shield diamond
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" strokeOpacity="0.45" />
          <path d="M12 4.2L18 7v4.6c0 3.7-2.6 6.6-6 8.2-3.4-1.6-6-4.5-6-8.2V7l6-2.8z" />
          <path d="M12 7.5L15 11.8 12 16 9 11.8 12 7.5z" strokeOpacity="0.65" />
        </svg>
      );

    case 'conjuration':
      // Intersecting planar vesica & cardinal vertices
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="9.2" cy="12" r="5.6" strokeOpacity="0.8" />
          <circle cx="14.8" cy="12" r="5.6" strokeOpacity="0.8" />
          <path d="M12 2.8v2.4M12 18.8v2.4" strokeOpacity="0.55" />
          <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'divination':
      // Astrolabe oculus & meridian line
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M2.6 12C5.2 7.8 8.4 6 12 6s6.8 1.8 9.4 6c-2.6 4.2-5.8 6-9.4 6s-6.8-1.8-9.4-6z" />
          <circle cx="12" cy="12" r="2.8" />
          <path d="M12 2.5v2M12 19.5v2" strokeOpacity="0.55" />
          <circle cx="12" cy="12" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'enchantment':
      // Paired resonance crescents & lotus vertex
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.8" strokeDasharray="2.5 2.5" strokeOpacity="0.45" />
          <path d="M12 4.2C8.8 7.6 8.8 16.4 12 19.8 15.2 16.4 15.2 7.6 12 4.2z" />
          <path d="M4.8 12c3.2-2.6 11.2-2.6 14.4 0-3.2 2.6-11.2 2.6-14.4 0z" strokeOpacity="0.7" />
        </svg>
      );

    case 'evocation':
      // Eight-rayed crucible star
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <polygon points="12,2.6 14.2,9.8 21.4,12 14.2,14.2 12,21.4 9.8,14.2 2.6,12 9.8,9.8" />
          <path d="M6.2 6.2l2.6 2.6M17.8 6.2l-2.6 2.6M6.2 17.8l2.6-2.6M17.8 17.8l-2.6-2.6" strokeOpacity="0.55" />
          <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'illusion':
      // Reflected mirror arch (solid & dashed half)
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <line x1="12" y1="2.8" x2="12" y2="21.2" strokeOpacity="0.5" />
          <path d="M12 4.5C7.6 4.5 5 8 5 12s2.6 7.5 7 7.5" />
          <path d="M12 4.5c4.4 0 7 3.5 7 7.5s-2.6 7.5-7 7.5" strokeDasharray="2.2 2.2" strokeOpacity="0.7" />
          <path d="M12 8.2L8.4 12 12 15.8" strokeOpacity="0.8" />
        </svg>
      );

    case 'necromancy':
      // Reliquary hourglass & eclipse collar
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M6.5 4h11M6.5 20h11" />
          <path d="M7.5 4c0 4.2 4.5 5.8 4.5 8s-4.5 3.8-4.5 8" />
          <path d="M16.5 4c0 4.2-4.5 5.8-4.5 8s4.5 3.8 4.5 8" />
          <circle cx="12" cy="12" r="9.4" strokeOpacity="0.28" />
          <circle cx="12" cy="16.4" r="1.1" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'transmutation':
      // Squared circle & alchemical crucible triangle
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9" strokeOpacity="0.55" />
          <polygon points="12,4.4 19,16.8 5,16.8" />
          <circle cx="12" cy="13" r="2.2" strokeOpacity="0.75" />
        </svg>
      );

    case 'biomancy':
      // Vessel oval enclosing intertwined vital helix / frond
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M12 3C16.4 5.8 18.2 9.4 18.2 13.4c0 3.7-2.6 6.4-6.2 7.6-3.6-1.2-6.2-3.9-6.2-7.6C5.8 9.4 7.6 5.8 12 3z" strokeOpacity="0.55" />
          <path d="M9.2 7.2c3.6 1.8 3.6 3.8 0 5.6s-3.6 3.4 0 5.2" />
          <path d="M14.8 7.2c-3.6 1.8-3.6 3.8 0 5.6s3.6 3.4 0 5.2" strokeOpacity="0.85" />
        </svg>
      );

    default:
      // Eight-point arcane octagram
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="6" y="6" width="12" height="12" strokeOpacity="0.7" />
          <rect x="6" y="6" width="12" height="12" transform="rotate(45 12 12)" strokeOpacity="0.55" />
          <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
        </svg>
      );
  }
};
