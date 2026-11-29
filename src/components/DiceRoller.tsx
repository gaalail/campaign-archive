import React, { useState, createContext, useContext, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { X, RotateCcw, History, BookmarkPlus, Trash2, Bookmark } from 'lucide-react';
import { D20GothicIcon } from './GothicIcons';

export interface DiceRollTermResult {
  sign: 1 | -1;
  formula: string;
  rolls: number[];
  keptRolls: number[];
  isConstant: boolean;
  subtotal: number;
}

export interface DiceBatchSubRoll {
  label: string;
  formula: string;
  total: number;
  breakdownText?: string;
  isCritSuccess?: boolean;
  isCritFail?: boolean;
}

export interface DiceBatchRequest {
  formula: string;
  label: string;
}

export interface DiceRollResult {
  id: string;
  formula: string;
  label?: string;
  rolls: number[];
  modifier: number;
  total: number;
  isD20: boolean;
  isCritSuccess: boolean;
  isCritFail: boolean;
  advantageMode?: 'normal' | 'advantage' | 'disadvantage';
  d20Rolls?: [number, number];
  keptIndex?: number;
  terms?: DiceRollTermResult[];
  breakdownText?: string;
  subRolls?: DiceBatchSubRoll[];
  batchMode?: 'sum' | 'list';
  batchRequests?: DiceBatchRequest[];
  timestamp: number;
}

export interface SavedRollMacro {
  id: string;
  label: string;
  formula: string;
}

interface DiceContextType {
  roll: (formula: string, label?: string, advMode?: 'normal' | 'advantage' | 'disadvantage') => DiceRollResult;
  rollBatch: (
    requests: DiceBatchRequest[],
    batchLabel: string,
    combineMode?: 'sum' | 'list'
  ) => DiceRollResult;
  lastRoll: DiceRollResult | null;
  history: DiceRollResult[];
  macros: SavedRollMacro[];
  advMode: 'normal' | 'advantage' | 'disadvantage';
  setAdvMode: (mode: 'normal' | 'advantage' | 'disadvantage') => void;
  saveMacro: (label: string, formula: string) => void;
  deleteMacro: (id: string) => void;
  clearHistory: () => void;
  openTray: () => void;
}

const HISTORY_STORAGE_KEY = 'codex_dice_history';
const MACROS_STORAGE_KEY = 'codex_dice_macros';
const MAX_HISTORY_ITEMS = 50;

const DEFAULT_MACROS: SavedRollMacro[] = [
  { id: 'preset-4d6kh3', label: 'Ability Score (4d6 Drop Lowest)', formula: '4d6kh3' },
  { id: 'preset-smite-gs', label: 'Greatsword + 1st Lv Smite', formula: '2d6+2d8+4' }
];

const DiceContext = createContext<DiceContextType | null>(null);

export const useDice = () => {
  const ctx = useContext(DiceContext);
  if (!ctx) {
    throw new Error('useDice must be used within a DiceProvider');
  }
  return ctx;
};

export const useOptionalDice = () => {
  return useContext(DiceContext);
};

interface ParsedToken {
  sign: 1 | -1;
  raw: string;
  kind: 'dice' | 'const';
  count: number;
  sides: number;
  keepMode?: 'kh' | 'kl';
  keepCount?: number;
  value: number;
}

function tokenizeFormula(formula: string): ParsedToken[] {
  const clean = formula.trim().replace(/\s+/g, '');
  if (!clean) return [];

  // Split into signed terms: e.g. "+2d6", "-1d4", "+4"
  const normalized = clean.startsWith('+') || clean.startsWith('-') ? clean : `+${clean}`;
  const matches = normalized.match(/[+-][^+-]+/g);
  if (!matches) return [];

  const tokens: ParsedToken[] = [];
  for (const part of matches) {
    const sign: 1 | -1 = part[0] === '-' ? -1 : 1;
    const body = part.slice(1);

    const diceMatch = body.match(/^(\d*)d(\d+)(?:(kh|kl)(\d+))?$/i);
    if (diceMatch) {
      const count = Math.max(1, Math.min(100, diceMatch[1] ? parseInt(diceMatch[1], 10) : 1));
      const sides = Math.max(2, Math.min(1000, parseInt(diceMatch[2], 10)));
      const keepMode = diceMatch[3] ? (diceMatch[3].toLowerCase() as 'kh' | 'kl') : undefined;
      const keepCount = diceMatch[4]
        ? Math.max(1, Math.min(count, parseInt(diceMatch[4], 10)))
        : undefined;

      tokens.push({
        sign,
        raw: body,
        kind: 'dice',
        count,
        sides,
        keepMode,
        keepCount,
        value: 0
      });
      continue;
    }

    const constVal = parseInt(body, 10);
    if (!isNaN(constVal)) {
      tokens.push({
        sign,
        raw: body,
        kind: 'const',
        count: 0,
        sides: 0,
        value: constVal
      });
    }
  }

  return tokens;
}

export function parseAndRollFormula(
  formula: string,
  label?: string,
  advMode: 'normal' | 'advantage' | 'disadvantage' = 'normal'
): DiceRollResult {
  const tokens = tokenizeFormula(formula);

  // Fallback for unexpected non-matching formulas
  if (tokens.length === 0) {
    tokens.push({
      sign: 1,
      raw: '1d20',
      kind: 'dice',
      count: 1,
      sides: 20,
      value: 0
    });
  }

  const diceTokens = tokens.filter(t => t.kind === 'dice');
  const isSingleSimpleD20 =
    diceTokens.length === 1 &&
    diceTokens[0].sign === 1 &&
    diceTokens[0].count === 1 &&
    diceTokens[0].sides === 20 &&
    !diceTokens[0].keepMode;

  let rolls: number[] = [];
  let modifier = 0;
  let d20Rolls: [number, number] | undefined = undefined;
  let keptIndex: number | undefined = undefined;
  const terms: DiceRollTermResult[] = [];
  let total = 0;

  if (isSingleSimpleD20 && (advMode === 'advantage' || advMode === 'disadvantage')) {
    const roll1 = Math.floor(Math.random() * 20) + 1;
    const roll2 = Math.floor(Math.random() * 20) + 1;
    d20Rolls = [roll1, roll2];
    keptIndex = advMode === 'advantage' ? (roll1 >= roll2 ? 0 : 1) : (roll1 <= roll2 ? 0 : 1);
    const kept = d20Rolls[keptIndex];
    rolls = [kept];
    modifier = tokens
      .filter(t => t.kind === 'const')
      .reduce((acc, t) => acc + t.sign * t.value, 0);
    total = kept + modifier;
    terms.push({
      sign: 1,
      formula: '1d20',
      rolls: [roll1, roll2],
      keptRolls: [kept],
      isConstant: false,
      subtotal: kept
    });
    if (modifier !== 0) {
      terms.push({
        sign: modifier >= 0 ? 1 : -1,
        formula: `${Math.abs(modifier)}`,
        rolls: [],
        keptRolls: [],
        isConstant: true,
        subtotal: modifier
      });
    }
  } else {
    for (const tok of tokens) {
      if (tok.kind === 'const') {
        const signed = tok.sign * tok.value;
        modifier += signed;
        total += signed;
        terms.push({
          sign: tok.sign,
          formula: tok.raw,
          rolls: [],
          keptRolls: [],
          isConstant: true,
          subtotal: signed
        });
      } else {
        const rawRolls: number[] = [];
        for (let i = 0; i < tok.count; i++) {
          rawRolls.push(Math.floor(Math.random() * tok.sides) + 1);
        }

        let keptRolls = [...rawRolls];
        if (tok.keepMode && tok.keepCount && tok.keepCount < rawRolls.length) {
          const indexed = rawRolls.map((val, idx) => ({ val, idx }));
          indexed.sort((a, b) => (tok.keepMode === 'kh' ? b.val - a.val : a.val - b.val));
          const keepIndices = new Set(indexed.slice(0, tok.keepCount).map(x => x.idx));
          keptRolls = rawRolls.filter((_, idx) => keepIndices.has(idx));
        }

        const sum = keptRolls.reduce((a, b) => a + b, 0);
        const signed = tok.sign * sum;
        total += signed;
        rolls.push(...keptRolls);

        terms.push({
          sign: tok.sign,
          formula: tok.raw,
          rolls: rawRolls,
          keptRolls,
          isConstant: false,
          subtotal: signed
        });
      }
    }
  }

  const breakdownParts = terms.map((t, idx) => {
    const prefix = idx === 0 ? (t.sign === -1 ? '-' : '') : (t.sign === -1 ? ' - ' : ' + ');
    if (t.isConstant) {
      return `${prefix}${Math.abs(t.subtotal)}`;
    }
    const diceStr =
      t.keptRolls.length < t.rolls.length
        ? `[${t.rolls.join(', ')} -> kept ${t.keptRolls.join('+')}]`
        : `[${t.rolls.join('+')}]`;
    return `${prefix}${t.formula} ${diceStr}`;
  });
  const breakdownText = breakdownParts.join('');

  const isCritSuccess = isSingleSimpleD20 && rolls[0] === 20;
  const isCritFail = isSingleSimpleD20 && rolls[0] === 1;

  if (isCritSuccess) {
    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.8, x: 0.85 },
        colors: ['#f59e0b', '#fbbf24', '#d97706', '#fef08a']
      });
    } catch {
      // Ignored in non-browser or test contexts
    }
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    formula,
    label,
    rolls,
    modifier,
    total,
    isD20: isSingleSimpleD20,
    isCritSuccess,
    isCritFail,
    advantageMode: isSingleSimpleD20 ? advMode : 'normal',
    d20Rolls,
    keptIndex,
    terms,
    breakdownText,
    timestamp: Date.now()
  };
}

