import React, { useState, useMemo } from 'react';
import {
  archiveDb,
  getEntryById,
  getClassOptionPoolsForClass,
  getSubclassIndexForClass,
  getSubclassTerminology,
  getAllMonsters,
  getAllFamiliarsAndCompanions
} from '../utils/archiveUtils';
import { usePinnedEntries } from '../utils/pinboardUtils';
import { useEncounterBuilder, evaluateEncounter } from '../utils/encounterUtils';
import {
  BookOpen,
  Compass,
  Sword,
  Shield,
  User,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Flame,
  Network,
  X,
  Search,
  Bookmark,
  Trash2
} from 'lucide-react';
import {
  GothicRaven,
  GothicBat,
  CrossedSwords,
  SpellTome,
  DragonShield,
  ArcaneSigil,
  QuillScroll,
  LanternIcon,
  PantheonCrest
} from './GothicIcons';

interface SidebarProps {
  currentEntryId: string | null;
  currentView: 'reader' | 'builder' | 'graph' | 'items' | 'campaigns' | 'pantheons' | 'spells' | 'monsters' | 'companions';
  onNavigateToEntry: (id: string) => void;
  onSetView: (view: 'reader' | 'builder' | 'graph' | 'items' | 'campaigns' | 'pantheons' | 'spells' | 'monsters' | 'companions') => void;
  isOpen: boolean;
  onClose: () => void;
  onOpenChangelog?: () => void;
  onOpenSearch?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentEntryId,
  currentView,
  onNavigateToEntry,
  onSetView,
  isOpen,
  onClose,
  onOpenChangelog,
  onOpenSearch
}) => {
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    pinned: true,
    classes: true,
    campaigns: true,
    spells: true,
    races: false,
    backgrounds: false,
    feats: false,
    fightingStyles: false,
    classOptions: false
  });

  const { pinnedEntries, unpin, movePin, clearPins } = usePinnedEntries();
  const encounter = useEncounterBuilder();

  const toggleSection = (section: string) => {
    setOpenSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const spells = archiveDb.entries.filter(e => e.category === 'spells' && !e.id.endsWith('/index'));
  const rules = archiveDb.entries.filter(e => e.category === 'rules' && !e.id.endsWith('/index'));
  const monsters = useMemo(() => getAllMonsters(), []);
  const companions = useMemo(() => getAllFamiliarsAndCompanions(), []);
  const companionIds = useMemo(() => new Set(companions.map(c => c.id)), [companions]);
  const classes = archiveDb.entries.filter(e => e.category === 'classes' && !e.id.endsWith('/index'));
  const races = archiveDb.entries.filter(e => e.category === 'races' && !e.id.endsWith('/index'));
  const backgrounds = archiveDb.entries.filter(e => e.category === 'backgrounds' && !e.id.endsWith('/index'));
  const feats = archiveDb.entries.filter(e => e.category === 'feats' && !e.id.endsWith('/index'));
  const fightingStyles = archiveDb.entries.filter(e => e.category === 'fighting-styles' && !e.id.endsWith('/index'));
  const deities = archiveDb.entries.filter(e => e.category === 'pantheons' && !e.id.endsWith('/index'));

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
        className={`fixed top-0 bottom-0 left-0 z-40 w-72 bg-[#0e0c0a] border-r border-stone-800/80 flex flex-col transition-transform duration-200 ease-out md:translate-x-0 print:hidden ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="px-4 py-4 border-b border-stone-800/75 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              onNavigateToEntry('index');
              onClose();
            }}
            className="flex items-center gap-3 text-left group cursor-pointer"
          >
            <div className="w-7 h-7 rounded-sm border border-amber-500/40 bg-amber-500/8 flex items-center justify-center text-amber-300 shrink-0 group-hover:border-amber-400/70 transition-colors">
              <CrossedSwords className="w-3.5 h-3.5" />
            </div>
            <div className="leading-tight">
              <div className="font-fantasy font-medium text-stone-100 text-[15px] tracking-wide group-hover:text-amber-200 transition-colors">
                Campaign Archive
              </div>
              <div className="text-[11px] font-serif italic text-stone-400">
                Fifth Edition Codex
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="p-1.5 text-stone-400 hover:text-stone-100 rounded-sm hover:bg-stone-800/80 md:hidden cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Primary Views Rail */}
        <nav aria-label="Primary sections" className="px-3 py-3 border-b border-stone-800/75 space-y-0.5 font-sans">
          {onOpenSearch && (
            <button
              type="button"
              onClick={() => {
                onOpenSearch();
                onClose();
              }}
              className="w-full flex items-center justify-between px-2.5 py-2 mb-2.5 rounded-sm text-xs bg-[#151210] border border-stone-800 hover:border-amber-500/50 text-stone-300 hover:text-stone-100 transition-colors group cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-stone-400 group-hover:text-amber-300 transition-colors" />
                <span>Search codex…</span>
              </span>
              <kbd className="px-1.5 py-0.5 rounded-xs bg-stone-950 border border-stone-800 text-[10px] font-mono text-stone-400 group-hover:text-amber-300">
                Ctrl+K
              </kbd>
            </button>
          )}

          {(() => {
            const isHomeActive = currentView === 'reader' && (currentEntryId === 'index' || !currentEntryId);
            const isBuilderActive = currentView === 'builder';
            const isGraphActive = currentView === 'graph';
            const isSpellsActive = currentView === 'spells';
            const isRulesActive = currentView === 'reader' && Boolean(currentEntryId?.startsWith('rules/'));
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

            const itemClass = (active: boolean) =>
              `w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-sm text-[12.5px] transition-colors cursor-pointer group ${
                active
                  ? 'bg-stone-900/95 text-amber-100 font-medium ring-1 ring-inset ring-amber-500/30'
                  : 'text-stone-300 hover:bg-stone-900/60 hover:text-stone-100 font-normal'
              }`;

            const iconClass = (active: boolean) =>
              `w-3.5 h-3.5 shrink-0 transition-colors ${
                active ? 'text-amber-300' : 'text-stone-400 group-hover:text-amber-300/80'
              }`;

            return (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onNavigateToEntry('index');
                    onClose();
                  }}
                  className={itemClass(isHomeActive)}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Compass className={iconClass(isHomeActive)} />
                    <span className="truncate">Home</span>
                  </span>
                  {isHomeActive && <span aria-hidden="true" className="text-[8px] text-amber-400">◆</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSetView('builder');
                    onClose();
                  }}
                  className={itemClass(isBuilderActive)}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <CrossedSwords className={iconClass(isBuilderActive)} />
                    <span className="truncate">Character Builder</span>
                  </span>
                  {isBuilderActive && <span aria-hidden="true" className="text-[8px] text-amber-400">◆</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSetView('campaigns');
                    onClose();
                  }}
                  className={itemClass(isCampaignsActive)}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <GothicRaven className={iconClass(isCampaignsActive)} />
                    <span className="truncate">Campaigns</span>
                  </span>
                  {isCampaignsActive && <span aria-hidden="true" className="text-[8px] text-amber-400">◆</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSetView('spells');
                    onClose();
                  }}
                  className={itemClass(isSpellsActive)}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <SpellTome className={iconClass(isSpellsActive)} />
                    <span className="truncate">Grimoire</span>
                  </span>
                  <span className={`font-mono tabular-nums text-[11px] shrink-0 ${isSpellsActive ? 'text-amber-300' : 'text-stone-400'}`}>
                    {spells.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onNavigateToEntry('monsters/index');
                    onClose();
                  }}
                  className={itemClass(isMonstersActive)}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <GothicBat className={iconClass(isMonstersActive)} />
                    <span className="truncate">Bestiary</span>
                  </span>
                  <span className={`font-mono tabular-nums text-[11px] shrink-0 ${isMonstersActive ? 'text-amber-300' : 'text-stone-400'}`}>
                    {monsters.length}
                  </span>
                </button>

                {encounterSummary && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateToEntry('monsters?workbench=1');
                      onClose();
                    }}
                    className="w-full flex items-center justify-between gap-2 pl-7 pr-2.5 py-1 rounded-sm border border-stone-800/80 bg-stone-900/50 hover:border-amber-500/45 text-[11px] font-sans text-stone-300 hover:text-amber-200 transition-colors cursor-pointer"
                    title="Jump directly to the staged Encounter Workbench"
                  >
                    <span className="truncate">Encounter staged</span>
                    <span className="font-mono tabular-nums text-[10px] text-amber-300 whitespace-nowrap shrink-0">
                      {encounterSummary.totalMonsters} · {encounterSummary.difficulty}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onNavigateToEntry('companions');
                    onClose();
                  }}
                  className={itemClass(isCompanionsActive)}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <LanternIcon className={iconClass(isCompanionsActive)} />
                    <span className="truncate">Companions</span>
                  </span>
                  <span className={`font-mono tabular-nums text-[11px] shrink-0 ${isCompanionsActive ? 'text-amber-300' : 'text-stone-400'}`}>
                    {companions.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSetView('items');
                    onClose();
                  }}
                  className={itemClass(isItemsActive)}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <DragonShield className={iconClass(isItemsActive)} />
                    <span className="truncate">Armory &amp; Relics</span>
                  </span>
                  <span className={`font-mono tabular-nums text-[11px] shrink-0 ${isItemsActive ? 'text-amber-300' : 'text-stone-400'}`}>
                    {archiveDb.stats.items}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSetView('pantheons');
                    onClose();
                  }}
                  className={itemClass(isPantheonsActive)}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <PantheonCrest className={iconClass(isPantheonsActive)} />
                    <span className="truncate">Pantheons</span>
                  </span>
                  <span className={`font-mono tabular-nums text-[11px] shrink-0 ${isPantheonsActive ? 'text-amber-300' : 'text-stone-400'}`}>
                    {deities.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onNavigateToEntry('rules/index');
                    onClose();
                  }}
                  className={itemClass(isRulesActive)}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <QuillScroll className={iconClass(isRulesActive)} />
                    <span className="truncate">Rules Codex</span>
                  </span>
                  <span className={`font-mono tabular-nums text-[11px] shrink-0 ${isRulesActive ? 'text-amber-300' : 'text-stone-400'}`}>
                    {rules.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSetView('graph');
                    onClose();
                  }}
                  className={itemClass(isGraphActive)}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Network className={iconClass(isGraphActive)} />
                    <span className="truncate">Knowledge Graph</span>
                  </span>
                  {isGraphActive && <span aria-hidden="true" className="text-[8px] text-amber-400">◆</span>}
                </button>
              </>
            );
          })()}
        </nav>

        {/* Scrollable Tree Navigation */}
        <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs font-sans">
          {/* SESSION PREP PINBOARD */}
          <div>
            <div className="flex items-center justify-between py-1">
              <button
                type="button"
                onClick={() => toggleSection('pinned')}
                className="flex-1 flex items-center justify-between text-stone-300 hover:text-amber-200 font-semibold uppercase text-[11px] tracking-wider cursor-pointer"
              >
                <div className="flex items-center gap-1.5">
                  <Bookmark className={`w-3.5 h-3.5 ${pinnedEntries.length > 0 ? 'text-amber-400 fill-amber-400/80' : 'text-stone-400'}`} />
                  <span>
                    Session Prep (<span className="font-mono tabular-nums">{pinnedEntries.length}</span>)
                  </span>
                </div>
                {openSections.pinned ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </button>
              {pinnedEntries.length > 0 && openSections.pinned && (
                <button
                  type="button"
                  onClick={clearPins}
                  title="Clear all pinned entries"
                  aria-label="Clear all pinned entries"
                  className="ml-1.5 p-1 rounded text-stone-400 hover:text-rose-300 hover:bg-stone-900 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>

            {openSections.pinned && (
              <div className="pl-2 mt-1 space-y-1 border-l border-stone-800">
                {pinnedEntries.length === 0 ? (
                  <p className="px-2 py-1.5 text-[11px] text-stone-400 leading-snug">
                    Pin spells, monsters, items, deities, or rules from any page for instant mid-session access.
                  </p>
                ) : (
                  pinnedEntries.map((pe, idx) => (
                    <div
                      key={pe.id}
                      className={`group flex items-center justify-between gap-1 rounded-lg px-2 py-1 transition-colors ${
                        currentView === 'reader' && currentEntryId === pe.id
                          ? 'bg-amber-500/15 text-amber-200 font-semibold'
                          : 'text-stone-300 hover:bg-stone-900/80 hover:text-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onNavigateToEntry(pe.id);
                          onClose();
                        }}
                        className="flex-1 text-left min-w-0 cursor-pointer"
                      >
                        <div className="truncate text-xs">{pe.title}</div>
                        <div className="text-[10px] text-stone-400 capitalize truncate">
                          {pe.category.replace(/-/g, ' ')}
                        </div>
                      </button>
                      <div className="flex items-center shrink-0">
                        {pinnedEntries.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() => movePin(pe.id, 'up')}
                              disabled={idx === 0}
                              aria-label={`Move ${pe.title} up`}
                              title="Move up"
                              className="p-0.5 text-stone-400 hover:text-amber-300 disabled:opacity-30 disabled:cursor-not-allowed rounded cursor-pointer"
                            >
                              <ChevronUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => movePin(pe.id, 'down')}
                              disabled={idx === pinnedEntries.length - 1}
                              aria-label={`Move ${pe.title} down`}
                              title="Move down"
                              className="p-0.5 text-stone-400 hover:text-amber-300 disabled:opacity-30 disabled:cursor-not-allowed rounded cursor-pointer"
                            >
                              <ChevronDown className="w-3 h-3" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => unpin(pe.id)}
                          aria-label={`Unpin ${pe.title}`}
                          title="Unpin"
                          className="p-1 text-stone-400 hover:text-rose-300 rounded cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* CAMPAIGNS ACCORDION */}
          <div>
            <button
              onClick={() => toggleSection('campaigns')}
              className="w-full flex items-center justify-between text-stone-400 hover:text-stone-200 font-semibold uppercase text-[11px] tracking-wider py-1 cursor-pointer"
            >
              <div className="flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-amber-500" />
                <span>Campaign Realms</span>
              </div>
              {openSections.campaigns ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>

            {openSections.campaigns && (
              <div className="pl-2 mt-1 space-y-0.5 border-l border-stone-800">
                {[
                  {
                    id: 'campaigns/curse-of-strahd/index',
                    pantheonId: 'campaigns/curse-of-strahd/pantheon/index',
                    pantheonLabel: 'Faiths of Barovia',
                    title: 'Curse of Strahd',
                    icon: <GothicRaven className="w-3.5 h-3.5 text-rose-400 shrink-0" />,
                    activeClass: 'text-rose-200 bg-rose-950/60 font-semibold border border-rose-800/60'
                  },
                  {
                    id: 'campaigns/ra-golvek/index',
                    pantheonId: 'campaigns/ra-golvek/pantheon/index',
                    pantheonLabel: 'Deitric Realms',
                    title: "Ra Gol'vek",
                    icon: <LanternIcon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />,
                    activeClass: 'text-cyan-200 bg-cyan-950/60 font-semibold border border-cyan-800/60'
                  },
                  {
                    id: 'campaigns/vyrun/index',
                    pantheonId: 'campaigns/vyrun/pantheon/index',
                    pantheonLabel: 'Reawakened Old Gods',
                    title: 'Vyrun',
                    icon: <Flame className="w-3.5 h-3.5 text-emerald-400 shrink-0" />,
                    activeClass: 'text-emerald-200 bg-emerald-950/60 font-semibold border border-emerald-800/60'
                  }
                ].map(c => (
                  <React.Fragment key={c.id}>
                    <button
                      onClick={() => {
                        onNavigateToEntry(c.id);
                        onClose();
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors truncate flex items-center gap-2 cursor-pointer ${
                        currentView === 'reader' && currentEntryId === c.id
                          ? c.activeClass
                          : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900/70'
                      }`}
                    >
                      {c.icon}
                      <span className="truncate">{c.title}</span>
                    </button>
                    <button
                      onClick={() => {
                        onNavigateToEntry(c.pantheonId);
                        onClose();
                      }}
                      className={`w-full text-left pl-7 pr-2.5 py-1 rounded-lg transition-colors truncate text-[11px] flex items-center gap-1.5 cursor-pointer ${
                        currentView === 'reader' && currentEntryId === c.pantheonId
                          ? 'text-amber-300 bg-amber-500/10 font-semibold'
                          : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900/70'
                      }`}
                    >
                      <PantheonCrest className="w-3 h-3 text-amber-400/80 shrink-0" />
                      <span className="truncate">{c.pantheonLabel}</span>
                    </button>
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>

          {/* SPELLS ACCORDION */}
          <div>
            <button
              onClick={() => toggleSection('spells')}
              className="w-full flex items-center justify-between text-stone-400 hover:text-stone-200 font-semibold uppercase text-[11px] tracking-wider py-1 cursor-pointer"
            >
              <div className="flex items-center gap-1.5">
                <ArcaneSigil className="w-3.5 h-3.5 text-violet-400" />
                <span>Spells (<span className="font-mono tabular-nums">{spells.length}</span>)</span>
              </div>
              {openSections.spells ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>

            {openSections.spells && (
              <div className="pl-2 mt-1 space-y-0.5 border-l border-stone-800">
                {[
                  ['cantrips', 'Cantrips'],
                  ['1st-level', '1st Level'], ['2nd-level', '2nd Level'], ['3rd-level', '3rd Level'],
                  ['4th-level', '4th Level'], ['5th-level', '5th Level'], ['6th-level', '6th Level'],
                  ['7th-level', '7th Level'], ['8th-level', '8th Level'], ['9th-level', '9th Level']
                ].map(([folder, label]) => {
                  const levelSpells = spells.filter(spell => spell.subcategory === folder);
                  return (
                    <button
                      key={folder}
                      onClick={() => {
                        onNavigateToEntry(`spells/${folder}/index`);
                        onClose();
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg transition-colors truncate text-stone-400 hover:text-stone-200 hover:bg-stone-900/70 flex items-center justify-between cursor-pointer"
                    >
                      <span>{label}</span>
                      <span className="text-[10px] text-stone-400 font-mono tabular-nums">{levelSpells.length}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* CLASSES ACCORDION */}
          <div>
            <button
              onClick={() => toggleSection('classes')}
              className="w-full flex items-center justify-between text-stone-400 hover:text-stone-200 font-semibold uppercase text-[11px] tracking-wider py-1 cursor-pointer"
            >
              <div className="flex items-center gap-1.5">
                <Sword className="w-3.5 h-3.5 text-rose-400" />
                <span>Classes (<span className="font-mono tabular-nums">{classes.length}</span>)</span>
              </div>
              {openSections.classes ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>

            {openSections.classes && (
              <div className="pl-2 mt-1 space-y-0.5 border-l border-stone-800">
                {classes.map(cls => (
                  <React.Fragment key={cls.id}>
                    <button
                      onClick={() => {
                        onNavigateToEntry(cls.id);
                        onClose();
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors flex items-center justify-between cursor-pointer ${
                        currentView === 'reader' && currentEntryId === cls.id
                          ? 'text-rose-300 bg-rose-950/50 font-semibold'
                          : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900/70'
                      }`}
                    >
                      <span className="truncate">{cls.title}</span>
                      <span className="text-[10px] text-stone-400 font-mono tabular-nums">{cls.hit_die}</span>
                    </button>
                    {(() => {
                      const subclassIdx = getSubclassIndexForClass(cls.title);
                      const pools = getClassOptionPoolsForClass(cls.title);
                      if (!subclassIdx && pools.length === 0) return null;
                      const term = getSubclassTerminology(cls.title);
                      return (
                        <div className="ml-3 mb-1 border-l border-stone-800 pl-2 space-y-0.5">
                          {subclassIdx && (
                            <button
                              key={subclassIdx.id}
                              onClick={() => {
                                onNavigateToEntry(subclassIdx.id);
                                onClose();
                              }}
                              className={`w-full text-left px-2 py-1 rounded-lg transition-colors truncate text-[11px] cursor-pointer ${
                                currentView === 'reader' && currentEntryId === subclassIdx.id
                                  ? 'text-amber-300 bg-amber-500/10 font-semibold'
                                  : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900/70'
                              }`}
                            >
                              {term.plural}
                            </button>
                          )}
                          {pools.map(pool => (
                            <button
                              key={pool.id}
                              onClick={() => {
                                onNavigateToEntry(pool.id);
                                onClose();
                              }}
                              className={`w-full text-left px-2 py-1 rounded-lg transition-colors truncate text-[11px] cursor-pointer ${
                                currentView === 'reader' && currentEntryId === pool.id
                                  ? 'text-amber-300 bg-amber-500/10 font-semibold'
                                  : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900/70'
                              }`}
                            >
                              {pool.title}
                            </button>
                          ))}
                        </div>
                      );
                    })()}
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>

          {/* RACES ACCORDION */}
          <div>
            <button
              onClick={() => toggleSection('races')}
              className="w-full flex items-center justify-between text-stone-400 hover:text-stone-200 font-semibold uppercase text-[11px] tracking-wider py-1 cursor-pointer"
            >
              <div className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-emerald-400" />
                <span>Races &amp; Ancestries (<span className="font-mono tabular-nums">{races.length}</span>)</span>
              </div>
              {openSections.races ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>

            {openSections.races && (
              <div className="pl-2 mt-1 space-y-0.5 border-l border-stone-800">
                {races.map(r => (
                  <button
                    key={r.id}
                    onClick={() => {
                      onNavigateToEntry(r.id);
                      onClose();
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors truncate cursor-pointer ${
                      currentView === 'reader' && currentEntryId === r.id
                        ? 'text-emerald-300 bg-emerald-500/10 font-semibold'
                        : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900/70'
                    }`}
                  >
                    {r.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* BACKGROUNDS ACCORDION */}
          <div>
            <button
              onClick={() => toggleSection('backgrounds')}
              className="w-full flex items-center justify-between text-stone-400 hover:text-stone-200 font-semibold uppercase text-[11px] tracking-wider py-1 cursor-pointer"
            >
              <div className="flex items-center gap-1.5">
                <QuillScroll className="w-3.5 h-3.5 text-teal-400" />
                <span>Backgrounds (<span className="font-mono tabular-nums">{backgrounds.length}</span>)</span>
              </div>
              {openSections.backgrounds ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>

            {openSections.backgrounds && (
              <div className="pl-2 mt-1 space-y-0.5 border-l border-stone-800">
                {backgrounds.map(b => (
                  <button
                    key={b.id}
                    onClick={() => {
                      onNavigateToEntry(b.id);
                      onClose();
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors truncate cursor-pointer ${
                      currentView === 'reader' && currentEntryId === b.id
                        ? 'text-teal-300 bg-teal-500/10 font-semibold'
                        : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900/70'
                    }`}
                  >
                    {b.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* FEATS ACCORDION */}
          <div>
            <button
              onClick={() => toggleSection('feats')}
              className="w-full flex items-center justify-between text-stone-400 hover:text-stone-200 font-semibold uppercase text-[11px] tracking-wider py-1 cursor-pointer"
            >
              <div className="flex items-center gap-1.5">
                <ArcaneSigil className="w-3.5 h-3.5 text-amber-400" />
                <span>Feats (<span className="font-mono tabular-nums">{feats.length}</span>)</span>
              </div>
              {openSections.feats ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>

            {openSections.feats && (
              <div className="pl-2 mt-1 space-y-0.5 border-l border-stone-800 max-h-48 overflow-y-auto">
                {feats.map(f => (
                  <button
                    key={f.id}
                    onClick={() => {
                      onNavigateToEntry(f.id);
                      onClose();
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors truncate cursor-pointer ${
                      currentView === 'reader' && currentEntryId === f.id
                        ? 'text-amber-300 bg-amber-500/10 font-semibold'
                        : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900/70'
                    }`}
                  >
                    {f.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* FIGHTING STYLES ACCORDION */}
          <div>
            <button
              onClick={() => toggleSection('fightingStyles')}
              className="w-full flex items-center justify-between text-stone-400 hover:text-stone-200 font-semibold uppercase text-[11px] tracking-wider py-1 cursor-pointer"
            >
              <div className="flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-cyan-400" />
                <span>Fighting Styles (<span className="font-mono tabular-nums">{fightingStyles.length}</span>)</span>
              </div>
              {openSections.fightingStyles ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>

            {openSections.fightingStyles && (
              <div className="pl-2 mt-1 space-y-0.5 border-l border-stone-800 max-h-48 overflow-y-auto">
                {fightingStyles.map(fs => (
                  <button
                    key={fs.id}
                    onClick={() => {
                      onNavigateToEntry(fs.id);
                      onClose();
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors truncate cursor-pointer ${
                      currentView === 'reader' && currentEntryId === fs.id
                        ? 'text-cyan-300 bg-cyan-500/10 font-semibold'
                        : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900/70'
                    }`}
                  >
                    {fs.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* GUIDES & RULES */}
          <div className="pt-2 border-t border-stone-800/80 space-y-1">
            <div className="text-[10px] text-stone-400 uppercase tracking-wider font-semibold px-2 mb-1">
              Guides &amp; Mechanics
            </div>
            <button
              onClick={() => {
                onNavigateToEntry('character-builder');
                onClose();
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg text-stone-400 hover:text-stone-200 hover:bg-stone-900/70 transition-colors cursor-pointer"
            >
              How to Build a Character
            </button>
            <button
              onClick={() => {
                onNavigateToEntry('discovery-features');
                onClose();
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg text-stone-400 hover:text-stone-200 hover:bg-stone-900/70 transition-colors cursor-pointer"
            >
              Discovery &amp; Cross-Linking
            </button>
            <button
              onClick={() => {
                onNavigateToEntry('getting-started');
                onClose();
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg text-stone-400 hover:text-stone-200 hover:bg-stone-900/70 transition-colors cursor-pointer"
            >
              Getting Started Guide
            </button>
            <button
              onClick={() => {
                onNavigateToEntry('rules/licensing');
                onClose();
              }}
              className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                currentView === 'reader' && currentEntryId === 'rules/licensing'
                  ? 'text-amber-300 bg-amber-500/10 font-semibold'
                  : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900/70'
              }`}
            >
              Open Game License &amp; Attribution
            </button>
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className="px-4 py-3 border-t border-stone-800/75 bg-[#0e0c0a] text-[11px] text-stone-400 flex items-center justify-between font-sans">
          {onOpenChangelog ? (
            <button
              type="button"
              onClick={onOpenChangelog}
              className="flex items-center gap-1.5 text-stone-300 hover:text-amber-200 transition-colors font-medium cursor-pointer"
            >
              <QuillScroll className="w-3.5 h-3.5 text-amber-400/80" />
              <span>What&apos;s New</span>
            </button>
          ) : (
            <span>Fifth Edition Codex</span>
          )}
          <span className="text-stone-400 font-mono tabular-nums text-[10px]">{archiveDb.stats.totalEntries.toLocaleString()} entries</span>
        </div>
      </aside>
    </>
  );
};
