import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  archiveDb,
  getEntryById,
  getSpellLevelLabel,
  getSourceBadgeInfo,
  matchesSpellClassFilter,
  resolveSubclassFromSpellListLabel
} from '../utils/archiveUtils';
import { ARCHIVAL_PLATES } from '../utils/archivalPlates';
import { readViewState, writeViewState, scrollActiveListItemIntoView } from '../utils/viewStateUtils';
import { ArchiveEntry } from '../types/archive';
import { MarkdownView } from './MarkdownView';
import {
  Search,
  LayoutGrid,
  List,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  BookOpen,
  X,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  RotateCcw
} from 'lucide-react';
import { SpellTome, TaperedRule } from './GothicIcons';
import { SpellUpcastBar } from './SpellUpcastBar';
import { PinToggleButton } from './PinToggleButton';
import {
  SpellSchoolSigil,
  getSchoolStyle,
  parseSpellComponents,
  formatShortSourceLabel
} from './SpellSchoolSigil';
import {
  resolveClassAtmosphere,
  resolveSchoolAtmosphere,
  resolveSpellAtmosphere
} from './character-builder/builderAtmosphere';

interface SpellCatalogueProps {
  onSelectSpell: (spellId: string) => void;
  onAddToBuilder?: (spellId: string) => void;
  initialClass?: string;
  initialLevel?: number | 'all';
  hideClassSelector?: boolean;
}

type SortColumn = 'title' | 'level' | 'school' | 'casting_time';
type SortDirection = 'asc' | 'desc';

const CORE_CLASS_LIST = [
  'Artificer',
  'Bard',
  'Cleric',
  'Druid',
  'Magus',
  'Paladin',
  'Psion',
  'Ranger',
  'Shaman',
  'Sorcerer',
  'Tamer',
  'Thanatomancer',
  'Vessel',
  'Warlock',
  'Wizard'
] as const;

const SUBCLASS_SPELL_LIST = [
  'Arcane Knight',
  'Mystic',
  'Witchblade',
  'Way of the Wu Jen',
  'Path of the Warden'
] as const;

const SCHOOL_LIST = [
  'All Schools',
  'Abjuration',
  'Biomancy',
  'Conjuration',
  'Divination',
  'Enchantment',
  'Evocation',
  'Illusion',
  'Necromancy',
  'Transmutation'
] as const;

const LEVEL_LIST: { id: number | 'all'; label: string; shortLabel: string; roman?: string }[] = [
  { id: 'all', label: 'All Circles', shortLabel: 'All' },
  { id: 0, label: 'Cantrips', shortLabel: 'Cantrips', roman: '0' },
  { id: 1, label: '1st Circle', shortLabel: '1st', roman: 'I' },
  { id: 2, label: '2nd Circle', shortLabel: '2nd', roman: 'II' },
  { id: 3, label: '3rd Circle', shortLabel: '3rd', roman: 'III' },
  { id: 4, label: '4th Circle', shortLabel: '4th', roman: 'IV' },
  { id: 5, label: '5th Circle', shortLabel: '5th', roman: 'V' },
  { id: 6, label: '6th Circle', shortLabel: '6th', roman: 'VI' },
  { id: 7, label: '7th Circle', shortLabel: '7th', roman: 'VII' },
  { id: 8, label: '8th Circle', shortLabel: '8th', roman: 'VIII' },
  { id: 9, label: '9th Circle', shortLabel: '9th', roman: 'IX' }
];

const SOURCE_OPTIONS = [
  { id: 'all', label: 'All Sources' },
  { id: 'srd', label: 'SRD 5.1' },
  { id: 'official', label: 'Supplement' },
  { id: 'third-party', label: '3rd Party' },
  { id: 'homebrew', label: 'Homebrew' }
] as const;

function getSpellLevelNum(spell: ArchiveEntry): number {
  const raw =
    spell.level !== null && spell.level !== undefined
      ? spell.level
      : (spell.frontmatter?.level ?? 0);
  return Number(raw) || 0;
}

function getLevelRoman(level: number): string {
  const found = LEVEL_LIST.find(l => l.id === level);
  return found?.roman ?? String(level);
}

function matchesSourceType(spell: ArchiveEntry, sourceFilter: string): boolean {
  if (sourceFilter === 'all') return true;
  const st = (spell.source_type || spell.frontmatter?.source_type || '').toLowerCase();
  if (sourceFilter === 'srd') return st.includes('srd');
  if (sourceFilter === 'official') return st.includes('official');
  if (sourceFilter === 'homebrew') return st.includes('homebrew') || st.includes('campaign');
  if (sourceFilter === 'third-party') return st.includes('third-party');
  return true;
}

function matchesSearchQuery(spell: ArchiveEntry, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  if (spell.title.toLowerCase().includes(q)) return true;
  if ((spell.summary || '').toLowerCase().includes(q)) return true;
  if ((spell.school || String(spell.frontmatter?.school || '')).toLowerCase().includes(q)) return true;
  if ((spell.components || String(spell.frontmatter?.components || '')).toLowerCase().includes(q)) return true;
  const classes: string[] = spell.classes || spell.frontmatter?.classes || [];
  if (classes.some(c => c.toLowerCase().includes(q))) return true;
  const sublists: string[] = spell.subclass_spell_lists || spell.frontmatter?.subclass_spell_lists || [];
  if (sublists.some(s => s.toLowerCase().includes(q))) return true;
  return false;
}

interface SpellInspectorProps {
  spell: ArchiveEntry;
  onSelectSpell: (id: string) => void;
  onAddToBuilder?: (id: string) => void;
  onClose?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  positionLabel?: string;
  isModal?: boolean;
}