function loadStoredHistory(): DiceRollResult[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is DiceRollResult => Boolean(x && typeof x.id === 'string' && typeof x.total === 'number'))
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

function loadStoredMacros(): SavedRollMacro[] {
  if (typeof window === 'undefined') return DEFAULT_MACROS;
  try {
    const raw = window.localStorage.getItem(MACROS_STORAGE_KEY);
    if (!raw) return DEFAULT_MACROS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_MACROS;
    return parsed.filter(
      (m): m is SavedRollMacro =>
        Boolean(m && typeof m.id === 'string' && typeof m.label === 'string' && typeof m.formula === 'string')
    );
  } catch {
    return DEFAULT_MACROS;
  }
}

export const DiceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [history, setHistory] = useState<DiceRollResult[]>(() => loadStoredHistory());
  const [macros, setMacros] = useState<SavedRollMacro[]>(() => loadStoredMacros());
  const [lastRoll, setLastRoll] = useState<DiceRollResult | null>(null);
  const [trayOpen, setTrayOpen] = useState(false);
  const [showToast, setShowToast] = useState(false);

  // Lifted Tray UI State so closing/opening the tray preserves user configuration & syncs with Toast
  const [advMode, setAdvMode] = useState<'normal' | 'advantage' | 'disadvantage'>('normal');
  const [modifier, setModifier] = useState<number>(0);
  const [trayTab, setTrayTab] = useState<'roller' | 'macros' | 'history'>('roller');
  const [customFormula, setCustomFormula] = useState('');
  const [macroLabel, setMacroLabel] = useState('');

  const toastTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, MAX_HISTORY_ITEMS)));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MACROS_STORAGE_KEY, JSON.stringify(macros));
    } catch {
      // Ignore storage quota errors
    }
  }, [macros]);

  const triggerToastTimer = () => {
    setShowToast(true);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = window.setTimeout(() => {
      setShowToast(false);
    }, 7000);
  };

  const roll = (
    formula: string,
    label?: string,
    rollAdvMode?: 'normal' | 'advantage' | 'disadvantage'
  ) => {
    const effectiveAdv = rollAdvMode ?? advMode;
    const res = parseAndRollFormula(formula, label, effectiveAdv);
    setLastRoll(res);
    setHistory(prev => [res, ...prev.slice(0, MAX_HISTORY_ITEMS - 1)]);
    triggerToastTimer();
    return res;
  };

  const rollBatch = (
    requests: DiceBatchRequest[],
    batchLabel: string,
    combineMode: 'sum' | 'list' = 'list'
  ): DiceRollResult => {
    if (requests.length === 0) {
      return roll('1d20', batchLabel);
    }
    const subResults = requests.map(req => parseAndRollFormula(req.formula, req.label, 'normal'));
    const subRolls: DiceBatchSubRoll[] = subResults.map(r => ({
      label: r.label || r.formula,
      formula: r.formula,
      total: r.total,
      breakdownText: r.breakdownText,
      isCritSuccess: r.isCritSuccess,
      isCritFail: r.isCritFail
    }));

    const total =
      combineMode === 'sum'
        ? subResults.reduce((acc, r) => acc + r.total, 0)
        : Math.max(...subResults.map(r => r.total));

    const summaryText = subRolls
      .map(s => `${s.label}: ${s.total}`)
      .join(' · ');

    const batchResult: DiceRollResult = {
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      formula: `${requests.length}× ${requests[0]?.formula || ''}`.trim(),
      label: batchLabel,
      rolls: subResults.map(r => r.total),
      modifier: 0,
      total,
      isD20: false,
      isCritSuccess: subResults.some(r => r.isCritSuccess),
      isCritFail: false,
      advantageMode: 'normal',
      breakdownText: summaryText,
      subRolls,
      batchMode: combineMode,
      batchRequests: requests,
      timestamp: Date.now()
    };

    setLastRoll(batchResult);
    setHistory(prev => [batchResult, ...prev.slice(0, MAX_HISTORY_ITEMS - 1)]);
    triggerToastTimer();
    return batchResult;
  };

  const handleRerollResult = (target: DiceRollResult) => {
    if (target.batchRequests && target.batchRequests.length > 0) {
      rollBatch(target.batchRequests, target.label || 'Batch Roll', target.batchMode || 'list');
    } else {
      roll(target.formula, target.label, target.advantageMode);
    }
  };

  const saveMacro = (label: string, formula: string) => {
    const cleanLabel = label.trim() || formula.trim();
    const cleanFormula = formula.trim();
    if (!cleanFormula) return;
    setMacros(prev => {
      const duplicate = prev.some(
        m =>
          m.formula.trim().toLowerCase() === cleanFormula.toLowerCase() &&
          m.label.trim().toLowerCase() === cleanLabel.toLowerCase()
      );
      if (duplicate) return prev;
      return [
        {
          id: `macro-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: cleanLabel,
          formula: cleanFormula
        },
        ...prev
      ];
    });
  };

  const deleteMacro = (id: string) => {
    setMacros(prev => prev.filter(m => m.id !== id));
  };

  const clearHistory = () => {
    setHistory([]);
  };

  return (
    <DiceContext.Provider
      value={{
        roll,
        rollBatch,
        lastRoll,
        history,
        macros,
        advMode,
        setAdvMode,
        saveMacro,
        deleteMacro,
        clearHistory,
        openTray: () => setTrayOpen(true)
      }}
    >
      {children}

      {/* Floating Roll Result HUD / Toast */}
      {!trayOpen && showToast && lastRoll && (
        <div className="fixed bottom-20 right-4 z-50 max-w-sm w-80 animate-in slide-in-from-bottom-4 duration-200 print:hidden">
          <div className={`p-4 rounded-xl border shadow-xl backdrop-blur-md transition-colors ${
            lastRoll.isCritSuccess
              ? 'bg-gradient-to-br from-amber-950 via-stone-900 to-amber-900/80 border-amber-500 ring-1 ring-amber-500/50'
              : lastRoll.isCritFail
              ? 'bg-gradient-to-br from-rose-950 via-stone-900 to-rose-950/80 border-rose-600 ring-1 ring-rose-500/50'
              : 'bg-stone-900/95 border-amber-900/70 text-stone-200'
          }`}>
            {/* Header bar */}
            <div className="flex items-center justify-between border-b border-stone-800 pb-2 mb-2 gap-2">
              <div className="flex items-center gap-1.5 font-sans font-bold text-xs uppercase tracking-wider min-w-0">
                <D20GothicIcon className={`w-4 h-4 shrink-0 ${lastRoll.isCritSuccess ? 'text-amber-400' : lastRoll.isCritFail ? 'text-rose-400' : 'text-amber-500'}`} />
                <span className={`truncate ${lastRoll.isCritSuccess ? 'text-amber-300' : lastRoll.isCritFail ? 'text-rose-300' : 'text-stone-300'}`}>
                  {lastRoll.label || `Roll: ${lastRoll.formula}`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowToast(false)}
                aria-label="Dismiss roll result"
                className="text-stone-400 hover:text-white p-1 rounded hover:bg-stone-800/60 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Total and critical indicators */}
            <div className="flex items-baseline justify-between mb-2 gap-3">
              <div className="min-w-0 flex-1">
                {lastRoll.subRolls ? (
                  <div className="space-y-1.5">
                    <div className="flex items-baseline gap-2">
                      {lastRoll.batchMode === 'sum' ? (
                        <span className="text-3xl font-fantasy font-bold text-amber-200 tabular-nums">
                          {lastRoll.total}
                        </span>
                      ) : (
                        <span className="text-sm font-fantasy font-bold text-amber-200">
                          {lastRoll.subRolls.length} Combatants
                        </span>
                      )}
                      <span className="text-[11px] font-mono text-stone-400">
                        {lastRoll.batchMode === 'sum' ? `(${lastRoll.subRolls.length} rolls summed)` : 'Highest: ' + lastRoll.total}
                      </span>
                    </div>
                    <div className="max-h-28 overflow-y-auto pr-1 space-y-1">
                      {lastRoll.subRolls.map((sr, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between gap-2 text-[11px] font-mono bg-stone-950/80 border border-stone-800/80 rounded px-2 py-1"
                        >
                          <span className="text-stone-300 truncate">{sr.label}</span>
                          <span className={`font-bold tabular-nums shrink-0 ${sr.isCritSuccess ? 'text-amber-300' : sr.isCritFail ? 'text-rose-300' : 'text-amber-200'}`}>
                            {sr.total}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="text-3xl font-fantasy font-bold text-amber-200 flex items-baseline gap-2 tabular-nums">
                      <span>{lastRoll.total}</span>
                      {lastRoll.isCritSuccess && (
                        <span className="text-xs font-sans font-bold tracking-wider text-amber-300 uppercase bg-amber-500/20 px-2 py-0.5 rounded border border-amber-500/40">
                          Natural 20!
                        </span>
                      )}
                      {lastRoll.isCritFail && (
                        <span className="text-xs font-sans font-bold tracking-wider text-rose-300 uppercase bg-rose-500/20 px-2 py-0.5 rounded border border-rose-500/40">
                          Natural 1!
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-stone-400 mt-0.5 break-words">
                      {lastRoll.d20Rolls ? (
                        <span>
                          [{lastRoll.d20Rolls[0]}, {lastRoll.d20Rolls[1]}]{' '}
                          <span className="text-amber-400">({lastRoll.advantageMode})</span>
                          {lastRoll.modifier !== 0 && ` ${lastRoll.modifier >= 0 ? `+ ${lastRoll.modifier}` : `- ${Math.abs(lastRoll.modifier)}`}`}
                        </span>
                      ) : lastRoll.breakdownText ? (
                        <span>{lastRoll.breakdownText}</span>
                      ) : (
                        <span>
                          [{lastRoll.rolls.join(' + ')}]
                          {lastRoll.modifier !== 0 && ` ${lastRoll.modifier >= 0 ? `+ ${lastRoll.modifier}` : `- ${Math.abs(lastRoll.modifier)}`}`}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Reroll button */}
              <button
                type="button"
                onClick={() => handleRerollResult(lastRoll)}
                title="Reroll"
                aria-label="Reroll"
                className="p-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-300 hover:text-amber-100 border border-stone-700 transition-colors flex items-center gap-1 text-xs font-sans whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reroll</span>
              </button>
            </div>

            {/* d20 Quick Modifiers if applicable (syncs Tray advMode too) */}
            {lastRoll.isD20 && !lastRoll.subRolls && (
              <div className="flex items-center gap-1.5 pt-2 border-t border-stone-800/80 text-[11px] font-sans">
                <button
                  type="button"
                  onClick={() => {
                    setAdvMode('advantage');
                    roll(lastRoll.formula, lastRoll.label, 'advantage');
                  }}
                  className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                    lastRoll.advantageMode === 'advantage'
                      ? 'bg-emerald-900/60 text-emerald-300 border border-emerald-500/50 font-bold'
                      : 'bg-stone-800 text-stone-400 hover:text-emerald-300'
                  }`}
                >
                  Advantage
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdvMode('disadvantage');
                    roll(lastRoll.formula, lastRoll.label, 'disadvantage');
                  }}
                  className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                    lastRoll.advantageMode === 'disadvantage'
                      ? 'bg-rose-900/60 text-rose-300 border border-rose-500/50 font-bold'
                      : 'bg-stone-800 text-stone-400 hover:text-rose-300'
                  }`}
                >
                  Disadvantage
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdvMode('normal');
                    roll(lastRoll.formula, lastRoll.label, 'normal');
                  }}
                  className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                    lastRoll.advantageMode === 'normal'
                      ? 'bg-amber-900/60 text-amber-300 border border-amber-500/50 font-bold'
                      : 'bg-stone-800 text-stone-400 hover:text-stone-200'
                  }`}
                >
                  Normal
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating d20 Launcher Toggle */}
      <div className="fixed bottom-4 right-4 z-40 print:hidden">
        <button
          type="button"
          onClick={() => setTrayOpen(!trayOpen)}
          aria-label="Open Grimoire Dice Tray"
          className="group relative flex items-center gap-2 rounded-lg border border-amber-600/60 bg-gradient-to-r from-amber-700 via-stone-900 to-amber-900 px-4 py-2.5 text-xs font-sans font-bold text-amber-200 shadow-lg hover:border-amber-400 hover:text-amber-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <D20GothicIcon className="w-5 h-5 text-amber-300 group-hover:rotate-12 transition-transform duration-300" />
          <span>Dice Tray</span>
          {history.length > 0 && (
            <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
              {history.length}
            </span>
          )}
        </button>
      </div>

      {/* Interactive Dice Tray Drawer */}
      {trayOpen && (
        <DiceTrayModal
          isOpen={trayOpen}
          onClose={() => setTrayOpen(false)}
          onRoll={(f, l, a) => roll(f, l, a)}
          onReroll={handleRerollResult}
          lastRoll={lastRoll}
          history={history}
          macros={macros}
          onSaveMacro={saveMacro}
          onDeleteMacro={deleteMacro}
          onClearHistory={clearHistory}
          customFormula={customFormula}
          setCustomFormula={setCustomFormula}
          macroLabel={macroLabel}
          setMacroLabel={setMacroLabel}
          modifier={modifier}
          setModifier={setModifier}
          advMode={advMode}
          setAdvMode={setAdvMode}
          activeTab={trayTab}
          setActiveTab={setTrayTab}
        />
      )}
    </DiceContext.Provider>
  );
};

