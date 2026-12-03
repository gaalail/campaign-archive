import { useEffect, useState } from 'react';
import { ArchiveEntry } from '../types/archive';

export const CR_TO_XP: Record<string, number> = {
  '0': 10,
  '1/8': 25,
  '1/4': 50,
  '1/2': 100,
  '1': 200,
  '2': 450,
  '3': 700,
  '4': 1100,
  '5': 1800,
  '6': 2300,
  '7': 2900,
  '8': 3900,
  '9': 5000,
  '10': 5900,
  '11': 7200,
  '12': 8400,
  '13': 10000,
  '14': 11500,
  '15': 13000,
  '16': 15000,
  '17': 18000,
  '18': 20000,
  '19': 22000,
  '20': 25000,
  '21': 33000,
  '22': 41000,
  '23': 50000,
  '24': 62000,
  '25': 75000,
  '26': 90000,
  '27': 105000,
  '28': 120000,
  '29': 135000,
  '30': 155000
};

// DMG XP Thresholds per Character Level [easy, medium, hard, deadly]
export const PARTY_LEVEL_THRESHOLDS: Record<number, [number, number, number, number]> = {
  1: [25, 50, 75, 100],
  2: [50, 100, 150, 200],
  3: [75, 150, 225, 400],
  4: [125, 250, 375, 500],
  5: [250, 500, 750, 1100],
  6: [300, 600, 900, 1400],
  7: [350, 750, 1100, 1700],
  8: [450, 900, 1400, 2100],
  9: [550, 1100, 1600, 2400],
  10: [600, 1200, 1900, 2800],
  11: [800, 1600, 2400, 3600],
  12: [1000, 2000, 3000, 4500],
  13: [1100, 2200, 3400, 5100],
  14: [1250, 2500, 3800, 5700],
  15: [1400, 2800, 4300, 6400],
  16: [1600, 3200, 4800, 7200],
  17: [2000, 3900, 5900, 8800],
  18: [2100, 4200, 6300, 9500],
  19: [2400, 4900, 7300, 10900],
  20: [2800, 5700, 8500, 12700]
};

export function getCreatureXp(entry: ArchiveEntry): number {
  const crRaw = String(entry.cr ?? entry.frontmatter?.cr ?? '0').trim();
  if (CR_TO_XP[crRaw] !== undefined) return CR_TO_XP[crRaw];
  const numeric = parseFloat(crRaw);
  if (!isNaN(numeric)) {
    const rounded = String(Math.max(0, Math.min(30, Math.round(numeric))));
    if (CR_TO_XP[rounded] !== undefined) return CR_TO_XP[rounded];
  }
  return 0;
}

export function getCreatureDefaultHp(entry: ArchiveEntry): number {
  const raw = String(entry.hp ?? entry.frontmatter?.hp ?? '').trim();
  const match = raw.match(/(\d+)/);
  if (match) {
    const val = parseInt(match[1], 10);
    if (!isNaN(val) && val > 0) return val;
  }
  return 20;
}

export function getCreatureInitiativeMod(entry: ArchiveEntry): number {
  const body = entry.body || '';
  const inlineMatch = body.match(/\bDex\s+(\d+)(?:\s*\(([+-]?\d+)\))?/i);
  if (inlineMatch) {
    if (inlineMatch[2]) return parseInt(inlineMatch[2], 10) || 0;
    const score = parseInt(inlineMatch[1], 10);
    if (!isNaN(score)) return Math.floor((score - 10) / 2);
  }
  const tableLines = body.split(/\r?\n/);
  for (let i = 0; i < tableLines.length; i++) {
    if (tableLines[i].includes('| STR |') || tableLines[i].includes('|STR|')) {
      for (let j = i + 1; j < tableLines.length && j < i + 4; j++) {
        const row = tableLines[j].trim();
        if (row.startsWith('|') && !row.includes('---') && !row.includes('STR')) {
          const cells = row.split('|').map(c => c.trim()).filter(Boolean);
          if (cells.length >= 2) {
            const modMatch = cells[1].match(/\(([+-]?\d+)\)/);
            if (modMatch) return parseInt(modMatch[1], 10) || 0;
            const scoreMatch = cells[1].match(/(\d+)/);
            if (scoreMatch) return Math.floor((parseInt(scoreMatch[1], 10) - 10) / 2);
          }
        }
      }
      break;
    }
  }
  return 0;
}

