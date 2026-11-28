import React, { useMemo } from 'react';
import { BookOpen, ChevronRight, ScrollText } from 'lucide-react';
import { HeraldicBanner, ArcaneSigil } from './GothicIcons';
import { ArchiveEntry } from '../types/archive';
import {
  CLASS_OPTION_POOL_META,
  getClassOptionPoolsForClass,
  getSubclassTerminology,
} from '../utils/archiveUtils';

interface ClassOverviewProps {
  entry: ArchiveEntry;
  classOptions: ArchiveEntry[];
  subclasses: ArchiveEntry[];
  classSpells: ArchiveEntry[];
  subclassIndex?: ArchiveEntry;
  effectiveTab: 'content' | 'spells' | 'subclasses' | 'options' | 'backlinks';
  onSelectTab: (
    tab: 'content' | 'spells' | 'subclasses' | 'options' | 'backlinks',
    poolSubcategory?: string
  ) => void;
  onNavigate: (entryId: string) => void;
}

const SAVE_NAME_MAP: Record<string, string> = {
  STR: 'Strength',
  DEX: 'Dexterity',
  CON: 'Constitution',
  INT: 'Intelligence',
  WIS: 'Wisdom',
  CHA: 'Charisma',
};

function extractClassChassis(entry: ArchiveEntry, classSpellsCount: number) {
  const body = entry.body || '';

  const hitDieRaw = (entry.hit_die || 'd8').toString().trim().toLowerCase();
  const hitDieNum = parseInt(hitDieRaw.replace(/^.*?(\d+)$/, '$1'), 10) || 8;
  const hitDieDisplay = hitDieRaw.startsWith('1') ? hitDieRaw : `1${hitDieRaw}`;

  const saves = (entry.saving_throws || [])
    .map(s => SAVE_NAME_MAP[s.toUpperCase()] || s)
    .join(', ');

  // Proficiencies extracted from body prose
  const armorMatch = body.match(/\*\*Armor:\*\*\s*([^\n]+)/i);
  const weaponMatch = body.match(/\*\*Weapons:\*\*\s*([^\n]+)/i);
  const armorText = armorMatch ? armorMatch[1].replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1').trim() : 'None';
  const weaponText = weaponMatch ? weaponMatch[1].replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1').trim() : 'Simple weapons';

  // Spellcasting summary
  const castAbilityMatch = body.match(/(Intelligence|Wisdom|Charisma)\s+is\s+your\s+spellcasting\s+ability/i);
  const castChoiceMatch = body.match(/Choose\s+(Intelligence,\s*Wisdom,\s*or\s*Charisma)\s+as\s+your/i);
  let castingLabel = 'Martial Chassis';
  let castingDetail = 'No innate spell slots';

  if (castChoiceMatch || castAbilityMatch) {
    castingLabel = castChoiceMatch ? 'INT, WIS, or CHA' : castAbilityMatch![1];
    if (/9th/i.test(body) && (/\|\s*9th\s*\|/i.test(body) || /cantrips\s+known/i.test(body))) {
      castingDetail = 'Full spellcaster · 1st–9th slots';
    } else if (/\|\s*5th\s*\|/i.test(body)) {
      castingDetail = 'Half spellcaster · 1st–5th slots';
    } else if (classSpellsCount > 0) {
      castingDetail = `${classSpellsCount} tagged class spells`;
    } else {
      castingDetail = 'Class spellcasting';
    }
  } else if (classSpellsCount > 0) {
    castingLabel = 'Optional / Archetype';
    castingDetail = `${classSpellsCount} available spells`;
  }

  return {
    hitDieDisplay,
    hitDieNum,
    saves: saves || 'See class rules',
    armorText,
    weaponText,
    castingLabel,
    castingDetail,
  };
}

