import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  archiveDb,
  getEntryById,
  getClassOptionPoolsForClass,
  getSubclassIndexForClass,
  getSubclassTerminology,
  getAllMonsters,
  getAllFamiliarsAndCompanions,
  getRecentEntryIds,
  clearRecentEntries
} from '../utils/archiveUtils';
import { ARCHIVAL_PLATES } from '../utils/archivalPlates';
import { usePinnedEntries } from '../utils/pinboardUtils';
import { useEncounterBuilder, evaluateEncounter } from '../utils/encounterUtils';
import {
  Compass,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Flame,
  Network,
  X,
  Search,
  Bookmark,
  Clock,
  PanelLeftClose
} from 'lucide-react';
import {
  GothicRaven,
  GothicBat,
  CrossedSwords,
  SpellTome,
  DragonShield,
  QuillScroll,
  LanternIcon,
  PantheonCrest,
  TaperedRule
} from './GothicIcons';

export type SidebarView =
  | 'reader'
  | 'builder'
  | 'graph'
  | 'items'
  | 'campaigns'
  | 'pantheons'
  | 'spells'
  | 'monsters'
  | 'companions';

interface SidebarProps {
  currentEntryId: string | null;
  currentView: SidebarView;
  onNavigateToEntry: (id: string) => void;
  onSetView: (view: SidebarView) => void;
  isOpen: boolean;
  onClose: () => void;
  onOpenChangelog?: () => void;
  onOpenSearch?: () => void;
  onOpenSessionPrep?: () => void;
  onOpenShortcuts?: () => void;
  isDesktopCollapsed?: boolean;
  onToggleDesktopCollapse?: () => void;
}

const SPELL_CIRCLES: ReadonlyArray<{ folder: string; roman: string; label: string; search: string }> = [
  { folder: 'cantrips', roman: '0', label: 'Cantrips', search: '0 cantrip cantrips' },
  { folder: '1st-level', roman: 'I', label: '1st', search: '1 1st first level' },
  { folder: '2nd-level', roman: 'II', label: '2nd', search: '2 2nd second level' },
  { folder: '3rd-level', roman: 'III', label: '3rd', search: '3 3rd third level' },
  { folder: '4th-level', roman: 'IV', label: '4th', search: '4 4th fourth level' },
  { folder: '5th-level', roman: 'V', label: '5th', search: '5 5th fifth level' },
  { folder: '6th-level', roman: 'VI', label: '6th', search: '6 6th sixth level' },
  { folder: '7th-level', roman: 'VII', label: '7th', search: '7 7th seventh level' },
  { folder: '8th-level', roman: 'VIII', label: '8th', search: '8 8th eighth level' },
  { folder: '9th-level', roman: 'IX', label: '9th', search: '9 9th ninth level' }
];

const CAMPAIGN_REALMS = [
  {
    id: 'campaigns/curse-of-strahd/index',
    prefix: 'campaigns/curse-of-strahd',
    pantheonId: 'campaigns/curse-of-strahd/pantheon/index',
    pantheonLabel: 'Faiths of Barovia',
    title: 'Curse of Strahd',
    tone: 'rose' as const
  },
  {
    id: 'campaigns/ra-golvek/index',
    prefix: 'campaigns/ra-golvek',
    pantheonId: 'campaigns/ra-golvek/pantheon/index',
    pantheonLabel: 'Deitric Realms',
    title: "Ra Gol'vek",
    tone: 'cyan' as const
  },
  {
    id: 'campaigns/vyrun/index',
    prefix: 'campaigns/vyrun',
    pantheonId: 'campaigns/vyrun/pantheon/index',
    pantheonLabel: 'Reawakened Old Gods',
    title: 'Vyrun',
    tone: 'amber' as const
  }
];

const GUIDE_LINKS: ReadonlyArray<{ id: string; route: string; label: string }> = [
  { id: 'getting-started', route: 'getting-started', label: 'Getting Started Guide' },
  { id: 'character-builder', route: 'guide/character-builder', label: 'How to Build a Character' },
  { id: 'discovery-features', route: 'discovery-features', label: 'Discovery & Cross-Linking' },
  { id: 'rules/combat', route: 'rules/combat', label: 'Combat Rules' },
  { id: 'rules/resting', route: 'rules/resting', label: 'Resting & Recovery' },
  { id: 'rules/attunement', route: 'rules/attunement', label: 'Magic Item Attunement' },
  { id: 'character-options/templates/index', route: 'character-options/templates/index', label: 'Character Templates' },
  { id: 'rules/licensing', route: 'rules/licensing', label: 'Open Game License & Attribution' }
];

