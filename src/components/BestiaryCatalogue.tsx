import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  getAllMonsters,
  getAllFamiliarsAndCompanions,
  getEntryById
} from '../utils/archiveUtils';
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
import {
  GothicBat,
  GothicRaven,
  CrossedSwords,
  WaxSeal,
  ArcaneSigil,
  LanternIcon,
  QuillScroll,
  D20GothicIcon
} from './GothicIcons';
import {
  Search,
  Shield,
  Heart,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Flame,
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
}

const DIFFICULTY_STYLES: Record<string, string> = {
  Empty: 'border-stone-800 bg-stone-900 text-stone-400',
  Trivial: 'border-stone-700 bg-stone-900 text-stone-300',
  Easy: 'border-emerald-800/70 bg-emerald-950/50 text-emerald-300',
  Medium: 'border-amber-700/70 bg-amber-950/50 text-amber-300',
  Hard: 'border-orange-700/70 bg-orange-950/50 text-orange-300',
  Deadly: 'border-rose-700/80 bg-rose-950/60 text-rose-200'
};

const DIFFICULTY_BAR_STYLES: Record<string, string> = {
  Empty: 'bg-stone-700',
  Trivial: 'bg-stone-500',
  Easy: 'bg-emerald-500',
  Medium: 'bg-amber-500',
  Hard: 'bg-orange-500',
  Deadly: 'bg-rose-500'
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

export const BestiaryCatalogue: React.FC<BestiaryCatalogueProps> = ({
  onSelectMonster,
  initialTab = 'monsters',
  initialCampaign = 'all',
  initialWorkbenchOpen = false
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

  // Keep an active creature selected in split view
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

  // Keyboard ArrowUp/ArrowDown navigation in master-detail list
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

  const getCreatureIcon = (m: ArchiveEntry) => {
    const t = (m.monster_type || m.frontmatter?.type || '').toLowerCase();
    const isStrahd = m.campaign_id === 'curse-of-strahd' || m.id.includes('strahd');
    if (isStrahd) return <GothicBat className="w-4 h-4 text-rose-400" />;
    if (m.creature_role === 'familiar' || m.creature_role === 'companion' || m.creature_role === 'summon') {
      return <ArcaneSigil className="w-4 h-4 text-violet-400" />;
    }
    if (t.includes('undead')) return <GothicBat className="w-4 h-4 text-rose-400" />;
    if (t.includes('construct') || t.includes('beast')) return <GothicRaven className="w-4 h-4 text-amber-400" />;
    return <CrossedSwords className="w-4 h-4 text-amber-500" />;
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
    (activeTab === 'monsters' ? (selectedCampaign !== 'all' || selectedCr !== 'all') : selectedOrigin !== 'all')
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Bestiary Codex Header */}
      <div className={`relative rounded-xl border bg-gradient-to-b from-[#1c1815] via-[#14100e] to-[#0c0a09] p-6 sm:p-8 overflow-hidden ${
        activeTab === 'companions' ? 'border-violet-900/60' : 'border-amber-900/60'
      }`}>
        <div className={`absolute top-0 right-0 w-80 h-80 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20 ${
          activeTab === 'companions' ? 'bg-violet-950/25' : 'bg-rose-950/20'
        }`} />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl border ${
                activeTab === 'companions'
                  ? 'bg-violet-950/60 border-violet-800/60 text-violet-300'
                  : 'bg-amber-950/60 border-amber-800/60 text-amber-400'
              }`}>
                {activeTab === 'companions'
                  ? <ArcaneSigil className="w-7 h-7 text-violet-300" />
                  : <GothicBat className="w-7 h-7 text-rose-400" />}
              </div>
              <div>
                <h1 className={`font-fantasy text-3xl sm:text-4xl font-bold tracking-wide ${
                  activeTab === 'companions' ? 'text-violet-200' : 'text-amber-200'
                }`}>
                  {activeTab === 'companions' ? 'Familiars & Companions' : '5e Bestiary & Monster Manual'}
                </h1>
                <p className={`font-sans text-xs tracking-wide font-semibold ${
                  activeTab === 'companions' ? 'text-violet-300/90' : 'text-amber-400/90'
                }`}>
                  {activeTab === 'companions'
                    ? `Spellbound Forms, Pact Familiars & Summons · ${companions.length} Registered Forms`
                    : `Compendium of Beasts, Horrors & Darklords · ${monsters.length} Registered Monsters`}
                </p>
              </div>
            </div>
            <p className="text-sm font-serif text-stone-300 max-w-2xl leading-relaxed">
              {activeTab === 'companions'
                ? 'Stat blocks for player-accessible familiars, companions, and conjured spirits—each linked directly to the spells, patrons, and class features that grant them.'
                : "Inspect combat statistics, saving throw rolls, legendary traits, and stage balanced encounters across Barovia, Ra Gol'vek, and Vyrun."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-stone-900/80 border border-stone-800 text-xs font-mono tabular-nums">
              <WaxSeal label="5e" className="w-5 h-5 text-[9px]" />
              <span className="text-stone-300 font-semibold">
                {filteredEntries.length} of {activePool.length} {activeTab === 'companions' ? 'Forms' : 'Creatures'}
              </span>
            </div>
          </div>
        </div>

        {/* Category Mode Tabs + Encounter Workbench Toggle */}
        <div className="relative z-10 mt-6 pt-4 border-t border-amber-900/30 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleSwitchTab('monsters')}
              className={`px-4 py-2 rounded-xl text-xs font-sans font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'monsters'
                  ? 'bg-amber-600 text-stone-950 shadow-md'
                  : 'bg-stone-900/80 border border-stone-800 text-stone-300 hover:text-amber-200 hover:border-amber-800/60'
              }`}
            >
              <GothicBat className={`w-4 h-4 ${activeTab === 'monsters' ? 'text-stone-950' : 'text-rose-400'}`} />
              <span>Monsters (<span className="font-mono tabular-nums">{monsters.length}</span>)</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchTab('companions')}
              className={`px-4 py-2 rounded-xl text-xs font-sans font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'companions'
                  ? 'bg-violet-600 text-white shadow-md'
                  : 'bg-stone-900/80 border border-stone-800 text-stone-300 hover:text-violet-200 hover:border-violet-800/60'
              }`}
            >
              <ArcaneSigil className={`w-4 h-4 ${activeTab === 'companions' ? 'text-white' : 'text-violet-400'}`} />
              <span>Familiars &amp; Companions (<span className="font-mono tabular-nums">{companions.length}</span>)</span>
            </button>
          </div>

          {(activeTab === 'monsters' || encounterSummary.totalMonsters > 0) && (
            <button
              type="button"
              onClick={() => setWorkbenchOpen(prev => !prev)}
              className={`px-3.5 py-2 rounded-xl text-xs font-sans font-semibold border transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
                workbenchOpen
                  ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                  : 'bg-stone-900/90 border-stone-800 text-stone-200 hover:border-amber-500/50 hover:text-amber-200'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-amber-400" />
              <span>Encounter Workbench</span>
              {encounterSummary.totalMonsters > 0 && (
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums border ${DIFFICULTY_STYLES[encounterSummary.difficulty]}`}>
                  {encounterSummary.totalMonsters} · {encounterSummary.difficulty}
                </span>
              )}
              {workbenchOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* Collapsible DM Encounter Difficulty & Combat Workbench */}
      {workbenchOpen && (
        <section
          ref={workbenchRef}
          id="encounter-workbench"
          aria-label="Encounter Difficulty Workbench"
          className="scroll-mt-20 rounded-xl border border-amber-900/50 bg-stone-900/85 p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-stone-800 pb-4">
            <div>
              <h2 className="font-fantasy text-lg font-bold text-amber-200 flex items-center gap-2">
                <CrossedSwords className="w-4 h-4 text-amber-400" />
                <span>DM Encounter Budget &amp; Combat Workbench</span>
              </h2>
              <p className="text-xs font-sans text-stone-400 mt-0.5">
                Stage monsters, roll initiative, step turns, and track live HP &amp; conditions synced with statblocks.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-sans">
              <label className="flex items-center gap-2 bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5">
                <span className="text-stone-400 font-medium">Party Size:</span>
                <select
                  value={encounter.partySize}
                  onChange={e => encounter.setPartySize(parseInt(e.target.value, 10))}
                  aria-label="Party size"
                  className="bg-transparent text-amber-200 font-mono font-bold focus:outline-none cursor-pointer"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
                    <option key={n} value={n} className="bg-stone-950">{n} PCs</option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-2 bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5">
                <span className="text-stone-400 font-medium">Avg Level:</span>
                <select
                  value={encounter.partyLevel}
                  onChange={e => encounter.setPartyLevel(parseInt(e.target.value, 10))}
                  aria-label="Average party level"
                  className="bg-transparent text-amber-200 font-mono font-bold focus:outline-none cursor-pointer"
                >
                  {Array.from({ length: 20 }, (_, i) => i + 1).map(lvl => (
                    <option key={lvl} value={lvl} className="bg-stone-950">Lv {lvl}</option>
                  ))}
                </select>
              </label>

              {savedHeroesRoster.length > 0 && (
                <button
                  type="button"
                  onClick={syncPartyFromSavedHeroes}
                  title="Auto-calculate party size and average level from Saved Heroes in Builder"
                  className="px-2.5 py-1.5 rounded-lg border border-stone-800 bg-stone-950 hover:border-amber-500/60 text-stone-200 hover:text-amber-200 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                  <span>Sync Roster ({savedHeroesRoster.length})</span>
                </button>
              )}

              {partySyncNotice && (
                <span className="text-[11px] font-sans text-emerald-300 px-2 py-1 rounded bg-emerald-950/50 border border-emerald-800/50">
                  {partySyncNotice}
                </span>
              )}

              {dice && encounterRosterResolved.length > 0 && (
                <button
                  type="button"
                  onClick={rollAllInitiative}
                  className="px-3 py-1.5 rounded-lg border border-amber-700/70 bg-amber-950/40 hover:bg-amber-900/60 text-amber-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <D20GothicIcon className="w-3.5 h-3.5 text-amber-400" />
                  <span>Roll All Initiative</span>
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
                  title="Reset round, rolled initiatives, HP, and conditions while keeping roster"
                  className="px-2.5 py-1.5 rounded-lg border border-stone-800 bg-stone-950 hover:border-amber-600/60 text-stone-300 hover:text-amber-200 text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Combat</span>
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
                  className="px-2.5 py-1.5 rounded-lg border border-stone-800 bg-stone-950 hover:border-rose-700 text-rose-300 hover:text-rose-200 text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          {/* Encounter Stats Bar */}
          <div className="space-y-2">
            <dl className="grid grid-cols-2 sm:grid-cols-5 gap-px bg-stone-800/80 border border-stone-800 rounded-xl overflow-hidden text-xs font-sans">
              <div className="bg-stone-950/90 px-3.5 py-2.5">
                <dt className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">Difficulty</dt>
                <dd className="mt-0.5 font-fantasy text-sm font-bold text-amber-200">{encounterSummary.difficulty}</dd>
              </div>
              <div className="bg-stone-950/90 px-3.5 py-2.5">
                <dt className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">Adjusted XP</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-sm font-bold text-stone-100">
                  {encounterSummary.adjustedXp.toLocaleString()} XP
                </dd>
              </div>
              <div className="bg-stone-950/90 px-3.5 py-2.5">
                <dt className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">Base XP × Mult</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-sm text-stone-200">
                  {encounterSummary.rawXp.toLocaleString()} × {encounterSummary.multiplier}
                </dd>
              </div>
              <div className="bg-stone-950/90 px-3.5 py-2.5 col-span-2">
                <dt className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">Party Thresholds (E / M / H / D)</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-xs text-stone-300">
                  {encounterSummary.thresholds.easy.toLocaleString()} ·{' '}
                  {encounterSummary.thresholds.medium.toLocaleString()} ·{' '}
                  {encounterSummary.thresholds.hard.toLocaleString()} ·{' '}
                  <span className="text-rose-300 font-semibold">{encounterSummary.thresholds.deadly.toLocaleString()}</span>
                </dd>
              </div>
            </dl>

            {/* Encounter Threshold Meter */}
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded-full bg-stone-950 border border-stone-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${DIFFICULTY_BAR_STYLES[encounterSummary.difficulty]}`}
                  style={{ width: `${encounterSummary.progressPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Turn Tracker & Order Controls */}
          {sortedEncounterRoster.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-2 rounded-lg bg-stone-950/90 border border-stone-800 text-xs font-sans">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded bg-amber-950/50 border border-amber-700/50 text-amber-200 font-mono tabular-nums font-bold">
                  Round {encounter.round}
                </span>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleAdvanceTurn(-1)}
                    className="px-2.5 py-1 rounded bg-stone-900 hover:bg-stone-800 border border-stone-800 hover:border-amber-500/50 text-stone-200 font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev Turn</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdvanceTurn(1)}
                    className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Next Turn</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSkipDefeated(prev => !prev)}
                  className={`px-2.5 py-1 rounded border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    skipDefeated
                      ? 'bg-amber-950/40 border-amber-700/60 text-amber-200'
                      : 'bg-stone-900 border-stone-800 text-stone-300 hover:border-stone-600'
                  }`}
                  title="Skip creatures whose staged instances are all at 0 HP when stepping turns"
                >
                  <span>{skipDefeated ? 'Skip 0 HP: On' : 'Skip 0 HP: Off'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => encounter.setSortByInitiative(!encounter.sortByInitiative)}
                  className={`px-2.5 py-1 rounded border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    encounter.sortByInitiative
                      ? 'bg-emerald-950/50 border-emerald-700/70 text-emerald-300'
                      : 'bg-stone-900 border-stone-800 text-stone-300 hover:border-stone-600'
                  }`}
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  <span>Order: {encounter.sortByInitiative ? 'Initiative' : 'Staged'}</span>
                </button>
              </div>
            </div>
          )}

          {sortedEncounterRoster.length === 0 ? (
            <div className="text-xs font-sans text-stone-400 text-center py-4 border border-dashed border-stone-800 rounded-lg">
              Click <strong className="text-amber-300">+ Encounter</strong> on any monster card below to stage enemies here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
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
                const hpBarTone =
                  hpPct <= 25
                    ? 'bg-rose-500'
                    : hpPct <= 50
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';
                const isActiveTurn = encounter.activeTurnMonsterId === entry.id;
                const allDefeated = Array.from({ length: count }, (_, idx) =>
                  encounter.getVitals(entry.id, idx, defaultMaxHp).currentHp
                ).every(hp => hp <= 0);

                return (
                  <div
                    key={entry.id}
                    className={`p-3 rounded-lg border flex flex-col justify-between gap-2.5 text-xs font-sans transition-colors ${
                      isActiveTurn
                        ? 'border-amber-500/80 ring-1 ring-amber-500/30 bg-amber-950/15'
                        : allDefeated
                          ? 'border-stone-800/70 bg-stone-950/60 opacity-75'
                          : 'border-stone-800 bg-stone-950/90'
                    }`}
                  >
                    {/* Header row */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isActiveTurn && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500 text-stone-950 text-[10px] font-bold uppercase tracking-wider shrink-0">
                              Active Turn
                            </span>
                          )}
                          {allDefeated && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-950/70 border border-rose-800/60 text-rose-300 text-[10px] font-bold uppercase tracking-wider shrink-0">
                              Defeated
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              encounter.setActiveTurnMonsterId(entry.id);
                              inspectStagedMonster(entry.id);
                            }}
                            className="text-left min-w-0 group cursor-pointer"
                          >
                            <span className={`font-semibold group-hover:text-amber-300 truncate transition-colors block ${allDefeated ? 'text-stone-400 line-through' : 'text-stone-100'}`}>
                              {entry.title}
                            </span>
                          </button>
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-stone-400 truncate">
                          CR {cr} · AC {ac} · {(xp * count).toLocaleString()} XP
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => encounter.setMonsterCount(entry.id, count - 1, defaultMaxHp)}
                          aria-label={`Remove one ${entry.title}`}
                          className="w-6 h-6 rounded bg-stone-900 border border-stone-800 hover:border-stone-600 text-stone-300 flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center font-mono tabular-nums font-bold text-amber-300">
                          {count}
                        </span>
                        <button
                          type="button"
                          onClick={() => encounter.setMonsterCount(entry.id, count + 1, defaultMaxHp)}
                          aria-label={`Add one more ${entry.title}`}
                          className="w-6 h-6 rounded bg-stone-900 border border-stone-800 hover:border-stone-600 text-stone-300 flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Initiative + Instance Selector */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        {dice && (
                          <button
                            type="button"
                            onClick={() => rollMonsterInitiative(entry)}
                            className="px-1.5 py-0.5 rounded bg-stone-900 hover:bg-stone-800 border border-stone-800 hover:border-amber-600/50 text-[10px] font-mono tabular-nums text-amber-300 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <D20GothicIcon className="w-3 h-3 text-amber-400" />
                            <span>Init {initMod >= 0 ? `+${initMod}` : initMod}</span>
                          </button>
                        )}
                        <input
                          type="number"
                          min={-10}
                          max={50}
                          placeholder="Init"
                          value={initiative ?? ''}
                          onChange={e => {
                            const rawVal = e.target.value.trim();
                            encounter.setCreatureInitiative(
                              entry.id,
                              rawVal === '' ? null : parseInt(rawVal, 10)
                            );
                          }}
                          aria-label={`${entry.title} initiative`}
                          className="w-12 px-1.5 py-0.5 rounded bg-stone-900 border border-stone-800 focus:border-amber-500 text-[10px] font-mono tabular-nums text-emerald-300 font-bold text-center focus:outline-none"
                        />
                      </div>

                      {count > 1 && (
                        <div className="flex flex-wrap items-center gap-1">
                          {Array.from({ length: count }, (_, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setWbInstanceMap(prev => ({ ...prev, [entry.id]: idx }))}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums border cursor-pointer ${
                                idx === safeInstIdx
                                  ? 'bg-amber-600 text-stone-950 border-amber-400 font-bold'
                                  : 'bg-stone-900 text-stone-400 border-stone-800 hover:text-stone-200'
                              }`}
                            >
                              #{idx + 1}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Synced Live HP & Quick Steppers */}
                    <div className="space-y-1.5 pt-2 border-t border-stone-800/70">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono tabular-nums text-[11px] text-stone-200 font-semibold">
                          {count > 1 ? `#${safeInstIdx + 1} ` : ''}HP {vitals.currentHp}/{vitals.maxHp}
                          {vitals.tempHp > 0 && <span className="text-cyan-300 ml-1">(+{vitals.tempHp})</span>}
                        </span>
                        <div className="flex items-center gap-1">
                          {[-5, -1, +1, +5].map(delta => (
                            <button
                              key={delta}
                              type="button"
                              onClick={() => applyWorkbenchHpDelta(entry.id, safeInstIdx, defaultMaxHp, delta)}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums font-semibold border cursor-pointer ${
                                delta < 0
                                  ? 'bg-rose-950/50 border-rose-900/60 text-rose-200 hover:bg-rose-900/70'
                                  : 'bg-emerald-950/50 border-emerald-900/60 text-emerald-200 hover:bg-emerald-900/70'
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
                          placeholder="Exact amt"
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
                          className="w-20 px-1.5 py-0.5 rounded bg-stone-900 border border-stone-800 focus:border-amber-500 text-[10px] font-mono tabular-nums text-stone-100 placeholder:text-stone-500 text-center focus:outline-none"
                        />
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => applyWorkbenchExactDelta(entry.id, safeInstIdx, defaultMaxHp, -1)}
                            disabled={!exactAmt || parseInt(exactAmt, 10) <= 0}
                            className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold border border-rose-800/70 bg-rose-950/60 text-rose-200 hover:bg-rose-900/70 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                          >
                            −Dmg
                          </button>
                          <button
                            type="button"
                            onClick={() => applyWorkbenchExactDelta(entry.id, safeInstIdx, defaultMaxHp, 1)}
                            disabled={!exactAmt || parseInt(exactAmt, 10) <= 0}
                            className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold border border-emerald-800/70 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-900/70 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                          >
                            +Heal
                          </button>
                        </div>
                      </div>
                      <div className="h-1 w-full rounded bg-stone-900 overflow-hidden">
                        <div className={`h-full transition-all duration-200 ${hpBarTone}`} style={{ width: `${hpPct}%` }} />
                      </div>
                    </div>

                    {showConcPrompt && concPrompt && (
                      <div className="px-2 py-1.5 rounded border border-cyan-700/60 bg-cyan-950/35 flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                        <span className="inline-flex items-center gap-1 text-cyan-100 font-semibold">
                          <ShieldAlert className="w-3 h-3 text-cyan-300 shrink-0" />
                          {concPrompt.droppedToZero ? (
                            <span className="text-rose-300">0 HP · Conc. broken</span>
                          ) : (
                            <span>
                              DC <strong className="font-mono tabular-nums text-cyan-200">{concPrompt.dc}</strong> CON ({concPrompt.damage} dmg)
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
                              className="px-1.5 py-0.5 rounded bg-cyan-900/50 hover:bg-cyan-800/60 border border-cyan-500/60 text-cyan-100 font-mono tabular-nums font-semibold cursor-pointer whitespace-nowrap shrink-0"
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
                            className="px-1.5 py-0.5 rounded bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/60 text-rose-200 font-semibold cursor-pointer whitespace-nowrap shrink-0"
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
                            className="p-0.5 rounded text-cyan-300/80 hover:text-cyan-100 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Quick Condition Toggles */}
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
                            className={`px-1.5 py-0.5 rounded text-[10px] font-sans border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              active
                                ? cond === 'Concentrating'
                                  ? 'bg-cyan-950/60 border-cyan-500/60 text-cyan-200 font-semibold'
                                  : 'bg-rose-950/60 border-rose-500/60 text-rose-200 font-semibold'
                                : 'bg-stone-900/80 border-stone-800 text-stone-400 hover:text-stone-200'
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

      {/* Filter and Search Bar */}
      <div className="rounded-xl border border-stone-800 bg-stone-900/70 p-4 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeTab === 'companions'
                ? 'Search familiars, companions, spells, features, traits, or creature types...'
                : 'Search by creature name, trait, action, or monster type...'
            }
            className="w-full pl-10 pr-10 py-2.5 rounded-lg bg-stone-950/80 border border-stone-800 focus:border-amber-500/60 text-stone-200 placeholder:text-stone-500 text-sm focus:outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Realm / Source Filters */}
        {activeTab === 'monsters' ? (
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-stone-800/60">
            <span className="text-[11px] font-semibold text-stone-400 font-sans mr-1">Realm:</span>
            {[
              { id: 'all', label: 'All Realms', icon: null },
              { id: 'curse-of-strahd', label: 'Curse of Strahd', icon: <GothicBat className="w-3.5 h-3.5" /> },
              { id: 'ra-golvek', label: "Ra Gol'vek", icon: <LanternIcon className="w-3.5 h-3.5" /> },
              { id: 'vyrun', label: 'Vyrun', icon: <Flame className="w-3.5 h-3.5" /> },
              { id: 'srd', label: 'SRD Core', icon: <QuillScroll className="w-3.5 h-3.5" /> }
            ].map(realm => (
              <button
                key={realm.id}
                type="button"
                onClick={() => {
                  setSelectedCampaign(realm.id);
                  if (realm.id === 'all') clearUrlCampaignParam();
                }}
                className={`px-3 py-1 rounded-lg text-xs font-sans font-semibold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedCampaign === realm.id
                    ? 'bg-amber-600 text-stone-950 shadow-md font-bold'
                    : 'bg-stone-950/60 border border-stone-800 text-stone-300 hover:text-amber-300 hover:border-amber-800/60'
                }`}
              >
                {realm.icon}
                <span>{realm.label}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-stone-800/60 font-sans">
            <span className="text-[11px] font-semibold text-stone-400 mr-1">Origin:</span>
            <button
              type="button"
              onClick={() => setSelectedOrigin('all')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedOrigin === 'all'
                  ? 'bg-violet-600 text-white font-bold'
                  : 'bg-stone-950/60 border border-stone-800 text-stone-300 hover:text-violet-300 hover:border-violet-800/60'
              }`}
            >
              All Sources
            </button>
            {companionOrigins.map(orig => (
              <button
                key={orig.key}
                type="button"
                onClick={() => setSelectedOrigin(orig.key)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedOrigin === orig.key
                    ? 'bg-violet-600 text-white font-bold'
                    : 'bg-stone-950/60 border border-stone-800 text-stone-300 hover:text-violet-300 hover:border-violet-800/60'
                }`}
              >
                {orig.label}
              </button>
            ))}
          </div>
        )}

        {/* Type, CR & Sort Dropdowns */}
        <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-stone-800/60 text-xs font-sans">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-stone-400">Type:</span>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              aria-label="Filter by creature type"
              className="bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-stone-200 text-xs focus:outline-none focus:border-amber-500 capitalize cursor-pointer"
            >
              <option value="all">All Types</option>
              {availableTypes.map(t => (
                <option key={t} value={t} className="capitalize">{t}</option>
              ))}
            </select>
          </div>

          {activeTab === 'monsters' && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-stone-400">CR:</span>
              <select
                value={selectedCr}
                onChange={(e) => setSelectedCr(e.target.value)}
                aria-label="Filter by Challenge Rating"
                className="bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-stone-200 text-xs focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                <option value="all">All Challenge Ratings</option>
                {availableCrs.map(cr => (
                  <option key={cr} value={cr}>CR {cr}</option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-stone-400">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'name' | 'cr_asc' | 'cr_desc' | 'ac_desc' | 'hp_desc')}
              aria-label="Sort creatures"
              className="bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-stone-200 text-xs focus:outline-none focus:border-amber-500 cursor-pointer"
            >
              <option value="name">Name (A–Z)</option>
              <option value="cr_asc">CR: Low–High</option>
              <option value="cr_desc">CR: High–Low</option>
              <option value="ac_desc">AC: High–Low</option>
              <option value="hp_desc">HP: High–Low</option>
            </select>
          </div>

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
              className="ml-auto text-xs text-amber-400 hover:text-amber-200 underline underline-offset-4 font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Master-Detail Split Layout */}
      {filteredEntries.length === 0 ? (
        <div className="p-12 text-center rounded-xl border border-dashed border-stone-800 bg-stone-950/40 space-y-3">
          {activeTab === 'companions'
            ? <ArcaneSigil className="w-10 h-10 text-stone-400 mx-auto" aria-hidden="true" />
            : <GothicBat className="w-10 h-10 text-stone-400 mx-auto" aria-hidden="true" />}
          <h3 className="font-fantasy text-lg text-stone-300">
            {activeTab === 'companions' ? 'No Familiars or Companions Match Your Search' : 'No Monsters Match Your Search'}
          </h3>
          <p className="text-xs text-stone-400 font-sans">
            Try adjusting your creature type, source, or search filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Master List */}
          <div ref={listContainerRef} className="lg:col-span-5 space-y-2.5">
            {filteredEntries.map(creature => {
              const isSelected = activeCreature?.id === creature.id;
              const isStrahd = creature.campaign_id === 'curse-of-strahd' || creature.id.includes('strahd');
              const isCompanion = activeTab === 'companions';
              const cr = creature.cr ?? creature.frontmatter?.cr;
              const ac = creature.ac || creature.frontmatter?.ac || '10';
              const hp = creature.hp || creature.frontmatter?.hp || '—';
              const monsterType = creature.monster_type || creature.frontmatter?.type || 'creature';
              const size = creature.size || creature.frontmatter?.size || 'Medium';
              const grantors = isCompanion ? resolveGrantors(creature) : [];
              const stagedCount = encounter.items.find(i => i.id === creature.id)?.count || 0;
              const creatureDefaultHp = getCreatureDefaultHp(creature);

              return (
                <div
                  key={creature.id}
                  data-entry-id={creature.id}
                  onClick={() => handleSelectCreature(creature)}
                  className={`p-3.5 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                    isSelected
                      ? isStrahd
                        ? 'bg-rose-950/30 border-rose-500/70'
                        : isCompanion
                          ? 'bg-violet-950/25 border-violet-500/70'
                          : 'bg-stone-800/85 border-amber-500/70'
                      : 'bg-stone-950/85 border-stone-800 hover:border-stone-700 hover:bg-stone-900/70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className={`p-2 rounded-lg border shrink-0 ${
                        isStrahd
                          ? 'bg-rose-950/60 border-rose-900/60 text-rose-400'
                          : isCompanion
                            ? 'bg-violet-950/50 border-violet-900/50 text-violet-300'
                            : 'bg-stone-900 border-amber-900/40 text-amber-400'
                      }`}>
                        {getCreatureIcon(creature)}
                      </div>
                      <div className="min-w-0">
                        <h3 className={`font-fantasy font-bold text-base truncate ${
                          isSelected ? 'text-amber-100' : 'text-stone-100'
                        }`}>
                          {creature.title}
                        </h3>
                        <div className="text-xs font-serif italic text-stone-400 capitalize truncate">
                          {size} {monsterType}
                          {cr !== null && cr !== undefined && cr !== '' && (
                            <span className="not-italic font-mono tabular-nums text-amber-300 ml-1.5">
                              · CR {cr}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                      <PinToggleButton entryId={creature.id} entryTitle={creature.title} compact />
                    </div>
                  </div>

                  {/* Quick Vitals & Actions Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-stone-800/70 text-xs font-sans">
                    <div className="flex items-center gap-2 font-mono tabular-nums text-[11px] text-stone-300">
                      <span className="inline-flex items-center gap-1">
                        <Shield className="w-3 h-3 text-blue-400" /> AC {ac}
                      </span>
                      <span className="text-stone-500" aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3 h-3 text-rose-400" /> HP {hp}
                      </span>
                    </div>

                    {!isCompanion && (
                      stagedCount > 0 ? (
                        <div className="inline-flex items-center gap-1 rounded-lg bg-amber-950/40 border border-amber-700/60 px-1.5 py-0.5 text-[11px] font-sans">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              encounter.setMonsterCount(creature.id, stagedCount - 1, creatureDefaultHp);
                            }}
                            aria-label={`Remove one ${creature.title} from encounter`}
                            className="w-5 h-5 rounded hover:bg-stone-800 text-amber-200 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-mono tabular-nums font-bold text-amber-300 px-1">
                            {stagedCount}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              encounter.addMonster(creature.id, creatureDefaultHp);
                            }}
                            aria-label={`Add one more ${creature.title} to encounter`}
                            className="w-5 h-5 rounded hover:bg-stone-800 text-amber-200 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            encounter.addMonster(creature.id, creatureDefaultHp);
                          }}
                          className="px-2 py-0.5 rounded bg-stone-900 hover:bg-amber-500/20 border border-stone-700 hover:border-amber-500/50 text-[11px] font-medium text-amber-300 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Encounter</span>
                        </button>
                      )
                    )}
                  </div>

                  {grantors.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]" onClick={e => e.stopPropagation()}>
                      <span className="text-[10px] uppercase tracking-wider font-bold text-stone-400">Granted by:</span>
                      {grantors.slice(0, 2).map((gb, idx) => (
                        gb.id ? (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => onSelectMonster(gb.id!)}
                            className="px-1.5 py-0.5 rounded border border-violet-800/50 bg-violet-950/40 hover:bg-violet-900/60 text-violet-300 hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Link2 className="w-2.5 h-2.5 text-violet-400" />
                            <span>{gb.label}</span>
                          </button>
                        ) : (
                          <span key={idx} className="text-stone-400">{gb.label}</span>
                        )
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right Sticky Statblock Inspector (Desktop) */}
          <div className="hidden lg:block lg:col-span-7 lg:sticky lg:top-6 space-y-3">
            {activeCreature && (
              <div className="space-y-3">
                {/* Inspector Toolbar */}
                <div className="rounded-xl border border-stone-800 bg-stone-900/90 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-sans">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={goPrevCreature}
                      disabled={!canGoPrev}
                      aria-label="Previous creature"
                      title="Previous creature (Up Arrow)"
                      className="p-1.5 rounded-md border border-stone-800 bg-stone-950 text-stone-300 hover:text-amber-200 hover:border-stone-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-1.5 font-mono tabular-nums text-[11px] text-stone-400">
                      {activeIndex + 1} / {filteredEntries.length}
                    </span>
                    <button
                      type="button"
                      onClick={goNextCreature}
                      disabled={!canGoNext}
                      aria-label="Next creature"
                      title="Next creature (Down Arrow)"
                      className="p-1.5 rounded-md border border-stone-800 bg-stone-950 text-stone-300 hover:text-amber-200 hover:border-stone-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeTab === 'monsters' && encounterSummary.totalMonsters > 0 && (
                      <button
                        type="button"
                        onClick={openWorkbenchAndScroll}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono tabular-nums font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${DIFFICULTY_STYLES[encounterSummary.difficulty]}`}
                      >
                        <Users className="w-3 h-3" />
                        <span>{encounterSummary.totalMonsters} · {encounterSummary.difficulty} · Workbench</span>
                      </button>
                    )}

                    <PinToggleButton entryId={activeCreature.id} entryTitle={activeCreature.title} />
                    {activeTab === 'monsters' && (() => {
                      const activeStaged = encounter.items.find(i => i.id === activeCreature.id)?.count || 0;
                      const activeDefaultHp = getCreatureDefaultHp(activeCreature);
                      return activeStaged > 0 ? (
                        <div className="inline-flex items-center gap-1 rounded-lg bg-amber-950/40 border border-amber-700/60 px-2 py-1 text-xs font-sans">
                          <button
                            type="button"
                            onClick={() => encounter.setMonsterCount(activeCreature.id, activeStaged - 1, activeDefaultHp)}
                            aria-label={`Remove one ${activeCreature.title} from encounter`}
                            className="p-0.5 rounded hover:bg-stone-800 text-amber-200 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-mono tabular-nums font-bold text-amber-300 px-1 whitespace-nowrap">
                            {activeStaged} Staged
                          </span>
                          <button
                            type="button"
                            onClick={() => encounter.addMonster(activeCreature.id, activeDefaultHp)}
                            aria-label={`Add one more ${activeCreature.title} to encounter`}
                            className="p-0.5 rounded hover:bg-stone-800 text-amber-200 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => encounter.addMonster(activeCreature.id, activeDefaultHp)}
                          className="px-3 py-1.5 rounded-lg bg-stone-950 border border-stone-800 hover:border-amber-500/60 text-amber-300 hover:text-amber-200 font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add to Encounter</span>
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => onSelectMonster(activeCreature.id)}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>Open Full Entry</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <MonsterStatblock entry={activeCreature} onNavigate={onSelectMonster} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Inspector Modal */}
      {mobileInspectorOpen && activeCreature && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-stone-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
          onClick={() => setMobileInspectorOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-stone-800 bg-stone-950 p-4 space-y-3"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-800">
              <div className="flex flex-wrap items-center gap-2">
                <PinToggleButton entryId={activeCreature.id} entryTitle={activeCreature.title} />
                {activeTab === 'monsters' && encounterSummary.totalMonsters > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileInspectorOpen(false);
                      openWorkbenchAndScroll();
                    }}
                    className={`px-2 py-1 rounded-lg border text-[11px] font-mono tabular-nums font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${DIFFICULTY_STYLES[encounterSummary.difficulty]}`}
                  >
                    <Users className="w-3 h-3" />
                    <span>{encounterSummary.totalMonsters} · Workbench</span>
                  </button>
                )}
                {activeTab === 'monsters' && (() => {
                  const activeStaged = encounter.items.find(i => i.id === activeCreature.id)?.count || 0;
                  const activeDefaultHp = getCreatureDefaultHp(activeCreature);
                  return activeStaged > 0 ? (
                    <div className="inline-flex items-center gap-1 rounded-lg bg-amber-950/40 border border-amber-700/60 px-2 py-1 text-xs font-sans">
                      <button
                        type="button"
                        onClick={() => encounter.setMonsterCount(activeCreature.id, activeStaged - 1, activeDefaultHp)}
                        aria-label={`Remove one ${activeCreature.title} from encounter`}
                        className="p-0.5 rounded hover:bg-stone-800 text-amber-200 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono tabular-nums font-bold text-amber-300 px-1 whitespace-nowrap">
                        {activeStaged}
                      </span>
                      <button
                        type="button"
                        onClick={() => encounter.addMonster(activeCreature.id, activeDefaultHp)}
                        aria-label={`Add one more ${activeCreature.title} to encounter`}
                        className="p-0.5 rounded hover:bg-stone-800 text-amber-200 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => encounter.addMonster(activeCreature.id, activeDefaultHp)}
                      className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-800 hover:border-amber-500/60 text-amber-300 text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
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
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-stone-950 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Full Entry</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setMobileInspectorOpen(false)}
                aria-label="Close statblock modal"
                className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <MonsterStatblock
              entry={activeCreature}
              onNavigate={(id) => {
                setMobileInspectorOpen(false);
                onSelectMonster(id);
              }}
            />
          </div>
        </div>
      )}

      {/* Floating Quick-Return Encounter Pill when monsters are staged and Workbench is closed or scrolled away */}
      {encounterSummary.totalMonsters > 0 && (!workbenchOpen || !workbenchInView) && (
        <div className="fixed bottom-4 left-4 lg:left-72 z-30 print:hidden">
          <button
            type="button"
            onClick={openWorkbenchAndScroll}
            className="flex items-center gap-2 rounded-lg border border-amber-600/60 bg-stone-900/95 hover:bg-stone-800 px-3.5 py-2 text-xs font-sans font-bold text-amber-200 shadow-lg hover:border-amber-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <CrossedSwords className="w-4 h-4 text-amber-400" />
            <span>Encounter</span>
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums border ${DIFFICULTY_STYLES[encounterSummary.difficulty]}`}>
              {encounterSummary.totalMonsters} · {encounterSummary.difficulty}
            </span>
            {encounter.round > 1 || encounter.activeTurnMonsterId ? (
              <span className="text-[10px] font-mono tabular-nums text-stone-300">
                R{encounter.round}
              </span>
            ) : null}
          </button>
        </div>
      )}
    </div>
  );
};