export function getCreatureConSaveMod(entry: ArchiveEntry): number {
  const body = entry.body || '';
  const savesLineMatch = body.match(/-\s*\*\*Saving Throws:\*\*\s*(.*)/i);
  if (savesLineMatch) {
    const conSaveMatch = savesLineMatch[1].match(/\bCon\s*([+-]?\d+)/i);
    if (conSaveMatch) {
      return parseInt(conSaveMatch[1], 10) || 0;
    }
  }
  const inlineMatch = body.match(/\bCon\s+(\d+)(?:\s*\(([+-]?\d+)\))?/i);
  if (inlineMatch) {
    if (inlineMatch[2]) return parseInt(inlineMatch[2], 10) || 0;
    const score = parseInt(inlineMatch[1], 10);
    if (!isNaN(score)) return Math.floor((score - 10) / 2);
  }
  const tableLines = body.split(/\r?\n/);
  for (let i = 0; i < tableLines.length; i++) {
    if (tableLines[i].includes('| STR |') || tableLines[i].includes('|STR|')) {
      for (let j = i + 1; j < tableLines.length && j < i + 4; j++) {
        const row = tableLines[j].trim();
        if (row.startsWith('|') && !row.includes('---') && !row.includes('STR')) {
          const cells = row.split('|').map(c => c.trim()).filter(Boolean);
          if (cells.length >= 3) {
            const modMatch = cells[2].match(/\(([+-]?\d+)\)/);
            if (modMatch) return parseInt(modMatch[1], 10) || 0;
            const scoreMatch = cells[2].match(/(\d+)/);
            if (scoreMatch) return Math.floor((parseInt(scoreMatch[1], 10) - 10) / 2);
          }
        }
      }
      break;
    }
  }
  return 0;
}

const MULTIPLIER_STEPS = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5];

export function getEncounterMultiplier(monsterCount: number, partySize: number): number {
  if (monsterCount <= 0) return 1;
  let stepIndex = 1; // 1x
  if (monsterCount === 1) stepIndex = 1;
  else if (monsterCount === 2) stepIndex = 2;
  else if (monsterCount <= 6) stepIndex = 3;
  else if (monsterCount <= 10) stepIndex = 4;
  else if (monsterCount <= 14) stepIndex = 5;
  else stepIndex = 6;

  // DMG adjustment for small (<3) or large (>=6) parties
  if (partySize <= 2) stepIndex = Math.min(MULTIPLIER_STEPS.length - 1, stepIndex + 1);
  else if (partySize >= 6) stepIndex = Math.max(0, stepIndex - 1);

  return MULTIPLIER_STEPS[stepIndex];
}

export type EncounterDifficulty = 'Empty' | 'Trivial' | 'Easy' | 'Medium' | 'Hard' | 'Deadly';

export interface EncounterSummary {
  totalMonsters: number;
  rawXp: number;
  multiplier: number;
  adjustedXp: number;
  thresholds: {
    easy: number;
    medium: number;
    hard: number;
    deadly: number;
  };
  difficulty: EncounterDifficulty;
  progressPct: number;
}

