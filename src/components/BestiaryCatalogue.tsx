import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  getAllMonsters,
  getAllFamiliarsAndCompanions,
  getCampaignDisplayName,
  getEntryById
} from '../utils/archiveUtils';
import { ARCHIVAL_PLATES } from '../utils/archivalPlates';
import {
  evaluateEncounter,
  getCreatureXp,
  getCreatureDefaultHp,
  getCreatureInitiativeMod,
  getCreatureConSaveMod,
  useEncounterBuilder
} from '../utils/encounterUtils';
import { readViewState, writeViewState, scrollActiveListItemIntoView } from '../utils/viewStateUtils';
import { ArchiveEntry } from '../types/archive';
import { MonsterStatblock } from './MonsterStatblock';
import { PinToggleButton } from './PinToggleButton';
import { useOptionalDice } from './DiceRoller';
import { resolveCreatureAtmosphere } from './character-builder/builderAtmosphere';
import { CrossedSwords, D20GothicIcon } from './GothicIcons';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Link2,
  Plus,
  Minus,
  Trash2,
  Users,
  RotateCcw,
  ArrowUpDown,
  X,
  ShieldAlert
} from 'lucide-react';

export type BestiaryTab = 'monsters' | 'companions';

interface BestiaryCatalogueProps {
  onSelectMonster: (id: string) => void;
  initialTab?: BestiaryTab;
  initialCampaign?: string;
  initialWorkbenchOpen?: boolean;
  sidebarCollapsed?: boolean;
}

// Canonical difficulty tones (zero emerald / orange)
const DIFFICULTY_TEXT_CLASS: Record<string, string> = {
  Empty: 'text-stone-400',
  Trivial: 'text-stone-300',
  Easy: 'text-cyan-200',
  Medium: 'text-amber-200',
  Hard: 'text-amber-300',
  Deadly: 'text-rose-300'
};

const DIFFICULTY_BAR_HEX: Record<string, string> = {
  Empty: '#44403c',
  Trivial: '#78716c',
  Easy: '#67e8f9',
  Medium: '#fcd34d',
  Hard: '#f59e0b',
  Deadly: '#f43f5e'
};

const WORKBENCH_QUICK_CONDITIONS = ['Concentrating', 'Prone', 'Frightened', 'Stunned', 'Paralyzed'] as const;

interface BestiarySavedState {
  activeTab: BestiaryTab;
  searchQuery: string;
  selectedCampaign: string;
  selectedOrigin: string;
  selectedType: string;
  selectedCr: string;
  sortBy: 'name' | 'cr_asc' | 'cr_desc' | 'ac_desc' | 'hp_desc';
  selectedCreatureId: string | null;
  workbenchOpen: boolean;
}

const DEFAULT_BESTIARY_STATE: BestiarySavedState = {
  activeTab: 'monsters',
  searchQuery: '',
  selectedCampaign: 'all',
  selectedOrigin: 'all',
  selectedType: 'all',
  selectedCr: 'all',
  sortBy: 'name',
  selectedCreatureId: null,
  workbenchOpen: false
};

const REALM_TABS = [
  { id: 'all', label: 'All Realms' },
  { id: 'curse-of-strahd', label: 'Curse of Strahd' },
  { id: 'ra-golvek', label: 'Ra Gol’vek' },
  { id: 'vyrun', label: 'Vyrun' },
  { id: 'srd', label: 'SRD Core' }
] as const;