export const Sidebar: React.FC<SidebarProps> = ({
  currentEntryId,
  currentView,
  onNavigateToEntry,
  onSetView,
  isOpen,
  onClose,
  onOpenChangelog,
  onOpenSearch,
  onOpenSessionPrep,
  onOpenShortcuts,
  isDesktopCollapsed = false,
  onToggleDesktopCollapse
}) => {
  const { pinnedEntries, unpin, movePin, clearPins } = usePinnedEntries();
  const encounter = useEncounterBuilder();

  const [tocQuery, setTocQuery] = useState('');
  const [recentIds, setRecentIds] = useState<string[]>(() => getRecentEntryIds());
  const [expandedClasses, setExpandedClasses] = useState<Record<string, boolean>>({});
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => ({
    pinned: pinnedEntries.length > 0,
    recent: false,
    campaigns: true,
    classes: true,
    spells: false,
    origins: false,
    featsStyles: false,
    guides: false
  }));

  const prevPinCountRef = useRef<number>(pinnedEntries.length);

  // Auto-open Session Prep the first time a pin is added; collapse quietly when cleared
  useEffect(() => {
    const prev = prevPinCountRef.current;
    prevPinCountRef.current = pinnedEntries.length;
    if (prev === 0 && pinnedEntries.length > 0) {
      setOpenSections(s => ({ ...s, pinned: true }));
    } else if (prev > 0 && pinnedEntries.length === 0) {
      setOpenSections(s => ({ ...s, pinned: false }));
    }
  }, [pinnedEntries.length]);

  // Refresh Recent Folios whenever the active entry changes
  useEffect(() => {
    setRecentIds(getRecentEntryIds());
  }, [currentEntryId, currentView]);

  const toggleSection = (section: string) => {
    setOpenSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const toggleClassBranch = (classId: string) => {
    setExpandedClasses(prev => ({ ...prev, [classId]: !prev[classId] }));
  };

  // Precomputed archive collections
  const spells = useMemo(
    () => archiveDb.entries.filter(e => e.category === 'spells' && !e.id.endsWith('/index')),
    []
  );
  const spellCountsByFolder = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of spells) {
      const key = s.subcategory || '';
      map[key] = (map[key] || 0) + 1;
    }
    return map;
  }, [spells]);

  const rules = useMemo(
    () => archiveDb.entries.filter(e => e.category === 'rules' && !e.id.endsWith('/index')),
    []
  );
  const monsters = useMemo(() => getAllMonsters(), []);
  const companions = useMemo(() => getAllFamiliarsAndCompanions(), []);
  const companionIds = useMemo(() => new Set(companions.map(c => c.id)), [companions]);
  const deities = useMemo(
    () => archiveDb.entries.filter(e => e.category === 'pantheons' && !e.id.endsWith('/index')),
    []
  );
  const races = useMemo(
    () => archiveDb.entries.filter(e => e.category === 'races' && !e.id.endsWith('/index')),
    []
  );
  const backgrounds = useMemo(
    () => archiveDb.entries.filter(e => e.category === 'backgrounds' && !e.id.endsWith('/index')),
    []
  );
  const feats = useMemo(
    () => archiveDb.entries.filter(e => e.category === 'feats' && !e.id.endsWith('/index')),
    []
  );
  const fightingStyles = useMemo(
    () => archiveDb.entries.filter(e => e.category === 'fighting-styles' && !e.id.endsWith('/index')),
    []
  );

  const classBranches = useMemo(() => {
    const classes = archiveDb.entries.filter(e => e.category === 'classes' && !e.id.endsWith('/index'));
    return classes.map(cls => ({
      entry: cls,
      subclassIdx: getSubclassIndexForClass(cls.title),
      pools: getClassOptionPoolsForClass(cls.title),
      term: getSubclassTerminology(cls.title)
    }));
  }, []);

  const currentEntry = useMemo(
    () => (currentEntryId ? getEntryById(currentEntryId) : undefined),
    [currentEntryId]
  );

  const activeClassId = useMemo(() => {
    if (currentView !== 'reader' || !currentEntryId) return null;
    for (const branch of classBranches) {
      if (branch.entry.id === currentEntryId) return branch.entry.id;
      if (branch.subclassIdx?.id === currentEntryId) return branch.entry.id;
      if (branch.pools.some(p => p.id === currentEntryId)) return branch.entry.id;
      if (
        currentEntry?.parentClass &&
        currentEntry.parentClass.toLowerCase() === branch.entry.title.toLowerCase()
      ) {
        return branch.entry.id;
      }
    }
    return null;
  }, [currentView, currentEntryId, currentEntry, classBranches]);

  // Auto-open the chapter & class branch matching the current route
  useEffect(() => {
    if (currentView !== 'reader' || !currentEntryId) return;
    if (currentEntryId.startsWith('campaigns/')) {
      setOpenSections(s => (s.campaigns ? s : { ...s, campaigns: true }));
    } else if (activeClassId) {
      setOpenSections(s => (s.classes ? s : { ...s, classes: true }));
      setExpandedClasses(prev => (prev[activeClassId] ? prev : { ...prev, [activeClassId]: true }));
    } else if (currentEntryId.startsWith('spells/')) {
      setOpenSections(s => (s.spells ? s : { ...s, spells: true }));
    } else if (
      currentEntry?.category === 'races' ||
      currentEntry?.category === 'backgrounds' ||
      currentEntryId.startsWith('races/') ||
      currentEntryId.startsWith('backgrounds/')
    ) {
      setOpenSections(s => (s.origins ? s : { ...s, origins: true }));
    } else if (
      currentEntry?.category === 'feats' ||
      currentEntry?.category === 'fighting-styles' ||
      currentEntryId.includes('/feats/') ||
      currentEntryId.includes('fighting-styles')
    ) {
      setOpenSections(s => (s.featsStyles ? s : { ...s, featsStyles: true }));
    } else if (GUIDE_LINKS.some(g => g.id === currentEntryId) || currentEntryId.startsWith('character-options/templates/')) {
      setOpenSections(s => (s.guides ? s : { ...s, guides: true }));
    }
  }, [currentView, currentEntryId, currentEntry, activeClassId]);

  const recentEntries = useMemo(() => {
    return recentIds
      .map(id => getEntryById(id))
      .filter((e): e is NonNullable<ReturnType<typeof getEntryById>> => Boolean(e && e.id !== 'index'))
      .slice(0, 6);
  }, [recentIds]);

  const encounterSummary = useMemo(() => {
    if (encounter.items.length === 0) return null;
    const roster = encounter.items
      .map(item => {
        const entry = getEntryById(item.id);
        return entry ? { entry, count: item.count } : null;
      })
      .filter((x): x is { entry: NonNullable<ReturnType<typeof getEntryById>>; count: number } => Boolean(x));
    if (roster.length === 0) return null;
    return evaluateEncounter(roster, encounter.partySize, encounter.partyLevel);
  }, [encounter.items, encounter.partySize, encounter.partyLevel]);

  // Inline Table of Contents quick-filter
  const normalizedQuery = tocQuery.trim().toLowerCase();
  const isFiltering = normalizedQuery.length > 0;

  const filteredRealms = useMemo(() => {
    if (!isFiltering) return CAMPAIGN_REALMS;
    return CAMPAIGN_REALMS.filter(
      r =>
        r.title.toLowerCase().includes(normalizedQuery) ||
        r.pantheonLabel.toLowerCase().includes(normalizedQuery)
    );
  }, [isFiltering, normalizedQuery]);

  const filteredClassBranches = useMemo(() => {
    if (!isFiltering) return classBranches;
    return classBranches.filter(b => {
      if (b.entry.title.toLowerCase().includes(normalizedQuery)) return true;
      if (b.term.plural.toLowerCase().includes(normalizedQuery)) return true;
      if (b.pools.some(p => p.title.toLowerCase().includes(normalizedQuery))) return true;
      return false;
    });
  }, [isFiltering, normalizedQuery, classBranches]);

  const filteredCircles = useMemo(() => {
    if (!isFiltering) return SPELL_CIRCLES;
    return SPELL_CIRCLES.filter(
      c =>
        c.label.toLowerCase().includes(normalizedQuery) ||
        c.search.includes(normalizedQuery)
    );
  }, [isFiltering, normalizedQuery]);

  const filteredRaces = useMemo(() => {
    if (!isFiltering) return races;
    return races.filter(r => r.title.toLowerCase().includes(normalizedQuery));
  }, [isFiltering, normalizedQuery, races]);

  const filteredBackgrounds = useMemo(() => {
    if (!isFiltering) return backgrounds;
    return backgrounds.filter(b => b.title.toLowerCase().includes(normalizedQuery));
  }, [isFiltering, normalizedQuery, backgrounds]);

  const filteredFeats = useMemo(() => {
    if (!isFiltering) return feats;
    return feats.filter(f => f.title.toLowerCase().includes(normalizedQuery));
  }, [isFiltering, normalizedQuery, feats]);

  const filteredStyles = useMemo(() => {
    if (!isFiltering) return fightingStyles;
    return fightingStyles.filter(fs => fs.title.toLowerCase().includes(normalizedQuery));
  }, [isFiltering, normalizedQuery, fightingStyles]);

  const filteredGuides = useMemo(() => {
    if (!isFiltering) return GUIDE_LINKS;
    return GUIDE_LINKS.filter(g => g.label.toLowerCase().includes(normalizedQuery));
  }, [isFiltering, normalizedQuery]);

  const totalFilterHits =
    filteredRealms.length +
    filteredClassBranches.length +
    filteredCircles.length +
    filteredRaces.length +
    filteredBackgrounds.length +
    filteredFeats.length +
    filteredStyles.length +
    filteredGuides.length;

  // Primary view active states
  const isHomeActive = currentView === 'reader' && (currentEntryId === 'index' || !currentEntryId);
  const isBuilderActive = currentView === 'builder';
  const isGraphActive = currentView === 'graph';
  const isSpellsActive = currentView === 'spells';
  const isRulesActive = currentView === 'reader' && Boolean(currentEntryId?.startsWith('rules/')) && currentEntryId !== 'rules/licensing';
  const isMonstersActive =
    currentView === 'monsters' ||
    (currentView === 'reader' && Boolean(currentEntryId?.startsWith('monsters/')) && !companionIds.has(currentEntryId || ''));
  const isCompanionsActive =
    currentView === 'companions' ||
    (currentView === 'reader' && Boolean(currentEntryId && companionIds.has(currentEntryId)));
  const isItemsActive = currentView === 'items';
  const isCampaignsActive = currentView === 'campaigns';
  const isPantheonsActive =
    currentView === 'pantheons' ||
    (currentView === 'reader' && Boolean(currentEntryId?.includes('/pantheon/')));

  const primaryItemClass = (active: boolean) =>
    `w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xs text-[12.5px] transition-colors cursor-pointer group ${
      active
        ? 'bg-stone-900/95 text-amber-100 font-medium ring-1 ring-inset ring-amber-500/30'
        : 'text-stone-300 hover:bg-stone-900/60 hover:text-stone-100 font-normal'
    }`;

  const primaryIconClass = (active: boolean) =>
    `w-3.5 h-3.5 shrink-0 transition-colors ${
      active ? 'text-amber-300' : 'text-stone-400 group-hover:text-amber-300/80'
    }`;

  const handleGo = (id: string) => {
    onNavigateToEntry(id);
    onClose();
  };

  const handleView = (v: SidebarView) => {
    onSetView(v);
    onClose();
  };

  const renderChapterHeader = (
    num: string,
    title: string,
    isOpenSection: boolean,
    onToggle: () => void,
    count?: number,
    isActiveGroup?: boolean
  ) => (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={isOpenSection}
      className="w-full flex items-center justify-between gap-2 py-1.5 px-1 rounded-xs text-left group cursor-pointer hover:bg-stone-900/45 transition-colors"
    >
      <span className="flex items-baseline gap-2 min-w-0">
        <span
          className={`font-mono tabular-nums text-[9.5px] shrink-0 select-none ${
            isActiveGroup ? 'text-amber-400' : 'text-stone-500 group-hover:text-stone-400'
          }`}
        >
          {num}
        </span>
        <span
          className={`text-[12px] font-sans tracking-normal truncate ${
            isActiveGroup
              ? 'text-amber-100 font-medium'
              : 'text-stone-200 group-hover:text-stone-100 font-medium'
          }`}
        >
          {title}
        </span>
      </span>
      <span className="flex items-center gap-1.5 shrink-0">
        {typeof count === 'number' && (
          <span className="font-mono tabular-nums text-[10px] text-stone-500">
            {count}
          </span>
        )}
        {isOpenSection ? (
          <ChevronDown className="w-3 h-3 text-stone-500 group-hover:text-stone-300" />
        ) : (
          <ChevronRight className="w-3 h-3 text-stone-500 group-hover:text-stone-300" />
        )}
      </span>
    </button>
  );

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-stone-950/75 backdrop-blur-sm z-30 md:hidden print:hidden"
        />
      )}

      <aside
        aria-label="Codex navigation"
        className={`fixed top-0 bottom-0 left-0 z-40 w-72 bg-[#0e0c0a] border-r border-stone-800/80 flex flex-col transition-transform duration-200 ease-out print:hidden ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } ${isDesktopCollapsed ? 'md:-translate-x-full' : 'md:translate-x-0'}`}
      >
        {/* Brand Colophon Header with faint chiaroscuro plate vignette */}
        <div className="relative overflow-hidden px-4 py-3.5 border-b border-stone-800/80 bg-[#0b0908] shrink-0">
          <img
            src={ARCHIVAL_PLATES.heroCodex.src}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-[0.17] pointer-events-none select-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0e0c0a]/95 via-[#0e0c0a]/82 to-[#0e0c0a]/45 pointer-events-none"
          />
          <div className="relative flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleGo('index')}
              className="flex items-center gap-3 text-left group cursor-pointer min-w-0"
            >
              <div className="w-7 h-7 rounded-xs border border-amber-500/45 bg-[#0e0c0a]/80 flex items-center justify-center text-amber-300 shrink-0 group-hover:border-amber-400/80 transition-colors">
                <CrossedSwords className="w-3.5 h-3.5" />
              </div>
              <div className="leading-tight min-w-0">
                <div className="font-fantasy font-medium text-stone-100 text-[14.5px] tracking-wide group-hover:text-amber-200 transition-colors truncate">
                  Campaign Archive
                </div>
                <div className="text-[11px] font-serif italic text-stone-400 truncate">
                  Fifth Edition Codex
                </div>
              </div>
            </button>

            <div className="flex items-center shrink-0">
              {onToggleDesktopCollapse && (
                <button
                  type="button"
                  onClick={onToggleDesktopCollapse}
                  aria-label="Collapse index rail"
                  title="Collapse index rail"
                  className="hidden md:inline-flex p-1.5 text-stone-400 hover:text-amber-200 rounded-xs hover:bg-stone-900/80 transition-colors cursor-pointer"
                >
                  <PanelLeftClose className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close navigation"
                className="p-1.5 text-stone-400 hover:text-stone-100 rounded-xs hover:bg-stone-800/80 md:hidden cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Global Search Bar (pinned) */}
        {onOpenSearch && (
          <div className="px-3 py-2.5 border-b border-stone-800/75 bg-[#0d0b09] shrink-0">
            <button
              type="button"
              onClick={() => {
                onOpenSearch();
                onClose();
              }}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xs text-xs font-sans bg-[#14110e] border border-stone-800/90 hover:border-amber-500/45 text-stone-300 hover:text-stone-100 transition-colors group cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-stone-400 group-hover:text-amber-300 transition-colors" />
                <span>Search codex…</span>
              </span>
              <kbd className="px-1.5 py-0.5 rounded-xs bg-stone-950 border border-stone-800 text-[10px] font-mono text-stone-400 group-hover:text-amber-300">
                Ctrl+K
              </kbd>
            </button>
          </div>
        )}

        {/* Unified Scrollable Column: Primary Views + Utility Drawers + Table of Contents */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4 font-sans">
          {/* Primary Views Rail — 3 calm thematic bands */}
          <nav aria-label="Primary sections" className="space-y-3">
            {/* Band I: Atlas */}
            <div className="space-y-0.5">
              <div className="px-2.5 pb-0.5 font-serif italic text-[11px] text-stone-500">
                Atlas
              </div>
              <button
                type="button"
                onClick={() => handleGo('index')}
                className={primaryItemClass(isHomeActive)}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Compass className={primaryIconClass(isHomeActive)} />
                  <span className="truncate">Home</span>
                </span>
                {isHomeActive && <span aria-hidden="true" className="text-[8px] text-amber-400">◆</span>}
              </button>
              <button
                type="button"
                onClick={() => handleView('campaigns')}
                className={primaryItemClass(isCampaignsActive)}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <GothicRaven className={primaryIconClass(isCampaignsActive)} />
                  <span className="truncate">Campaigns</span>
                </span>
                {isCampaignsActive && <span aria-hidden="true" className="text-[8px] text-amber-400">◆</span>}
              </button>
              <button
                type="button"
                onClick={() => handleView('graph')}
                className={primaryItemClass(isGraphActive)}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Network className={primaryIconClass(isGraphActive)} />
                  <span className="truncate">Knowledge Graph</span>
                </span>
                {isGraphActive && <span aria-hidden="true" className="text-[8px] text-amber-400">◆</span>}
              </button>
            </div>

            {/* Band II: Compendia */}
            <div className="space-y-0.5">
              <div className="px-2.5 pb-0.5 font-serif italic text-[11px] text-stone-500">
                Compendia
              </div>
              <button
                type="button"
                onClick={() => handleView('spells')}
                className={primaryItemClass(isSpellsActive)}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <SpellTome className={primaryIconClass(isSpellsActive)} />
                  <span className="truncate">Grimoire</span>
                </span>
                <span className={`font-mono tabular-nums text-[10.5px] shrink-0 ${isSpellsActive ? 'text-amber-300' : 'text-stone-500'}`}>
                  {spells.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleGo('monsters/index')}
                className={primaryItemClass(isMonstersActive)}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <GothicBat className={primaryIconClass(isMonstersActive)} />
                  <span className="truncate">Bestiary</span>
                </span>
                <span className={`font-mono tabular-nums text-[10.5px] shrink-0 ${isMonstersActive ? 'text-amber-300' : 'text-stone-500'}`}>
                  {monsters.length}
                </span>
              </button>

              {encounterSummary && (
                <button
                  type="button"
                  onClick={() => handleGo('monsters?workbench=1')}
                  className="w-full flex items-center justify-between gap-2 pl-7 pr-2.5 py-1 rounded-xs border border-stone-800/80 bg-[#13100d] hover:border-amber-500/45 text-[11px] text-stone-300 hover:text-amber-200 transition-colors cursor-pointer"
                  title="Jump directly to the staged Encounter Workbench"
                >
                  <span className="truncate font-serif italic">Encounter staged</span>
                  <span className="font-mono tabular-nums text-[10px] text-amber-300 whitespace-nowrap shrink-0">
                    {encounterSummary.totalMonsters} · {encounterSummary.difficulty}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleGo('companions')}
                className={primaryItemClass(isCompanionsActive)}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <LanternIcon className={primaryIconClass(isCompanionsActive)} />
                  <span className="truncate">Companions</span>
                </span>
                <span className={`font-mono tabular-nums text-[10.5px] shrink-0 ${isCompanionsActive ? 'text-amber-300' : 'text-stone-500'}`}>
                  {companions.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleView('items')}
                className={primaryItemClass(isItemsActive)}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <DragonShield className={primaryIconClass(isItemsActive)} />
                  <span className="truncate">Armory &amp; Relics</span>
                </span>
                <span className={`font-mono tabular-nums text-[10.5px] shrink-0 ${isItemsActive ? 'text-amber-300' : 'text-stone-500'}`}>
                  {archiveDb.stats.items}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleView('pantheons')}
                className={primaryItemClass(isPantheonsActive)}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <PantheonCrest className={primaryIconClass(isPantheonsActive)} />
                  <span className="truncate">Pantheons</span>
                </span>
                <span className={`font-mono tabular-nums text-[10.5px] shrink-0 ${isPantheonsActive ? 'text-amber-300' : 'text-stone-500'}`}>
                  {deities.length}
                </span>
              </button>
            </div>

            {/* Band III: Atelier */}
            <div className="space-y-0.5">
              <div className="px-2.5 pb-0.5 font-serif italic text-[11px] text-stone-500">
                Atelier
              </div>
              <button
                type="button"
                onClick={() => handleView('builder')}
                className={primaryItemClass(isBuilderActive)}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <CrossedSwords className={primaryIconClass(isBuilderActive)} />
                  <span className="truncate">Character Builder</span>
                </span>
                {isBuilderActive && <span aria-hidden="true" className="text-[8px] text-amber-400">◆</span>}
              </button>
              <button
                type="button"
                onClick={() => handleGo('rules/index')}
                className={primaryItemClass(isRulesActive)}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <QuillScroll className={primaryIconClass(isRulesActive)} />
                  <span className="truncate">Rules Codex</span>
                </span>
                <span className={`font-mono tabular-nums text-[10.5px] shrink-0 ${isRulesActive ? 'text-amber-300' : 'text-stone-500'}`}>
                  {rules.length}
                </span>
              </button>
            </div>
          </nav>

          <TaperedRule variant="stone" />

          {/* Quiet Desk Drawers: Session Prep & Recent Folios */}
          <div className="space-y-1.5 text-xs">
            {/* Session Prep Pinboard */}
            <div>
              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => toggleSection('pinned')}
                  aria-expanded={openSections.pinned}
                  className="flex-1 flex items-center justify-between gap-2 py-1 px-1.5 rounded-xs text-stone-300 hover:text-amber-200 hover:bg-stone-900/45 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Bookmark
                      className={`w-3 h-3 shrink-0 ${
                        pinnedEntries.length > 0 ? 'text-amber-400 fill-amber-400/75' : 'text-stone-500'
                      }`}
                    />
                    <span className="text-[11.5px] font-medium truncate">Session Prep</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono tabular-nums text-[10px] text-stone-500">
                      {pinnedEntries.length}
                    </span>
                    {openSections.pinned ? (
                      <ChevronDown className="w-3 h-3 text-stone-500" />
                    ) : (
                      <ChevronRight className="w-3 h-3 text-stone-500" />
                    )}
                  </span>
                </button>
                {onOpenSessionPrep && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenSessionPrep();
                      onClose();
                    }}
                    title="Open Session Prep Desk workspace (Shift+S)"
                    className="px-1.5 py-0.5 text-[10px] text-amber-300/80 hover:text-amber-200 transition-colors cursor-pointer"
                  >
                    Desk
                  </button>
                )}
                {pinnedEntries.length > 0 && openSections.pinned && (
                  <button
                    type="button"
                    onClick={clearPins}
                    className="px-1.5 py-0.5 text-[10px] text-stone-500 hover:text-rose-300 transition-colors cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {openSections.pinned && (
                <div className="ml-2.5 pl-2.5 mt-1 space-y-0.5 border-l border-stone-800/75">
                  {pinnedEntries.length === 0 ? (
                    <p className="py-1 text-[11px] font-serif italic text-stone-500 leading-snug">
                      Pin any folio while reading to keep it ready at the table.
                    </p>
                  ) : (
                    pinnedEntries.map((pe, idx) => {
                      const isActive = currentView === 'reader' && currentEntryId === pe.id;
                      return (
                        <div
                          key={pe.id}
                          className={`group flex items-center justify-between gap-1 rounded-xs px-2 py-1 transition-colors ${
                            isActive
                              ? 'bg-stone-900/95 text-amber-100 font-medium ring-1 ring-inset ring-amber-500/25'
                              : 'text-stone-300 hover:bg-stone-900/60 hover:text-stone-100'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleGo(pe.id)}
                            className="flex-1 text-left min-w-0 cursor-pointer"
                          >
                            <div className="truncate text-[11.5px] leading-tight">{pe.title}</div>
                            <div className="text-[10px] font-serif italic text-stone-500 capitalize truncate">
                              {pe.category.replace(/-/g, ' ')}
                            </div>
                          </button>
                          <div className="flex items-center shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            {pinnedEntries.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => movePin(pe.id, 'up')}
                                  disabled={idx === 0}
                                  aria-label={`Move ${pe.title} up`}
                                  className="p-0.5 text-stone-500 hover:text-amber-300 disabled:opacity-25 cursor-pointer"
                                >
                                  <ChevronUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => movePin(pe.id, 'down')}
                                  disabled={idx === pinnedEntries.length - 1}
                                  aria-label={`Move ${pe.title} down`}
                                  className="p-0.5 text-stone-500 hover:text-amber-300 disabled:opacity-25 cursor-pointer"
                                >
                                  <ChevronDown className="w-3 h-3" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => unpin(pe.id)}
                              aria-label={`Unpin ${pe.title}`}
                              className="p-0.5 text-stone-500 hover:text-rose-300 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Recent Folios (appears once the reader has visited entries) */}
            {recentEntries.length > 0 && (
              <div>
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => toggleSection('recent')}
                    aria-expanded={openSections.recent}
                    className="flex-1 flex items-center justify-between gap-2 py-1 px-1.5 rounded-xs text-stone-300 hover:text-amber-200 hover:bg-stone-900/45 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Clock className="w-3 h-3 shrink-0 text-stone-500" />
                      <span className="text-[11.5px] font-medium truncate">Recent Folios</span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      <span className="font-mono tabular-nums text-[10px] text-stone-500">
                        {recentEntries.length}
                      </span>
                      {openSections.recent ? (
                        <ChevronDown className="w-3 h-3 text-stone-500" />
                      ) : (
                        <ChevronRight className="w-3 h-3 text-stone-500" />
                      )}
                    </span>
                  </button>
                  {openSections.recent && (
                    <button
                      type="button"
                      onClick={() => {
                        clearRecentEntries();
                        setRecentIds([]);
                        setOpenSections(s => ({ ...s, recent: false }));
                      }}
                      className="px-1.5 py-0.5 text-[10px] text-stone-500 hover:text-rose-300 transition-colors cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {openSections.recent && (
                  <div className="ml-2.5 pl-2.5 mt-1 space-y-0.5 border-l border-stone-800/75">
                    {recentEntries.map(re => {
                      const isActive = currentView === 'reader' && currentEntryId === re.id;
                      return (
                        <button
                          key={re.id}
                          type="button"
                          onClick={() => handleGo(re.id)}
                          className={`w-full text-left rounded-xs px-2 py-1 transition-colors flex items-baseline justify-between gap-2 cursor-pointer ${
                            isActive
                              ? 'bg-stone-900/95 text-amber-100 font-medium'
                              : 'text-stone-400 hover:bg-stone-900/60 hover:text-stone-100'
                          }`}
                        >
                          <span className="truncate text-[11.5px]">{re.title}</span>
                          <span className="text-[9.5px] font-serif italic text-stone-500 capitalize shrink-0">
                            {re.category.replace(/-/g, ' ')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <TaperedRule variant="stone" />

          {/* Numbered Table of Contents Tree */}
          <div className="space-y-2.5 text-xs">
            <div className="space-y-1.5">
              <div className="px-1 flex items-baseline justify-between gap-2">
                <h2 className="font-serif italic text-[14.5px] text-stone-200 leading-none">
                  Table of Contents
                </h2>
                <span className="font-mono tabular-nums text-[9.5px] text-stone-500">
                  {isFiltering ? `${totalFilterHits} shown` : 'VI chapters'}
                </span>
              </div>

              <div className="relative">
                <input
                  type="text"
                  value={tocQuery}
                  onChange={e => setTocQuery(e.target.value)}
                  placeholder="Filter chapters, classes, feats…"
                  aria-label="Filter table of contents"
                  className="w-full pl-2.5 pr-6 py-1 rounded-xs bg-[#13100d] border border-stone-800/80 focus:border-amber-500/50 focus:outline-none text-[11px] text-stone-200 placeholder:text-stone-500 transition-colors"
                />
                {isFiltering && (
                  <button
                    type="button"
                    onClick={() => setTocQuery('')}
                    aria-label="Clear index filter"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-stone-500 hover:text-stone-200 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {isFiltering && totalFilterHits === 0 && (
              <div className="px-2.5 py-3 rounded-xs border border-stone-800/75 bg-[#120f0c] text-center space-y-2">
                <p className="font-serif italic text-[11.5px] text-stone-400">
                  No index headings match &ldquo;{tocQuery.trim()}&rdquo;.
                </p>
                {onOpenSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenSearch();
                      onClose();
                    }}
                    className="text-[11px] text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
                  >
                    Search full codex
                  </button>
                )}
              </div>
            )}

            {/* 01 · Campaign Realms */}
            {(!isFiltering || filteredRealms.length > 0) && (
              <div>
                {renderChapterHeader(
                  '01',
                  'Campaign Realms',
                  isFiltering || openSections.campaigns,
                  () => toggleSection('campaigns'),
                  filteredRealms.length,
                  currentView === 'reader' && Boolean(currentEntryId?.startsWith('campaigns/'))
                )}
                {(isFiltering || openSections.campaigns) && (
                  <div className="ml-2.5 pl-2.5 mt-0.5 space-y-0.5 border-l border-stone-800/75">
                    {filteredRealms.map(realm => {
                      const isRealmActive =
                        currentView === 'reader' && currentEntryId === realm.id;
                      const isPantheonActive =
                        currentView === 'reader' && currentEntryId === realm.pantheonId;
                      const realmTone = {
                        rose: {
                          icon: <GothicRaven className="w-3.5 h-3.5 text-rose-400 shrink-0" />,
                          active: 'text-rose-100 bg-rose-950/50 font-medium ring-1 ring-inset ring-rose-700/45'
                        },
                        cyan: {
                          icon: <LanternIcon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />,
                          active: 'text-cyan-100 bg-cyan-950/45 font-medium ring-1 ring-inset ring-cyan-700/40'
                        },
                        amber: {
                          icon: <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />,
                          active: 'text-amber-100 bg-amber-950/45 font-medium ring-1 ring-inset ring-amber-600/40'
                        }
                      }[realm.tone];

                      return (
                        <div key={realm.id} className="space-y-0.5">
                          <button
                            type="button"
                            onClick={() => handleGo(realm.id)}
                            className={`w-full text-left px-2 py-1 rounded-xs transition-colors truncate flex items-center gap-2 text-[11.5px] cursor-pointer ${
                              isRealmActive
                                ? realmTone.active
                                : 'text-stone-300 hover:text-stone-100 hover:bg-stone-900/60'
                            }`}
                          >
                            {realmTone.icon}
                            <span className="truncate">{realm.title}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleGo(realm.pantheonId)}
                            className={`w-full text-left pl-6 pr-2 py-0.5 rounded-xs transition-colors truncate text-[11px] font-serif italic flex items-center gap-1.5 cursor-pointer ${
                              isPantheonActive
                                ? 'text-amber-200 bg-amber-500/10'
                                : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900/50'
                            }`}
                          >
                            <PantheonCrest className="w-2.5 h-2.5 text-stone-500 shrink-0" />
                            <span className="truncate">{realm.pantheonLabel}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 02 · Classes (compact 1-row with per-class disclosure chevron) */}
            {(!isFiltering || filteredClassBranches.length > 0) && (
              <div>
                {renderChapterHeader(
                  '02',
                  'Classes',
                  isFiltering || openSections.classes,
                  () => toggleSection('classes'),
                  filteredClassBranches.length,
                  Boolean(activeClassId)
                )}
                {(isFiltering || openSections.classes) && (
                  <div className="ml-2.5 pl-2.5 mt-0.5 space-y-0.5 border-l border-stone-800/75">
                    {filteredClassBranches.map(({ entry: cls, subclassIdx, pools, term }) => {
                      const hasChildren = Boolean(subclassIdx) || pools.length > 0;
                      const isClsActive = currentView === 'reader' && currentEntryId === cls.id;
                      const isBranchActive = activeClassId === cls.id;
                      const isSubMatch =
                        isFiltering &&
                        (term.plural.toLowerCase().includes(normalizedQuery) ||
                          pools.some(p => p.title.toLowerCase().includes(normalizedQuery)));
                      const isBranchOpen = Boolean(
                        hasChildren && (expandedClasses[cls.id] || isSubMatch)
                      );

                      return (
                        <div key={cls.id}>
                          <div
                            className={`flex items-center gap-0.5 rounded-xs transition-colors ${
                              isClsActive
                                ? 'bg-stone-900/95 text-amber-100 ring-1 ring-inset ring-amber-500/30'
                                : isBranchActive
                                  ? 'text-stone-100 hover:bg-stone-900/60'
                                  : 'text-stone-300 hover:bg-stone-900/60 hover:text-stone-100'
                            }`}
                          >
                            {hasChildren ? (
                              <button
                                type="button"
                                onClick={() => toggleClassBranch(cls.id)}
                                aria-expanded={isBranchOpen}
                                aria-label={`${isBranchOpen ? 'Collapse' : 'Expand'} ${cls.title} branches`}
                                className="p-1 text-stone-500 hover:text-amber-300 shrink-0 cursor-pointer"
                              >
                                {isBranchOpen ? (
                                  <ChevronDown className="w-2.5 h-2.5" />
                                ) : (
                                  <ChevronRight className="w-2.5 h-2.5" />
                                )}
                              </button>
                            ) : (
                              <span aria-hidden="true" className="w-4.5 shrink-0" />
                            )}
                            <button
                              type="button"
                              onClick={() => handleGo(cls.id)}
                              className="flex-1 min-w-0 py-1 pr-2 text-left flex items-baseline justify-between gap-2 text-[11.5px] cursor-pointer"
                            >
                              <span className={`truncate ${isClsActive || isBranchActive ? 'font-medium' : ''}`}>
                                {cls.title}
                              </span>
                              {cls.hit_die && (
                                <span
                                  className={`font-mono tabular-nums text-[9.5px] shrink-0 ${
                                    isClsActive ? 'text-amber-300' : 'text-stone-500'
                                  }`}
                                >
                                  {cls.hit_die}
                                </span>
                              )}
                            </button>
                          </div>

                          {isBranchOpen && (
                            <div className="ml-4 pl-2.5 my-0.5 border-l border-stone-800/70 space-y-0.5">
                              {subclassIdx && (
                                <button
                                  type="button"
                                  onClick={() => handleGo(subclassIdx.id)}
                                  className={`w-full text-left px-2 py-0.5 rounded-xs transition-colors truncate text-[11px] font-serif italic cursor-pointer ${
                                    currentView === 'reader' && currentEntryId === subclassIdx.id
                                      ? 'text-amber-200 bg-amber-500/10'
                                      : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900/50'
                                  }`}
                                >
                                  {term.plural}
                                </button>
                              )}
                              {pools.map(pool => (
                                <button
                                  key={pool.id}
                                  type="button"
                                  onClick={() => handleGo(pool.id)}
                                  className={`w-full text-left px-2 py-0.5 rounded-xs transition-colors truncate text-[11px] cursor-pointer ${
                                    currentView === 'reader' && currentEntryId === pool.id
                                      ? 'text-amber-200 bg-amber-500/10 font-medium'
                                      : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900/50'
                                  }`}
                                >
                                  {pool.title}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 03 · Spell Circles (2-column Roman-numeral thumb-index) */}
            {(!isFiltering || filteredCircles.length > 0) && (
              <div>
                {renderChapterHeader(
                  '03',
                  'Spell Circles',
                  isFiltering || openSections.spells,
                  () => toggleSection('spells'),
                  spells.length,
                  currentView === 'reader' && Boolean(currentEntryId?.startsWith('spells/'))
                )}
                {(isFiltering || openSections.spells) && (
                  <div className="mt-1 ml-2.5 grid grid-cols-2 gap-px bg-stone-800/70 border border-stone-800/80 rounded-xs overflow-hidden">
                    {filteredCircles.map(circle => {
                      const targetId = `spells/${circle.folder}/index`;
                      const isCircleActive =
                        currentView === 'reader' &&
                        (currentEntryId === targetId ||
                          (currentEntry?.category === 'spells' &&
                            currentEntry.subcategory === circle.folder));
                      const count = spellCountsByFolder[circle.folder] || 0;
                      return (
                        <button
                          key={circle.folder}
                          type="button"
                          onClick={() => handleGo(targetId)}
                          className={`px-2 py-1.5 text-left transition-colors flex items-baseline justify-between gap-1 cursor-pointer ${
                            isCircleActive
                              ? 'bg-[#1a1510] text-amber-100 font-medium'
                              : 'bg-[#100d0b] text-stone-300 hover:bg-[#171310] hover:text-stone-100'
                          }`}
                        >
                          <span className="flex items-baseline gap-1.5 min-w-0">
                            <span
                              className={`font-fantasy text-[10px] w-4 shrink-0 ${
                                isCircleActive ? 'text-amber-300' : 'text-violet-300/75'
                              }`}
                            >
                              {circle.roman}
                            </span>
                            <span className="text-[11px] truncate">{circle.label}</span>
                          </span>
                          <span
                            className={`font-mono tabular-nums text-[9.5px] shrink-0 ${
                              isCircleActive ? 'text-amber-300' : 'text-stone-500'
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 04 · Lineages & Origins (Races + Backgrounds grouped cleanly) */}
            {(!isFiltering || filteredRaces.length > 0 || filteredBackgrounds.length > 0) && (
              <div>
                {renderChapterHeader(
                  '04',
                  'Lineages & Origins',
                  isFiltering || openSections.origins,
                  () => toggleSection('origins'),
                  filteredRaces.length + filteredBackgrounds.length,
                  currentView === 'reader' &&
                    (currentEntry?.category === 'races' || currentEntry?.category === 'backgrounds')
                )}
                {(isFiltering || openSections.origins) && (
                  <div className="ml-2.5 pl-2.5 mt-1 space-y-2 border-l border-stone-800/75">
                    {filteredRaces.length > 0 && (
                      <div className="space-y-0.5">
                        <div className="px-2 flex items-baseline justify-between text-[10.5px] font-serif italic text-stone-500">
                          <span>Races &amp; Ancestries</span>
                          <span className="font-mono tabular-nums text-[9.5px] not-italic">
                            {filteredRaces.length}
                          </span>
                        </div>
                        <div className={isFiltering ? 'space-y-0.5' : 'space-y-0.5 max-h-48 overflow-y-auto pr-0.5'}>
                          {filteredRaces.map(r => {
                            const isActive = currentView === 'reader' && currentEntryId === r.id;
                            return (
                              <button
                                key={r.id}
                                type="button"
                                onClick={() => handleGo(r.id)}
                                className={`w-full text-left px-2 py-1 rounded-xs text-[11.5px] transition-colors truncate cursor-pointer ${
                                  isActive
                                    ? 'bg-stone-900/95 text-amber-100 font-medium ring-1 ring-inset ring-amber-500/25'
                                    : 'text-stone-400 hover:text-stone-100 hover:bg-stone-900/60'
                                }`}
                              >
                                {r.title}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {filteredBackgrounds.length > 0 && (
                      <div className="space-y-0.5">
                        <div className="px-2 flex items-baseline justify-between text-[10.5px] font-serif italic text-stone-500">
                          <span>Backgrounds</span>
                          <span className="font-mono tabular-nums text-[9.5px] not-italic">
                            {filteredBackgrounds.length}
                          </span>
                        </div>
                        <div className={isFiltering ? 'space-y-0.5' : 'space-y-0.5 max-h-48 overflow-y-auto pr-0.5'}>
                          {filteredBackgrounds.map(b => {
                            const isActive = currentView === 'reader' && currentEntryId === b.id;
                            return (
                              <button
                                key={b.id}
                                type="button"
                                onClick={() => handleGo(b.id)}
                                className={`w-full text-left px-2 py-1 rounded-xs text-[11.5px] transition-colors truncate cursor-pointer ${
                                  isActive
                                    ? 'bg-stone-900/95 text-amber-100 font-medium ring-1 ring-inset ring-amber-500/25'
                                    : 'text-stone-400 hover:text-stone-100 hover:bg-stone-900/60'
                                }`}
                              >
                                {b.title}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 05 · Feats & Styles */}
            {(!isFiltering || filteredFeats.length > 0 || filteredStyles.length > 0) && (
              <div>
                {renderChapterHeader(
                  '05',
                  'Feats & Styles',
                  isFiltering || openSections.featsStyles,
                  () => toggleSection('featsStyles'),
                  filteredFeats.length + filteredStyles.length,
                  currentView === 'reader' &&
                    (currentEntry?.category === 'feats' ||
                      currentEntry?.category === 'fighting-styles')
                )}
                {(isFiltering || openSections.featsStyles) && (
                  <div className="ml-2.5 pl-2.5 mt-1 space-y-2 border-l border-stone-800/75">
                    {filteredFeats.length > 0 && (
                      <div className="space-y-0.5">
                        <div className="px-2 flex items-baseline justify-between text-[10.5px] font-serif italic text-stone-500">
                          <span>Feats</span>
                          <span className="font-mono tabular-nums text-[9.5px] not-italic">
                            {filteredFeats.length}
                          </span>
                        </div>
                        <div className={isFiltering ? 'space-y-0.5' : 'space-y-0.5 max-h-48 overflow-y-auto pr-0.5'}>
                          {filteredFeats.map(f => {
                            const isActive = currentView === 'reader' && currentEntryId === f.id;
                            return (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => handleGo(f.id)}
                                className={`w-full text-left px-2 py-1 rounded-xs text-[11.5px] transition-colors truncate cursor-pointer ${
                                  isActive
                                    ? 'bg-stone-900/95 text-amber-100 font-medium ring-1 ring-inset ring-amber-500/25'
                                    : 'text-stone-400 hover:text-stone-100 hover:bg-stone-900/60'
                                }`}
                              >
                                {f.title}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {filteredStyles.length > 0 && (
                      <div className="space-y-0.5">
                        <div className="px-2 flex items-baseline justify-between text-[10.5px] font-serif italic text-stone-500">
                          <span>Fighting Styles</span>
                          <span className="font-mono tabular-nums text-[9.5px] not-italic">
                            {filteredStyles.length}
                          </span>
                        </div>
                        <div className={isFiltering ? 'space-y-0.5' : 'space-y-0.5 max-h-48 overflow-y-auto pr-0.5'}>
                          {filteredStyles.map(fs => {
                            const isActive = currentView === 'reader' && currentEntryId === fs.id;
                            return (
                              <button
                                key={fs.id}
                                type="button"
                                onClick={() => handleGo(fs.id)}
                                className={`w-full text-left px-2 py-1 rounded-xs text-[11.5px] transition-colors truncate cursor-pointer ${
                                  isActive
                                    ? 'bg-stone-900/95 text-cyan-100 font-medium ring-1 ring-inset ring-cyan-500/25'
                                    : 'text-stone-400 hover:text-stone-100 hover:bg-stone-900/60'
                                }`}
                              >
                                {fs.title}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 06 · Guides & Colophon */}
            {(!isFiltering || filteredGuides.length > 0) && (
              <div>
                {renderChapterHeader(
                  '06',
                  'Guides & Colophon',
                  isFiltering || openSections.guides,
                  () => toggleSection('guides'),
                  filteredGuides.length,
                  currentView === 'reader' && GUIDE_LINKS.some(g => g.id === currentEntryId)
                )}
                {(isFiltering || openSections.guides) && (
                  <div className="ml-2.5 pl-2.5 mt-0.5 space-y-0.5 border-l border-stone-800/75">
                    {filteredGuides.map(guide => {
                      const isActive =
                        currentView === 'reader' &&
                        (currentEntryId === guide.id ||
                          (guide.id === 'character-options/templates/index' &&
                            Boolean(currentEntryId?.startsWith('character-options/templates/'))));
                      return (
                        <button
                          key={guide.id}
                          type="button"
                          onClick={() => handleGo(guide.route)}
                          className={`w-full text-left px-2 py-1 rounded-xs text-[11.5px] transition-colors truncate cursor-pointer ${
                            isActive
                              ? 'bg-stone-900/95 text-amber-100 font-medium ring-1 ring-inset ring-amber-500/25'
                              : 'text-stone-400 hover:text-stone-100 hover:bg-stone-900/60'
                          }`}
                        >
                          {guide.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Quiet Colophon Footer */}
        <div className="px-4 py-2.5 border-t border-stone-800/80 bg-[#0b0908] text-[11px] text-stone-400 flex items-center justify-between font-sans shrink-0">
          {onOpenChangelog ? (
            <button
              type="button"
              onClick={onOpenChangelog}
              className="flex items-center gap-1.5 text-stone-300 hover:text-amber-200 transition-colors cursor-pointer"
            >
              <QuillScroll className="w-3.5 h-3.5 text-amber-400/80" />
              <span>What&apos;s New</span>
            </button>
          ) : (
            <span className="font-serif italic">Fifth Edition Codex</span>
          )}
          <div className="flex items-center gap-2.5">
            {onOpenShortcuts && (
              <button
                type="button"
                onClick={onOpenShortcuts}
                aria-label="Keyboard shortcuts"
                title="Keyboard shortcuts (?)"
                className="px-1.5 py-0.5 rounded-xs border border-stone-800 hover:border-amber-500/45 bg-[#120f0c] font-mono text-[10px] text-stone-400 hover:text-amber-200 transition-colors cursor-pointer"
              >
                ?
              </button>
            )}
            <span className="text-stone-500 font-mono tabular-nums text-[10px]">
              {archiveDb.stats.totalEntries.toLocaleString()} folios
            </span>
          </div>
        </div>
      </aside>
    </>
  );
};