export function evaluateEncounter(
  roster: Array<{ entry: ArchiveEntry; count: number }>,
  partySize: number,
  partyLevel: number
): EncounterSummary {
  const safePartySize = Math.max(1, Math.min(12, partySize));
  const safePartyLevel = Math.max(1, Math.min(20, partyLevel));
  const perPlayer = PARTY_LEVEL_THRESHOLDS[safePartyLevel] || PARTY_LEVEL_THRESHOLDS[1];

  const thresholds = {
    easy: perPlayer[0] * safePartySize,
    medium: perPlayer[1] * safePartySize,
    hard: perPlayer[2] * safePartySize,
    deadly: perPlayer[3] * safePartySize
  };

  const totalMonsters = roster.reduce((acc, item) => acc + item.count, 0);
  const rawXp = roster.reduce((acc, item) => acc + getCreatureXp(item.entry) * item.count, 0);
  const multiplier = getEncounterMultiplier(totalMonsters, safePartySize);
  const adjustedXp = Math.round(rawXp * multiplier);

  let difficulty: EncounterDifficulty = 'Empty';
  if (totalMonsters > 0) {
    if (adjustedXp >= thresholds.deadly) difficulty = 'Deadly';
    else if (adjustedXp >= thresholds.hard) difficulty = 'Hard';
    else if (adjustedXp >= thresholds.medium) difficulty = 'Medium';
    else if (adjustedXp >= thresholds.easy) difficulty = 'Easy';
    else difficulty = 'Trivial';
  }

  const progressPct =
    thresholds.deadly > 0
      ? Math.max(0, Math.min(100, Math.round((adjustedXp / thresholds.deadly) * 100)))
      : 0;

  return {
    totalMonsters,
    rawXp,
    multiplier,
    adjustedXp,
    thresholds,
    difficulty,
    progressPct
  };
}

export interface CombatantVitals {
  currentHp: number;
  maxHp: number;
  tempHp: number;
  conditions: string[];
}

export interface EncounterRosterItem {
  id: string;
  count: number;
  initiative?: number | null;
}

export interface StoredEncounterState {
  partySize: number;
  partyLevel: number;
  items: EncounterRosterItem[];
  vitals: Record<string, CombatantVitals[]>;
  sortByInitiative: boolean;
  round: number;
  activeTurnMonsterId: string | null;
}

const ENCOUNTER_STORAGE_KEY = 'codex_encounter_roster';
const ENCOUNTER_EVENT = 'codex-encounter-changed';

const DEFAULT_ENCOUNTER_STATE: StoredEncounterState = {
  partySize: 4,
  partyLevel: 5,
  items: [],
  vitals: {},
  sortByInitiative: false,
  round: 1,
  activeTurnMonsterId: null
};

function sanitizeVitalsSlot(raw: unknown, fallbackMaxHp = 20): CombatantVitals {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<CombatantVitals>;
  const maxHp =
    typeof obj.maxHp === 'number' && !isNaN(obj.maxHp) && obj.maxHp > 0
      ? Math.round(obj.maxHp)
      : Math.max(1, fallbackMaxHp);
  const currentHp =
    typeof obj.currentHp === 'number' && !isNaN(obj.currentHp)
      ? Math.max(0, Math.min(maxHp, Math.round(obj.currentHp)))
      : maxHp;
  const tempHp =
    typeof obj.tempHp === 'number' && !isNaN(obj.tempHp)
      ? Math.max(0, Math.round(obj.tempHp))
      : 0;
  const conditions = Array.isArray(obj.conditions)
    ? obj.conditions.filter((c): c is string => typeof c === 'string')
    : [];
  return { currentHp, maxHp, tempHp, conditions };
}