const SpellInspector: React.FC<SpellInspectorProps> = ({
  spell,
  onSelectSpell,
  onAddToBuilder,
  onClose,
  onPrev,
  onNext,
  positionLabel,
  isModal = false
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [spell.id]);

  const badge = getSourceBadgeInfo(spell.source_type, spell.source);
  const levelNum = getSpellLevelNum(spell);
  const school = spell.school || spell.frontmatter?.school || 'Arcana';
  const castingTime = spell.casting_time || spell.frontmatter?.casting_time || '1 action';
  const range = spell.range || spell.frontmatter?.range || 'Touch';
  const duration = spell.duration || spell.frontmatter?.duration || 'Instantaneous';
  const rawComponents = spell.components || spell.frontmatter?.components || 'V, S';
  const parsedComp = parseSpellComponents(rawComponents);
  const conc = spell.concentration ?? Boolean(spell.frontmatter?.concentration);
  const rit = spell.ritual ?? Boolean(spell.frontmatter?.ritual);
  const classes: string[] = spell.classes || spell.frontmatter?.classes || [];
  const sublists: string[] = spell.subclass_spell_lists || spell.frontmatter?.subclass_spell_lists || [];

  const atmosphere = useMemo(() => resolveSpellAtmosphere(spell), [spell]);
  const schoolStyle = getSchoolStyle(school);

  return (
    <article
      className={`rounded-md border border-stone-800/90 bg-[#110f0d] overflow-hidden flex flex-col ${
        isModal ? 'shadow-2xl max-h-[86vh]' : ''
      }`}
    >
      {/* Bespoke Chiaroscuro Painted Header Stage */}
      <header className={`relative overflow-hidden border-b border-stone-800/80 ${atmosphere.fallbackBgClass}`}>
        {!imgFailed && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 ${atmosphere.flipped ? '-scale-x-100' : ''}`}
          >
            <img
              key={atmosphere.plate.src}
              src={atmosphere.plate.src}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`w-full h-full object-cover ${atmosphere.heroPos} opacity-[0.62] transition-opacity duration-300`}
            />
          </div>
        )}
        <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${atmosphere.washClass}`} />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0f0d0b]/94 via-[#0f0d0b]/78 to-[#0f0d0b]/28"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#110f0d] via-[#110f0d]/25 to-[#0b0908]/60"
        />

        <div className="relative z-10 p-5 sm:p-6 space-y-4">
          {/* Top toolbar: School Sigil + Classification + Prev/Next */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-full border bg-[#0b0908]/80 flex items-center justify-center shrink-0 ${schoolStyle.collarClass}`}
              >
                <SpellSchoolSigil school={school} className="w-[18px] h-[18px]" />
              </div>
              <div className="min-w-0">
                <div className="font-serif italic text-[13px] text-stone-200 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
                  <span className={atmosphere.accentTextClass}>
                    {levelNum === 0
                      ? `${school} cantrip`
                      : `${getSpellLevelLabel(levelNum)} ${school.toLowerCase()}`}
                  </span>
                  {conc && (
                    <>
                      <span aria-hidden="true" className="text-stone-500">·</span>
                      <span className="font-sans not-italic text-[11px] font-medium text-cyan-300">
                        Concentration
                      </span>
                    </>
                  )}
                  {rit && (
                    <>
                      <span aria-hidden="true" className="text-stone-500">·</span>
                      <span className="font-sans not-italic text-[11px] font-medium text-amber-200">
                        Ritual
                      </span>
                    </>
                  )}
                </div>
                <div className="text-[11px] font-sans text-stone-400 truncate">
                  {badge.label}
                  <span aria-hidden="true" className="mx-1.5 text-stone-600">·</span>
                  <span>{atmosphere.disciplineLabel}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {(onPrev || onNext) && (
                <div className="inline-flex items-center gap-px bg-stone-800/80 border border-stone-800/90 rounded-xs overflow-hidden">
                  <button
                    type="button"
                    onClick={onPrev}
                    disabled={!onPrev}
                    aria-label="Previous spell"
                    title="Previous spell (Up Arrow)"
                    className="p-1.5 bg-[#0c0a09]/90 text-stone-300 hover:text-amber-200 hover:bg-[#191612] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  {positionLabel && (
                    <span className="px-2 py-1 bg-[#0c0a09]/90 text-[10px] font-mono tabular-nums text-stone-400 whitespace-nowrap">
                      {positionLabel}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={onNext}
                    disabled={!onNext}
                    aria-label="Next spell"
                    title="Next spell (Down Arrow)"
                    className="p-1.5 bg-[#0c0a09]/90 text-stone-300 hover:text-amber-200 hover:bg-[#191612] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close spell details"
                  className="p-1.5 rounded-xs border border-stone-800/90 bg-[#0c0a09]/90 text-stone-400 hover:text-stone-100 hover:bg-[#191612] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Spell Title & Quiet Plate Credit */}
          <div className="pt-2 space-y-1.5">
            <h2 className="font-fantasy text-2xl sm:text-[26px] font-medium text-stone-100 leading-[1.15] tracking-[0.015em] text-balance">
              {spell.title}
            </h2>
            {spell.summary && (
              <p className="font-serif text-[14px] text-stone-300/95 leading-relaxed max-w-prose">
                {spell.summary}
              </p>
            )}
            <div className="pt-1 flex items-center justify-between gap-2 text-[10px] font-serif italic text-stone-400/80">
              <span>
                {levelNum === 0 ? 'Circle 0 · Minor Cantrip' : `Circle ${getLevelRoman(levelNum)} · ${getSpellLevelLabel(levelNum)}`}
              </span>
              <span className="truncate">{atmosphere.plate.caption}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Scrollable Reading Folio Body */}
      <div className={`p-5 sm:p-6 space-y-4 ${isModal ? 'overflow-y-auto flex-1' : ''}`}>
        {/* Unified 4-Cell Hairline Parameters Ledger */}
        <div className="border border-stone-800/85 rounded-sm overflow-hidden bg-stone-800/60">
          <dl className="grid grid-cols-2 gap-px text-xs font-sans">
            <div className="bg-[#141210] px-3 py-2.5 space-y-0.5">
              <dt className="font-serif italic text-[12px] text-stone-400">Casting time</dt>
              <dd className="text-stone-100 font-medium leading-snug">{castingTime}</dd>
            </div>
            <div className="bg-[#141210] px-3 py-2.5 space-y-0.5">
              <dt className="font-serif italic text-[12px] text-stone-400">Range</dt>
              <dd className="text-stone-100 font-medium leading-snug">{range}</dd>
            </div>
            <div className="bg-[#141210] px-3 py-2.5 space-y-0.5">
              <dt className="font-serif italic text-[12px] text-stone-400">Components</dt>
              <dd className="text-amber-200/95 font-mono text-[12px] leading-snug">
                {parsedComp.codes}
              </dd>
            </div>
            <div className="bg-[#141210] px-3 py-2.5 space-y-0.5">
              <dt className="font-serif italic text-[12px] text-stone-400">Duration</dt>
              <dd className="text-stone-100 font-medium leading-snug">{duration}</dd>
            </div>
          </dl>

          {parsedComp.material && (
            <div className="mt-px bg-[#0e0c0a] px-3 py-2 flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <div className="font-serif text-[13px] text-stone-300 leading-snug">
                <span className="italic text-stone-400 mr-1.5">Material:</span>
                <span>{parsedComp.material}</span>
              </div>
              {(parsedComp.hasCost || parsedComp.isConsumed) && (
                <div className="flex items-center gap-1.5 text-[10px] font-sans shrink-0">
                  {parsedComp.hasCost && <span className="text-amber-200">Costly</span>}
                  {parsedComp.hasCost && parsedComp.isConsumed && (
                    <span aria-hidden="true" className="text-stone-600">·</span>
                  )}
                  {parsedComp.isConsumed && <span className="text-rose-300">Consumed</span>}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Interactive Upcast & Roll Bar */}
        <SpellUpcastBar spell={spell} compact />

        {/* Spell Description Body */}
        {spell.body && spell.body.trim().length > 0 && (
          <div className="space-y-2.5 pt-1">
            <TaperedRule variant={schoolStyle.ruleVariant} />
            <div
              className={`pr-1.5 text-sm ${
                isModal ? '' : 'max-h-[34vh] overflow-y-auto'
              }`}
            >
              <MarkdownView
                content={spell.body}
                currentEntryId={spell.id}
                onNavigate={onSelectSpell}
                suppressLeadingH1
              />
            </div>
          </div>
        )}

        {/* Traditions / Spell Lists Accession Row */}
        {(classes.length > 0 || sublists.length > 0) && (
          <dl className="pt-3 border-t border-stone-800/75 text-xs font-sans space-y-1.5">
            {classes.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4">
                <dt className="font-serif italic text-[13px] text-stone-400 shrink-0">Traditions</dt>
                <dd className="sm:text-right flex flex-wrap sm:justify-end items-baseline gap-x-1.5 gap-y-0.5 leading-relaxed">
                  {classes.map((cls, idx) => {
                    const resolvedClass = getEntryById(`character-options/classes/${cls}`);
                    return (
                      <React.Fragment key={`cls-${cls}`}>
                        {idx > 0 && <span aria-hidden="true" className="text-stone-600">·</span>}
                        {resolvedClass ? (
                          <button
                            type="button"
                            onClick={() => onSelectSpell(resolvedClass.id)}
                            className="text-amber-200/90 hover:text-amber-100 underline decoration-amber-400/35 hover:decoration-amber-300 underline-offset-3 transition-colors cursor-pointer"
                            title={`Open ${resolvedClass.title} class entry`}
                          >
                            {cls}
                          </button>
                        ) : (
                          <span className="text-stone-300">{cls}</span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </dd>
              </div>
            )}

            {sublists.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4">
                <dt className="font-serif italic text-[13px] text-stone-400 shrink-0">Expanded lists</dt>
                <dd className="sm:text-right flex flex-wrap sm:justify-end items-baseline gap-x-1.5 gap-y-0.5 leading-relaxed">
                  {sublists.map((sc, idx) => {
                    const resolvedSub = resolveSubclassFromSpellListLabel(sc);
                    return (
                      <React.Fragment key={`sub-${sc}`}>
                        {idx > 0 && <span aria-hidden="true" className="text-stone-600">·</span>}
                        {resolvedSub ? (
                          <button
                            type="button"
                            onClick={() => onSelectSpell(resolvedSub.id)}
                            className="text-violet-300 hover:text-violet-100 underline decoration-violet-400/35 hover:decoration-violet-300 underline-offset-3 transition-colors cursor-pointer"
                            title={`Open ${resolvedSub.title} (${resolvedSub.parentClass || 'Subclass'})`}
                          >
                            {sc}
                          </button>
                        ) : (
                          <span className="text-violet-300/80">{sc}</span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </dd>
              </div>
            )}
          </dl>
        )}
      </div>

      {/* Footer Actions */}
      <footer className="px-5 sm:px-6 py-3.5 border-t border-stone-800/80 bg-[#0c0a09] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectSpell(spell.id)}
            className="px-3.5 py-2 rounded-xs bg-amber-400/14 hover:bg-amber-400/24 border border-amber-400/50 text-amber-100 text-xs font-sans font-medium transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-300" />
            <span>Open Full Entry</span>
            <ChevronRight className="w-3.5 h-3.5 text-amber-300/80" />
          </button>
          {onAddToBuilder && (
            <button
              type="button"
              onClick={() => onAddToBuilder(spell.id)}
              className="px-3 py-2 rounded-xs border border-violet-400/35 bg-violet-950/35 hover:bg-violet-900/45 hover:border-violet-400/60 text-violet-200 hover:text-white text-xs font-sans font-medium transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <SpellTome className="w-3.5 h-3.5 text-violet-300" />
              <span>Add to Builder</span>
            </button>
          )}
        </div>
        <PinToggleButton entryId={spell.id} entryTitle={spell.title} />
      </footer>
    </article>
  );
};

interface SpellCatalogueSavedState {
  selectedClass: string;
  selectedLevel: number | 'all';
  selectedSchool: string;
  selectedSourceType: string;
  selectedConcentration: string;
  selectedRitual: string;
  searchQuery: string;
  viewMode: 'table' | 'grid';
  groupByLevel: boolean;
  sortColumn: SortColumn;
  sortDirection: SortDirection;
  selectedSpellId: string | null;
}

const DEFAULT_SPELL_STATE: SpellCatalogueSavedState = {
  selectedClass: 'All Spells',
  selectedLevel: 'all',
  selectedSchool: 'All Schools',
  selectedSourceType: 'all',
  selectedConcentration: 'all',
  selectedRitual: 'all',
  searchQuery: '',
  viewMode: 'grid',
  groupByLevel: true,
  sortColumn: 'title',
  sortDirection: 'asc',
  selectedSpellId: null
};

export const SpellCatalogue: React.FC<SpellCatalogueProps> = ({
  onSelectSpell,
  onAddToBuilder,
  initialClass = 'All Spells',
  initialLevel = 'all',
  hideClassSelector = false
}) => {
  const shouldPersistStandalone =
    !hideClassSelector && initialClass === 'All Spells' && initialLevel === 'all';

  const initialSnapshot = useMemo(() => {
    if (!shouldPersistStandalone) {
      return {
        ...DEFAULT_SPELL_STATE,
        selectedClass: initialClass,
        selectedLevel: initialLevel
      };
    }
    return readViewState<SpellCatalogueSavedState>('spells_standalone', DEFAULT_SPELL_STATE);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [selectedClass, setSelectedClass] = useState<string>(initialSnapshot.selectedClass);
  const [selectedLevel, setSelectedLevel] = useState<number | 'all'>(initialSnapshot.selectedLevel);
  const [selectedSchool, setSelectedSchool] = useState<string>(initialSnapshot.selectedSchool);
  const [selectedSourceType, setSelectedSourceType] = useState<string>(initialSnapshot.selectedSourceType);
  const [selectedConcentration, setSelectedConcentration] = useState<string>(initialSnapshot.selectedConcentration);
  const [selectedRitual, setSelectedRitual] = useState<string>(initialSnapshot.selectedRitual);
  const [searchQuery, setSearchQuery] = useState<string>(initialSnapshot.searchQuery);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>(initialSnapshot.viewMode);
  const [groupByLevel, setGroupByLevel] = useState<boolean>(initialSnapshot.groupByLevel);
  const [sortColumn, setSortColumn] = useState<SortColumn>(initialSnapshot.sortColumn);
  const [sortDirection, setSortDirection] = useState<SortDirection>(initialSnapshot.sortDirection);
  const [selectedSpellId, setSelectedSpellId] = useState<string | null>(initialSnapshot.selectedSpellId);
  const [inspectorModalOpen, setInspectorModalOpen] = useState<boolean>(false);
  const [collapsedLevels, setCollapsedLevels] = useState<Set<number>>(() => new Set());
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const gridContainerRef = useRef<HTMLDivElement>(null);
  const prevInitialPropsRef = useRef({ initialClass, initialLevel });

  useEffect(() => {
    if (!shouldPersistStandalone) return;
    writeViewState<SpellCatalogueSavedState>('spells_standalone', {
      selectedClass,
      selectedLevel,
      selectedSchool,
      selectedSourceType,
      selectedConcentration,
      selectedRitual,
      searchQuery,
      viewMode,
      groupByLevel,
      sortColumn,
      sortDirection,
      selectedSpellId
    });
  }, [
    shouldPersistStandalone,
    selectedClass,
    selectedLevel,
    selectedSchool,
    selectedSourceType,
    selectedConcentration,
    selectedRitual,
    searchQuery,
    viewMode,
    groupByLevel,
    sortColumn,
    sortDirection,
    selectedSpellId
  ]);

  useEffect(() => {
    if (
      prevInitialPropsRef.current.initialClass !== initialClass ||
      prevInitialPropsRef.current.initialLevel !== initialLevel
    ) {
      prevInitialPropsRef.current = { initialClass, initialLevel };
      setSelectedClass(initialClass);
      setSelectedLevel(initialLevel);
      setSelectedSchool('All Schools');
      setSelectedSourceType('all');
      setSelectedConcentration('all');
      setSelectedRitual('all');
      setSearchQuery('');
    }
  }, [initialClass, initialLevel]);

  // All non-index spells
  const allSpells = useMemo(() => {
    return archiveDb.entries.filter(e => e.category === 'spells' && !e.id.endsWith('/index'));
  }, []);

  // Precomputed total counts per class option
  const classCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const cls of [...CORE_CLASS_LIST, ...SUBCLASS_SPELL_LIST]) {
      let count = 0;
      for (const s of allSpells) {
        if (matchesSpellClassFilter(s, cls)) count++;
      }
      map.set(cls, count);
    }
    return map;
  }, [allSpells]);

  // Shared non-level / non-school base filter for instant faceted counts
  const baseFiltered = useMemo(() => {
    return allSpells.filter(spell => {
      if (selectedClass !== 'All Spells' && !matchesSpellClassFilter(spell, selectedClass)) {
        return false;
      }
      if (!matchesSourceType(spell, selectedSourceType)) return false;

      if (selectedConcentration === 'yes') {
        if (!(spell.concentration ?? Boolean(spell.frontmatter?.concentration))) return false;
      } else if (selectedConcentration === 'no') {
        if (spell.concentration ?? Boolean(spell.frontmatter?.concentration)) return false;
      }

      if (selectedRitual === 'yes') {
        if (!(spell.ritual ?? Boolean(spell.frontmatter?.ritual))) return false;
      } else if (selectedRitual === 'no') {
        if (spell.ritual ?? Boolean(spell.frontmatter?.ritual)) return false;
      }

      if (!matchesSearchQuery(spell, searchQuery)) return false;
      return true;
    });
  }, [
    allSpells,
    selectedClass,
    selectedSourceType,
    selectedConcentration,
    selectedRitual,
    searchQuery
  ]);

  // Live counts per level circle (respecting active school + other filters)
  const levelCounts = useMemo(() => {
    const counts = new Map<number | 'all', number>();
    let total = 0;
    for (const spell of baseFiltered) {
      if (selectedSchool !== 'All Schools') {
        const sc = (spell.school || String(spell.frontmatter?.school || '')).toLowerCase();
        if (sc !== selectedSchool.toLowerCase()) continue;
      }
      total++;
      const lv = getSpellLevelNum(spell);
      counts.set(lv, (counts.get(lv) || 0) + 1);
    }
    counts.set('all', total);
    return counts;
  }, [baseFiltered, selectedSchool]);

  // Live counts per school (respecting active level + other filters)
  const schoolCounts = useMemo(() => {
    const counts = new Map<string, number>();
    let total = 0;
    for (const spell of baseFiltered) {
      if (selectedLevel !== 'all' && getSpellLevelNum(spell) !== Number(selectedLevel)) {
        continue;
      }
      total++;
      const sc = (spell.school || String(spell.frontmatter?.school || '')).toLowerCase();
      counts.set(sc, (counts.get(sc) || 0) + 1);
    }
    counts.set('all schools', total);
    return counts;
  }, [baseFiltered, selectedLevel]);

  // Final filtered & sorted spell list
  const filteredSpells = useMemo(() => {
    const filtered = baseFiltered.filter(spell => {
      if (selectedLevel !== 'all' && getSpellLevelNum(spell) !== Number(selectedLevel)) {
        return false;
      }
      if (selectedSchool !== 'All Schools') {
        const sc = (spell.school || String(spell.frontmatter?.school || '')).toLowerCase();
        if (sc !== selectedSchool.toLowerCase()) return false;
      }
      return true;
    });

    const dir = sortDirection === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortColumn) {
        case 'level':
          return dir * (getSpellLevelNum(a) - getSpellLevelNum(b)) || a.title.localeCompare(b.title);
        case 'school':
          return (
            dir *
              (a.school || String(a.frontmatter?.school || '')).localeCompare(
                b.school || String(b.frontmatter?.school || '')
              ) || a.title.localeCompare(b.title)
          );
        case 'casting_time':
          return (
            dir *
              (a.casting_time || String(a.frontmatter?.casting_time || '')).localeCompare(
                b.casting_time || String(b.frontmatter?.casting_time || '')
              ) || a.title.localeCompare(b.title)
          );
        case 'title':
        default:
          return dir * a.title.localeCompare(b.title);
      }
    });
  }, [baseFiltered, selectedLevel, selectedSchool, sortColumn, sortDirection]);

  // Summary metrics of currently visible spells
  const visibleMetrics = useMemo(() => {
    let conc = 0;
    let rit = 0;
    for (const s of filteredSpells) {
      if (s.concentration ?? Boolean(s.frontmatter?.concentration)) conc++;
      if (s.ritual ?? Boolean(s.frontmatter?.ritual)) rit++;
    }
    return { conc, rit };
  }, [filteredSpells]);

  // Group by circle/level
  const groupedSpells = useMemo(() => {
    const groups: { level: number; label: string; spells: ArchiveEntry[] }[] = [];
    const map = new Map<number, ArchiveEntry[]>();

    for (const spell of filteredSpells) {
      const lvlNum = getSpellLevelNum(spell);
      if (!map.has(lvlNum)) map.set(lvlNum, []);
      map.get(lvlNum)!.push(spell);
    }

    const sortedLevels = Array.from(map.keys()).sort((a, b) => a - b);
    for (const lvl of sortedLevels) {
      groups.push({
        level: lvl,
        label: getSpellLevelLabel(lvl),
        spells: map.get(lvl)!
      });
    }
    return groups;
  }, [filteredSpells]);

  const orderedSpells = useMemo(() => {
    if (groupByLevel && selectedLevel === 'all') {
      return groupedSpells.flatMap(g => g.spells);
    }
    return filteredSpells;
  }, [groupByLevel, selectedLevel, groupedSpells, filteredSpells]);

  useEffect(() => {
    if (orderedSpells.length === 0) {
      setSelectedSpellId(null);
      return;
    }
    if (!selectedSpellId || !orderedSpells.some(s => s.id === selectedSpellId)) {
      setSelectedSpellId(orderedSpells[0].id);
    }
  }, [orderedSpells, selectedSpellId]);

  const activeSpell = useMemo(() => {
    if (!orderedSpells.length) return null;
    return orderedSpells.find(s => s.id === selectedSpellId) || orderedSpells[0];
  }, [orderedSpells, selectedSpellId]);

  const activeIndex = useMemo(() => {
    if (!activeSpell) return -1;
    return orderedSpells.findIndex(s => s.id === activeSpell.id);
  }, [orderedSpells, activeSpell]);

  const canGoPrev = activeIndex > 0;
  const canGoNext = activeIndex >= 0 && activeIndex < orderedSpells.length - 1;

  const goPrevSpell = useCallback(() => {
    if (canGoPrev) {
      const prevId = orderedSpells[activeIndex - 1].id;
      setSelectedSpellId(prevId);
      scrollActiveListItemIntoView(gridContainerRef.current, prevId);
    }
  }, [canGoPrev, orderedSpells, activeIndex]);

  const goNextSpell = useCallback(() => {
    if (canGoNext) {
      const nextId = orderedSpells[activeIndex + 1].id;
      setSelectedSpellId(nextId);
      scrollActiveListItemIntoView(gridContainerRef.current, nextId);
    }
  }, [canGoNext, orderedSpells, activeIndex]);

  useEffect(() => {
    if (viewMode !== 'grid' && !inspectorModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        goNextSpell();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        goPrevSpell();
      } else if (e.key === 'Escape' && inspectorModalOpen) {
        setInspectorModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, inspectorModalOpen, goNextSpell, goPrevSpell]);

  // Dynamic Frontispiece painting shifts by active school, class, or ritual filter
  const frontispiece = useMemo(() => {
    if (selectedSchool !== 'All Schools') {
      const atm = resolveSchoolAtmosphere(selectedSchool);
      return {
        src: atm.plate.src,
        alt: atm.plate.alt,
        caption: atm.plate.caption,
        objectPos: atm.heroPos,
        flipped: atm.flipped,
        washClass: atm.washClass,
        fallbackBgClass: atm.fallbackBgClass,
        kicker: `${selectedSchool} · ${atm.disciplineLabel}`
      };
    }
    if (selectedClass !== 'All Spells') {
      const atm = resolveClassAtmosphere({ title: selectedClass });
      return {
        src: atm.plate.src,
        alt: atm.plate.alt,
        caption: atm.plate.caption,
        objectPos: atm.heroPos,
        flipped: atm.flipped,
        washClass: atm.washClass,
        fallbackBgClass: atm.fallbackBgClass,
        kicker: `${selectedClass} · ${atm.disciplineLabel}`
      };
    }
    if (selectedRitual === 'yes') {
      return {
        src: ARCHIVAL_PLATES.grimoireReliquary.src,
        alt: ARCHIVAL_PLATES.grimoireReliquary.alt,
        caption: ARCHIVAL_PLATES.grimoireReliquary.caption,
        objectPos: 'object-[78%_50%]',
        flipped: false,
        washClass: 'bg-gradient-to-br from-amber-900/18 via-violet-950/24 to-transparent',
        fallbackBgClass: 'bg-gradient-to-br from-[#1b151a] via-[#100d10] to-[#090808]',
        kicker: 'Ceremonial & Timed Incantations'
      };
    }
    return {
      src: ARCHIVAL_PLATES.grimoireLectern.src,
      alt: ARCHIVAL_PLATES.grimoireLectern.alt,
      caption: ARCHIVAL_PLATES.grimoireLectern.caption,
      objectPos: 'object-[78%_52%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-amber-900/14 via-violet-950/18 to-transparent',
      fallbackBgClass: 'bg-gradient-to-br from-[#1d1712] via-[#110e0b] to-[#090807]',
      kicker: 'Compendium of the Arcane'
    };
  }, [selectedSchool, selectedClass, selectedRitual]);

  useEffect(() => {
    setHeroImgFailed(false);
  }, [frontispiece.src]);

  const handleSort = (col: SortColumn) => {
    if (sortColumn === col) {
      setSortDirection(d => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(col);
      setSortDirection('asc');
    }
  };

  const renderSortIcon = (col: SortColumn) => {
    if (sortColumn !== col) return <ArrowUpDown className="w-3 h-3 text-stone-500" />;
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-amber-300" />
    ) : (
      <ArrowDown className="w-3 h-3 text-amber-300" />
    );
  };

  const handleSelectRow = (spell: ArchiveEntry, forceModal = false) => {
    setSelectedSpellId(spell.id);
    if (forceModal || (typeof window !== 'undefined' && window.innerWidth < 1024)) {
      setInspectorModalOpen(true);
    }
  };

  const toggleLevelCollapse = (level: number) => {
    setCollapsedLevels(prev => {
      const next = new Set(prev);
      if (next.has(level)) next.delete(level);
      else next.add(level);
      return next;
    });
  };

  const hasActiveFilters =
    selectedClass !== initialClass ||
    selectedLevel !== initialLevel ||
    selectedSchool !== 'All Schools' ||
    selectedSourceType !== 'all' ||
    selectedConcentration !== 'all' ||
    selectedRitual !== 'all' ||
    searchQuery.trim() !== '';

  const resetFilters = () => {
    setSelectedClass(initialClass);
    setSelectedLevel(initialLevel);
    setSelectedSchool('All Schools');
    setSelectedSourceType('all');
    setSelectedConcentration('all');
    setSelectedRitual('all');
    setSearchQuery('');
    setCollapsedLevels(new Set());
  };

  const heroTitle = useMemo(() => {
    if (selectedClass !== 'All Spells' && selectedSchool !== 'All Schools') {
      return `${selectedClass} · ${selectedSchool}`;
    }
    if (selectedClass !== 'All Spells') {
      return `${selectedClass} Grimoire`;
    }
    if (selectedSchool !== 'All Schools') {
      return `School of ${selectedSchool}`;
    }
    if (selectedLevel !== 'all') {
      return selectedLevel === 0 ? 'Minor Cantrips' : `${getSpellLevelLabel(selectedLevel)} Spells`;
    }
    return 'The Grimoire';
  }, [selectedClass, selectedSchool, selectedLevel]);

  const totalMatching = filteredSpells.length;
  const activeSchoolStyle = getSchoolStyle(selectedSchool === 'All Schools' ? undefined : selectedSchool);

  const renderLevelRibbon = () => (
    <nav
      aria-label="Filter by spell circle"
      className="relative z-10 border-t border-stone-800/85 bg-[#0b0908]/85 px-4 sm:px-6 overflow-x-auto"
    >
      <div className="flex items-stretch gap-1 sm:gap-2 min-w-max">
        {LEVEL_LIST.map(lvl => {
          const isSelected = selectedLevel === lvl.id;
          const count = levelCounts.get(lvl.id) || 0;
          const isEmpty = count === 0 && !isSelected;
          return (
            <button
              key={String(lvl.id)}
              type="button"
              onClick={() => setSelectedLevel(lvl.id)}
              className={`relative px-2.5 sm:px-3 py-2.5 text-xs font-sans transition-colors inline-flex items-baseline gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 ${
                isSelected
                  ? 'text-amber-100 font-medium'
                  : isEmpty
                    ? 'text-stone-600 hover:text-stone-400'
                    : 'text-stone-400 hover:text-stone-100'
              }`}
            >
              <span>{lvl.shortLabel}</span>
              <span
                className={`text-[10px] font-mono tabular-nums ${
                  isSelected ? 'text-amber-300/90' : isEmpty ? 'text-stone-700' : 'text-stone-500'
                }`}
              >
                {count}
              </span>
              {isSelected && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-1.5 bottom-0 h-[2px] bg-amber-300"
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );

  return (
    <div className="space-y-5">
      {/* Standalone Dynamic Editorial Frontispiece vs Compact Embedded Header */}
      {shouldPersistStandalone ? (
        <section
          className={`relative overflow-hidden rounded-md border border-stone-800/90 ${frontispiece.fallbackBgClass}`}
        >
          {!heroImgFailed && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 ${frontispiece.flipped ? '-scale-x-100' : ''}`}
            >
              <img
                key={frontispiece.src}
                src={frontispiece.src}
                alt={frontispiece.alt}
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className={`w-full h-full object-cover ${frontispiece.objectPos} opacity-[0.72] transition-opacity duration-500`}
              />
            </div>
          )}
          <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${frontispiece.washClass}`} />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090807]/96 via-[#090807]/82 to-[#090807]/18"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b0908] via-[#0b0908]/20 to-[#090807]/45"
          />
          <div
            aria-hidden="true"
            className="hidden sm:block pointer-events-none absolute inset-x-2.5 top-2.5 bottom-12 border border-amber-100/10 rounded-xs"
          />

          <div className="relative z-10 px-6 sm:px-8 pt-7 sm:pt-9 pb-6 sm:pb-8 flex flex-col justify-between gap-6 min-h-[210px] sm:min-h-[238px]">
            <div className="flex items-start justify-between gap-4">
              <div className="inline-flex items-center gap-2 font-serif italic text-[14px] text-amber-200/90">
                {selectedSchool !== 'All Schools' ? (
                  <SpellSchoolSigil
                    school={selectedSchool}
                    className={`w-4 h-4 ${activeSchoolStyle.textClass}`}
                  />
                ) : (
                  <SpellTome className="w-4 h-4 text-amber-300/85" />
                )}
                <span>{frontispiece.kicker}</span>
              </div>
              <span className="hidden md:inline font-serif italic text-[11px] text-stone-300/75 text-right shrink-0">
                {frontispiece.caption}
              </span>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <h1 className="font-fantasy text-3xl sm:text-4xl lg:text-[42px] font-medium text-stone-100 leading-[1.08] tracking-[0.015em] text-balance">
                  {heroTitle}
                </h1>
                <p className="font-serif text-[15px] sm:text-base text-stone-300/90 leading-relaxed">
                  {hasActiveFilters ? (
                    <>
                      Showing{' '}
                      <span className="font-mono tabular-nums text-amber-200 text-[13px]">
                        {totalMatching}
                      </span>{' '}
                      of{' '}
                      <span className="font-mono tabular-nums text-stone-200 text-[13px]">
                        {allSpells.length}
                      </span>{' '}
                      indexed incantations matching your active folio criteria.
                    </>
                  ) : (
                    <>
                      <span className="font-mono tabular-nums text-amber-200 text-[13px]">
                        {allSpells.length}
                      </span>{' '}
                      incantations catalogued across nine schools of magic, ten circles, and twenty spellcasting traditions.
                    </>
                  )}
                </p>
              </div>

              {/* Quiet Unboxed Tabular Metrics */}
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs font-sans text-stone-300/90 lg:bg-[#090807]/55 lg:backdrop-blur-xs lg:px-3.5 lg:py-2 lg:rounded-xs lg:border lg:border-stone-800/70 shrink-0">
                <span>
                  <strong className="font-mono font-medium tabular-nums text-amber-200">
                    {totalMatching}
                  </strong>{' '}
                  <span className="text-stone-400">{totalMatching === 1 ? 'spell' : 'spells'}</span>
                </span>
                <span aria-hidden="true" className="text-stone-600">·</span>
                <span>
                  <strong className="font-mono font-medium tabular-nums text-cyan-200">
                    {visibleMetrics.conc}
                  </strong>{' '}
                  <span className="text-stone-400">conc.</span>
                </span>
                <span aria-hidden="true" className="text-stone-600">·</span>
                <span>
                  <strong className="font-mono font-medium tabular-nums text-stone-100">
                    {visibleMetrics.rit}
                  </strong>{' '}
                  <span className="text-stone-400">ritual</span>
                </span>
              </div>
            </div>
          </div>

          {renderLevelRibbon()}
        </section>
      ) : (
        <section className="rounded-md border border-stone-800/85 bg-[#0e0c0a] overflow-hidden">
          <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="font-fantasy text-xl sm:text-2xl font-medium text-stone-100">
                {heroTitle}
              </h2>
              <span className="text-xs font-sans text-stone-400">
                <span className="font-mono tabular-nums text-amber-200">{totalMatching}</span>{' '}
                {totalMatching === 1 ? 'spell' : 'spells'}
                <span aria-hidden="true" className="mx-1.5 text-stone-600">·</span>
                <span className="font-mono tabular-nums text-cyan-200">{visibleMetrics.conc}</span> conc.
                <span aria-hidden="true" className="mx-1.5 text-stone-600">·</span>
                <span className="font-mono tabular-nums text-stone-200">{visibleMetrics.rit}</span> ritual
              </span>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 text-xs font-sans text-amber-300 hover:text-amber-100 underline underline-offset-4 decoration-amber-400/40 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset filters</span>
              </button>
            )}
          </div>
          {renderLevelRibbon()}
        </section>
      )}

      {/* Quiet Archival Filter Console */}
      <div className="rounded-md border border-stone-800/85 bg-[#0e0c0a] overflow-hidden">
        {/* Primary Search, Tradition, Modifiers & View Switch */}
        <div className="p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center gap-2.5 font-sans">
          {/* Search Field */}
          <div className="relative flex-1 min-w-[200px]">
            <Search
              className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              placeholder="Search title, effect, school, class, or component…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              aria-label="Search spells"
              className="w-full pl-8 pr-8 py-2 bg-[#141210] border border-stone-800/90 rounded-xs text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-400/60 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-stone-500 hover:text-stone-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:items-center gap-2">
            {!hideClassSelector && (
              <select
                value={selectedClass}
                onChange={e => setSelectedClass(e.target.value)}
                aria-label="Filter by class spell list"
                className="px-2.5 py-2 bg-[#141210] border border-stone-800/90 rounded-xs text-xs text-stone-200 focus:outline-none focus:border-amber-400/60 cursor-pointer lg:min-w-[168px]"
              >
                <option value="All Spells">All Traditions ({allSpells.length})</option>
                <optgroup label="Core &amp; Archive Classes">
                  {CORE_CLASS_LIST.map(cls => (
                    <option key={cls} value={cls}>
                      {cls} ({classCounts.get(cls) || 0})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Expanded Subclass Lists">
                  {SUBCLASS_SPELL_LIST.map(cls => (
                    <option key={cls} value={cls}>
                      {cls} ({classCounts.get(cls) || 0})
                    </option>
                  ))}
                </optgroup>
              </select>
            )}

            <select
              value={selectedConcentration}
              onChange={e => setSelectedConcentration(e.target.value)}
              aria-label="Filter by concentration"
              className="px-2.5 py-2 bg-[#141210] border border-stone-800/90 rounded-xs text-xs text-stone-200 focus:outline-none focus:border-amber-400/60 cursor-pointer"
            >
              <option value="all">Concentration: Any</option>
              <option value="yes">Requires Concentration</option>
              <option value="no">No Concentration</option>
            </select>

            <select
              value={selectedRitual}
              onChange={e => setSelectedRitual(e.target.value)}
              aria-label="Filter by ritual"
              className="px-2.5 py-2 bg-[#141210] border border-stone-800/90 rounded-xs text-xs text-stone-200 focus:outline-none focus:border-amber-400/60 cursor-pointer"
            >
              <option value="all">Ritual: Any</option>
              <option value="yes">Ritual Castable</option>
              <option value="no">Non-Ritual</option>
            </select>
          </div>

          {/* Layout & Grouping Controls */}
          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setGroupByLevel(!groupByLevel)}
              className={`px-2.5 py-2 rounded-xs border text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 ${
                groupByLevel
                  ? 'bg-amber-400/10 border-amber-400/40 text-amber-100 font-medium'
                  : 'bg-[#141210] border-stone-800/90 text-stone-400 hover:text-stone-200'
              }`}
              title="Group spells into chapters by spell circle"
            >
              Group by Circle
            </button>

            <div
              className="inline-flex gap-px bg-stone-800/80 border border-stone-800/90 rounded-xs overflow-hidden"
              role="group"
              aria-label="View layout"
            >
              <button
                type="button"
                onClick={() => {
                  setViewMode('grid');
                  setInspectorModalOpen(false);
                }}
                className={`px-2.5 py-2 text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-300 ${
                  viewMode === 'grid'
                    ? 'bg-[#1d1914] text-amber-100 font-medium'
                    : 'bg-[#12100d] text-stone-400 hover:text-stone-200'
                }`}
                title="Illustrated Folio & Sticky Inspector"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Folio</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('table');
                  setInspectorModalOpen(false);
                }}
                className={`px-2.5 py-2 text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-300 ${
                  viewMode === 'table'
                    ? 'bg-[#1d1914] text-amber-100 font-medium'
                    : 'bg-[#12100d] text-stone-400 hover:text-stone-200'
                }`}
                title="Compact Archival Ledger Table"
              >
                <List className="w-3.5 h-3.5" />
                <span>Ledger</span>
              </button>
            </div>
          </div>
        </div>

        {/* Engraved School of Magic Hairline Ribbon */}
        <div
          role="tablist"
          aria-label="Filter by school of magic"
          className="border-t border-stone-800/75 px-3.5 sm:px-4 overflow-x-auto bg-[#0c0a09]/70"
        >
          <div className="flex items-stretch gap-1 min-w-max">
            {SCHOOL_LIST.map(school => {
              const isAll = school === 'All Schools';
              const isSelected = selectedSchool === school;
              const style = getSchoolStyle(isAll ? undefined : school);
              const count = schoolCounts.get(school.toLowerCase()) || 0;
              const isEmpty = count === 0 && !isSelected;

              return (
                <button
                  key={school}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedSchool(school)}
                  className={`relative px-2.5 py-2.5 text-[11px] font-sans inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 ${
                    isSelected
                      ? 'text-stone-100 font-medium'
                      : isEmpty
                        ? 'text-stone-600 hover:text-stone-400'
                        : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {!isAll && (
                    <SpellSchoolSigil
                      school={school}
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? style.textClass : isEmpty ? 'text-stone-700' : 'text-stone-500'
                      }`}
                    />
                  )}
                  <span>{isAll ? 'All Schools' : school}</span>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      isSelected ? style.mutedTextClass : isEmpty ? 'text-stone-700' : 'text-stone-500'
                    }`}
                  >
                    {count}
                  </span>
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-1.5 bottom-0 h-[1.5px] ${
                        isAll ? 'bg-amber-300' : style.underlineClass
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Source Provenance & Sort Utility Footer */}
        <div className="border-t border-stone-800/65 px-3.5 sm:px-4 py-2 bg-[#0a0908] flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[11px] font-sans text-stone-400">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-serif italic text-[12px] text-stone-500">Provenance:</span>
            {SOURCE_OPTIONS.map(opt => {
              const active = selectedSourceType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedSourceType(opt.id)}
                  className={`py-0.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-amber-200 font-medium underline underline-offset-4 decoration-amber-400/60'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            {viewMode === 'grid' && (
              <div className="inline-flex items-center gap-1.5">
                <span className="font-serif italic text-[12px] text-stone-500">Sort:</span>
                <select
                  value={`${sortColumn}:${sortDirection}`}
                  onChange={e => {
                    const [col, dir] = e.target.value.split(':') as [SortColumn, SortDirection];
                    setSortColumn(col);
                    setSortDirection(dir);
                  }}
                  aria-label="Sort spells"
                  className="bg-transparent text-stone-300 hover:text-amber-200 text-[11px] focus:outline-none cursor-pointer"
                >
                  <option value="title:asc" className="bg-[#12100d]">Title (A–Z)</option>
                  <option value="title:desc" className="bg-[#12100d]">Title (Z–A)</option>
                  <option value="level:asc" className="bg-[#12100d]">Circle (Low–High)</option>
                  <option value="level:desc" className="bg-[#12100d]">Circle (High–Low)</option>
                  <option value="school:asc" className="bg-[#12100d]">School (A–Z)</option>
                  <option value="casting_time:asc" className="bg-[#12100d]">Casting Time</option>
                </select>
              </div>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-100 underline underline-offset-4 decoration-amber-400/45 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Empty State / Folio Split / Ledger Table */}
      {filteredSpells.length === 0 ? (
        <div className="rounded-md border border-stone-800/85 bg-[#0e0c0a] py-16 px-6 text-center space-y-3">
          <div className="w-11 h-11 rounded-full border border-stone-800 bg-[#141210] flex items-center justify-center mx-auto text-stone-500">
            <SpellSchoolSigil
              school={selectedSchool === 'All Schools' ? undefined : selectedSchool}
              className="w-5 h-5"
            />
          </div>
          <h3 className="font-fantasy text-xl font-medium text-stone-200">
            {selectedSchool === 'All Schools' &&
            selectedSourceType === 'all' &&
            selectedConcentration === 'all' &&
            selectedRitual === 'all' &&
            searchQuery.trim() === ''
              ? `No ${selectedLevel === 'all' ? '' : `${getSpellLevelLabel(selectedLevel)} `}${selectedClass === 'All Spells' ? '' : `${selectedClass} `}Spells Recorded`
              : 'No Incantations Match Your Folio Criteria'}
          </h3>
          <p className="font-serif italic text-[14px] text-stone-400 max-w-md mx-auto">
            {selectedSchool === 'All Schools' &&
            selectedSourceType === 'all' &&
            selectedConcentration === 'all' &&
            selectedRitual === 'all' &&
            searchQuery.trim() === ''
              ? 'This spell circle currently holds no entries for the selected tradition. Choose another circle along the index ribbon above.'
              : 'Widen your school, circle, provenance, or search filters to restore matching spells.'}
          </p>
          {hasActiveFilters && (
            <div className="pt-2">
              <button
                type="button"
                onClick={resetFilters}
                className="px-3.5 py-2 rounded-xs border border-amber-400/45 bg-amber-400/12 hover:bg-amber-400/20 text-amber-100 text-xs font-sans font-medium transition-colors cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        /* Illustrated Folio & Sticky Painted Inspector */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div ref={gridContainerRef} className="lg:col-span-7 space-y-6">
            {groupByLevel && selectedLevel === 'all' ? (
              groupedSpells.map(group => {
                const isCollapsed = collapsedLevels.has(group.level);
                return (
                  <section key={group.level} className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => toggleLevelCollapse(group.level)}
                      aria-expanded={!isCollapsed}
                      className="w-full flex items-baseline justify-between gap-3 border-b border-stone-800/85 pb-2 text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
                    >
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono text-[11px] tabular-nums text-amber-300/75 w-6">
                          {getLevelRoman(group.level)}
                        </span>
                        <h2 className="font-fantasy text-lg sm:text-xl font-medium text-stone-100 group-hover:text-amber-200 transition-colors">
                          {group.label}
                        </h2>
                      </div>
                      <div className="inline-flex items-center gap-2 text-xs text-stone-400 shrink-0">
                        <span className="font-serif italic text-[13px]">
                          <span className="font-mono not-italic tabular-nums text-[11px] text-stone-300">
                            {group.spells.length}
                          </span>{' '}
                          {group.spells.length === 1 ? 'entry' : 'entries'}
                        </span>
                        {isCollapsed ? (
                          <ChevronDown className="w-3.5 h-3.5 text-stone-500 group-hover:text-stone-300" />
                        ) : (
                          <ChevronUp className="w-3.5 h-3.5 text-stone-500 group-hover:text-stone-300" />
                        )}
                      </div>
                    </button>

                    {!isCollapsed && (
                      <SpellGridView
                        spells={group.spells}
                        activeSpellId={activeSpell?.id}
                        showLevel={false}
                        onPreviewSpell={s => handleSelectRow(s, false)}
                      />
                    )}
                  </section>
                );
              })
            ) : (
              <SpellGridView
                spells={filteredSpells}
                activeSpellId={activeSpell?.id}
                showLevel={selectedLevel === 'all'}
                onPreviewSpell={s => handleSelectRow(s, false)}
              />
            )}
          </div>

          <aside className="hidden lg:block lg:col-span-5 lg:sticky lg:top-6">
            {activeSpell && (
              <SpellInspector
                spell={activeSpell}
                onSelectSpell={onSelectSpell}
                onAddToBuilder={onAddToBuilder}
                onPrev={canGoPrev ? goPrevSpell : undefined}
                onNext={canGoNext ? goNextSpell : undefined}
                positionLabel={
                  activeIndex >= 0 ? `${activeIndex + 1} / ${orderedSpells.length}` : undefined
                }
              />
            )}
          </aside>
        </div>
      ) : groupByLevel && selectedLevel === 'all' ? (
        <div className="space-y-7">
          {groupedSpells.map(group => {
            const isCollapsed = collapsedLevels.has(group.level);
            return (
              <section key={group.level} className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => toggleLevelCollapse(group.level)}
                  aria-expanded={!isCollapsed}
                  className="w-full flex items-baseline justify-between gap-3 border-b border-stone-800/85 pb-2 text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
                >
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-[11px] tabular-nums text-amber-300/75 w-6">
                      {getLevelRoman(group.level)}
                    </span>
                    <h2 className="font-fantasy text-lg sm:text-xl font-medium text-stone-100 group-hover:text-amber-200 transition-colors">
                      {group.label}
                    </h2>
                  </div>
                  <div className="inline-flex items-center gap-2 text-xs text-stone-400 shrink-0">
                    <span className="font-serif italic text-[13px]">
                      <span className="font-mono not-italic tabular-nums text-[11px] text-stone-300">
                        {group.spells.length}
                      </span>{' '}
                      {group.spells.length === 1 ? 'entry' : 'entries'}
                    </span>
                    {isCollapsed ? (
                      <ChevronDown className="w-3.5 h-3.5 text-stone-500 group-hover:text-stone-300" />
                    ) : (
                      <ChevronUp className="w-3.5 h-3.5 text-stone-500 group-hover:text-stone-300" />
                    )}
                  </div>
                </button>

                {!isCollapsed && (
                  <SpellTableView
                    spells={group.spells}
                    activeSpellId={activeSpell?.id}
                    onPreviewSpell={s => handleSelectRow(s, true)}
                    onSelectSpell={onSelectSpell}
                    showLevel={false}
                    onSort={handleSort}
                    renderSortIcon={renderSortIcon}
                  />
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <SpellTableView
          spells={filteredSpells}
          activeSpellId={activeSpell?.id}
          onPreviewSpell={s => handleSelectRow(s, true)}
          onSelectSpell={onSelectSpell}
          showLevel={selectedLevel === 'all'}
          onSort={handleSort}
          renderSortIcon={renderSortIcon}
        />
      )}

      {/* Inspector Modal (Mobile in Folio view, or Quick View from Ledger table) */}
      {inspectorModalOpen && activeSpell && (
        <div
          className={`fixed inset-0 z-50 bg-[#070605]/85 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-5 ${
            viewMode === 'grid' ? 'lg:hidden' : ''
          }`}
          onClick={() => setInspectorModalOpen(false)}
        >
          <div className="w-full max-w-2xl" onClick={e => e.stopPropagation()}>
            <SpellInspector
              spell={activeSpell}
              onSelectSpell={id => {
                setInspectorModalOpen(false);
                onSelectSpell(id);
              }}
              onAddToBuilder={
                onAddToBuilder
                  ? id => {
                      setInspectorModalOpen(false);
                      onAddToBuilder(id);
                    }
                  : undefined
              }
              onClose={() => setInspectorModalOpen(false)}
              onPrev={canGoPrev ? goPrevSpell : undefined}
              onNext={canGoNext ? goNextSpell : undefined}
              positionLabel={
                activeIndex >= 0 ? `${activeIndex + 1} / ${orderedSpells.length}` : undefined
              }
              isModal
            />
          </div>
        </div>
      )}
    </div>
  );
};

/* Compact Archival Ledger Table */
const SpellTableView: React.FC<{
  spells: ArchiveEntry[];
  activeSpellId?: string;
  onPreviewSpell: (spell: ArchiveEntry) => void;
  onSelectSpell: (id: string) => void;
  showLevel?: boolean;
  onSort: (col: SortColumn) => void;
  renderSortIcon: (col: SortColumn) => React.ReactNode;
}> = ({
  spells,
  activeSpellId,
  onPreviewSpell,
  onSelectSpell,
  showLevel = true,
  onSort,
  renderSortIcon
}) => {
  return (
    <div className="overflow-x-auto rounded-md border border-stone-800/85 bg-[#0e0c0a]">
      <table className="w-full text-left text-xs border-collapse font-sans">
        <thead>
          <tr className="border-b border-stone-800/85 bg-[#0b0908] text-stone-400 font-medium text-[11px]">
            <th className="py-2.5 px-3.5">
              <button
                type="button"
                onClick={() => onSort('title')}
                className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap"
              >
                <span>Incantation</span>
                {renderSortIcon('title')}
              </button>
            </th>
            {showLevel && (
              <th className="py-2.5 px-3">
                <button
                  type="button"
                  onClick={() => onSort('level')}
                  className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap"
                >
                  <span>Circle</span>
                  {renderSortIcon('level')}
                </button>
              </th>
            )}
            <th className="py-2.5 px-3">
              <button
                type="button"
                onClick={() => onSort('school')}
                className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap"
              >
                <span>School</span>
                {renderSortIcon('school')}
              </button>
            </th>
            <th className="py-2.5 px-3">
              <button
                type="button"
                onClick={() => onSort('casting_time')}
                className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap"
              >
                <span>Casting</span>
                {renderSortIcon('casting_time')}
              </button>
            </th>
            <th className="py-2.5 px-3">Range</th>
            <th className="py-2.5 px-3">Duration</th>
            <th className="py-2.5 px-3">Comp.</th>
            <th className="py-2.5 px-2.5">Flags</th>
            <th className="py-2.5 px-3">Traditions</th>
            <th className="py-2.5 px-3.5 text-right">Entry</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-800/60">
          {spells.map(spell => {
            const isSelected = activeSpellId === spell.id;
            const levelNum = getSpellLevelNum(spell);
            const school = spell.school || spell.frontmatter?.school || 'Arcana';
            const style = getSchoolStyle(school);
            const castingTime = spell.casting_time || spell.frontmatter?.casting_time || '1 action';
            const range = spell.range || spell.frontmatter?.range || 'Touch';
            const duration = spell.duration || spell.frontmatter?.duration || 'Instantaneous';
            const rawComp = spell.components || spell.frontmatter?.components || 'V, S';
            const parsedComp = parseSpellComponents(rawComp);
            const conc = spell.concentration ?? Boolean(spell.frontmatter?.concentration);
            const rit = spell.ritual ?? Boolean(spell.frontmatter?.ritual);
            const classes: string[] = spell.classes || spell.frontmatter?.classes || [];
            const sublists: string[] = spell.subclass_spell_lists || spell.frontmatter?.subclass_spell_lists || [];
            const shortSource = formatShortSourceLabel(spell.source_type, spell.source);

            return (
              <tr
                key={spell.id}
                onClick={() => onPreviewSpell(spell)}
                className={`cursor-pointer transition-colors group ${
                  isSelected ? 'bg-[#191511]' : 'hover:bg-[#15120f]'
                }`}
              >
                <td className="py-2.5 px-3.5 min-w-[200px]">
                  <div className="flex items-baseline gap-2">
                    <span
                      className={`font-fantasy font-medium text-[13px] transition-colors ${
                        isSelected
                          ? 'text-amber-100'
                          : 'text-stone-100 group-hover:text-amber-200'
                      }`}
                    >
                      {spell.title}
                    </span>
                    <span className="text-[10px] text-stone-500 whitespace-nowrap">
                      {shortSource}
                    </span>
                  </div>
                  {spell.summary && (
                    <div className="font-serif text-[12px] text-stone-400 line-clamp-1 mt-0.5 max-w-[340px]">
                      {spell.summary}
                    </div>
                  )}
                </td>
                {showLevel && (
                  <td className="py-2.5 px-3 text-stone-300 font-mono text-[11px] tabular-nums whitespace-nowrap">
                    {levelNum === 0 ? 'Cantrip' : `${getLevelRoman(levelNum)}`}
                  </td>
                )}
                <td className="py-2.5 px-3 whitespace-nowrap">
                  <span className={`inline-flex items-center gap-1.5 font-serif italic text-[13px] ${style.textClass}`}>
                    <SpellSchoolSigil school={school} className="w-3.5 h-3.5 shrink-0 opacity-85" />
                    <span>{school}</span>
                  </span>
                </td>
                <td className="py-2.5 px-3 text-stone-300 whitespace-nowrap text-[11px]">
                  {castingTime}
                </td>
                <td className="py-2.5 px-3 text-stone-300 whitespace-nowrap text-[11px]">
                  {range}
                </td>
                <td className="py-2.5 px-3 text-stone-300 whitespace-nowrap text-[11px]">
                  {duration}
                </td>
                <td
                  className="py-2.5 px-3 text-stone-400 font-mono text-[11px] whitespace-nowrap"
                  title={parsedComp.material ? `Material: ${parsedComp.material}` : rawComp}
                >
                  <span>{parsedComp.codes}</span>
                  {parsedComp.hasCost && (
                    <span className="ml-0.5 text-amber-300/90" title="Requires costly material component">
                      *
                    </span>
                  )}
                </td>
                <td className="py-2.5 px-2.5 whitespace-nowrap font-mono text-[11px]">
                  {conc || rit ? (
                    <span className="inline-flex items-center gap-1.5">
                      {conc && (
                        <span className="text-cyan-300 font-medium" title="Requires Concentration">
                          C
                        </span>
                      )}
                      {rit && (
                        <span className="text-amber-200 font-medium" title="Ritual Castable">
                          R
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="text-stone-600">—</span>
                  )}
                </td>
                <td className="py-2.5 px-3 text-stone-400 text-[11px] max-w-[210px]">
                  <div className="truncate" title={[...classes, ...sublists].join(' · ')}>
                    {classes.slice(0, 3).join(' · ')}
                    {classes.length > 3 && (
                      <span className="text-stone-500 font-mono tabular-nums ml-1">
                        +{classes.length - 3}
                      </span>
                    )}
                    {classes.length === 0 && sublists.length > 0 && (
                      <span className="text-violet-300/85">
                        {sublists.slice(0, 2).join(' · ')}
                      </span>
                    )}
                    {classes.length === 0 && sublists.length === 0 && (
                      <span className="text-stone-600">—</span>
                    )}
                  </div>
                </td>
                <td
                  className="py-2.5 px-3.5 text-right whitespace-nowrap"
                  onClick={e => e.stopPropagation()}
                >
                  <div className="inline-flex items-center gap-3 text-[11px]">
                    <button
                      type="button"
                      onClick={() => onPreviewSpell(spell)}
                      className="text-stone-400 hover:text-stone-100 underline underline-offset-4 decoration-stone-700 hover:decoration-stone-400 transition-colors cursor-pointer"
                    >
                      Inspect
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectSpell(spell.id)}
                      className="text-amber-300 hover:text-amber-100 font-medium transition-colors cursor-pointer"
                    >
                      Open →
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

/* Bespoke Chiaroscuro Specimen Card Matrix (Folio Mode) */
const SpellFolioCard: React.FC<{
  spell: ArchiveEntry;
  isSelected: boolean;
  showLevel: boolean;
  onPreviewSpell: (spell: ArchiveEntry) => void;
}> = React.memo(({ spell, isSelected, showLevel, onPreviewSpell }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const levelNum = getSpellLevelNum(spell);
  const school = spell.school || spell.frontmatter?.school || 'Arcana';
  const castingTime = spell.casting_time || spell.frontmatter?.casting_time || '1 action';
  const range = spell.range || spell.frontmatter?.range || 'Touch';
  const conc = spell.concentration ?? Boolean(spell.frontmatter?.concentration);
  const rit = spell.ritual ?? Boolean(spell.frontmatter?.ritual);
  const classes: string[] = spell.classes || spell.frontmatter?.classes || [];
  const sublists: string[] = spell.subclass_spell_lists || spell.frontmatter?.subclass_spell_lists || [];
  const shortSource = formatShortSourceLabel(spell.source_type, spell.source);

  const atmosphere = useMemo(() => resolveSpellAtmosphere(spell), [spell]);
  const schoolStyle = getSchoolStyle(school);

  const traditionSummary =
    classes.length > 0
      ? classes.length <= 2
        ? classes.join(', ')
        : `${classes.slice(0, 2).join(', ')} +${classes.length - 2}`
      : sublists.length > 0
        ? sublists[0]
        : '';

  return (
    <button
      data-entry-id={spell.id}
      type="button"
      onClick={() => onPreviewSpell(spell)}
      className={`relative overflow-hidden p-4 text-left cursor-pointer transition-colors group flex flex-col justify-between gap-2.5 min-h-[130px] [content-visibility:auto] [contain-intrinsic-size:auto_132px] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-amber-300 ${
        isSelected
          ? `bg-[#171310] ring-1 ring-inset ${atmosphere.selectedRingClass}`
          : 'bg-[#100e0c] hover:bg-[#15120f]'
      }`}
    >
      {/* Bespoke Painted Oil-Plate Backdrop */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 overflow-hidden ${atmosphere.fallbackBgClass}`}
      >
        {!imgFailed && (
          <div className={`absolute inset-0 ${atmosphere.flipped ? '-scale-x-100' : ''}`}>
            <img
              src={atmosphere.plate.src}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`w-full h-full object-cover ${atmosphere.objectPos} transition-all duration-500 ease-out group-hover:scale-[1.05] ${
                isSelected
                  ? 'opacity-[0.46]'
                  : 'opacity-[0.22] group-hover:opacity-[0.38]'
              }`}
            />
          </div>
        )}
        <div className={`absolute inset-0 ${atmosphere.washClass}`} />
        <div className="absolute inset-0 bg-gradient-to-r from-[#100e0c] via-[#100e0c]/90 to-[#100e0c]/42" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#100e0c]/90 via-transparent to-[#100e0c]/55" />
      </div>

      {/* Subtle Active Top Hairline */}
      {isSelected && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-[1.5px] ${schoolStyle.underlineClass}`}
        />
      )}

      {/* Card Body */}
      <div className="relative z-10 space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <SpellSchoolSigil
              school={school}
              className={`w-3.5 h-3.5 shrink-0 ${atmosphere.accentTextClass}`}
            />
            <span className={`font-serif italic text-[12px] truncate ${atmosphere.accentTextClass}`}>
              {showLevel
                ? levelNum === 0
                  ? `${school} cantrip`
                  : `${getLevelRoman(levelNum)} · ${school}`
                : school}
            </span>
          </span>

          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] shrink-0">
            {conc && (
              <span className="text-cyan-300 font-medium" title="Requires Concentration">
                C
              </span>
            )}
            {rit && (
              <span className="text-amber-200 font-medium" title="Ritual Castable">
                R
              </span>
            )}
            {(conc || rit) && <span aria-hidden="true" className="text-stone-600">·</span>}
            <span className="font-sans text-stone-400/90">{shortSource}</span>
          </span>
        </div>

        <h3
          className={`font-fantasy font-medium text-[15px] leading-snug tracking-[0.01em] transition-colors ${
            isSelected ? 'text-amber-100' : 'text-stone-100 group-hover:text-amber-200'
          }`}
        >
          {spell.title}
        </h3>

        {spell.summary && (
          <p className="font-serif text-[13px] text-stone-400 leading-snug line-clamp-2">
            {spell.summary}
          </p>
        )}
      </div>

      {/* Quiet Unboxed Footer Metadata */}
      <div className="relative z-10 pt-2 border-t border-stone-800/55 flex items-baseline justify-between gap-2 text-[11px] font-sans text-stone-400">
        <span className="truncate">
          <span className="text-stone-300">{castingTime}</span>
          <span aria-hidden="true" className="mx-1.5 text-stone-600">·</span>
          <span>{range}</span>
        </span>
        {traditionSummary && (
          <span className="text-[10px] text-stone-400/85 truncate max-w-[44%] text-right shrink-0">
            {traditionSummary}
          </span>
        )}
      </div>
    </button>
  );
});

SpellFolioCard.displayName = 'SpellFolioCard';

const SpellGridView: React.FC<{
  spells: ArchiveEntry[];
  activeSpellId?: string;
  showLevel?: boolean;
  onPreviewSpell: (spell: ArchiveEntry) => void;
}> = ({ spells, activeSpellId, showLevel = false, onPreviewSpell }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-stone-800/65 border border-stone-800/85 rounded-md overflow-hidden">
      {spells.map(spell => (
        <SpellFolioCard
          key={spell.id}
          spell={spell}
          isSelected={activeSpellId === spell.id}
          showLevel={showLevel}
          onPreviewSpell={onPreviewSpell}
        />
      ))}
    </div>
  );
};