function extractSectionJumps(body: string, className: string) {
  const jumps: { id: string; label: string }[] = [];
  const seenIds = new Set<string>();
  const lines = body.split(/\r?\n/);

  const slugify = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  for (const line of lines) {
    const m = line.match(/^(#{2,3})\s+(.+)$/);
    if (!m) continue;
    const rawHeading = m[2].replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1').trim();
    const id = slugify(rawHeading);
    if (!id || seenIds.has(id)) continue;

    const lower = rawHeading.toLowerCase();
    const isImportant =
      lower.includes('table') ||
      lower.includes('class features') ||
      lower.includes('spellcasting') ||
      lower.includes('class options') ||
      lower === `${className.toLowerCase()}s` ||
      /\(\d+(?:st|nd|rd|th)\s+level\)/i.test(rawHeading);

    if (!isImportant && m[1] !== '##') continue;
    if (/^(related content|credits|bibliography)$/i.test(rawHeading)) continue;

    seenIds.add(id);
    // Compact label for jump pills
    const shortLabel = rawHeading
      .replace(/\s*\((\d+(?:st|nd|rd|th))\s+Level\)/i, ' · Lv $1')
      .replace(/\b1st\b|\b2nd\b|\b3rd\b|\b(\d+)th\b/gi, (full) => {
        const n = full.match(/\d+/);
        return n ? n[0] : full;
      })
      .replace(/^The\s+/i, '');

    jumps.push({ id, label: shortLabel });
    if (jumps.length >= 7) break;
  }

  return jumps;
}

export const ClassOverview: React.FC<ClassOverviewProps> = ({
  entry,
  classOptions,
  subclasses,
  classSpells,
  subclassIndex,
  effectiveTab,
  onSelectTab,
  onNavigate,
}) => {
  const term = getSubclassTerminology(entry.title);
  const chassis = useMemo(() => extractClassChassis(entry, classSpells.length), [entry, classSpells.length]);
  const sectionJumps = useMemo(() => extractSectionJumps(entry.body || '', entry.title), [entry.body, entry.title]);

  const poolIndices = useMemo(() => getClassOptionPoolsForClass(entry.title), [entry.title]);
  const optionPools = useMemo(() => {
    const counts = new Map<string, number>();
    for (const opt of classOptions) {
      const key = opt.subcategory || 'general';
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([key, count]) => ({
        key,
        count,
        label:
          CLASS_OPTION_POOL_META[key]?.label ||
          key
            .split('-')
            .map(w => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' '),
        order: CLASS_OPTION_POOL_META[key]?.order ?? 99,
        indexId: poolIndices.find(p => p.subcategory === key)?.id,
      }))
      .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
  }, [classOptions, poolIndices]);

  const scrollToHeading = (anchorId: string) => {
    const el = document.getElementById(anchorId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Compute progression matrix column count cleanly
  const matrixCardsCount =
    (subclasses.length > 0 ? 1 : 0) +
    optionPools.length +
    (classSpells.length > 0 ? 1 : 0) +
    1; // Always includes Core Chassis / Table jump card

  const matrixGridCols =
    matrixCardsCount >= 4
      ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'
      : matrixCardsCount === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2';

  let axisIndex = 0;
  const nextAxis = () => String(++axisIndex).padStart(2, '0');

  return (
    <section
      aria-label={`${entry.title} Class Architecture`}
      className="bg-stone-950/90 border border-stone-800 rounded-xl overflow-hidden shadow-[0_4px_24px_rgba(0,0,0,0.45)]"
    >
      {/* Top Archival Header Strip */}
      <div className="px-5 py-3.5 border-b border-stone-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <h2 className="font-fantasy text-sm md:text-base font-bold uppercase tracking-wider text-amber-300">
            {entry.title} Class Architecture
          </h2>
          <span className="text-xs text-stone-400 font-serif">
            {entry.source || 'Core Class'} · Levels <span className="font-mono tabular-nums text-stone-200">1–20</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subclassIndex && (
            <button
              type="button"
              onClick={() => onNavigate(subclassIndex.id)}
              className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-800 hover:border-amber-500/50 text-xs font-medium text-amber-300 hover:text-amber-200 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <HeraldicBanner className="w-3.5 h-3.5 text-amber-400" />
              <span>{term.catalogueLabel}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
          {optionPools[0]?.indexId && (
            <button
              type="button"
              onClick={() => onNavigate(optionPools[0].indexId!)}
              className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-800 hover:border-amber-500/50 text-xs font-medium text-stone-200 hover:text-amber-200 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>{optionPools[0].label}</span>
            </button>
          )}
        </div>
      </div>

      {/* Core Chassis Definition List */}
      <dl className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-stone-800/80 border-b border-stone-800/80">
        <div className="px-5 py-3.5">
          <dt className="text-[11px] uppercase tracking-wider font-semibold text-stone-400">
            Hit Die
          </dt>
          <dd className="mt-1 text-sm font-semibold text-stone-100 font-mono tabular-nums">
            {chassis.hitDieDisplay}{' '}
            <span className="font-sans font-normal text-xs text-stone-400">
              · {chassis.hitDieNum} + CON at 1st Lv
            </span>
          </dd>
        </div>

        <div className="px-5 py-3.5">
          <dt className="text-[11px] uppercase tracking-wider font-semibold text-stone-400">
            Spellcasting
          </dt>
          <dd className="mt-1 text-sm font-semibold text-amber-200">
            {chassis.castingLabel}{' '}
            <span className="font-normal text-xs text-stone-400">· {chassis.castingDetail}</span>
          </dd>
        </div>

        <div className="px-5 py-3.5">
          <dt className="text-[11px] uppercase tracking-wider font-semibold text-stone-400">
            Saving Throws
          </dt>
          <dd className="mt-1 text-sm font-semibold text-stone-100">
            {chassis.saves}
          </dd>
        </div>

        <div className="px-5 py-3.5">
          <dt className="text-[11px] uppercase tracking-wider font-semibold text-stone-400">
            Proficiencies
          </dt>
          <dd className="mt-1 text-xs text-stone-200 leading-snug line-clamp-2">
            {chassis.armorText} · {chassis.weaponText}
          </dd>
        </div>
      </dl>

      {/* Customization Matrix */}
      <div className="px-5 py-4 space-y-2.5">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-wider font-semibold text-stone-400">
          <span className="flex items-center gap-1.5">
            <ScrollText className="w-3.5 h-3.5 text-amber-400" />
            <span>Class Progression Axes (Click to Inspect)</span>
          </span>
          <span className="font-mono tabular-nums text-stone-400">
            {subclasses.length} {term.plural.toLowerCase()}
            {classOptions.length > 0 ? ` · ${classOptions.length} options` : ''}
            {classSpells.length > 0 ? ` · ${classSpells.length} spells` : ''}
          </span>
        </div>

        <div className={`grid ${matrixGridCols} border border-stone-800/80 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-stone-800/80 bg-stone-900/30`}>
          {/* Axis: Subclasses */}
          {subclasses.length > 0 && (
            <button
              type="button"
              onClick={() => onSelectTab('subclasses')}
              className="p-3.5 text-left hover:bg-stone-900/80 transition-colors cursor-pointer group flex flex-col justify-between gap-2"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2 text-[11px] font-mono tabular-nums text-amber-400">
                  <span>{nextAxis()}</span>
                  <span>{term.singular}</span>
                </div>
                <div className="mt-1 font-fantasy text-sm font-bold text-stone-100 group-hover:text-amber-200 transition-colors">
                  {term.plural}
                </div>
                <p className="mt-1 text-xs text-stone-400 leading-snug">
                  {term.unlockHint || `Specializations available to ${entry.title}s.`}
                </p>
              </div>
              <div className="pt-2 border-t border-stone-800/60 flex items-center justify-between text-xs font-mono tabular-nums text-amber-300">
                <span>{subclasses.length} available</span>
                <ChevronRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-amber-300 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          )}

          {/* Axis: Option Pools */}
          {optionPools.map(pool => (
            <button
              key={pool.key}
              type="button"
              onClick={() => onSelectTab('options', pool.key)}
              className="p-3.5 text-left hover:bg-stone-900/80 transition-colors cursor-pointer group flex flex-col justify-between gap-2"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2 text-[11px] font-mono tabular-nums text-amber-400">
                  <span>{nextAxis()}</span>
                  <span>Class Options</span>
                </div>
                <div className="mt-1 font-fantasy text-sm font-bold text-stone-100 group-hover:text-amber-200 transition-colors">
                  {pool.label}
                </div>
                <p className="mt-1 text-xs text-stone-400 leading-snug">
                  Modular class choices and enhancements for {entry.title}s
                </p>
              </div>
              <div className="pt-2 border-t border-stone-800/60 flex items-center justify-between text-xs font-mono tabular-nums text-amber-300">
                <span>{pool.count} entries</span>
                <ChevronRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-amber-300 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          ))}

          {/* Axis: Spells */}
          {classSpells.length > 0 && (
            <button
              type="button"
              onClick={() => onSelectTab('spells')}
              className="p-3.5 text-left hover:bg-stone-900/80 transition-colors cursor-pointer group flex flex-col justify-between gap-2"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2 text-[11px] font-mono tabular-nums text-amber-400">
                  <span>{nextAxis()}</span>
                  <span>Magic</span>
                </div>
                <div className="mt-1 font-fantasy text-sm font-bold text-stone-100 group-hover:text-amber-200 transition-colors flex items-center gap-1.5">
                  <ArcaneSigil className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                  <span>{entry.title} Spell List</span>
                </div>
                <p className="mt-1 text-xs text-stone-400 leading-snug">
                  {chassis.castingDetail}
                </p>
              </div>
              <div className="pt-2 border-t border-stone-800/60 flex items-center justify-between text-xs font-mono tabular-nums text-violet-300">
                <span>{classSpells.length} spells</span>
                <ChevronRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-violet-300 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          )}

          {/* Axis: Class Features & Progression Table */}
          <button
            type="button"
            onClick={() => {
              if (effectiveTab !== 'content') onSelectTab('content');
              const tableJump = sectionJumps[0]?.id;
              if (tableJump) setTimeout(() => scrollToHeading(tableJump), 80);
            }}
            className="p-3.5 text-left hover:bg-stone-900/80 transition-colors cursor-pointer group flex flex-col justify-between gap-2"
          >
            <div>
              <div className="flex items-baseline justify-between gap-2 text-[11px] font-mono tabular-nums text-amber-400">
                <span>{nextAxis()}</span>
                <span>Lv 1–20</span>
              </div>
              <div className="mt-1 font-fantasy text-sm font-bold text-stone-100 group-hover:text-amber-200 transition-colors">
                Core Features &amp; Table
              </div>
              <p className="mt-1 text-xs text-stone-400 leading-snug">
                Full level progression, saving throws, and class feature mechanics
              </p>
            </div>
            <div className="pt-2 border-t border-stone-800/60 flex items-center justify-between text-xs font-mono tabular-nums text-amber-300">
              <span>Read rules</span>
              <ChevronRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-amber-300 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>
        </div>
      </div>

      {/* Quick Section Jump Bar */}
      {effectiveTab === 'content' && sectionJumps.length > 0 && (
        <div className="px-5 py-2.5 border-t border-stone-800/80 bg-stone-950/60 flex items-center gap-2 overflow-x-auto">
          <span className="text-[11px] uppercase tracking-wider font-semibold text-stone-400 whitespace-nowrap shrink-0">
            Jump to:
          </span>
          <div className="flex items-center gap-1.5">
            {sectionJumps.map(sec => (
              <button
                key={sec.id}
                type="button"
                onClick={() => scrollToHeading(sec.id)}
                className="px-2.5 py-1 rounded-md border border-stone-800 bg-stone-900/70 hover:border-amber-500/50 hover:text-amber-200 text-xs text-stone-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {sec.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