function readStoredEncounter(): StoredEncounterState {
  if (typeof window === 'undefined') return DEFAULT_ENCOUNTER_STATE;
  try {
    const raw = window.localStorage.getItem(ENCOUNTER_STORAGE_KEY);
    if (!raw) return DEFAULT_ENCOUNTER_STATE;
    const parsed = JSON.parse(raw);
    const partySize =
      typeof parsed?.partySize === 'number' ? Math.max(1, Math.min(12, parsed.partySize)) : 4;
    const partyLevel =
      typeof parsed?.partyLevel === 'number' ? Math.max(1, Math.min(20, parsed.partyLevel)) : 5;
    const items: EncounterRosterItem[] = Array.isArray(parsed?.items)
      ? parsed.items
          .filter(
            (x: unknown): x is { id: string; count: number; initiative?: number | null } =>
              Boolean(x) &&
              typeof (x as { id?: unknown }).id === 'string' &&
              typeof (x as { count?: unknown }).count === 'number' &&
              (x as { count: number }).count > 0
          )
          .map((x: { id: string; count: number; initiative?: number | null }) => ({
            id: x.id,
            count: Math.min(20, Math.max(1, Math.round(x.count))),
            initiative: typeof x.initiative === 'number' && !isNaN(x.initiative) ? x.initiative : null
          }))
      : [];

    const vitals: Record<string, CombatantVitals[]> = {};
    if (parsed?.vitals && typeof parsed.vitals === 'object') {
      for (const [k, list] of Object.entries(parsed.vitals as Record<string, unknown>)) {
        if (Array.isArray(list)) {
          vitals[k] = list.map(slot => sanitizeVitalsSlot(slot));
        }
      }
    }

    const sortByInitiative = Boolean(parsed?.sortByInitiative);
    const round =
      typeof parsed?.round === 'number' && !isNaN(parsed.round) && parsed.round >= 1
        ? Math.round(parsed.round)
        : 1;
    const activeTurnMonsterId =
      typeof parsed?.activeTurnMonsterId === 'string' ? parsed.activeTurnMonsterId : null;

    return {
      partySize,
      partyLevel,
      items,
      vitals,
      sortByInitiative,
      round,
      activeTurnMonsterId
    };
  } catch {
    return DEFAULT_ENCOUNTER_STATE;
  }
}

function writeStoredEncounter(next: StoredEncounterState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ENCOUNTER_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(ENCOUNTER_EVENT));
  } catch {
    // Ignore storage errors
  }
}

function ensureVitalsLength(
  existing: CombatantVitals[] | undefined,
  count: number,
  fallbackMaxHp: number
): CombatantVitals[] {
  const safeMax = Math.max(1, Math.round(fallbackMaxHp || 20));
  const arr = existing ? [...existing] : [];
  while (arr.length < count) {
    const templateMax = arr[0]?.maxHp || safeMax;
    arr.push({ currentHp: templateMax, maxHp: templateMax, tempHp: 0, conditions: [] });
  }
  return arr.slice(0, Math.max(1, count));
}

