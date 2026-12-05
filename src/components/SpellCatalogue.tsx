import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  archiveDb,
  getEntryById,
  getSpellLevelLabel,
  getSourceBadgeInfo,
  matchesSpellClassFilter,
  resolveSubclassFromSpellListLabel
} from '../utils/archiveUtils';
import { readViewState, writeViewState, scrollActiveListItemIntoView } from '../utils/viewStateUtils';
import { ArchiveEntry } from '../types/archive';
import { MarkdownView } from './MarkdownView';
import {
  Search,
  LayoutGrid,
  List,
  Clock,
  Target,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  X,
  ArrowUpDown,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import { SpellTome, ArcaneSigil, HeraldicBanner, TaperedRule } from './GothicIcons';
import { SpellUpcastBar } from './SpellUpcastBar';
import { PinToggleButton } from './PinToggleButton';

interface SpellCatalogueProps {
  onSelectSpell: (spellId: string) => void;
  onAddToBuilder?: (spellId: string) => void;
  initialClass?: string;
  initialLevel?: number | 'all';
  hideClassSelector?: boolean;
}

type SortColumn = 'title' | 'level' | 'school' | 'casting_time';
type SortDirection = 'asc' | 'desc';

const CLASS_LIST = [
  'All Spells',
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
  'Wizard',
  'Arcane Knight',
  'Mystic',
  'Witchblade',
  'Way of the Wu Jen',
  'Path of the Warden'
];

const SCHOOL_LIST = [
  'All Schools',
  'Abjuration',
  'Conjuration',
  'Divination',
  'Enchantment',
  'Evocation',
  'Illusion',
  'Necromancy',
  'Transmutation',
  'Biomancy'
];

const LEVEL_LIST: { id: number | 'all'; label: string }[] = [
  { id: 'all', label: 'All Levels' },
  { id: 0, label: 'Cantrips' },
  { id: 1, label: '1st' },
  { id: 2, label: '2nd' },
  { id: 3, label: '3rd' },
  { id: 4, label: '4th' },
  { id: 5, label: '5th' },
  { id: 6, label: '6th' },
  { id: 7, label: '7th' },
  { id: 8, label: '8th' },
  { id: 9, label: '9th' }
];

function getSpellLevelNum(spell: ArchiveEntry): number {
  const raw = spell.level !== null && spell.level !== undefined ? spell.level : (spell.frontmatter?.level ?? 0);
  return Number(raw) || 0;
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
  const badge = getSourceBadgeInfo(spell.source_type, spell.source);
  const levelNum = getSpellLevelNum(spell);
  const school = spell.school || spell.frontmatter?.school || 'Magic';
  const castingTime = spell.casting_time || spell.frontmatter?.casting_time || '1 action';
  const range = spell.range || spell.frontmatter?.range || 'Touch';
  const duration = spell.duration || spell.frontmatter?.duration || 'Instantaneous';
  const components = spell.components || spell.frontmatter?.components || 'V, S';
  const conc = spell.concentration ?? Boolean(spell.frontmatter?.concentration);
  const rit = spell.ritual ?? Boolean(spell.frontmatter?.ritual);
  const classes: string[] = spell.classes || spell.frontmatter?.classes || [];
  const sublists: string[] = spell.subclass_spell_lists || spell.frontmatter?.subclass_spell_lists || [];

  return (
    <div
      className={`rounded-xl border border-stone-800 bg-stone-950/95 p-5 sm:p-6 space-y-4 ${
        isModal ? 'shadow-2xl max-h-[85vh] overflow-y-auto' : ''
      }`}
    >
      {/* Top Meta & Prev/Next */}
      <div className="flex items-start justify-between gap-3">
        <div className="text-xs font-sans text-stone-400 flex flex-wrap items-center gap-1.5 leading-relaxed">
          <SpellTome className="w-4 h-4 text-violet-400 shrink-0" />
          <span className="text-violet-300 font-medium">
            {levelNum === 0 ? `${school} Cantrip` : `${getSpellLevelLabel(levelNum)} ${school}`}
          </span>
          {conc && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-blue-300 font-medium">Concentration</span>
            </>
          )}
          {rit && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-300 font-medium">Ritual</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {(onPrev || onNext) && (
            <div className="flex items-center gap-1 mr-1">
              <button
                type="button"
                onClick={onPrev}
                disabled={!onPrev}
                aria-label="Previous spell"
                title="Previous spell (Up Arrow)"
                className="p-1.5 rounded-md border border-stone-800 bg-stone-900 text-stone-300 hover:text-amber-200 hover:border-stone-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              {positionLabel && (
                <span className="px-1.5 text-[11px] font-mono tabular-nums text-stone-400">
                  {positionLabel}
                </span>
              )}
              <button
                type="button"
                onClick={onNext}
                disabled={!onNext}
                aria-label="Next spell"
                title="Next spell (Down Arrow)"
                className="p-1.5 rounded-md border border-stone-800 bg-stone-900 text-stone-300 hover:text-amber-200 hover:border-stone-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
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
              className="p-1.5 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Title & Source */}
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-fantasy text-2xl font-bold text-amber-100 leading-tight text-balance">
            {spell.title}
          </h2>
          <span className={`text-[11px] font-sans px-2 py-0.5 rounded border shrink-0 ${badge.bg} ${badge.text} ${badge.border}`}>
            {badge.label}
          </span>
        </div>
        {spell.summary && (
          <p className="font-serif text-sm text-stone-300 leading-relaxed">
            {spell.summary}
          </p>
        )}
      </div>

      <TaperedRule variant="violet" />

      {/* Spell Parameters Ledger */}
      <dl className="divide-y divide-stone-800/70 text-xs font-sans">
        <div className="py-2 flex items-baseline justify-between gap-4">
          <dt className="text-stone-400 font-medium">Casting Time</dt>
          <dd className="text-stone-200 text-right">{castingTime}</dd>
        </div>
        <div className="py-2 flex items-baseline justify-between gap-4">
          <dt className="text-stone-400 font-medium">Range</dt>
          <dd className="text-stone-200 text-right">{range}</dd>
        </div>
        <div className="py-2 flex items-baseline justify-between gap-4">
          <dt className="text-stone-400 font-medium">Components</dt>
          <dd className="text-stone-200 font-mono text-right">{components}</dd>
        </div>
        <div className="py-2 flex items-baseline justify-between gap-4">
          <dt className="text-stone-400 font-medium">Duration</dt>
          <dd className="text-stone-200 text-right">{duration}</dd>
        </div>
        {(classes.length > 0 || sublists.length > 0) && (
          <div className="py-2 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4">
            <dt className="text-stone-400 font-medium shrink-0">Spell Lists</dt>
            <dd className="text-stone-200 sm:text-right flex flex-wrap sm:justify-end items-baseline gap-x-1.5 gap-y-0.5">
              {classes.map((cls, idx) => {
                const resolvedClass = getEntryById(`character-options/classes/${cls}`);
                return (
                  <React.Fragment key={`cls-${cls}`}>
                    {idx > 0 && <span aria-hidden="true" className="text-stone-500">·</span>}
                    {resolvedClass ? (
                      <button
                        type="button"
                        onClick={() => onSelectSpell(resolvedClass.id)}
                        className="text-amber-200/90 hover:text-amber-100 underline decoration-amber-500/40 hover:decoration-amber-400 underline-offset-2 transition-colors cursor-pointer"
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
              {sublists.map((sc, idx) => {
                const resolvedSub = resolveSubclassFromSpellListLabel(sc);
                return (
                  <React.Fragment key={`sub-${sc}`}>
                    {(classes.length > 0 || idx > 0) && (
                      <span aria-hidden="true" className="text-stone-500">·</span>
                    )}
                    {resolvedSub ? (
                      <button
                        type="button"
                        onClick={() => onSelectSpell(resolvedSub.id)}
                        className="text-violet-300 hover:text-violet-100 underline decoration-violet-500/40 hover:decoration-violet-400 underline-offset-2 transition-colors cursor-pointer"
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

      {/* Spell Upcast & Roll Calculator */}
      <SpellUpcastBar spell={spell} compact />

      {/* Incantation & Effect Body */}
      {spell.body && spell.body.trim().length > 0 && (
        <div className="pt-3 border-t border-stone-800/80 space-y-2">
          <div className="text-xs font-sans font-semibold text-stone-300">
            Spell Description
          </div>
          <div className="max-h-[34vh] overflow-y-auto pr-2 text-sm">
            <MarkdownView
              content={spell.body}
              currentEntryId={spell.id}
              onNavigate={onSelectSpell}
              suppressLeadingH1
            />
          </div>
        </div>
      )}

      {/* Action */}
      <div className="pt-3 border-t border-stone-800/80 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectSpell(spell.id)}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-sans font-bold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Open Full Spell Entry</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          {onAddToBuilder && (
            <button
              type="button"
              onClick={() => onAddToBuilder(spell.id)}
              className="px-3.5 py-2 rounded-lg border border-violet-700/60 bg-violet-950/50 hover:bg-violet-900/60 hover:border-violet-400/70 text-violet-200 hover:text-white text-xs font-sans font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <SpellTome className="w-3.5 h-3.5 text-violet-300" />
              <span>Add to Builder</span>
            </button>
          )}
        </div>
        <PinToggleButton entryId={spell.id} entryTitle={spell.title} />
      </div>
    </div>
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
  viewMode: 'table',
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

  // Collect all spells
  const allSpells = useMemo(() => {
    return archiveDb.entries.filter(e => e.category === 'spells' && !e.id.endsWith('/index'));
  }, []);

  // Filter spells
  const filteredSpells = useMemo(() => {
    const filtered = allSpells.filter(spell => {
      if (selectedClass !== 'All Spells' && !matchesSpellClassFilter(spell, selectedClass)) {
        return false;
      }

      if (selectedLevel !== 'all') {
        const lvl = getSpellLevelNum(spell);
        if (lvl !== Number(selectedLevel)) return false;
      }

      if (selectedSchool !== 'All Schools') {
        const sc = (spell.school || spell.frontmatter?.school || '').toLowerCase();
        if (sc !== selectedSchool.toLowerCase()) return false;
      }

      if (selectedSourceType !== 'all') {
        const st = (spell.source_type || spell.frontmatter?.source_type || '').toLowerCase();
        if (selectedSourceType === 'srd' && !st.includes('srd')) return false;
        if (selectedSourceType === 'homebrew' && !st.includes('homebrew') && !st.includes('campaign')) return false;
        if (selectedSourceType === 'third-party' && !st.includes('third-party')) return false;
      }

      if (selectedConcentration === 'yes') {
        const conc = spell.concentration ?? Boolean(spell.frontmatter?.concentration);
        if (!conc) return false;
      } else if (selectedConcentration === 'no') {
        const conc = spell.concentration ?? Boolean(spell.frontmatter?.concentration);
        if (conc) return false;
      }

      if (selectedRitual === 'yes') {
        const rit = spell.ritual ?? Boolean(spell.frontmatter?.ritual);
        if (!rit) return false;
      } else if (selectedRitual === 'no') {
        const rit = spell.ritual ?? Boolean(spell.frontmatter?.ritual);
        if (rit) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const titleMatch = spell.title.toLowerCase().includes(q);
        const summaryMatch = spell.summary.toLowerCase().includes(q);
        const schoolMatch = (spell.school || spell.frontmatter?.school || '').toLowerCase().includes(q);
        const classMatch = (spell.classes || spell.frontmatter?.classes || []).some((c: string) => c.toLowerCase().includes(q));
        if (!titleMatch && !summaryMatch && !schoolMatch && !classMatch) return false;
      }

      return true;
    });

    const dir = sortDirection === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortColumn) {
        case 'level':
          return dir * (getSpellLevelNum(a) - getSpellLevelNum(b)) || a.title.localeCompare(b.title);
        case 'school':
          return dir * (a.school || a.frontmatter?.school || '').localeCompare(b.school || b.frontmatter?.school || '') || a.title.localeCompare(b.title);
        case 'casting_time':
          return dir * (a.casting_time || a.frontmatter?.casting_time || '').localeCompare(b.casting_time || b.frontmatter?.casting_time || '') || a.title.localeCompare(b.title);
        case 'title':
        default:
          return dir * a.title.localeCompare(b.title);
      }
    });
  }, [
    allSpells,
    selectedClass,
    selectedLevel,
    selectedSchool,
    selectedSourceType,
    selectedConcentration,
    selectedRitual,
    searchQuery,
    sortColumn,
    sortDirection
  ]);

  // Group by level
  const groupedSpells = useMemo(() => {
    const groups: { level: number; label: string; spells: ArchiveEntry[] }[] = [];
    const map = new Map<number, ArchiveEntry[]>();

    for (const spell of filteredSpells) {
      const lvlNum = getSpellLevelNum(spell);
      if (!map.has(lvlNum)) {
        map.set(lvlNum, []);
      }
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

  const handleSort = (col: SortColumn) => {
    if (sortColumn === col) {
      setSortDirection(d => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(col);
      setSortDirection('asc');
    }
  };

  const renderSortIcon = (col: SortColumn) => {
    if (sortColumn !== col) return <ArrowUpDown className="w-3 h-3 text-stone-400" />;
    return sortDirection === 'asc'
      ? <ArrowUp className="w-3 h-3 text-amber-400" />
      : <ArrowDown className="w-3 h-3 text-amber-400" />;
  };

  const handleSelectRow = (spell: ArchiveEntry, forceModal = false) => {
    setSelectedSpellId(spell.id);
    if (forceModal || (typeof window !== 'undefined' && window.innerWidth < 1024)) {
      setInspectorModalOpen(true);
    }
  };

  const totalMatching = filteredSpells.length;

  return (
    <div className="space-y-6">
      {/* Top Banner & Operational Filter Strip */}
      <div className="bg-stone-900/90 border border-stone-800 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-stone-800 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-sans font-semibold tracking-wide text-violet-300 mb-1">
              <SpellTome className="w-4 h-4" />
              <span>5e Spell Compendium & Grimoire</span>
            </div>
            <h1 className="font-fantasy text-2xl md:text-3xl font-bold text-stone-100 flex flex-wrap items-center gap-3">
              <span>{selectedClass === 'All Spells' ? 'All Spells' : `${selectedClass} Spells`}</span>
              <span className="text-xs px-2.5 py-1 rounded-md bg-violet-950/70 text-violet-200 border border-violet-500/40 font-mono tabular-nums">
                {totalMatching} {totalMatching === 1 ? 'spell' : 'spells'}
              </span>
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setGroupByLevel(!groupByLevel)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-sans font-medium transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                groupByLevel
                  ? 'bg-violet-950/60 border-violet-500/50 text-violet-200'
                  : 'bg-stone-950 border-stone-800 text-stone-300 hover:text-white'
              }`}
              title="Group Spells by Level"
            >
              <HeraldicBanner className="w-3.5 h-3.5" />
              <span>Group by Level</span>
            </button>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-stone-950 border border-stone-800" role="group" aria-label="View layout">
              <button
                type="button"
                onClick={() => {
                  setViewMode('table');
                  setInspectorModalOpen(false);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-sans flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  viewMode === 'table'
                    ? 'bg-stone-800 text-amber-200 font-semibold'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
                title="Table View"
              >
                <List className="w-3.5 h-3.5" />
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('grid');
                  setInspectorModalOpen(false);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-sans flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  viewMode === 'grid'
                    ? 'bg-stone-800 text-amber-200 font-semibold'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
                title="Directory & Inspector View"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Directory</span>
              </button>
            </div>
          </div>
        </div>

        {/* Class Filter Bar */}
        {!hideClassSelector && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-sans font-semibold text-stone-400">
              Class Spell List
            </div>
            <div className="flex flex-wrap gap-1.5 pb-1">
              {CLASS_LIST.map(cls => {
                const isSelected = selectedClass === cls;
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => setSelectedClass(cls)}
                    className={`px-3 py-1 rounded-lg text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-violet-600 text-white font-semibold'
                        : 'bg-stone-950 hover:bg-stone-800 text-stone-300 border border-stone-800'
                    }`}
                  >
                    {cls}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Level Chips Filter */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-sans font-semibold text-stone-400">
            Spell Level
          </div>
          <div className="flex flex-wrap gap-1.5">
            {LEVEL_LIST.map(lvl => {
              const isSelected = selectedLevel === lvl.id;
              return (
                <button
                  key={String(lvl.id)}
                  type="button"
                  onClick={() => setSelectedLevel(lvl.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-amber-500 text-stone-950 font-bold'
                      : 'bg-stone-950 hover:bg-stone-800 text-stone-300 border border-stone-800'
                  }`}
                >
                  {lvl.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Search & Secondary Filters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-stone-800/60 font-sans">
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Search spell name, school, class..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              aria-label="Search spells"
              className="w-full pl-9 pr-3 py-2 bg-stone-950 border border-stone-800 rounded-lg text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-violet-500"
            />
          </div>

          <select
            value={selectedSchool}
            onChange={e => setSelectedSchool(e.target.value)}
            aria-label="Filter by spell school"
            className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-lg text-xs text-stone-200 focus:outline-none focus:border-violet-500 cursor-pointer"
          >
            {SCHOOL_LIST.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={selectedConcentration}
            onChange={e => setSelectedConcentration(e.target.value)}
            aria-label="Filter by concentration"
            className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-lg text-xs text-stone-200 focus:outline-none focus:border-violet-500 cursor-pointer"
          >
            <option value="all">Concentration: Any</option>
            <option value="yes">Requires Concentration</option>
            <option value="no">No Concentration</option>
          </select>

          <select
            value={selectedRitual}
            onChange={e => setSelectedRitual(e.target.value)}
            aria-label="Filter by ritual"
            className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-lg text-xs text-stone-200 focus:outline-none focus:border-violet-500 cursor-pointer"
          >
            <option value="all">Ritual: Any</option>
            <option value="yes">Ritual Castable</option>
            <option value="no">Non-Ritual</option>
          </select>
        </div>

        {/* Source type & Reset filters bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs font-sans text-stone-400">
          <div className="flex items-center gap-2">
            <span>Source:</span>
            {['all', 'srd', 'homebrew', 'third-party'].map(st => (
              <button
                key={st}
                type="button"
                onClick={() => setSelectedSourceType(st)}
                className={`px-2 py-0.5 rounded capitalize cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedSourceType === st
                    ? 'bg-stone-700 text-white font-medium'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                {st === 'all' ? 'All' : st === 'srd' ? 'SRD 5.1' : st}
              </button>
            ))}
          </div>

          {(selectedClass !== initialClass ||
            selectedLevel !== initialLevel ||
            selectedSchool !== 'All Schools' ||
            selectedSourceType !== 'all' ||
            selectedConcentration !== 'all' ||
            selectedRitual !== 'all' ||
            searchQuery.trim() !== '') && (
            <button
              type="button"
              onClick={() => {
                setSelectedClass(initialClass);
                setSelectedLevel(initialLevel);
                setSelectedSchool('All Schools');
                setSelectedSourceType('all');
                setSelectedConcentration('all');
                setSelectedRitual('all');
                setSearchQuery('');
              }}
              className="text-amber-400 hover:text-amber-300 underline underline-offset-4 font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Spells List Container */}
      {filteredSpells.length === 0 ? (
        <div className="text-center py-16 bg-stone-900/60 rounded-xl border border-stone-800 space-y-3">
          <ArcaneSigil className="w-10 h-10 text-stone-400 mx-auto" aria-hidden="true" />
          <h3 className="font-fantasy text-lg text-stone-200 font-bold">
            {selectedSchool === 'All Schools' &&
            selectedSourceType === 'all' &&
            selectedConcentration === 'all' &&
            selectedRitual === 'all' &&
            searchQuery.trim() === ''
              ? `No ${selectedLevel === 'all' ? '' : `${getSpellLevelLabel(selectedLevel)} `}${selectedClass === 'All Spells' ? '' : `${selectedClass} `}Spells Added Yet`
              : 'No Spells Match Your Criteria'}
          </h3>
          <p className="text-xs font-sans text-stone-400 max-w-md mx-auto">
            {selectedSchool === 'All Schools' &&
            selectedSourceType === 'all' &&
            selectedConcentration === 'all' &&
            selectedRitual === 'all' &&
            searchQuery.trim() === ''
              ? 'This spell tier is currently awaiting spell entries in the archive. Select another spell level above to browse existing spells.'
              : 'Try adjusting your class, level, school, or search query filters above to locate the spells you need.'}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        /* Directory & Sticky Inspector Split */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div ref={gridContainerRef} className="lg:col-span-7 space-y-6">
            {groupByLevel && selectedLevel === 'all' ? (
              groupedSpells.map(group => (
                <div key={group.level} className="space-y-2.5">
                  <div className="flex items-center justify-between border-b border-stone-800 pb-2">
                    <h2 className="font-fantasy text-xl font-bold text-amber-300 flex items-center gap-2">
                      <span>{group.label}</span>
                      <span className="text-xs font-mono tabular-nums font-normal text-stone-400 bg-stone-950 px-2 py-0.5 rounded border border-stone-800">
                        {group.spells.length}
                      </span>
                    </h2>
                  </div>
                  <SpellGridView
                    spells={group.spells}
                    activeSpellId={activeSpell?.id}
                    onPreviewSpell={s => handleSelectRow(s, false)}
                  />
                </div>
              ))
            ) : (
              <SpellGridView
                spells={filteredSpells}
                activeSpellId={activeSpell?.id}
                onPreviewSpell={s => handleSelectRow(s, false)}
              />
            )}
          </div>

          <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-6">
            {activeSpell && (
              <SpellInspector
                spell={activeSpell}
                onSelectSpell={onSelectSpell}
                onAddToBuilder={onAddToBuilder}
                onPrev={canGoPrev ? goPrevSpell : undefined}
                onNext={canGoNext ? goNextSpell : undefined}
                positionLabel={activeIndex >= 0 ? `${activeIndex + 1} / ${orderedSpells.length}` : undefined}
              />
            )}
          </div>
        </div>
      ) : groupByLevel && selectedLevel === 'all' ? (
        <div className="space-y-8">
          {groupedSpells.map(group => (
            <div key={group.level} className="space-y-3">
              <div className="flex items-center justify-between border-b border-stone-800 pb-2">
                <h2 className="font-fantasy text-xl font-bold text-amber-300 flex items-center gap-2">
                  <span>{group.label}</span>
                  <span className="text-xs font-mono tabular-nums font-normal text-stone-400 bg-stone-950 px-2 py-0.5 rounded border border-stone-800">
                    {group.spells.length}
                  </span>
                </h2>
              </div>

              <SpellTableView
                spells={group.spells}
                onPreviewSpell={s => handleSelectRow(s, true)}
                onSelectSpell={onSelectSpell}
                showLevel={false}
                onSort={handleSort}
                renderSortIcon={renderSortIcon}
              />
            </div>
          ))}
        </div>
      ) : (
        <SpellTableView
          spells={filteredSpells}
          onPreviewSpell={s => handleSelectRow(s, true)}
          onSelectSpell={onSelectSpell}
          showLevel={true}
          onSort={handleSort}
          renderSortIcon={renderSortIcon}
        />
      )}

      {/* Inspector Modal (Mobile in Directory view, or Quick View in Table view) */}
      {inspectorModalOpen && activeSpell && (
        <div
          className={`fixed inset-0 z-50 bg-stone-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 ${
            viewMode === 'grid' ? 'lg:hidden' : ''
          }`}
          onClick={() => setInspectorModalOpen(false)}
        >
          <div className="w-full max-w-xl" onClick={e => e.stopPropagation()}>
            <SpellInspector
              spell={activeSpell}
              onSelectSpell={id => {
                setInspectorModalOpen(false);
                onSelectSpell(id);
              }}
              onAddToBuilder={onAddToBuilder ? id => {
                setInspectorModalOpen(false);
                onAddToBuilder(id);
              } : undefined}
              onClose={() => setInspectorModalOpen(false)}
              onPrev={canGoPrev ? goPrevSpell : undefined}
              onNext={canGoNext ? goNextSpell : undefined}
              positionLabel={activeIndex >= 0 ? `${activeIndex + 1} / ${orderedSpells.length}` : undefined}
              isModal
            />
          </div>
        </div>
      )}
    </div>
  );
};

/* Table View component */
const SpellTableView: React.FC<{
  spells: ArchiveEntry[];
  onPreviewSpell: (spell: ArchiveEntry) => void;
  onSelectSpell: (id: string) => void;
  showLevel?: boolean;
  onSort: (col: SortColumn) => void;
  renderSortIcon: (col: SortColumn) => React.ReactNode;
}> = ({ spells, onPreviewSpell, onSelectSpell, showLevel = true, onSort, renderSortIcon }) => {
  return (
    <div className="overflow-x-auto rounded-xl border border-stone-800 bg-stone-900">
      <table className="w-full text-left text-xs border-collapse font-sans">
        <thead>
          <tr className="border-b border-stone-800 bg-stone-950/80 text-stone-300 font-semibold text-[11px]">
            <th className="p-3">
              <button
                type="button"
                onClick={() => onSort('title')}
                className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap"
              >
                <span>Spell Name</span>
                {renderSortIcon('title')}
              </button>
            </th>
            {showLevel && (
              <th className="p-3">
                <button
                  type="button"
                  onClick={() => onSort('level')}
                  className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap"
                >
                  <span>Level</span>
                  {renderSortIcon('level')}
                </button>
              </th>
            )}
            <th className="p-3">
              <button
                type="button"
                onClick={() => onSort('school')}
                className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap"
              >
                <span>School</span>
                {renderSortIcon('school')}
              </button>
            </th>
            <th className="p-3">
              <button
                type="button"
                onClick={() => onSort('casting_time')}
                className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap"
              >
                <span>Casting Time</span>
                {renderSortIcon('casting_time')}
              </button>
            </th>
            <th className="p-3">Range</th>
            <th className="p-3">Duration</th>
            <th className="p-3">Components</th>
            <th className="p-3">Tags</th>
            <th className="p-3">Classes</th>
            <th className="p-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-800/60">
          {spells.map(spell => {
            const levelNum = getSpellLevelNum(spell);
            const school = spell.school || spell.frontmatter?.school || 'Magic';
            const castingTime = spell.casting_time || spell.frontmatter?.casting_time || '1 action';
            const range = spell.range || spell.frontmatter?.range || 'Touch';
            const duration = spell.duration || spell.frontmatter?.duration || 'Instantaneous';
            const components = spell.components || spell.frontmatter?.components || 'V, S';
            const conc = spell.concentration ?? Boolean(spell.frontmatter?.concentration);
            const rit = spell.ritual ?? Boolean(spell.frontmatter?.ritual);
            const classes: string[] = spell.classes || spell.frontmatter?.classes || [];
            const sublists: string[] = spell.subclass_spell_lists || spell.frontmatter?.subclass_spell_lists || [];

            return (
              <tr
                key={spell.id}
                onClick={() => onPreviewSpell(spell)}
                className="hover:bg-stone-800/50 cursor-pointer transition-colors group"
              >
                <td className="p-3 font-semibold text-stone-100 group-hover:text-amber-300 transition-colors">
                  <div>{spell.title}</div>
                  {spell.summary && (
                    <div className="text-[11px] font-normal text-stone-400 line-clamp-1 mt-0.5">
                      {spell.summary}
                    </div>
                  )}
                </td>
                {showLevel && (
                  <td className="p-3 text-stone-300 font-mono tabular-nums whitespace-nowrap">
                    {levelNum === 0 ? 'Cantrip' : `${levelNum}`}
                  </td>
                )}
                <td className="p-3 text-violet-300 font-medium whitespace-nowrap">
                  {school}
                </td>
                <td className="p-3 text-stone-300 whitespace-nowrap">
                  {castingTime}
                </td>
                <td className="p-3 text-stone-300 whitespace-nowrap">
                  {range}
                </td>
                <td className="p-3 text-stone-300 whitespace-nowrap">
                  {duration}
                </td>
                <td className="p-3 text-stone-400 font-mono text-[11px]">
                  {components}
                </td>
                <td className="p-3 whitespace-nowrap">
                  <div className="flex items-center gap-1">
                    {conc && (
                      <span className="px-1.5 py-0.5 rounded bg-blue-950/80 text-blue-300 border border-blue-500/40 text-[10px]" title="Requires Concentration">
                        C
                      </span>
                    )}
                    {rit && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-500/40 text-[10px]" title="Ritual">
                        R
                      </span>
                    )}
                  </div>
                </td>
                <td className="p-3 text-stone-400 text-[11px]">
                  <div className="flex flex-wrap gap-1 max-w-[200px]">
                    {classes.slice(0, 3).map(c => (
                      <span key={c} className="px-1.5 py-0.5 bg-stone-950 rounded text-stone-300 border border-stone-800">
                        {c}
                      </span>
                    ))}
                    {classes.length > 3 && (
                      <span className="px-1 py-0.5 text-stone-400 font-mono tabular-nums">+{classes.length - 3}</span>
                    )}
                    {sublists.map(s => (
                      <span key={s} className="px-1.5 py-0.5 bg-violet-950/50 rounded text-violet-300 border border-violet-800/40">
                        {s}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="p-3 text-right whitespace-nowrap" onClick={e => e.stopPropagation()}>
                  <div className="inline-flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onPreviewSpell(spell)}
                      className="text-xs text-stone-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer"
                    >
                      Quick View
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectSpell(spell.id)}
                      className="text-xs font-semibold text-amber-400 hover:text-amber-200 cursor-pointer"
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

/* Grid/Directory View component */
const SpellGridView: React.FC<{
  spells: ArchiveEntry[];
  activeSpellId?: string;
  onPreviewSpell: (spell: ArchiveEntry) => void;
}> = ({ spells, activeSpellId, onPreviewSpell }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {spells.map(spell => {
        const isSelected = activeSpellId === spell.id;
        const badge = getSourceBadgeInfo(spell.source_type, spell.source);
        const levelNum = getSpellLevelNum(spell);
        const school = spell.school || spell.frontmatter?.school || 'Magic';
        const castingTime = spell.casting_time || spell.frontmatter?.casting_time || '1 action';
        const range = spell.range || spell.frontmatter?.range || 'Touch';
        const conc = spell.concentration ?? Boolean(spell.frontmatter?.concentration);
        const rit = spell.ritual ?? Boolean(spell.frontmatter?.ritual);
        const classes: string[] = spell.classes || spell.frontmatter?.classes || [];

        return (
          <button
            key={spell.id}
            data-entry-id={spell.id}
            type="button"
            onClick={() => onPreviewSpell(spell)}
            className={`p-4 rounded-xl border text-left cursor-pointer transition-colors space-y-2 group ${
              isSelected
                ? 'bg-stone-800/85 border-violet-500/60'
                : 'bg-stone-900 border-stone-800 hover:border-violet-500/40 hover:bg-stone-800/50'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className={`font-fantasy font-bold transition-colors ${isSelected ? 'text-amber-200' : 'text-stone-100 group-hover:text-amber-300'}`}>
                  {spell.title}
                </h3>
                <span className="text-xs font-sans text-violet-300 font-medium">
                  {levelNum === 0 ? `${school} Cantrip` : `${getSpellLevelLabel(levelNum)} ${school}`}
                </span>
              </div>
              <span className={`text-[10px] font-sans px-2 py-0.5 rounded border shrink-0 ${badge.bg} ${badge.text} ${badge.border}`}>
                {badge.label}
              </span>
            </div>

            {spell.summary && (
              <p className="text-xs font-sans text-stone-400 line-clamp-2">
                {spell.summary}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-800/60 text-[11px] text-stone-300 font-sans">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-950 border border-stone-800">
                <Clock className="w-3 h-3 text-amber-400/80" aria-hidden="true" />
                <span>{castingTime}</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-950 border border-stone-800">
                <Target className="w-3 h-3 text-amber-400/80" aria-hidden="true" />
                <span>{range}</span>
              </span>
              {conc && (
                <span className="px-1.5 py-0.5 rounded bg-blue-950/60 text-blue-300 border border-blue-500/30">
                  Conc.
                </span>
              )}
              {rit && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-500/30">
                  Ritual
                </span>
              )}
            </div>

            {classes.length > 0 && (
              <div className="flex flex-wrap gap-1 text-[10px] font-sans text-stone-400">
                {classes.slice(0, 4).map(c => (
                  <span key={c} className="bg-stone-950/60 px-1.5 py-0.5 rounded text-stone-300">
                    {c}
                  </span>
                ))}
                {classes.length > 4 && (
                  <span className="px-1 py-0.5 text-stone-400 font-mono tabular-nums">
                    +{classes.length - 4}
                  </span>
                )}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
};