interface DiceTrayModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRoll: (formula: string, label?: string, adv?: 'normal' | 'advantage' | 'disadvantage') => void;
  onReroll: (result: DiceRollResult) => void;
  lastRoll: DiceRollResult | null;
  history: DiceRollResult[];
  macros: SavedRollMacro[];
  onSaveMacro: (label: string, formula: string) => void;
  onDeleteMacro: (id: string) => void;
  onClearHistory: () => void;
  customFormula: string;
  setCustomFormula: (val: string) => void;
  macroLabel: string;
  setMacroLabel: (val: string) => void;
  modifier: number;
  setModifier: React.Dispatch<React.SetStateAction<number>>;
  advMode: 'normal' | 'advantage' | 'disadvantage';
  setAdvMode: (mode: 'normal' | 'advantage' | 'disadvantage') => void;
  activeTab: 'roller' | 'macros' | 'history';
  setActiveTab: (tab: 'roller' | 'macros' | 'history') => void;
}

const DiceTrayModal: React.FC<DiceTrayModalProps> = ({
  isOpen,
  onClose,
  onRoll,
  onReroll,
  lastRoll,
  history,
  macros,
  onSaveMacro,
  onDeleteMacro,
  onClearHistory,
  customFormula,
  setCustomFormula,
  macroLabel,
  setMacroLabel,
  modifier,
  setModifier,
  advMode,
  setAdvMode,
  activeTab,
  setActiveTab
}) => {
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const showSavedFeedback = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => {
      setSavedNotice(prev => (prev === msg ? null : prev));
    }, 2200);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const dicePresets = [
    { label: 'd4', sides: 4 },
    { label: 'd6', sides: 6 },
    { label: 'd8', sides: 8 },
    { label: 'd10', sides: 10 },
    { label: 'd12', sides: 12 },
    { label: 'd20', sides: 20 },
    { label: 'd100', sides: 100 }
  ];

  const handlePresetRoll = (sides: number) => {
    let formula = `1d${sides}`;
    if (modifier !== 0) {
      formula += modifier > 0 ? `+${modifier}` : `${modifier}`;
    }
    onRoll(formula, sides === 20 ? 'd20 Check' : `1d${sides}`, advMode);
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customFormula.trim()) return;
    onRoll(customFormula.trim(), macroLabel.trim() || customFormula.trim(), advMode);
  };

  const handleSaveCurrentMacro = () => {
    if (!customFormula.trim()) return;
    const label = macroLabel.trim() || customFormula.trim();
    const alreadyExists = macros.some(
      m =>
        m.formula.trim().toLowerCase() === customFormula.trim().toLowerCase() &&
        m.label.trim().toLowerCase() === label.toLowerCase()
    );
    onSaveMacro(label, customFormula.trim());
    showSavedFeedback(alreadyExists ? 'Macro already saved' : `Saved "${label}"`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-end sm:justify-center p-3 bg-stone-950/70 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Grimoire Dice Tray"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-stone-900 border border-amber-900/60 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        {/* Header */}
        <div className="p-4 bg-stone-950 border-b border-stone-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-amber-600/20 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0">
              <D20GothicIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-fantasy font-bold text-amber-200 text-base truncate">Grimoire Dice Tray</h3>
              <p className="text-[10px] text-stone-400 font-sans truncate">Compound dice, saved macros &amp; roll log</p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('roller')}
              className={`px-2 py-1.5 rounded-lg text-xs font-sans transition-colors cursor-pointer ${
                activeTab === 'roller'
                  ? 'bg-amber-600 text-stone-950 font-bold'
                  : 'bg-stone-800 text-stone-300 hover:text-white'
              }`}
            >
              Dice
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('macros')}
              aria-label="Saved Roll Macros"
              title="Saved Roll Macros"
              className={`px-2 py-1.5 rounded-lg text-xs font-sans flex items-center gap-1 transition-colors cursor-pointer ${
                activeTab === 'macros'
                  ? 'bg-amber-600 text-stone-950 font-bold'
                  : 'bg-stone-800 text-stone-300 hover:text-white'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">{macros.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              aria-label="Roll History"
              title="Roll History"
              className={`px-2 py-1.5 rounded-lg text-xs font-sans flex items-center gap-1 transition-colors cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-amber-600 text-stone-950 font-bold'
                  : 'bg-stone-800 text-stone-300 hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">{history.length}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Dice Tray"
              className="p-1.5 text-stone-400 hover:text-white rounded-lg hover:bg-stone-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Roll Result Banner inside Tray */}
        {lastRoll && (
          <div
            className={`px-4 py-2.5 border-b flex items-center justify-between gap-3 transition-colors ${
              lastRoll.isCritSuccess
                ? 'bg-amber-950/50 border-amber-600/60'
                : lastRoll.isCritFail
                ? 'bg-rose-950/50 border-rose-700/60'
                : 'bg-stone-950/90 border-stone-800'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="font-fantasy font-bold text-2xl text-amber-200 tabular-nums">
                  {lastRoll.total}
                </span>
                <span className="text-xs font-sans font-semibold text-stone-200 truncate">
                  {lastRoll.label || lastRoll.formula}
                </span>
                {lastRoll.isCritSuccess && (
                  <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-amber-300 bg-amber-500/20 px-1.5 py-0.5 rounded border border-amber-500/40 shrink-0">
                    Nat 20
                  </span>
                )}
                {lastRoll.isCritFail && (
                  <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-rose-300 bg-rose-500/20 px-1.5 py-0.5 rounded border border-rose-500/40 shrink-0">
                    Nat 1
                  </span>
                )}
              </div>
              <div className="text-[11px] font-mono text-stone-400 truncate">
                {lastRoll.subRolls
                  ? lastRoll.subRolls.map(sr => `${sr.label}: ${sr.total}`).join(' · ')
                  : lastRoll.d20Rolls
                  ? `[${lastRoll.d20Rolls[0]}, ${lastRoll.d20Rolls[1]}] (${lastRoll.advantageMode})${
                      lastRoll.modifier !== 0
                        ? ` ${lastRoll.modifier >= 0 ? `+ ${lastRoll.modifier}` : `- ${Math.abs(lastRoll.modifier)}`}`
                        : ''
                    }`
                  : lastRoll.breakdownText || `[${lastRoll.rolls.join(' + ')}]`}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!lastRoll.subRolls && (
                <button
                  type="button"
                  onClick={() => {
                    const lbl = lastRoll.label || lastRoll.formula;
                    onSaveMacro(lbl, lastRoll.formula);
                    showSavedFeedback(`Saved "${lbl}"`);
                  }}
                  title="Save roll as macro"
                  aria-label="Save roll as macro"
                  className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-amber-300 border border-stone-800 transition-colors cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onReroll(lastRoll)}
                className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-300 border border-stone-700 text-xs font-sans font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reroll</span>
              </button>
            </div>
          </div>
        )}

        {savedNotice && (
          <div className="px-4 py-1.5 bg-emerald-950/60 border-b border-emerald-800/50 text-[11px] font-sans text-emerald-300 font-medium">
            {savedNotice}
          </div>
        )}

        {/* Content Body */}
        {activeTab === 'roller' ? (
          <div className="p-4 space-y-4 overflow-y-auto">
            {/* Advantage Mode Selector */}
            <div>
              <label className="text-[11px] font-sans font-bold uppercase tracking-wider text-stone-400 block mb-1.5">
                D20 Roll Mode
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setAdvMode('normal')}
                  className={`py-1.5 px-2 rounded-lg text-xs font-sans font-medium border transition-colors cursor-pointer ${
                    advMode === 'normal'
                      ? 'bg-amber-600 text-stone-950 border-amber-500 font-bold'
                      : 'bg-stone-950 text-stone-400 border-stone-800 hover:text-stone-200'
                  }`}
                >
                  Normal
                </button>
                <button
                  type="button"
                  onClick={() => setAdvMode('advantage')}
                  className={`py-1.5 px-2 rounded-lg text-xs font-sans font-medium border transition-colors cursor-pointer ${
                    advMode === 'advantage'
                      ? 'bg-emerald-600 text-stone-950 border-emerald-500 font-bold'
                      : 'bg-stone-950 text-stone-400 border-stone-800 hover:text-emerald-300'
                  }`}
                >
                  Advantage
                </button>
                <button
                  type="button"
                  onClick={() => setAdvMode('disadvantage')}
                  className={`py-1.5 px-2 rounded-lg text-xs font-sans font-medium border transition-colors cursor-pointer ${
                    advMode === 'disadvantage'
                      ? 'bg-rose-600 text-stone-950 border-rose-500 font-bold'
                      : 'bg-stone-950 text-stone-400 border-stone-800 hover:text-rose-300'
                  }`}
                >
                  Disadvantage
                </button>
              </div>
            </div>

            {/* Modifier input */}
            <div className="flex items-center justify-between bg-stone-950 p-2.5 rounded-xl border border-stone-800">
              <span className="text-xs font-sans text-stone-300 font-medium">Flat Modifier:</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease flat modifier"
                  onClick={() => setModifier(prev => prev - 1)}
                  className="w-7 h-7 rounded bg-stone-800 text-stone-200 hover:bg-stone-700 flex items-center justify-center font-bold cursor-pointer"
                >
                  -
                </button>
                <span className="w-8 text-center font-mono tabular-nums text-sm font-bold text-amber-300">
                  {modifier >= 0 ? `+${modifier}` : modifier}
                </span>
                <button
                  type="button"
                  aria-label="Increase flat modifier"
                  onClick={() => setModifier(prev => prev + 1)}
                  className="w-7 h-7 rounded bg-stone-800 text-stone-200 hover:bg-stone-700 flex items-center justify-center font-bold cursor-pointer"
                >
                  +
                </button>
                {modifier !== 0 && (
                  <button
                    type="button"
                    onClick={() => setModifier(0)}
                    className="text-[10px] text-stone-400 hover:text-stone-200 ml-1 underline cursor-pointer"
                  >
                    reset
                  </button>
                )}
              </div>
            </div>

            {/* Standard Polyhedral Dice Buttons */}
            <div>
              <label className="text-[11px] font-sans font-bold uppercase tracking-wider text-stone-400 block mb-1.5">
                Polyhedral Dice
              </label>
              <div className="grid grid-cols-4 gap-2">
                {dicePresets.map(d => (
                  <button
                    key={d.label}
                    type="button"
                    onClick={() => handlePresetRoll(d.sides)}
                    className="flex flex-col items-center justify-center p-3 rounded-xl bg-gradient-to-b from-stone-800 to-stone-900 border border-stone-700 hover:border-amber-500/70 text-amber-200 hover:text-amber-100 transition-colors cursor-pointer"
                  >
                    <span className="font-fantasy font-bold text-lg">
                      {d.label}
                    </span>
                    <span className="text-[10px] text-stone-400 font-mono tabular-nums">
                      {modifier !== 0 ? (modifier > 0 ? `+${modifier}` : `${modifier}`) : 'roll'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Compound Formula Expression & Macro Save */}
            <form onSubmit={handleCustomSubmit} className="pt-2 border-t border-stone-800 space-y-2">
              <label className="text-[11px] font-sans font-bold uppercase tracking-wider text-stone-400 block">
                Compound Expression (supports +, -, kh, kl)
              </label>
              <input
                type="text"
                value={macroLabel}
                onChange={(e) => setMacroLabel(e.target.value)}
                placeholder="Optional label (e.g. Sneak Attack Rapier)"
                className="w-full px-3 py-1.5 bg-stone-950 border border-stone-800 rounded-lg text-xs font-sans text-stone-200 placeholder:text-stone-500 focus:outline-none focus:border-amber-500"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customFormula}
                  onChange={(e) => setCustomFormula(e.target.value)}
                  placeholder="e.g. 2d6+1d8+4, 4d6kh3, 1d20+5+1d4"
                  className="flex-1 px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-sm font-mono text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={handleSaveCurrentMacro}
                  disabled={!customFormula.trim()}
                  title="Save expression as a reusable macro"
                  aria-label="Save expression as macro"
                  className="px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 disabled:opacity-40 text-amber-300 border border-stone-700 text-xs font-sans font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
                <button
                  type="submit"
                  disabled={!customFormula.trim()}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-stone-950 font-sans font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Roll
                </button>
              </div>
            </form>
          </div>
        ) : activeTab === 'macros' ? (
          <div className="p-4 space-y-3 overflow-y-auto max-h-[60vh]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-800">
              <span className="text-xs font-sans text-stone-300 font-semibold">Saved Roll Macros</span>
              <div className="flex items-center gap-1 bg-stone-950 p-0.5 rounded-lg border border-stone-800 text-[10px] font-sans">
                {(['normal', 'advantage', 'disadvantage'] as const).map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setAdvMode(m)}
                    className={`px-2 py-0.5 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      advMode === m
                        ? m === 'advantage'
                          ? 'bg-emerald-600 text-stone-950 font-bold'
                          : m === 'disadvantage'
                          ? 'bg-rose-600 text-stone-950 font-bold'
                          : 'bg-amber-600 text-stone-950 font-bold'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {m === 'normal' ? 'Norm' : m === 'advantage' ? 'Adv' : 'Dis'}
                  </button>
                ))}
              </div>
            </div>

            {macros.length === 0 ? (
              <div className="text-center py-8 text-stone-400 text-xs font-sans space-y-2">
                <p>No saved macros yet.</p>
                <p className="text-stone-500">Enter a compound roll on the Dice tab and click Save.</p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {macros.map(macro => (
                  <div
                    key={macro.id}
                    className="p-2.5 rounded-lg bg-stone-950 border border-stone-800 flex items-center justify-between gap-2 text-xs font-sans"
                  >
                    <button
                      type="button"
                      onClick={() => onRoll(macro.formula, macro.label, advMode)}
                      className="flex-1 text-left min-w-0 group cursor-pointer"
                    >
                      <div className="font-semibold text-stone-200 group-hover:text-amber-300 truncate transition-colors">
                        {macro.label}
                      </div>
                      <div className="text-[11px] font-mono text-amber-400/90 mt-0.5">
                        {macro.formula}
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRoll(macro.formula, macro.label, advMode)}
                        className="px-2.5 py-1 rounded bg-amber-600/20 hover:bg-amber-600 text-amber-300 hover:text-stone-950 border border-amber-500/40 font-semibold transition-colors cursor-pointer"
                      >
                        Roll
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMacro(macro.id)}
                        aria-label={`Delete macro ${macro.label}`}
                        className="p-1.5 text-stone-400 hover:text-rose-400 rounded hover:bg-stone-900 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* History View */
          <div className="p-4 space-y-2 overflow-y-auto max-h-[60vh]">
            <div className="flex items-center justify-between pb-2 border-b border-stone-800">
              <span className="text-xs font-sans text-stone-400 font-semibold">Past Rolls (Persisted)</span>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="text-[10px] text-rose-400 hover:text-rose-300 underline font-sans cursor-pointer"
                >
                  Clear History
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="text-center py-8 text-stone-400 text-xs font-sans">
                No rolls yet in this session.
              </div>
            ) : (
              <div className="space-y-1.5">
                {history.map((h) => (
                  <div
                    key={h.id}
                    className="p-2.5 rounded-lg bg-stone-950 border border-stone-800 flex items-center justify-between gap-2 text-xs font-sans"
                  >
                    <div className="min-w-0">
                      <div className="font-sans font-bold text-stone-200 flex items-center gap-1.5 flex-wrap">
                        <span className="truncate">{h.label || h.formula}</span>
                        {h.isCritSuccess && <span className="text-[9px] text-amber-400 font-mono">NAT 20</span>}
                        {h.isCritFail && <span className="text-[9px] text-rose-400 font-mono">NAT 1</span>}
                      </div>
                      <div className="text-[10px] text-stone-400 font-mono truncate">
                        {h.d20Rolls
                          ? `[${h.d20Rolls.join(', ')}]${h.modifier !== 0 ? ` ${h.modifier >= 0 ? `+${h.modifier}` : h.modifier}` : ''}`
                          : h.breakdownText || `[${h.rolls.join(', ')}]`}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-fantasy font-bold text-base text-amber-300 tabular-nums">
                        {h.total}
                      </span>
                      {!h.subRolls && (
                        <button
                          type="button"
                          onClick={() => {
                            const lbl = h.label || h.formula;
                            onSaveMacro(lbl, h.formula);
                            showSavedFeedback(`Saved "${lbl}"`);
                          }}
                          title="Save roll as macro"
                          aria-label={`Save ${h.formula} as macro`}
                          className="p-1 text-stone-400 hover:text-amber-300 cursor-pointer"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onReroll(h)}
                        title="Roll again"
                        aria-label={`Reroll ${h.formula}`}
                        className="p-1 text-stone-400 hover:text-amber-300 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