export function useEncounterBuilder() {
  const [state, setState] = useState<StoredEncounterState>(() => readStoredEncounter());

  useEffect(() => {
    const sync = () => {
      const latest = readStoredEncounter();
      setState(prev =>
        JSON.stringify(prev) === JSON.stringify(latest) ? prev : latest
      );
    };
    window.addEventListener(ENCOUNTER_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ENCOUNTER_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const updateEncounter = (updater: (prev: StoredEncounterState) => StoredEncounterState) => {
    const current = readStoredEncounter();
    const next = updater(current);
    setState(next);
    writeStoredEncounter(next);
  };

  const setPartySize = (partySize: number) =>
    updateEncounter(prev => ({ ...prev, partySize: Math.max(1, Math.min(12, partySize)) }));

  const setPartyLevel = (partyLevel: number) =>
    updateEncounter(prev => ({ ...prev, partyLevel: Math.max(1, Math.min(20, partyLevel)) }));

  const addMonster = (id: string, defaultMaxHp = 20) => {
    updateEncounter(prev => {
      const existing = prev.items.find(i => i.id === id);
      const nextCount = existing ? Math.min(20, existing.count + 1) : 1;
      const nextItems = existing
        ? prev.items.map(i => (i.id === id ? { ...i, count: nextCount } : i))
        : [...prev.items, { id, count: 1, initiative: null }];
      const nextVitals = {
        ...prev.vitals,
        [id]: ensureVitalsLength(prev.vitals[id], nextCount, defaultMaxHp)
      };
      return {
        ...prev,
        items: nextItems,
        vitals: nextVitals
      };
    });
  };

  const setMonsterCount = (id: string, count: number, defaultMaxHp = 20) => {
    updateEncounter(prev => {
      if (count <= 0) {
        const nextVitals = { ...prev.vitals };
        delete nextVitals[id];
        return {
          ...prev,
          items: prev.items.filter(i => i.id !== id),
          vitals: nextVitals,
          activeTurnMonsterId: prev.activeTurnMonsterId === id ? null : prev.activeTurnMonsterId
        };
      }
      const clamped = Math.min(20, Math.max(1, count));
      const existing = prev.items.find(i => i.id === id);
      const nextItems = existing
        ? prev.items.map(i => (i.id === id ? { ...i, count: clamped } : i))
        : [...prev.items, { id, count: clamped, initiative: null }];
      const nextVitals = {
        ...prev.vitals,
        [id]: ensureVitalsLength(prev.vitals[id], clamped, defaultMaxHp)
      };
      return {
        ...prev,
        items: nextItems,
        vitals: nextVitals
      };
    });
  };

  const clearEncounter = () =>
    updateEncounter(prev => ({
      ...prev,
      items: [],
      vitals: {},
      round: 1,
      activeTurnMonsterId: null
    }));

  const getVitals = (monsterId: string, instanceIdx = 0, fallbackMaxHp = 20): CombatantVitals => {
    const safeMax = Math.max(1, Math.round(fallbackMaxHp || 20));
    const list = state.vitals[monsterId];
    if (list && list[instanceIdx]) {
      return list[instanceIdx];
    }
    return {
      currentHp: safeMax,
      maxHp: safeMax,
      tempHp: 0,
      conditions: []
    };
  };

  const setCreatureInitiative = (monsterId: string, initiative: number | null) => {
    updateEncounter(prev => ({
      ...prev,
      items: prev.items.map(i => (i.id === monsterId ? { ...i, initiative } : i))
    }));
  };

  const setAllInitiatives = (
    initiativeMap: Record<string, number>,
    options?: { enableSort?: boolean; firstTurnId?: string | null }
  ) => {
    updateEncounter(prev => ({
      ...prev,
      items: prev.items.map(i =>
        initiativeMap[i.id] !== undefined ? { ...i, initiative: initiativeMap[i.id] } : i
      ),
      sortByInitiative: options?.enableSort ?? prev.sortByInitiative,
      round: 1,
      activeTurnMonsterId:
        options?.firstTurnId !== undefined ? options.firstTurnId : prev.activeTurnMonsterId
    }));
  };

  const updateVitals = (
    monsterId: string,
    instanceIdx: number,
    fallbackMaxHp: number,
    patch: Partial<CombatantVitals> | ((curr: CombatantVitals) => CombatantVitals)
  ) => {
    updateEncounter(prev => {
      const stagedCount = prev.items.find(i => i.id === monsterId)?.count || 1;
      const targetLen = Math.max(stagedCount, instanceIdx + 1);
      const list = ensureVitalsLength(prev.vitals[monsterId], targetLen, fallbackMaxHp);
      const curr = list[instanceIdx];
      const nextSlot = sanitizeVitalsSlot(
        typeof patch === 'function' ? patch(curr) : { ...curr, ...patch },
        curr.maxHp
      );
      list[instanceIdx] = nextSlot;
      return {
        ...prev,
        vitals: {
          ...prev.vitals,
          [monsterId]: list
        }
      };
    });
  };

  const resetCreatureVitals = (monsterId: string, instanceIdx: number, defaultMaxHp: number) => {
    const safeMax = Math.max(1, Math.round(defaultMaxHp || 20));
    updateVitals(monsterId, instanceIdx, safeMax, {
      maxHp: safeMax,
      currentHp: safeMax,
      tempHp: 0,
      conditions: []
    });
  };

  const toggleCondition = (
    monsterId: string,
    instanceIdx: number,
    fallbackMaxHp: number,
    condition: string
  ) => {
    updateVitals(monsterId, instanceIdx, fallbackMaxHp, curr => ({
      ...curr,
      conditions: curr.conditions.includes(condition)
        ? curr.conditions.filter(c => c !== condition)
        : [...curr.conditions, condition]
    }));
  };

  const setSortByInitiative = (sortByInitiative: boolean) =>
    updateEncounter(prev => ({ ...prev, sortByInitiative }));

  const advanceTurn = (orderedMonsterIds: string[], direction: 1 | -1 = 1) => {
    if (orderedMonsterIds.length === 0) return;
    updateEncounter(prev => {
      const currIdx = prev.activeTurnMonsterId
        ? orderedMonsterIds.indexOf(prev.activeTurnMonsterId)
        : -1;
      if (currIdx === -1) {
        return {
          ...prev,
          activeTurnMonsterId:
            direction === 1
              ? orderedMonsterIds[0]
              : orderedMonsterIds[orderedMonsterIds.length - 1]
        };
      }
      if (direction === 1) {
        const nextIdx = currIdx + 1;
        if (nextIdx >= orderedMonsterIds.length) {
          return {
            ...prev,
            round: prev.round + 1,
            activeTurnMonsterId: orderedMonsterIds[0]
          };
        }
        return {
          ...prev,
          activeTurnMonsterId: orderedMonsterIds[nextIdx]
        };
      } else {
        const prevIdx = currIdx - 1;
        if (prevIdx < 0) {
          if (prev.round > 1) {
            return {
              ...prev,
              round: prev.round - 1,
              activeTurnMonsterId: orderedMonsterIds[orderedMonsterIds.length - 1]
            };
          }
          return {
            ...prev,
            activeTurnMonsterId: orderedMonsterIds[0]
          };
        }
        return {
          ...prev,
          activeTurnMonsterId: orderedMonsterIds[prevIdx]
        };
      }
    });
  };

  const setActiveTurnMonsterId = (id: string | null) =>
    updateEncounter(prev => ({ ...prev, activeTurnMonsterId: id }));

  const resetCombat = (defaultHpMap?: Record<string, number>) => {
    updateEncounter(prev => {
      const nextVitals: Record<string, CombatantVitals[]> = {};
      for (const item of prev.items) {
        const existingList = prev.vitals[item.id] || [];
        const fallback = defaultHpMap?.[item.id] ?? existingList[0]?.maxHp ?? 20;
        nextVitals[item.id] = Array.from({ length: item.count }, (_, idx) => {
          const maxHp = existingList[idx]?.maxHp || fallback;
          return {
            currentHp: maxHp,
            maxHp,
            tempHp: 0,
            conditions: []
          };
        });
      }
      return {
        ...prev,
        items: prev.items.map(i => ({ ...i, initiative: null })),
        vitals: nextVitals,
        round: 1,
        activeTurnMonsterId: null
      };
    });
  };

  return {
    partySize: state.partySize,
    partyLevel: state.partyLevel,
    items: state.items,
    vitals: state.vitals,
    sortByInitiative: state.sortByInitiative,
    round: state.round,
    activeTurnMonsterId: state.activeTurnMonsterId,
    setPartySize,
    setPartyLevel,
    addMonster,
    setMonsterCount,
    clearEncounter,
    getVitals,
    setCreatureInitiative,
    setAllInitiatives,
    updateVitals,
    resetCreatureVitals,
    toggleCondition,
    setSortByInitiative,
    advanceTurn,
    setActiveTurnMonsterId,
    resetCombat
  };
}