export const BestiaryCatalogue: React.FC<BestiaryCatalogueProps> = ({
  onSelectMonster,
  initialTab = 'monsters',
  initialCampaign = 'all',
  initialWorkbenchOpen = false,
  sidebarCollapsed = false
}) => {
  const monsters = useMemo(() => getAllMonsters(), []);
  const companions = useMemo(() => getAllFamiliarsAndCompanions(), []);

  const initialSnapshot = useMemo(() => {
    const saved = readViewState<BestiarySavedState>('bestiary_standalone', DEFAULT_BESTIARY_STATE);
    const hasExplicitTab = initialTab !== 'monsters';
    const hasExplicitCampaign = Boolean(initialCampaign && initialCampaign !== 'all');
    return {
      activeTab: hasExplicitTab ? initialTab : saved.activeTab,
      searchQuery: hasExplicitTab ? '' : saved.searchQuery,
      selectedCampaign: hasExplicitCampaign ? initialCampaign : saved.selectedCampaign,
      selectedOrigin: saved.selectedOrigin,
      selectedType: hasExplicitTab ? 'all' : saved.selectedType,
      selectedCr: hasExplicitTab ? 'all' : saved.selectedCr,
      sortBy: saved.sortBy,
      selectedCreatureId: hasExplicitTab || hasExplicitCampaign ? null : saved.selectedCreatureId,
      workbenchOpen: initialWorkbenchOpen ? true : saved.workbenchOpen
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [activeTab, setActiveTab] = useState<BestiaryTab>(initialSnapshot.activeTab);
  const [searchQuery, setSearchQuery] = useState(initialSnapshot.searchQuery);
  const [selectedCampaign, setSelectedCampaign] = useState<string>(initialSnapshot.selectedCampaign);
  const [selectedOrigin, setSelectedOrigin] = useState<string>(initialSnapshot.selectedOrigin);
  const [selectedType, setSelectedType] = useState<string>(initialSnapshot.selectedType);
  const [selectedCr, setSelectedCr] = useState<string>(initialSnapshot.selectedCr);
  const [sortBy, setSortBy] = useState<'name' | 'cr_asc' | 'cr_desc' | 'ac_desc' | 'hp_desc'>(initialSnapshot.sortBy);

  const [selectedCreatureId, setSelectedCreatureId] = useState<string | null>(initialSnapshot.selectedCreatureId);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [workbenchOpen, setWorkbenchOpen] = useState(initialSnapshot.workbenchOpen);
  const [workbenchInView, setWorkbenchInView] = useState(true);
  const [wbInstanceMap, setWbInstanceMap] = useState<Record<string, number>>({});
  const [wbExactHpMap, setWbExactHpMap] = useState<Record<string, string>>({});
  const [wbConcChecks, setWbConcChecks] = useState<
    Record<string, { instanceIdx: number; damage: number; dc: number; droppedToZero: boolean }>
  >({});
  const [skipDefeated, setSkipDefeated] = useState(true);
  const [partySyncNotice, setPartySyncNotice] = useState<string | null>(null);

  const listContainerRef = useRef<HTMLDivElement>(null);
  const workbenchRef = useRef<HTMLElement>(null);
  const prevInitialTabRef = useRef<BestiaryTab>(initialTab);
  const prevInitialCampaignRef = useRef<string>(initialCampaign);

  const encounter = useEncounterBuilder();
  const dice = useOptionalDice();

  useEffect(() => {
    writeViewState<BestiarySavedState>('bestiary_standalone', {
      activeTab,
      searchQuery,
      selectedCampaign,
      selectedOrigin,
      selectedType,
      selectedCr,
      sortBy,
      selectedCreatureId,
      workbenchOpen
    });
  }, [
    activeTab,
    searchQuery,
    selectedCampaign,
    selectedOrigin,
    selectedType,
    selectedCr,
    sortBy,
    selectedCreatureId,
    workbenchOpen
  ]);

  useEffect(() => {
    if (prevInitialTabRef.current !== initialTab) {
      prevInitialTabRef.current = initialTab;
      setActiveTab(initialTab);
      setSelectedType('all');
      setSelectedCr('all');
      setSelectedCreatureId(null);
      setMobileInspectorOpen(false);
    }
  }, [initialTab]);

  useEffect(() => {
    if (prevInitialCampaignRef.current !== initialCampaign) {
      prevInitialCampaignRef.current = initialCampaign;
      if (initialCampaign) {
        setSelectedCampaign(initialCampaign);
      }
    }
  }, [initialCampaign]);

  useEffect(() => {
    if (initialWorkbenchOpen) {
      setWorkbenchOpen(true);
    }
  }, [initialWorkbenchOpen]);

  useEffect(() => {
    if (!workbenchOpen || !workbenchRef.current || typeof IntersectionObserver === 'undefined') {
      setWorkbenchInView(false);
      return;
    }
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0]) {
          setWorkbenchInView(entries[0].isIntersecting);
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(workbenchRef.current);
    return () => observer.disconnect();
  }, [workbenchOpen]);

  const activePool = activeTab === 'monsters' ? monsters : companions;

  const availableTypes = useMemo(() => {
    const types = new Set<string>();
    activePool.forEach(m => {
      const t = m.monster_type || m.frontmatter?.type;
      if (t) types.add(String(t).toLowerCase());
    });
    return Array.from(types).sort();
  }, [activePool]);

  const availableCrs = useMemo(() => {
    const crs = new Set<string>();
    monsters.forEach(m => {
      const cr = m.cr ?? m.frontmatter?.cr;
      if (cr !== undefined && cr !== null && cr !== '') crs.add(String(cr));
    });
    return Array.from(crs).sort((a, b) => {
      const parseCr = (v: string) => {
        if (v.includes('/')) {
          const [num, den] = v.split('/').map(Number);
          return num / den;
        }
        return parseFloat(v) || 0;
      };
      return parseCr(a) - parseCr(b);
    });
  }, [monsters]);

  const companionOrigins = useMemo(() => {
    const origins = new Map<string, string>();
    companions.forEach(c => {
      const src = (c.source || '').trim();
      if (src) {
        const key = src.toLowerCase();
        if (!origins.has(key)) origins.set(key, src);
      }
    });
    return Array.from(origins.entries()).map(([key, label]) => ({ key, label }));
  }, [companions]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    return activePool
      .filter(m => {
        if (q) {
          const matchesName = m.title.toLowerCase().includes(q);
          const matchesSummary = (m.summary || '').toLowerCase().includes(q);
          const matchesBody = (m.body || '').toLowerCase().includes(q);
          const matchesType = (m.monster_type || m.frontmatter?.type || '').toLowerCase().includes(q);
          const matchesSource = (m.source || '').toLowerCase().includes(q);
          const matchesGrantor = (m.granted_by || []).some(g => g.toLowerCase().includes(q));
          if (!matchesName && !matchesSummary && !matchesBody && !matchesType && !matchesSource && !matchesGrantor) {
            return false;
          }
        }

        if (activeTab === 'monsters') {
          if (selectedCampaign !== 'all') {
            if (selectedCampaign === 'curse-of-strahd') {
              if (m.campaign_id !== 'curse-of-strahd' && !m.path.includes('curse-of-strahd') && !m.id.includes('strahd')) return false;
            } else if (selectedCampaign === 'ra-golvek') {
              if (m.campaign_id !== 'ra-golvek') return false;
            } else if (selectedCampaign === 'vyrun') {
              if (m.campaign_id !== 'vyrun') return false;
            } else if (selectedCampaign === 'srd') {
              if (m.source_type !== 'SRD' && !m.source.includes('SRD')) return false;
            }
          }

          if (selectedCr !== 'all') {
            const cr = String(m.cr ?? m.frontmatter?.cr ?? '');
            if (cr !== selectedCr) return false;
          }
        } else if (selectedOrigin !== 'all') {
          if ((m.source || '').trim().toLowerCase() !== selectedOrigin) return false;
        }

        if (selectedType !== 'all') {
          const t = (m.monster_type || m.frontmatter?.type || '').toLowerCase();
          if (!t.includes(selectedType.toLowerCase())) return false;
        }

        return true;
      })
      .sort((a, b) => {
        const parseCr = (entry: ArchiveEntry) => {
          const raw = String(entry.cr ?? entry.frontmatter?.cr ?? '0').trim();
          if (raw.includes('/')) {
            const [n, d] = raw.split('/').map(Number);
            return d ? n / d : 0;
          }
          return parseFloat(raw) || 0;
        };
        const parseLeadingNum = (val: unknown) => {
          const m = String(val ?? '').match(/\d+/);
          return m ? parseInt(m[0], 10) : 0;
        };

        switch (sortBy) {
          case 'cr_asc':
            return parseCr(a) - parseCr(b) || a.title.localeCompare(b.title);
          case 'cr_desc':
            return parseCr(b) - parseCr(a) || a.title.localeCompare(b.title);
          case 'ac_desc':
            return parseLeadingNum(b.ac ?? b.frontmatter?.ac) - parseLeadingNum(a.ac ?? a.frontmatter?.ac) || a.title.localeCompare(b.title);
          case 'hp_desc':
            return parseLeadingNum(b.hp ?? b.frontmatter?.hp) - parseLeadingNum(a.hp ?? a.frontmatter?.hp) || a.title.localeCompare(b.title);
          case 'name':
          default:
            return a.title.localeCompare(b.title);
        }
      });
  }, [activePool, activeTab, searchQuery, selectedCampaign, selectedOrigin, selectedType, selectedCr, sortBy]);

  const activeCreature = useMemo(() => {
    if (filteredEntries.length === 0) return null;
    if (selectedCreatureId) {
      const found = filteredEntries.find(c => c.id === selectedCreatureId);
      if (found) return found;
    }
    return filteredEntries[0];
  }, [filteredEntries, selectedCreatureId]);

  const activeIndex = activeCreature
    ? filteredEntries.findIndex(c => c.id === activeCreature.id)
    : -1;
  const canGoPrev = activeIndex > 0;
  const canGoNext = activeIndex >= 0 && activeIndex < filteredEntries.length - 1;

  const goPrevCreature = useCallback(() => {
    if (activeIndex > 0) {
      const prevId = filteredEntries[activeIndex - 1].id;
      setSelectedCreatureId(prevId);
      scrollActiveListItemIntoView(listContainerRef.current, prevId);
    }
  }, [activeIndex, filteredEntries]);

  const goNextCreature = useCallback(() => {
    if (activeIndex >= 0 && activeIndex < filteredEntries.length - 1) {
      const nextId = filteredEntries[activeIndex + 1].id;
      setSelectedCreatureId(nextId);
      scrollActiveListItemIntoView(listContainerRef.current, nextId);
    }
  }, [activeIndex, filteredEntries]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA' ||
        document.activeElement?.tagName === 'SELECT'
      ) {
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        goNextCreature();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        goPrevCreature();
      } else if (e.key === 'Escape' && mobileInspectorOpen) {
        setMobileInspectorOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNextCreature, goPrevCreature, mobileInspectorOpen]);

  const handleSelectCreature = (creature: ArchiveEntry) => {
    setSelectedCreatureId(creature.id);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileInspectorOpen(true);
    }
  };

  const handleSwitchTab = (tab: BestiaryTab) => {
    setActiveTab(tab);
    setSelectedType('all');
    setSelectedCr('all');
    setSelectedCreatureId(null);
    setMobileInspectorOpen(false);
  };

  const clearUrlCampaignParam = () => {
    if (typeof window === 'undefined') return;
    const h = window.location.hash;
    if (h.includes('campaign=')) {
      const cleaned = h
        .replace(/([?&])campaign=[^&]*&?/g, (_, sep) => sep)
        .replace(/[?&]$/, '');
      window.history.replaceState(null, '', cleaned || '#monsters');
    }
  };

  const openWorkbenchAndScroll = () => {
    setWorkbenchOpen(true);
    window.setTimeout(() => {
      document.getElementById('encounter-workbench')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const inspectStagedMonster = (monsterId: string) => {
    const isVisibleNow = activeTab === 'monsters' && filteredEntries.some(e => e.id === monsterId);
    setActiveTab('monsters');
    if (!isVisibleNow) {
      setSelectedCampaign('all');
      clearUrlCampaignParam();
      setSelectedType('all');
      setSelectedCr('all');
      setSearchQuery('');
    }
    setSelectedCreatureId(monsterId);
    window.setTimeout(() => {
      scrollActiveListItemIntoView(listContainerRef.current, monsterId);
    }, 30);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileInspectorOpen(true);
    }
  };

  const encounterRosterResolved = useMemo(() => {
    return encounter.items
      .map(item => {
        const entry = getEntryById(item.id);
        return entry
          ? { entry, count: item.count, initiative: item.initiative ?? null }
          : null;
      })
      .filter(
        (x): x is { entry: ArchiveEntry; count: number; initiative: number | null } => Boolean(x)
      );
  }, [encounter.items]);

  const sortedEncounterRoster = useMemo(() => {
    if (!encounter.sortByInitiative) return encounterRosterResolved;
    return [...encounterRosterResolved].sort((a, b) => {
      const initA = a.initiative ?? -999;
      const initB = b.initiative ?? -999;
      if (initB !== initA) return initB - initA;
      return a.entry.title.localeCompare(b.entry.title);
    });
  }, [encounterRosterResolved, encounter.sortByInitiative]);

  const orderedTurnIds = useMemo(() => {
    const allIds = sortedEncounterRoster.map(r => r.entry.id);
    if (!skipDefeated) return allIds;
    const standingIds = sortedEncounterRoster
      .filter(({ entry, count }) => {
        const defHp = getCreatureDefaultHp(entry);
        for (let idx = 0; idx < count; idx++) {
          if (encounter.getVitals(entry.id, idx, defHp).currentHp > 0) return true;
        }
        return false;
      })
      .map(r => r.entry.id);
    return standingIds.length > 0 ? standingIds : allIds;
  }, [sortedEncounterRoster, skipDefeated, encounter]);

  const savedHeroesRoster = useMemo(() => {
    if (typeof window === 'undefined') return [] as Array<{ level: number }>;
    try {
      const raw = window.localStorage.getItem('gothic_codex_character_roster_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((rec: { state?: { level?: number } }) => ({
          level: Math.max(1, Math.min(20, Number(rec?.state?.level) || 1))
        }))
        .filter((x: { level: number }) => Number.isFinite(x.level));
    } catch {
      return [];
    }
  }, [workbenchOpen]);

  const syncPartyFromSavedHeroes = () => {
    try {
      const raw = window.localStorage.getItem('gothic_codex_character_roster_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      const heroes = Array.isArray(parsed)
        ? parsed
            .map((rec: { state?: { level?: number } }) => Number(rec?.state?.level) || 1)
            .filter((lvl: number) => Number.isFinite(lvl) && lvl >= 1 && lvl <= 20)
        : [];
      if (heroes.length === 0) {
        setPartySyncNotice('No saved heroes in Builder Roster yet');
      } else {
        const nextSize = Math.max(1, Math.min(12, heroes.length));
        const avgLevel = Math.max(1, Math.min(20, Math.round(heroes.reduce((a, b) => a + b, 0) / heroes.length)));
        encounter.setPartySize(nextSize);
        encounter.setPartyLevel(avgLevel);
        setPartySyncNotice(`Synced ${heroes.length} hero${heroes.length > 1 ? 'es' : ''} (Avg Lv ${avgLevel})`);
      }
      window.setTimeout(() => setPartySyncNotice(null), 3000);
    } catch {
      // ignore storage errors
    }
  };

  const encounterSummary = useMemo(
    () => evaluateEncounter(encounterRosterResolved, encounter.partySize, encounter.partyLevel),
    [encounterRosterResolved, encounter.partySize, encounter.partyLevel]
  );

  const rollMonsterInitiative = (entry: ArchiveEntry) => {
    if (!dice) return;
    const mod = getCreatureInitiativeMod(entry);
    const formula = `1d20${mod >= 0 ? `+${mod}` : mod}`;
    const res = dice.roll(formula, `${entry.title} Initiative`);
    encounter.setCreatureInitiative(entry.id, res.total);
  };

  const rollAllInitiative = () => {
    if (!dice || encounterRosterResolved.length === 0) return;
    const requests = encounterRosterResolved.map(({ entry }) => {
      const mod = getCreatureInitiativeMod(entry);
      const formula = `1d20${mod >= 0 ? `+${mod}` : mod}`;
      return { formula, label: entry.title };
    });
    const batch = dice.rollBatch(requests, 'Encounter Initiative', 'list');
    const nextResults: Record<string, number> = {};
    let topId: string | null = null;
    let topInit = -999;

    encounterRosterResolved.forEach(({ entry }, idx) => {
      const rolledVal = batch.subRolls?.[idx]?.total ?? batch.rolls[idx] ?? 10;
      nextResults[entry.id] = rolledVal;
      if (rolledVal > topInit) {
        topInit = rolledVal;
        topId = entry.id;
      }
    });

    encounter.setAllInitiatives(nextResults, { enableSort: true, firstTurnId: topId });
  };

  const applyWorkbenchHpDelta = (
    monsterId: string,
    instanceIdx: number,
    defaultMaxHp: number,
    delta: number
  ) => {
    const currentVitals = encounter.getVitals(monsterId, instanceIdx, defaultMaxHp);
    if (delta < 0 && currentVitals.conditions.includes('Concentrating')) {
      const dmg = Math.abs(delta);
      const dc = Math.max(10, Math.floor(dmg / 2));
      const droppedToZero = currentVitals.currentHp + currentVitals.tempHp - dmg <= 0;
      setWbConcChecks(prev => ({
        ...prev,
        [monsterId]: { instanceIdx, damage: dmg, dc, droppedToZero }
      }));
    }
    encounter.updateVitals(monsterId, instanceIdx, defaultMaxHp, curr => {
      if (delta < 0) {
        let remainingDamage = Math.abs(delta);
        let nextTemp = curr.tempHp;
        let nextHp = curr.currentHp;
        if (nextTemp > 0) {
          const absorbed = Math.min(nextTemp, remainingDamage);
          nextTemp -= absorbed;
          remainingDamage -= absorbed;
        }
        if (remainingDamage > 0) {
          nextHp = Math.max(0, nextHp - remainingDamage);
        }
        return { ...curr, currentHp: nextHp, tempHp: nextTemp };
      }
      return {
        ...curr,
        currentHp: Math.min(curr.maxHp, curr.currentHp + delta)
      };
    });
  };

  const applyWorkbenchExactDelta = (
    monsterId: string,
    instanceIdx: number,
    defaultMaxHp: number,
    sign: 1 | -1
  ) => {
    const raw = wbExactHpMap[monsterId] || '';
    const amt = parseInt(raw, 10);
    if (!Number.isFinite(amt) || amt <= 0) return;
    applyWorkbenchHpDelta(monsterId, instanceIdx, defaultMaxHp, sign * amt);
    setWbExactHpMap(prev => ({ ...prev, [monsterId]: '' }));
  };

  const handleAdvanceTurn = (direction: 1 | -1) => {
    if (orderedTurnIds.length === 0) return;
    const currIdx = encounter.activeTurnMonsterId
      ? orderedTurnIds.indexOf(encounter.activeTurnMonsterId)
      : -1;
    let nextId: string;
    if (currIdx === -1) {
      nextId = direction === 1 ? orderedTurnIds[0] : orderedTurnIds[orderedTurnIds.length - 1];
    } else if (direction === 1) {
      nextId = orderedTurnIds[(currIdx + 1) % orderedTurnIds.length];
    } else {
      nextId =
        currIdx - 1 < 0
          ? encounter.round > 1
            ? orderedTurnIds[orderedTurnIds.length - 1]
            : orderedTurnIds[0]
          : orderedTurnIds[currIdx - 1];
    }

    encounter.advanceTurn(orderedTurnIds, direction);

    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      const isVisible = activeTab === 'monsters' && filteredEntries.some(e => e.id === nextId);
      if (!isVisible) {
        setActiveTab('monsters');
        setSelectedCampaign('all');
        clearUrlCampaignParam();
        setSelectedType('all');
        setSelectedCr('all');
        setSearchQuery('');
      }
      setSelectedCreatureId(nextId);
      window.setTimeout(() => {
        scrollActiveListItemIntoView(listContainerRef.current, nextId);
      }, 30);
    }
  };

  const resolveGrantors = (m: ArchiveEntry) => {
    const rawList: string[] = Array.isArray(m.granted_by)
      ? m.granted_by
      : Array.isArray(m.frontmatter?.granted_by)
        ? m.frontmatter.granted_by
        : [];
    const out: Array<{ id?: string; label: string }> = [];
    const seen = new Set<string>();
    for (const raw of rawList) {
      const cleanRaw = String(raw).replace(/^\[\[([^|\]]+)(?:\|([^\]]+))?\]\]$/, '$1').trim();
      const displayMatch = String(raw).match(/^\[\[[^|\]]+\|([^\]]+)\]\]$/);
      const target = getEntryById(cleanRaw);
      const key = (target?.id || cleanRaw).toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push({
        id: target?.id,
        label: displayMatch?.[1]?.trim() || target?.title || cleanRaw.split('/').pop() || cleanRaw
      });
    }
    return out;
  };

  const hasActiveFilters = Boolean(
    searchQuery ||
      selectedType !== 'all' ||
      (activeTab === 'monsters' ? selectedCampaign !== 'all' || selectedCr !== 'all' : selectedOrigin !== 'all')
  );

  // Dynamic Frontispiece Oil Plate (adapts smoothly to tab and realm selection)
  const heroPlate = useMemo(() => {
    if (activeTab === 'companions') {
      return {
        plate: ARCHIVAL_PLATES.bestiaryFamiliar,
        objectPos: 'object-[80%_44%]',
        washClass: 'bg-gradient-to-r from-[#0c0a0d]/95 via-[#0c0a0d]/62 to-violet-950/15',
        borderClass: 'border-violet-900/50',
        kickerClass: 'text-violet-200/90'
      };
    }
    if (selectedCampaign === 'curse-of-strahd') {
      return {
        plate: ARCHIVAL_PLATES.barovia,
        objectPos: 'object-[70%_36%]',
        washClass: 'bg-gradient-to-r from-[#0c090a]/95 via-[#0c090a]/62 to-rose-950/18',
        borderClass: 'border-rose-900/55',
        kickerClass: 'text-rose-200/90'
      };
    }
    if (selectedCampaign === 'ra-golvek') {
      return {
        plate: ARCHIVAL_PLATES.raGolvek,
        objectPos: 'object-[70%_40%]',
        washClass: 'bg-gradient-to-r from-[#0b0a09]/95 via-[#0b0a09]/62 to-amber-950/16',
        borderClass: 'border-stone-800/90',
        kickerClass: 'text-amber-200/90'
      };
    }
    if (selectedCampaign === 'vyrun') {
      return {
        plate: ARCHIVAL_PLATES.vyrun,
        objectPos: 'object-[68%_42%]',
        washClass: 'bg-gradient-to-r from-[#0a0b0a]/95 via-[#0a0b0a]/62 to-amber-950/14',
        borderClass: 'border-stone-800/90',
        kickerClass: 'text-amber-200/90'
      };
    }
    return {
      plate: ARCHIVAL_PLATES.bestiaryMenagerie,
      objectPos: 'object-[82%_44%]',
      washClass: 'bg-gradient-to-r from-[#0c0909]/95 via-[#0c0909]/60 to-rose-950/15',
      borderClass: 'border-stone-800/95',
      kickerClass: 'text-rose-200/85'
    };
  }, [activeTab, selectedCampaign]);

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-14 folio-enter">
      {/* Editorial Frontispiece Banner */}
      <header className={`relative rounded-md border overflow-hidden bg-[#0e0c0a] ${heroPlate.borderClass}`}>
        <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
          <img
            key={heroPlate.plate.src}
            src={heroPlate.plate.src}
            alt={heroPlate.plate.alt}
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover opacity-72 transition-opacity duration-500 ${heroPlate.objectPos}`}
          />
          <div className={`absolute inset-0 ${heroPlate.washClass}`} />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b0908]/95 via-[#0b0908]/35 to-[#0b0908]/30" />
        </div>

        <div className="relative z-10 px-6 pt-6 pb-5 sm:px-8 sm:pt-8 sm:pb-6 flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <div className={`text-[11px] font-sans tracking-wide drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] ${heroPlate.kickerClass}`}>
              {activeTab === 'companions' ? (
                <>
                  Bound Forms &amp; Pact Spirits
                  <span aria-hidden="true" className="mx-1.5 text-stone-500">·</span>
                  <span className="text-stone-300">{companions.length} registered</span>
                </>
              ) : (
                <>
                  Natural History &amp; Horrors
                  <span aria-hidden="true" className="mx-1.5 text-stone-500">·</span>
                  <span className="text-stone-300">
                    {selectedCampaign !== 'all' && selectedCampaign !== 'srd'
                      ? getCampaignDisplayName(selectedCampaign)
                      : selectedCampaign === 'srd'
                        ? 'SRD Core'
                        : 'All Campaign Realms'}
                  </span>
                </>
              )}
            </div>
            <h1 className="font-fantasy text-3xl sm:text-[2.35rem] font-medium text-stone-50 tracking-tight leading-[1.08] text-balance drop-shadow-[0_2px_12px_rgba(0,0,0,0.92)]">
              {activeTab === 'companions' ? 'Familiars & Companions' : 'Bestiary & Monster Manual'}
            </h1>
            <p className="font-serif italic text-[0.98rem] text-stone-300/95 leading-relaxed max-w-xl drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
              {activeTab === 'companions'
                ? 'Player-accessible familiars, conjured spirits, and pact forms linked to the spells and patrons that grant them.'
                : 'Rollable combat dossiers, legendary traits, and a live encounter workbench spanning Barovia, Ra Gol’vek, and Vyrun.'}
            </p>
          </div>

          <div className="flex flex-col md:items-end gap-1 shrink-0 drop-shadow-[0_1px_5px_rgba(0,0,0,0.95)]">
            <div className="font-mono tabular-nums text-xs text-stone-300">
              <strong className="text-stone-50 font-medium">{filteredEntries.length}</strong> of{' '}
              <strong className="text-stone-200 font-medium">{activePool.length}</strong>{' '}
              {activeTab === 'companions' ? 'forms' : 'specimens'}
            </div>
            <span className="hidden md:inline text-[11px] font-serif italic text-stone-400/90">
              {heroPlate.plate.caption}
            </span>
          </div>
        </div>

        {/* Integrated Hairline Mode Switch & Encounter Workbench Trigger */}
        <div className="relative z-10 px-6 sm:px-8 border-t border-stone-800/80 bg-[#0b0908]/75 backdrop-blur-xs flex flex-wrap items-center justify-between gap-3">
          <nav className="flex items-center gap-6 -mb-px" aria-label="Bestiary sections">
            <button
              type="button"
              onClick={() => handleSwitchTab('monsters')}
              className={`py-3 text-xs font-sans font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
                activeTab === 'monsters'
                  ? 'border-amber-400 text-amber-100'
                  : 'border-transparent text-stone-400 hover:text-stone-100'
              }`}
            >
              <span>Monsters</span>
              <span className="font-mono tabular-nums text-[11px] text-stone-400">{monsters.length}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchTab('companions')}
              className={`py-3 text-xs font-sans font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
                activeTab === 'companions'
                  ? 'border-violet-400 text-violet-100'
                  : 'border-transparent text-stone-400 hover:text-stone-100'
              }`}
            >
              <span>Familiars &amp; Companions</span>
              <span className="font-mono tabular-nums text-[11px] text-stone-400">{companions.length}</span>
            </button>
          </nav>

          {(activeTab === 'monsters' || encounterSummary.totalMonsters > 0) && (
            <button
              type="button"
              onClick={() => setWorkbenchOpen(prev => !prev)}
              className={`my-1.5 px-3 py-1.5 rounded-sm text-xs font-sans font-medium border transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
                workbenchOpen
                  ? 'bg-amber-950/65 border-amber-500/55 text-amber-100'
                  : 'bg-[#12100e]/90 border-stone-800 text-stone-200 hover:border-amber-500/45 hover:text-amber-100'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-amber-300" />
              <span>Encounter Workbench</span>
              {encounterSummary.totalMonsters > 0 && (
                <span className={`font-mono tabular-nums text-[11px] ${DIFFICULTY_TEXT_CLASS[encounterSummary.difficulty]}`}>
                  · {encounterSummary.totalMonsters} {encounterSummary.difficulty}
                </span>
              )}
              {workbenchOpen ? <ChevronUp className="w-3.5 h-3.5 text-stone-400" /> : <ChevronDown className="w-3.5 h-3.5 text-stone-400" />}
            </button>
          )}
        </div>
      </header>

      {/* Collapsible DM Encounter Difficulty & Combat Workbench */}
      {workbenchOpen && (
        <section
          ref={workbenchRef}
          id="encounter-workbench"
          aria-label="Encounter Difficulty Workbench"
          className="scroll-mt-20 rounded-md border border-stone-800/95 bg-[#0e0c0a] overflow-hidden divide-y divide-stone-800/80"
        >
          {/* Workbench Header & Controls */}
          <div className="px-4 py-3.5 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
            <div>
              <h2 className="font-fantasy text-base sm:text-lg font-medium text-stone-100 tracking-wide">
                DM Encounter Budget &amp; Combat Ledger
              </h2>
              <p className="text-xs font-serif italic text-stone-400 mt-0.5">
                Stage foes, roll initiative, step turns, and track live HP synced directly with every statblock.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-sans">
              <label className="inline-flex items-center gap-2 bg-[#090807] border border-stone-800 rounded-sm px-2.5 py-1.5">
                <span className="text-stone-400">Party</span>
                <select
                  value={encounter.partySize}
                  onChange={e => encounter.setPartySize(parseInt(e.target.value, 10))}
                  aria-label="Party size"
                  className="bg-transparent text-amber-200 font-mono tabular-nums font-medium focus:outline-none cursor-pointer"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
                    <option key={n} value={n} className="bg-[#0e0c0a]">{n} PCs</option>
                  ))}
                </select>
              </label>

              <label className="inline-flex items-center gap-2 bg-[#090807] border border-stone-800 rounded-sm px-2.5 py-1.5">
                <span className="text-stone-400">Avg Level</span>
                <select
                  value={encounter.partyLevel}
                  onChange={e => encounter.setPartyLevel(parseInt(e.target.value, 10))}
                  aria-label="Average party level"
                  className="bg-transparent text-amber-200 font-mono tabular-nums font-medium focus:outline-none cursor-pointer"
                >
                  {Array.from({ length: 20 }, (_, i) => i + 1).map(lvl => (
                    <option key={lvl} value={lvl} className="bg-[#0e0c0a]">Lv {lvl}</option>
                  ))}
                </select>
              </label>

              {savedHeroesRoster.length > 0 && (
                <button
                  type="button"
                  onClick={syncPartyFromSavedHeroes}
                  title="Calculate party size and average level from Saved Heroes in the Character Builder"
                  className="px-2.5 py-1.5 rounded-sm border border-stone-800 bg-[#090807] hover:border-amber-500/55 text-stone-200 hover:text-amber-200 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Users className="w-3.5 h-3.5 text-amber-300" />
                  <span>Sync Roster ({savedHeroesRoster.length})</span>
                </button>
              )}

              {partySyncNotice && (
                <span className="text-[11px] font-sans text-cyan-200">
                  {partySyncNotice}
                </span>
              )}

              {dice && encounterRosterResolved.length > 0 && (
                <button
                  type="button"
                  onClick={rollAllInitiative}
                  className="px-3 py-1.5 rounded-sm border border-amber-600/55 bg-amber-950/60 hover:bg-amber-900/60 text-amber-100 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <D20GothicIcon className="w-3.5 h-3.5 text-amber-300" />
                  <span>Roll All Init</span>
                </button>
              )}

              {encounterRosterResolved.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const hpMap: Record<string, number> = {};
                    encounterRosterResolved.forEach(({ entry }) => {
                      hpMap[entry.id] = getCreatureDefaultHp(entry);
                    });
                    encounter.resetCombat(hpMap);
                    setWbConcChecks({});
                  }}
                  title="Reset round, initiatives, HP, and conditions while keeping roster"
                  className="px-2.5 py-1.5 rounded-sm border border-stone-800 bg-[#090807] hover:border-stone-600 text-stone-300 hover:text-stone-100 text-xs flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}

              {encounterRosterResolved.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    encounter.clearEncounter();
                    setWbConcChecks({});
                    setWbExactHpMap({});
                  }}
                  className="px-2.5 py-1.5 rounded-sm border border-stone-800 bg-[#090807] hover:border-rose-700/70 text-rose-300 hover:text-rose-200 text-xs flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          {/* Encounter Budget Hairline Ledger + SVG Meter */}
          <div className="bg-[#0b0908]">
            <dl className="grid grid-cols-2 sm:grid-cols-5 gap-px bg-stone-800/65 text-xs font-sans">
              <div className="bg-[#0b0908] px-4 py-2.5">
                <dt className="text-[11px] font-serif italic text-stone-400">Difficulty</dt>
                <dd className={`mt-0.5 font-fantasy text-sm font-medium ${DIFFICULTY_TEXT_CLASS[encounterSummary.difficulty]}`}>
                  {encounterSummary.difficulty}
                </dd>
              </div>
              <div className="bg-[#0b0908] px-4 py-2.5">
                <dt className="text-[11px] font-serif italic text-stone-400">Adjusted XP</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-sm font-medium text-stone-100">
                  {encounterSummary.adjustedXp.toLocaleString()} XP
                </dd>
              </div>
              <div className="bg-[#0b0908] px-4 py-2.5">
                <dt className="text-[11px] font-serif italic text-stone-400">Base XP × Mult</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-sm text-stone-300">
                  {encounterSummary.rawXp.toLocaleString()} × {encounterSummary.multiplier}
                </dd>
              </div>
              <div className="bg-[#0b0908] px-4 py-2.5 col-span-2">
                <dt className="text-[11px] font-serif italic text-stone-400">
                  Thresholds (Easy · Medium · Hard · Deadly)
                </dt>
                <dd className="mt-0.5 font-mono tabular-nums text-xs text-stone-300">
                  <span className="text-cyan-200/90">{encounterSummary.thresholds.easy.toLocaleString()}</span>
                  <span aria-hidden="true" className="mx-1.5 text-stone-600">·</span>
                  <span>{encounterSummary.thresholds.medium.toLocaleString()}</span>
                  <span aria-hidden="true" className="mx-1.5 text-stone-600">·</span>
                  <span className="text-amber-200">{encounterSummary.thresholds.hard.toLocaleString()}</span>
                  <span aria-hidden="true" className="mx-1.5 text-stone-600">·</span>
                  <span className="text-rose-300 font-medium">{encounterSummary.thresholds.deadly.toLocaleString()}</span>
                </dd>
              </div>
            </dl>
            <div className="h-1 w-full bg-stone-900">
              <svg viewBox="0 0 100 4" preserveAspectRatio="none" className="w-full h-full block" aria-hidden="true">
                <rect
                  x="0"
                  y="0"
                  width={Math.max(0, Math.min(100, encounterSummary.progressPct))}
                  height="4"
                  fill={DIFFICULTY_BAR_HEX[encounterSummary.difficulty] || '#f59e0b'}
                />
              </svg>
            </div>
          </div>

          {/* Turn Tracker Bar */}
          {sortedEncounterRoster.length > 0 && (
            <div className="px-4 py-2.5 sm:px-5 bg-[#0e0c0a] flex flex-wrap items-center justify-between gap-2.5 text-xs font-sans">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono tabular-nums text-amber-200 font-medium">
                  Round {encounter.round}
                </span>
                <div className="inline-flex items-center border border-stone-800 rounded-xs divide-x divide-stone-800 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => handleAdvanceTurn(-1)}
                    className="px-2.5 py-1 bg-[#090807] hover:bg-stone-800 text-stone-200 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev turn</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdvanceTurn(1)}
                    className="px-3 py-1 bg-amber-950/75 hover:bg-amber-900/70 text-amber-100 font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Next turn</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSkipDefeated(prev => !prev)}
                  className={`px-2.5 py-1 rounded-xs border text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    skipDefeated
                      ? 'bg-amber-950/45 border-amber-700/55 text-amber-200'
                      : 'bg-[#090807] border-stone-800 text-stone-400 hover:text-stone-200'
                  }`}
                  title="Skip creatures whose staged instances are all at 0 HP when stepping turns"
                >
                  Skip 0 HP: {skipDefeated ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() => encounter.setSortByInitiative(!encounter.sortByInitiative)}
                  className={`px-2.5 py-1 rounded-xs border text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    encounter.sortByInitiative
                      ? 'bg-cyan-950/50 border-cyan-700/55 text-cyan-200'
                      : 'bg-[#090807] border-stone-800 text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <ArrowUpDown className="w-3 h-3" />
                  <span>Order: {encounter.sortByInitiative ? 'Initiative' : 'Staged'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Staged Combatants Unified Hairline Grid */}
          {sortedEncounterRoster.length === 0 ? (
            <div className="px-5 py-6 text-xs font-serif italic text-stone-400 text-center bg-[#0b0908]">
              Select <span className="not-italic font-sans text-amber-200">+ Encounter</span> on any monster below to stage combatants here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-stone-800/70">
              {sortedEncounterRoster.map(({ entry, count, initiative }) => {
                const cr = entry.cr ?? entry.frontmatter?.cr ?? '0';
                const ac = entry.ac ?? entry.frontmatter?.ac ?? '—';
                const xp = getCreatureXp(entry);
                const initMod = getCreatureInitiativeMod(entry);
                const conSaveMod = getCreatureConSaveMod(entry);
                const conSaveLabel = conSaveMod >= 0 ? `+${conSaveMod}` : `${conSaveMod}`;
                const defaultMaxHp = getCreatureDefaultHp(entry);
                const safeInstIdx = Math.min(wbInstanceMap[entry.id] || 0, Math.max(0, count - 1));
                const vitals = encounter.getVitals(entry.id, safeInstIdx, defaultMaxHp);
                const exactAmt = wbExactHpMap[entry.id] || '';
                const concPrompt = wbConcChecks[entry.id];
                const showConcPrompt = Boolean(
                  concPrompt &&
                    concPrompt.instanceIdx === safeInstIdx &&
                    vitals.conditions.includes('Concentrating')
                );
                const hpPct =
                  vitals.maxHp > 0
                    ? Math.max(0, Math.min(100, Math.round((vitals.currentHp / vitals.maxHp) * 100)))
                    : 0;
                const hpFillHex =
                  hpPct <= 25 ? '#f43f5e' : hpPct <= 55 ? '#f59e0b' : '#67e8f9';
                const isActiveTurn = encounter.activeTurnMonsterId === entry.id;
                const allDefeated = Array.from({ length: count }, (_, idx) =>
                  encounter.getVitals(entry.id, idx, defaultMaxHp).currentHp
                ).every(hp => hp <= 0);

                return (
                  <div
                    key={entry.id}
                    className={`p-3.5 flex flex-col justify-between gap-2.5 text-xs font-sans transition-colors ${
                      isActiveTurn
                        ? 'bg-[#1a150e] ring-1 ring-inset ring-amber-500/60'
                        : allDefeated
                          ? 'bg-[#0b0908] opacity-65'
                          : 'bg-[#0d0b09]'
                    }`}
                  >
                    {/* Header Row */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        {(isActiveTurn || allDefeated) && (
                          <div className="text-[10px] font-mono">
                            {isActiveTurn && <span className="text-amber-300">Active turn</span>}
                            {isActiveTurn && allDefeated && <span className="text-stone-600 mx-1">·</span>}
                            {allDefeated && <span className="text-rose-300">Defeated</span>}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            encounter.setActiveTurnMonsterId(entry.id);
                            inspectStagedMonster(entry.id);
                          }}
                          className="text-left min-w-0 group cursor-pointer block w-full"
                        >
                          <span
                            className={`font-fantasy font-medium text-[0.9rem] group-hover:text-amber-200 truncate transition-colors block ${
                              allDefeated ? 'text-stone-400 line-through' : 'text-stone-100'
                            }`}
                          >
                            {entry.title}
                          </span>
                        </button>
                        <div className="text-[11px] font-mono tabular-nums text-stone-400 truncate">
                          CR {cr} · AC {ac} · {(xp * count).toLocaleString()} XP
                        </div>
                      </div>

                      <div className="inline-flex items-center border border-stone-800 rounded-xs divide-x divide-stone-800 shrink-0 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => encounter.setMonsterCount(entry.id, count - 1, defaultMaxHp)}
                          aria-label={`Remove one ${entry.title}`}
                          className="w-6 h-6 bg-[#12100e] hover:bg-stone-800 text-stone-300 flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center font-mono tabular-nums text-amber-200 bg-[#0b0908] leading-6">
                          {count}
                        </span>
                        <button
                          type="button"
                          onClick={() => encounter.setMonsterCount(entry.id, count + 1, defaultMaxHp)}
                          aria-label={`Add one more ${entry.title}`}
                          className="w-6 h-6 bg-[#12100e] hover:bg-stone-800 text-stone-300 flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Initiative + Instance Tabs */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        {dice && (
                          <button
                            type="button"
                            onClick={() => rollMonsterInitiative(entry)}
                            className="px-1.5 py-0.5 rounded-xs bg-[#12100e] hover:bg-stone-800 border border-stone-800 hover:border-amber-500/50 text-[10px] font-mono tabular-nums text-amber-200 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <D20GothicIcon className="w-2.5 h-2.5 text-amber-300" />
                            <span>Init {initMod >= 0 ? `+${initMod}` : initMod}</span>
                          </button>
                        )}
                        <input
                          type="number"
                          min={-10}
                          max={50}
                          placeholder="—"
                          value={initiative ?? ''}
                          onChange={e => {
                            const rawVal = e.target.value.trim();
                            encounter.setCreatureInitiative(
                              entry.id,
                              rawVal === '' ? null : parseInt(rawVal, 10)
                            );
                          }}
                          aria-label={`${entry.title} initiative`}
                          className="w-11 px-1.5 py-0.5 rounded-xs bg-[#12100e] border border-stone-800 focus:border-amber-500/70 text-[10px] font-mono tabular-nums text-cyan-200 font-medium text-center focus:outline-none"
                        />
                      </div>

                      {count > 1 && (
                        <div className="flex flex-wrap items-center gap-1">
                          {Array.from({ length: count }, (_, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setWbInstanceMap(prev => ({ ...prev, [entry.id]: idx }))}
                              className={`px-1.5 py-0.5 rounded-xs text-[10px] font-mono tabular-nums border cursor-pointer ${
                                idx === safeInstIdx
                                  ? 'bg-amber-950/75 text-amber-100 border-amber-500/55 font-medium'
                                  : 'bg-[#12100e] text-stone-400 border-stone-800 hover:text-stone-200'
                              }`}
                            >
                              #{idx + 1}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Live Synced HP Controls */}
                    <div className="space-y-1.5 pt-2 border-t border-stone-800/70">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono tabular-nums text-[11px] text-stone-100">
                          {count > 1 ? `#${safeInstIdx + 1} ` : ''}HP {vitals.currentHp}/{vitals.maxHp}
                          {vitals.tempHp > 0 && <span className="text-cyan-200 ml-1">(+{vitals.tempHp})</span>}
                        </span>
                        <div className="inline-flex items-center border border-stone-800 rounded-xs divide-x divide-stone-800 overflow-hidden">
                          {[-5, -1, +1, +5].map(delta => (
                            <button
                              key={delta}
                              type="button"
                              onClick={() => applyWorkbenchHpDelta(entry.id, safeInstIdx, defaultMaxHp, delta)}
                              className={`px-1.5 py-0.5 text-[10px] font-mono tabular-nums cursor-pointer ${
                                delta < 0
                                  ? 'bg-rose-950/35 text-rose-200 hover:bg-rose-900/55'
                                  : 'bg-amber-950/35 text-amber-200 hover:bg-amber-900/55'
                              }`}
                            >
                              {delta > 0 ? `+${delta}` : delta}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-1.5">
                        <input
                          type="number"
                          min={1}
                          max={999}
                          placeholder="Exact"
                          value={exactAmt}
                          onChange={e =>
                            setWbExactHpMap(prev => ({ ...prev, [entry.id]: e.target.value }))
                          }
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              applyWorkbenchExactDelta(entry.id, safeInstIdx, defaultMaxHp, -1);
                            }
                          }}
                          aria-label={`${entry.title} exact HP delta`}
                          className="w-16 px-1.5 py-0.5 rounded-xs bg-[#12100e] border border-stone-800 focus:border-amber-500/70 text-[10px] font-mono tabular-nums text-stone-100 placeholder:text-stone-500 text-center focus:outline-none"
                        />
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => applyWorkbenchExactDelta(entry.id, safeInstIdx, defaultMaxHp, -1)}
                            disabled={!exactAmt || parseInt(exactAmt, 10) <= 0}
                            className="px-2 py-0.5 rounded-xs text-[10px] font-mono border border-rose-800/65 bg-rose-950/50 text-rose-200 hover:bg-rose-900/65 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                          >
                            −Dmg
                          </button>
                          <button
                            type="button"
                            onClick={() => applyWorkbenchExactDelta(entry.id, safeInstIdx, defaultMaxHp, 1)}
                            disabled={!exactAmt || parseInt(exactAmt, 10) <= 0}
                            className="px-2 py-0.5 rounded-xs text-[10px] font-mono border border-amber-700/60 bg-amber-950/50 text-amber-200 hover:bg-amber-900/65 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                          >
                            +Heal
                          </button>
                        </div>
                      </div>

                      <div className="h-1 w-full bg-stone-900 overflow-hidden">
                        <svg viewBox="0 0 100 4" preserveAspectRatio="none" className="w-full h-full block" aria-hidden="true">
                          <rect x="0" y="0" width={hpPct} height="4" fill={hpFillHex} />
                        </svg>
                      </div>
                    </div>

                    {showConcPrompt && concPrompt && (
                      <div className="px-2 py-1.5 rounded-xs border border-cyan-700/55 bg-[#0d191c] flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                        <span className="inline-flex items-center gap-1 text-cyan-100">
                          <ShieldAlert className="w-3 h-3 text-cyan-300 shrink-0" />
                          {concPrompt.droppedToZero ? (
                            <span className="text-rose-200">0 HP · Conc. broken</span>
                          ) : (
                            <span>
                              DC <strong className="font-mono tabular-nums text-cyan-200 font-medium">{concPrompt.dc}</strong> CON ({concPrompt.damage})
                            </span>
                          )}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {!concPrompt.droppedToZero && dice && (
                            <button
                              type="button"
                              onClick={() =>
                                dice.roll(
                                  `1d20${conSaveLabel}`,
                                  `${entry.title}${count > 1 ? ` #${safeInstIdx + 1}` : ''}: Conc. Save (DC ${concPrompt.dc})`
                                )
                              }
                              className="px-1.5 py-0.5 rounded-xs bg-cyan-950/75 hover:bg-cyan-900/60 border border-cyan-600/55 text-cyan-100 font-mono tabular-nums cursor-pointer whitespace-nowrap shrink-0"
                            >
                              CON {conSaveLabel}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              encounter.toggleCondition(entry.id, safeInstIdx, defaultMaxHp, 'Concentrating');
                              setWbConcChecks(prev => {
                                const next = { ...prev };
                                delete next[entry.id];
                                return next;
                              });
                            }}
                            className="px-1.5 py-0.5 rounded-xs bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/60 text-rose-200 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Drop
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setWbConcChecks(prev => {
                                const next = { ...prev };
                                delete next[entry.id];
                                return next;
                              })
                            }
                            aria-label={`Dismiss ${entry.title} concentration check`}
                            className="p-0.5 text-cyan-300/80 hover:text-cyan-100 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Quick Conditions */}
                    <div className="flex flex-wrap gap-1">
                      {WORKBENCH_QUICK_CONDITIONS.map(cond => {
                        const active = vitals.conditions.includes(cond);
                        return (
                          <button
                            key={cond}
                            type="button"
                            onClick={() => {
                              if (cond === 'Concentrating' && active && concPrompt?.instanceIdx === safeInstIdx) {
                                setWbConcChecks(prev => {
                                  const next = { ...prev };
                                  delete next[entry.id];
                                  return next;
                                });
                              }
                              encounter.toggleCondition(entry.id, safeInstIdx, defaultMaxHp, cond);
                            }}
                            className={`px-1.5 py-0.5 rounded-xs text-[10px] font-sans border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              active
                                ? cond === 'Concentrating'
                                  ? 'bg-cyan-950/65 border-cyan-500/55 text-cyan-100 font-medium'
                                  : 'bg-rose-950/65 border-rose-500/55 text-rose-100 font-medium'
                                : 'bg-[#12100e] border-stone-800/90 text-stone-400 hover:text-stone-200'
                            }`}
                          >
                            {cond === 'Concentrating' ? 'Conc' : cond}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Unified Filter & Search Strip */}
      <div className="rounded-md border border-stone-800/90 bg-[#0e0c0a] divide-y divide-stone-800/80">
        {/* Search + Dropdown Controls */}
        <div className="p-3 sm:px-4 flex flex-col lg:flex-row lg:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-500 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'companions'
                  ? 'Search familiars, granting spells, patrons, or types…'
                  : 'Search creature name, trait, action, or monster type…'
              }
              className="w-full pl-9 pr-8 py-1.5 rounded-sm bg-[#090807] border border-stone-800 focus:border-amber-500/65 text-stone-100 placeholder:text-stone-500 text-xs focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-sans shrink-0">
            <select
              value={selectedType}
              onChange={e => setSelectedType(e.target.value)}
              aria-label="Filter by creature type"
              className="bg-[#090807] border border-stone-800 rounded-sm px-2.5 py-1.5 text-stone-200 text-xs focus:outline-none focus:border-amber-500/65 capitalize cursor-pointer"
            >
              <option value="all">All types</option>
              {availableTypes.map(t => (
                <option key={t} value={t} className="capitalize">
                  {t}
                </option>
              ))}
            </select>

            {activeTab === 'monsters' && (
              <select
                value={selectedCr}
                onChange={e => setSelectedCr(e.target.value)}
                aria-label="Filter by Challenge Rating"
                className="bg-[#090807] border border-stone-800 rounded-sm px-2.5 py-1.5 text-stone-200 text-xs font-mono focus:outline-none focus:border-amber-500/65 cursor-pointer"
              >
                <option value="all">All CR</option>
                {availableCrs.map(cr => (
                  <option key={cr} value={cr}>
                    CR {cr}
                  </option>
                ))}
              </select>
            )}

            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as 'name' | 'cr_asc' | 'cr_desc' | 'ac_desc' | 'hp_desc')}
              aria-label="Sort creatures"
              className="bg-[#090807] border border-stone-800 rounded-sm px-2.5 py-1.5 text-stone-200 text-xs focus:outline-none focus:border-amber-500/65 cursor-pointer"
            >
              <option value="name">Sort: Name (A–Z)</option>
              <option value="cr_asc">Sort: CR Low–High</option>
              <option value="cr_desc">Sort: CR High–Low</option>
              <option value="ac_desc">Sort: AC High–Low</option>
              <option value="hp_desc">Sort: HP High–Low</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCampaign('all');
                  clearUrlCampaignParam();
                  setSelectedOrigin('all');
                  setSelectedType('all');
                  setSelectedCr('all');
                  setSearchQuery('');
                }}
                className="text-xs text-amber-300 hover:text-amber-100 underline underline-offset-4 px-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Realm / Origin Hairline Tabs */}
        {activeTab === 'monsters' ? (
          <div className="px-3.5 py-2 bg-[#0b0908]/65 flex items-center gap-1 overflow-x-auto text-xs font-sans">
            <span className="text-[11px] font-serif italic text-stone-400 mr-2 shrink-0">
              Realm
            </span>
            {REALM_TABS.map(realm => {
              const active = selectedCampaign === realm.id;
              return (
                <button
                  key={realm.id}
                  type="button"
                  onClick={() => {
                    setSelectedCampaign(realm.id);
                    if (realm.id === 'all') clearUrlCampaignParam();
                  }}
                  className={`px-2.5 py-1 rounded-xs text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 border-b ${
                    active
                      ? 'bg-stone-800/75 text-amber-200 border-amber-400/80 font-medium'
                      : 'text-stone-400 border-transparent hover:text-stone-100 hover:bg-stone-900/70'
                  }`}
                >
                  {realm.label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="px-3.5 py-2 bg-[#0b0908]/65 flex items-center gap-1 overflow-x-auto text-xs font-sans">
            <span className="text-[11px] font-serif italic text-stone-400 mr-2 shrink-0">
              Origin
            </span>
            <button
              type="button"
              onClick={() => setSelectedOrigin('all')}
              className={`px-2.5 py-1 rounded-xs text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 border-b ${
                selectedOrigin === 'all'
                  ? 'bg-stone-800/75 text-violet-200 border-violet-400/80 font-medium'
                  : 'text-stone-400 border-transparent hover:text-stone-100 hover:bg-stone-900/70'
              }`}
            >
              All Sources
            </button>
            {companionOrigins.map(orig => {
              const active = selectedOrigin === orig.key;
              return (
                <button
                  key={orig.key}
                  type="button"
                  onClick={() => setSelectedOrigin(orig.key)}
                  className={`px-2.5 py-1 rounded-xs text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 border-b ${
                    active
                      ? 'bg-stone-800/75 text-violet-200 border-violet-400/80 font-medium'
                      : 'text-stone-400 border-transparent hover:text-stone-100 hover:bg-stone-900/70'
                  }`}
                >
                  {orig.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Master-Detail Split Exhibition */}
      {filteredEntries.length === 0 ? (
        <div className="p-12 text-center rounded-md border border-stone-800/90 bg-[#0e0c0a] space-y-2">
          <h3 className="font-fantasy text-lg font-medium text-stone-200">
            {activeTab === 'companions'
              ? 'No familiars or companions match your filter'
              : 'No monsters match your filter'}
          </h3>
          <p className="text-xs font-serif italic text-stone-400">
            Try clearing a creature type, challenge rating, realm, or search term.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Chiaroscuro Specimen Ledger */}
          <div
            ref={listContainerRef}
            className="lg:col-span-5 rounded-md border border-stone-800/90 bg-stone-800/55 overflow-hidden grid grid-cols-1 gap-px"
          >
            {filteredEntries.map(creature => {
              const isSelected = activeCreature?.id === creature.id;
              const isStrahd = creature.campaign_id === 'curse-of-strahd' || creature.id.includes('strahd');
              const isCompanion = activeTab === 'companions';
              const atm = resolveCreatureAtmosphere(creature);
              const cr = creature.cr ?? creature.frontmatter?.cr;
              const ac = creature.ac || creature.frontmatter?.ac || '10';
              const hp = creature.hp || creature.frontmatter?.hp || '—';
              const monsterType = creature.monster_type || creature.frontmatter?.type || 'creature';
              const size = creature.size || creature.frontmatter?.size || 'Medium';
              const grantors = isCompanion ? resolveGrantors(creature) : [];
              const stagedCount = encounter.items.find(i => i.id === creature.id)?.count || 0;
              const creatureDefaultHp = getCreatureDefaultHp(creature);

              const activeRing = isStrahd
                ? 'ring-1 ring-inset ring-rose-400/70'
                : isCompanion
                  ? 'ring-1 ring-inset ring-violet-400/70'
                  : 'ring-1 ring-inset ring-amber-400/70';

              return (
                <div
                  key={creature.id}
                  data-entry-id={creature.id}
                  onClick={() => handleSelectCreature(creature)}
                  className={`group relative overflow-hidden px-4 py-3.5 transition-colors cursor-pointer ${
                    atm.fallbackBgClass
                  } ${isSelected ? activeRing : ''}`}
                >
                  {/* Bespoke Chiaroscuro Painted Backdrop */}
                  <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
                    <div className={`w-full h-full ${atm.flipped ? '-scale-x-100' : ''}`}>
                      <img
                        src={atm.plate.src}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover transition-all duration-500 group-hover:scale-[1.05] ${
                          isSelected ? 'opacity-46' : 'opacity-28 group-hover:opacity-42'
                        } ${atm.objectPos}`}
                      />
                    </div>
                    <div className={`absolute inset-0 ${atm.washClass}`} />
                    <div
                      className={`absolute inset-0 bg-gradient-to-r ${
                        isSelected
                          ? 'from-[#110e0c]/92 via-[#110e0c]/74 to-[#110e0c]/32'
                          : 'from-[#0d0b09]/96 via-[#0d0b09]/82 to-[#0d0b09]/45'
                      }`}
                    />
                  </div>

                  {/* Specimen Row Content */}
                  <div className="relative z-10 space-y-2 drop-shadow-[0_1px_4px_rgba(0,0,0,0.92)]">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className={`text-[10px] font-sans tracking-wide truncate ${atm.accentTextClass}`}>
                          {atm.disciplineLabel}
                          {creature.campaign_id ? ` · ${getCampaignDisplayName(creature.campaign_id)}` : ''}
                        </div>
                        <h3
                          className={`font-fantasy font-medium text-[1.02rem] leading-snug truncate mt-0.5 ${
                            isSelected ? 'text-stone-50' : 'text-stone-100 group-hover:text-amber-100'
                          }`}
                        >
                          {creature.title}
                        </h3>
                        <div className="text-xs font-serif italic text-stone-300/90 capitalize truncate">
                          {size} {monsterType}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0" onClick={e => e.stopPropagation()}>
                        {cr !== null && cr !== undefined && cr !== '' && (
                          <span
                            className={`font-mono tabular-nums text-[11px] font-medium pr-1 ${
                              isStrahd ? 'text-rose-200' : isCompanion ? 'text-violet-200' : 'text-amber-200'
                            }`}
                          >
                            CR {cr}
                          </span>
                        )}
                        <PinToggleButton entryId={creature.id} entryTitle={creature.title} compact />
                      </div>
                    </div>

                    {/* Unboxed Vitals + Stage Stepper */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-stone-800/70 text-[11px]">
                      <div className="font-mono tabular-nums text-stone-300 truncate">
                        <span>AC {ac}</span>
                        <span aria-hidden="true" className="mx-1.5 text-stone-500">·</span>
                        <span>HP {hp}</span>
                      </div>

                      {!isCompanion &&
                        (stagedCount > 0 ? (
                          <div
                            className="inline-flex items-center border border-amber-600/55 bg-[#0e0b08]/90 rounded-xs divide-x divide-amber-800/50 overflow-hidden"
                            onClick={e => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => encounter.setMonsterCount(creature.id, stagedCount - 1, creatureDefaultHp)}
                              aria-label={`Remove one ${creature.title} from encounter`}
                              className="w-5 h-5 hover:bg-stone-800 text-amber-200 flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-2.5 h-2.5" />
                            </button>
                            <span className="font-mono tabular-nums text-amber-200 px-1.5 leading-5">
                              {stagedCount}
                            </span>
                            <button
                              type="button"
                              onClick={() => encounter.addMonster(creature.id, creatureDefaultHp)}
                              aria-label={`Add one more ${creature.title} to encounter`}
                              className="w-5 h-5 hover:bg-stone-800 text-amber-200 flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              encounter.addMonster(creature.id, creatureDefaultHp);
                            }}
                            className="px-2 py-0.5 rounded-xs bg-[#0d0b09]/85 hover:bg-amber-950/70 border border-stone-700/80 hover:border-amber-500/55 text-[11px] font-sans text-stone-200 hover:text-amber-100 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Plus className="w-3 h-3 text-amber-300" />
                            <span>Encounter</span>
                          </button>
                        ))}
                    </div>

                    {grantors.length > 0 && (
                      <div
                        className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]"
                        onClick={e => e.stopPropagation()}
                      >
                        <span className="font-serif italic text-stone-400">Granted by</span>
                        {grantors.slice(0, 2).map((gb, idx) =>
                          gb.id ? (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => onSelectMonster(gb.id!)}
                              className="text-violet-200 hover:text-stone-50 underline decoration-violet-500/45 underline-offset-2 inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Link2 className="w-2.5 h-2.5 text-violet-300/80" />
                              <span>{gb.label}</span>
                            </button>
                          ) : (
                            <span key={idx} className="text-stone-300">
                              {gb.label}
                            </span>
                          )
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Sticky Statblock Folio (Desktop) */}
          <div className="hidden lg:block lg:col-span-7 lg:sticky lg:top-6 space-y-2.5">
            {activeCreature && (
              <>
                <div className="rounded-md border border-stone-800/90 bg-[#0e0c0a] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-sans">
                  <div className="flex items-center gap-1.5">
                    <div className="inline-flex items-center border border-stone-800 rounded-xs divide-x divide-stone-800 overflow-hidden">
                      <button
                        type="button"
                        onClick={goPrevCreature}
                        disabled={!canGoPrev}
                        aria-label="Previous creature"
                        title="Previous creature (Up Arrow)"
                        className="p-1.5 bg-[#090807] text-stone-300 hover:text-amber-200 hover:bg-stone-800/70 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={goNextCreature}
                        disabled={!canGoNext}
                        aria-label="Next creature"
                        title="Next creature (Down Arrow)"
                        className="p-1.5 bg-[#090807] text-stone-300 hover:text-amber-200 hover:bg-stone-800/70 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="px-1 font-mono tabular-nums text-[11px] text-stone-400">
                      {activeIndex + 1} / {filteredEntries.length}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeTab === 'monsters' && encounterSummary.totalMonsters > 0 && (
                      <button
                        type="button"
                        onClick={openWorkbenchAndScroll}
                        className={`px-2.5 py-1 rounded-xs border border-stone-800 bg-[#090807] hover:border-amber-500/45 text-[11px] font-mono tabular-nums flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${DIFFICULTY_TEXT_CLASS[encounterSummary.difficulty]}`}
                      >
                        <Users className="w-3 h-3" />
                        <span>{encounterSummary.totalMonsters} · {encounterSummary.difficulty}</span>
                      </button>
                    )}

                    <PinToggleButton entryId={activeCreature.id} entryTitle={activeCreature.title} />

                    {activeTab === 'monsters' && (() => {
                      const activeStaged = encounter.items.find(i => i.id === activeCreature.id)?.count || 0;
                      const activeDefaultHp = getCreatureDefaultHp(activeCreature);
                      return activeStaged > 0 ? (
                        <div className="inline-flex items-center border border-amber-600/55 bg-amber-950/35 rounded-xs divide-x divide-amber-800/50 text-xs overflow-hidden">
                          <button
                            type="button"
                            onClick={() => encounter.setMonsterCount(activeCreature.id, activeStaged - 1, activeDefaultHp)}
                            aria-label={`Remove one ${activeCreature.title} from encounter`}
                            className="p-1.5 hover:bg-stone-800 text-amber-200 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-mono tabular-nums text-amber-200 px-2 whitespace-nowrap">
                            {activeStaged} staged
                          </span>
                          <button
                            type="button"
                            onClick={() => encounter.addMonster(activeCreature.id, activeDefaultHp)}
                            aria-label={`Add one more ${activeCreature.title} to encounter`}
                            className="p-1.5 hover:bg-stone-800 text-amber-200 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => encounter.addMonster(activeCreature.id, activeDefaultHp)}
                          className="px-2.5 py-1.5 rounded-xs bg-[#090807] border border-stone-800 hover:border-amber-500/55 text-stone-200 hover:text-amber-200 font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5 text-amber-300" />
                          <span>Add to Encounter</span>
                        </button>
                      );
                    })()}

                    <button
                      type="button"
                      onClick={() => onSelectMonster(activeCreature.id)}
                      className="px-3 py-1.5 rounded-xs bg-amber-950/75 hover:bg-amber-900/70 border border-amber-500/55 text-amber-100 font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>Open Entry</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <MonsterStatblock entry={activeCreature} onNavigate={onSelectMonster} />
              </>
            )}
          </div>
        </div>
      )}

      {/* Mobile Inspector Modal */}
      {mobileInspectorOpen && activeCreature && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-2.5"
          onClick={() => setMobileInspectorOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-md border border-stone-700/90 bg-[#0d0b09] p-3.5 space-y-3 shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-stone-800">
              <div className="flex flex-wrap items-center gap-2">
                <PinToggleButton entryId={activeCreature.id} entryTitle={activeCreature.title} />
                {activeTab === 'monsters' && encounterSummary.totalMonsters > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileInspectorOpen(false);
                      openWorkbenchAndScroll();
                    }}
                    className={`px-2 py-1 rounded-xs border border-stone-800 bg-[#12100e] text-[11px] font-mono tabular-nums flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${DIFFICULTY_TEXT_CLASS[encounterSummary.difficulty]}`}
                  >
                    <Users className="w-3 h-3" />
                    <span>{encounterSummary.totalMonsters} · Workbench</span>
                  </button>
                )}
                {activeTab === 'monsters' && (() => {
                  const activeStaged = encounter.items.find(i => i.id === activeCreature.id)?.count || 0;
                  const activeDefaultHp = getCreatureDefaultHp(activeCreature);
                  return activeStaged > 0 ? (
                    <div className="inline-flex items-center border border-amber-600/55 bg-amber-950/35 rounded-xs divide-x divide-amber-800/50 text-xs overflow-hidden">
                      <button
                        type="button"
                        onClick={() => encounter.setMonsterCount(activeCreature.id, activeStaged - 1, activeDefaultHp)}
                        aria-label={`Remove one ${activeCreature.title} from encounter`}
                        className="p-1 hover:bg-stone-800 text-amber-200 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono tabular-nums text-amber-200 px-2 whitespace-nowrap">
                        {activeStaged}
                      </span>
                      <button
                        type="button"
                        onClick={() => encounter.addMonster(activeCreature.id, activeDefaultHp)}
                        aria-label={`Add one more ${activeCreature.title} to encounter`}
                        className="p-1 hover:bg-stone-800 text-amber-200 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => encounter.addMonster(activeCreature.id, activeDefaultHp)}
                      className="px-2.5 py-1 rounded-xs bg-[#12100e] border border-stone-800 hover:border-amber-500/55 text-amber-200 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Encounter</span>
                    </button>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => {
                    setMobileInspectorOpen(false);
                    onSelectMonster(activeCreature.id);
                  }}
                  className="px-3 py-1 rounded-xs bg-amber-950/75 border border-amber-500/55 text-amber-100 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Full Entry</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setMobileInspectorOpen(false)}
                aria-label="Close statblock modal"
                className="p-1 rounded-xs text-stone-400 hover:text-stone-50 hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <MonsterStatblock
              entry={activeCreature}
              onNavigate={id => {
                setMobileInspectorOpen(false);
                onSelectMonster(id);
              }}
            />
          </div>
        </div>
      )}

      {/* Floating Quick-Return Encounter Bar when Workbench is closed or scrolled away */}
      {encounterSummary.totalMonsters > 0 && (!workbenchOpen || !workbenchInView) && (
        <div className={`fixed bottom-4 left-4 ${sidebarCollapsed ? 'lg:left-4' : 'lg:left-72'} z-30 transition-[left] duration-200 print:hidden`}>
          <button
            type="button"
            onClick={openWorkbenchAndScroll}
            className="flex items-center gap-2.5 rounded-sm border border-amber-600/55 bg-[#120f0c]/96 hover:bg-[#1a1510] px-3.5 py-2 text-xs font-sans font-medium text-stone-100 shadow-2xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <CrossedSwords className="w-3.5 h-3.5 text-amber-300" />
            <span>Encounter</span>
            <span aria-hidden="true" className="text-stone-600">·</span>
            <span className={`font-mono tabular-nums ${DIFFICULTY_TEXT_CLASS[encounterSummary.difficulty]}`}>
              {encounterSummary.totalMonsters} {encounterSummary.difficulty}
            </span>
            {(encounter.round > 1 || encounter.activeTurnMonsterId) && (
              <>
                <span aria-hidden="true" className="text-stone-600">·</span>
                <span className="font-mono tabular-nums text-stone-300">R{encounter.round}</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
