import React, { useMemo, useState } from 'react';
import { ArchiveEntry } from '../types/archive';
import { WaxSeal, LanternIcon, TaperedRule, D20GothicIcon } from './GothicIcons';
import { InlineContent } from './MarkdownView';
import { useOptionalDice } from './DiceRoller';
import { archiveDb, getEntryById, isCompanionEntry } from '../utils/archiveUtils';
import { useEncounterBuilder, getCreatureDefaultHp, getCreatureConSaveMod } from '../utils/encounterUtils';
import { Link2, Heart, RotateCcw, ShieldAlert, X } from 'lucide-react';

function normalizeSpellLookupKey(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[/\\]+/g, '-')
    .replace(/&/g, 'and')
    .replace(/\s+/g, ' ')
    .trim();
}

let cachedSpellLookup: Map<string, ArchiveEntry> | null = null;
function getSpellLookupMap(): Map<string, ArchiveEntry> {
  if (cachedSpellLookup) return cachedSpellLookup;
  const map = new Map<string, ArchiveEntry>();
  for (const entry of archiveDb.entries) {
    if (entry.category === 'spells' && !entry.id.endsWith('/index')) {
      map.set(normalizeSpellLookupKey(entry.title), entry);
    }
  }
  cachedSpellLookup = map;
  return map;
}

function linkMonsterSpells(text: string): string {
  if (!text) return text;
  const spellMap = getSpellLookupMap();
  const protectedTokens: string[] = [];
  const sentinelPrefix = '\uE010WLINK_';

  const masked = text.replace(/\[\[[^\]]+\]\]|\[[^\]]+\]\([^)]+\)/g, match => {
    const idx = protectedTokens.length;
    protectedTokens.push(match);
    return `${sentinelPrefix}${idx}\uE011`;
  });

  const linked = masked.replace(/(\*[^*\n]+?\*|_[^_\n]+?_)/g, fullMatch => {
    const inner = fullMatch.slice(1, -1).trim();
    if (!inner || inner.endsWith(':')) return fullMatch;
    const directSpell = spellMap.get(normalizeSpellLookupKey(inner));
    if (directSpell) {
      return `[[${directSpell.id}|*${inner}*]]`;
    }
    const strippedNote = inner.replace(/\s*\([^)]*\)\s*$/, '').trim();
    if (strippedNote && strippedNote !== inner) {
      const notedSpell = spellMap.get(normalizeSpellLookupKey(strippedNote));
      if (notedSpell) {
        return `[[${notedSpell.id}|*${inner}*]]`;
      }
    }
    return fullMatch;
  });

  return linked.replace(/\uE010WLINK_(\d+)\uE011/g, (_, idx) => protectedTokens[Number(idx)] ?? '');
}

const StatblockFeatureBody: React.FC<{
  text: string;
  onNavigate: (id: string) => void;
  rollContext: string;
}> = ({ text, onNavigate, rollContext }) => {
  const lines = useMemo(
    () =>
      String(text || '')
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(Boolean),
    [text]
  );

  if (lines.length === 0) return null;
  if (lines.length === 1) {
    return (
      <span className="font-sans">
        <InlineContent text={linkMonsterSpells(lines[0])} onNavigate={onNavigate} rollContext={rollContext} />
      </span>
    );
  }

  return (
    <>
      <span className="font-sans">
        <InlineContent text={linkMonsterSpells(lines[0])} onNavigate={onNavigate} rollContext={rollContext} />
      </span>
      <div className="mt-1.5 space-y-1 font-sans">
        {lines.slice(1).map((line, idx) => {
          const isBullet = /^[-•]\s+/.test(line);
          const cleanLine = isBullet ? line.replace(/^[-•]\s+/, '') : line;
          return (
            <div key={idx} className={isBullet ? 'pl-3 flex items-start gap-1.5 text-stone-300' : 'text-stone-300'}>
              {isBullet && (
                <span aria-hidden="true" className="text-amber-400/80 select-none shrink-0">
                  •
                </span>
              )}
              <div className="min-w-0 flex-1">
                <InlineContent text={linkMonsterSpells(cleanLine)} onNavigate={onNavigate} rollContext={rollContext} />
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
};

interface MonsterStatblockProps {
  entry: ArchiveEntry;
  onNavigate?: (id: string) => void;
  className?: string;
  isCompact?: boolean;
}

export interface ParsedMonsterData {
  name: string;
  sizeType: string;
  ac: string;
  hp: string;
  speed: string;
  stats: {
    str: { score: number; mod: string };
    dex: { score: number; mod: string };
    con: { score: number; mod: string };
    int: { score: number; mod: string };
    wis: { score: number; mod: string };
    cha: { score: number; mod: string };
  };
  savingThrows?: string;
  skills?: string;
  damageVulnerabilities?: string;
  damageResistances?: string;
  damageImmunities?: string;
  conditionImmunities?: string;
  senses?: string;
  languages?: string;
  challenge?: string;
  traits: Array<{ name: string; desc: string }>;
  actions: Array<{ name: string; desc: string }>;
  bonusActions: Array<{ name: string; desc: string }>;
  legendaryActions: Array<{ name: string; desc: string }>;
  legendaryIntro?: string;
}

interface RollableSegment {
  label?: string;
  modStr?: string;
  modNum?: number;
  trailingNote?: string;
  rawText?: string;
}

function parseRollableModifierSegments(raw?: string): RollableSegment[] {
  if (!raw) return [];
  const parts = raw.split(/[,;]/).map(s => s.trim()).filter(Boolean);
  return parts.map(part => {
    const match = part.match(/^([A-Za-z][A-Za-z\s'’-]*?)\s*([+-]\d+)(.*)$/);
    if (match) {
      const modNum = parseInt(match[2], 10);
      return {
        label: match[1].trim(),
        modStr: modNum >= 0 ? `+${modNum}` : `${modNum}`,
        modNum,
        trailingNote: match[3]?.trim() || undefined
      };
    }
    return { rawText: part };
  });
}

const ENCOUNTER_CONDITIONS = [
  'Concentrating',
  'Blinded',
  'Charmed',
  'Frightened',
  'Grappled',
  'Paralyzed',
  'Poisoned',
  'Prone',
  'Restrained',
  'Stunned'
] as const;

interface EncounterScratchpadProps {
  monsterId: string;
  creatureName: string;
  defaultMaxHp: number;
  conSaveMod: number;
  stagedCount: number;
  isStrahd: boolean;
  isCompanion: boolean;
}

const EncounterScratchpad: React.FC<EncounterScratchpadProps> = ({
  monsterId,
  creatureName,
  defaultMaxHp,
  conSaveMod,
  stagedCount,
  isStrahd,
  isCompanion
}) => {
  const encounter = useEncounterBuilder();
  const dice = useOptionalDice();
  const [isOpen, setIsOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [exactAmount, setExactAmount] = useState('');
  const [concCheck, setConcCheck] = useState<{
    instanceIdx: number;
    damage: number;
    dc: number;
    droppedToZero: boolean;
  } | null>(null);

  const instanceCount = Math.max(1, stagedCount);
  const safeIdx = Math.min(activeIdx, instanceCount - 1);
  const vitals = encounter.getVitals(monsterId, safeIdx, defaultMaxHp);
  const conSaveLabel = conSaveMod >= 0 ? `+${conSaveMod}` : `${conSaveMod}`;

  const applyDelta = (delta: number) => {
    if (delta < 0 && vitals.conditions.includes('Concentrating')) {
      const dmg = Math.abs(delta);
      const dc = Math.max(10, Math.floor(dmg / 2));
      const droppedToZero = vitals.currentHp + vitals.tempHp - dmg <= 0;
      setConcCheck({ instanceIdx: safeIdx, damage: dmg, dc, droppedToZero });
    }
    encounter.updateVitals(monsterId, safeIdx, defaultMaxHp, curr => {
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

  const applyExactDelta = (sign: 1 | -1) => {
    const parsed = parseInt(exactAmount, 10);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    applyDelta(sign * parsed);
    setExactAmount('');
  };

  const hpPct =
    vitals.maxHp > 0
      ? Math.max(0, Math.min(100, Math.round((vitals.currentHp / vitals.maxHp) * 100)))
      : 0;
  const barTone =
    hpPct <= 25
      ? 'bg-rose-500'
      : hpPct <= 50
        ? 'bg-amber-500'
        : 'bg-emerald-500';

  const hasChanges =
    vitals.conditions.length > 0 ||
    vitals.currentHp !== vitals.maxHp ||
    vitals.tempHp > 0 ||
    stagedCount > 0;

  return (
    <div className="mt-4 pt-3 border-t border-stone-800/80">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsOpen(prev => !prev)}
          className="inline-flex items-center gap-2 text-xs font-sans font-semibold text-stone-300 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Heart className={`w-3.5 h-3.5 ${isStrahd ? 'text-rose-400' : isCompanion ? 'text-violet-400' : 'text-amber-400'}`} />
          <span>{isOpen ? 'Hide Encounter Scratchpad' : 'Encounter HP & Condition Tracker'}</span>
          {hasChanges && (
            <span className="font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded bg-stone-900 border border-stone-700 text-amber-300">
              {instanceCount > 1 ? `#${safeIdx + 1}: ` : ''}
              {vitals.currentHp}/{vitals.maxHp} HP
              {vitals.tempHp > 0 ? ` (+${vitals.tempHp})` : ''}
              {vitals.conditions.length > 0 ? ` · ${vitals.conditions.length} cond` : ''}
            </span>
          )}
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {!isCompanion && stagedCount === 0 && (
            <button
              type="button"
              onClick={() => encounter.addMonster(monsterId, defaultMaxHp)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-[11px] font-sans font-semibold text-amber-300 hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title={`Stage ${creatureName} in the DM Encounter Workbench`}
            >
              <span>+ Stage in Encounter</span>
            </button>
          )}
          {isOpen && (
            <button
              type="button"
              onClick={() => {
                encounter.resetCreatureVitals(monsterId, safeIdx, defaultMaxHp);
                if (concCheck?.instanceIdx === safeIdx) setConcCheck(null);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-sans text-stone-400 hover:text-stone-200 cursor-pointer whitespace-nowrap shrink-0"
              title={`Reset ${creatureName} vitals`}
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset{instanceCount > 1 ? ` #${safeIdx + 1}` : ''}</span>
            </button>
          )}
        </div>
      </div>

      {isOpen && (
        <div className="mt-3 p-3.5 rounded-xl bg-stone-950/90 border border-stone-800 space-y-3 font-sans">
          {instanceCount > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-stone-800/80">
              <span className="text-[11px] uppercase tracking-wider font-bold text-stone-400 mr-1">
                Instance:
              </span>
              {Array.from({ length: instanceCount }, (_, idx) => {
                const instVitals = encounter.getVitals(monsterId, idx, defaultMaxHp);
                const selected = idx === safeIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono tabular-nums border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      selected
                        ? 'bg-amber-600 text-stone-950 border-amber-400 font-bold'
                        : instVitals.currentHp === 0
                          ? 'bg-rose-950/40 text-rose-300 border-rose-800/60'
                          : 'bg-stone-900 text-stone-300 border-stone-800 hover:border-amber-500/50'
                    }`}
                  >
                    #{idx + 1} · {instVitals.currentHp}/{instVitals.maxHp}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1.5">
                <label className="text-[11px] uppercase tracking-wider font-bold text-stone-400">
                  HP
                </label>
                <input
                  type="number"
                  min={0}
                  max={9999}
                  value={vitals.currentHp}
                  onChange={e => {
                    const nextVal = Math.max(0, parseInt(e.target.value, 10) || 0);
                    encounter.updateVitals(monsterId, safeIdx, defaultMaxHp, {
                      currentHp: nextVal
                    });
                  }}
                  aria-label={`${creatureName} current HP`}
                  className="w-16 px-2 py-1 rounded bg-stone-900 border border-stone-700 text-xs font-mono tabular-nums text-stone-100 focus:outline-none focus:border-amber-500"
                />
                <span className="text-stone-400 font-mono text-xs">/</span>
                <input
                  type="number"
                  min={1}
                  max={9999}
                  value={vitals.maxHp}
                  onChange={e => {
                    const nextMax = Math.max(1, parseInt(e.target.value, 10) || 1);
                    encounter.updateVitals(monsterId, safeIdx, defaultMaxHp, curr => ({
                      ...curr,
                      maxHp: nextMax,
                      currentHp: Math.min(curr.currentHp, nextMax)
                    }));
                  }}
                  aria-label={`${creatureName} max HP`}
                  className="w-16 px-2 py-1 rounded bg-stone-900 border border-stone-800 text-xs font-mono tabular-nums text-stone-300 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <label className="text-[11px] uppercase tracking-wider font-bold text-stone-400">
                  Temp
                </label>
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={vitals.tempHp}
                  onChange={e => {
                    const nextTemp = Math.max(0, parseInt(e.target.value, 10) || 0);
                    encounter.updateVitals(monsterId, safeIdx, defaultMaxHp, {
                      tempHp: nextTemp
                    });
                  }}
                  aria-label={`${creatureName} temporary HP`}
                  className="w-14 px-2 py-1 rounded bg-stone-900 border border-stone-800 text-xs font-mono tabular-nums text-cyan-300 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[-10, -5, -1, +1, +5].map(delta => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => applyDelta(delta)}
                  className={`px-2 py-1 rounded text-xs font-mono tabular-nums font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    delta < 0
                      ? 'bg-rose-950/50 border-rose-900/60 text-rose-200 hover:bg-rose-900/70'
                      : 'bg-emerald-950/50 border-emerald-900/60 text-emerald-200 hover:bg-emerald-900/70'
                  }`}
                >
                  {delta > 0 ? `+${delta}` : delta}
                </button>
              ))}

              <div className="inline-flex items-center gap-1 pl-1 border-l border-stone-800">
                <input
                  type="number"
                  min={1}
                  max={999}
                  placeholder="Amt"
                  value={exactAmount}
                  onChange={e => setExactAmount(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      applyExactDelta(-1);
                    }
                  }}
                  aria-label={`${creatureName} exact damage or heal amount`}
                  className="w-14 px-1.5 py-1 rounded bg-stone-900 border border-stone-700 text-xs font-mono tabular-nums text-stone-100 placeholder:text-stone-500 text-center focus:outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={() => applyExactDelta(-1)}
                  disabled={!exactAmount || parseInt(exactAmount, 10) <= 0}
                  className="px-2 py-1 rounded text-xs font-mono font-semibold border border-rose-800/70 bg-rose-950/60 text-rose-200 hover:bg-rose-900/70 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                  title="Apply exact damage (absorbs Temp HP first)"
                >
                  −Dmg
                </button>
                <button
                  type="button"
                  onClick={() => applyExactDelta(1)}
                  disabled={!exactAmount || parseInt(exactAmount, 10) <= 0}
                  className="px-2 py-1 rounded text-xs font-mono font-semibold border border-emerald-800/70 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-900/70 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                  title="Apply exact healing"
                >
                  +Heal
                </button>
              </div>
            </div>
          </div>

          <div className="h-1.5 w-full rounded bg-stone-900 overflow-hidden border border-stone-800">
            <div className={`h-full transition-all duration-200 ${barTone}`} style={{ width: `${hpPct}%` }} />
          </div>

          {concCheck &&
            concCheck.instanceIdx === safeIdx &&
            vitals.conditions.includes('Concentrating') && (
              <div className="px-3 py-2 rounded-lg border border-cyan-700/60 bg-cyan-950/35 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-cyan-100">
                  <ShieldAlert className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span>
                    {concCheck.droppedToZero ? (
                      <>
                        <strong className="text-rose-300">0 HP reached</strong> · Concentration broken
                      </>
                    ) : (
                      <>
                        <strong>Concentration Check</strong> ·{' '}
                        <span className="font-mono tabular-nums font-bold text-cyan-200">
                          DC {concCheck.dc} CON
                        </span>{' '}
                        <span className="text-cyan-300/80 font-mono tabular-nums">
                          ({concCheck.damage} dmg)
                        </span>
                      </>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {!concCheck.droppedToZero && dice && (
                    <button
                      type="button"
                      onClick={() =>
                        dice.roll(
                          `1d20${conSaveLabel}`,
                          `${creatureName}${instanceCount > 1 ? ` #${safeIdx + 1}` : ''}: Conc. Save (DC ${concCheck.dc})`
                        )
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-900/50 hover:bg-cyan-800/60 border border-cyan-500/60 text-cyan-100 text-[11px] font-mono tabular-nums font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <D20GothicIcon className="w-3 h-3 text-cyan-300" />
                      <span>Roll CON ({conSaveLabel})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      encounter.toggleCondition(monsterId, safeIdx, defaultMaxHp, 'Concentrating');
                      setConcCheck(null);
                    }}
                    className="px-2 py-0.5 rounded bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/60 text-rose-200 text-[11px] font-sans font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Drop Conc.
                  </button>
                  <button
                    type="button"
                    onClick={() => setConcCheck(null)}
                    aria-label="Dismiss concentration check"
                    className="p-0.5 rounded text-cyan-300/80 hover:text-cyan-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-bold text-stone-400">
              <ShieldAlert className="w-3 h-3 text-amber-400" />
              <span>Conditions</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ENCOUNTER_CONDITIONS.map(cond => {
                const active = vitals.conditions.includes(cond);
                return (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => {
                      if (cond === 'Concentrating' && active && concCheck?.instanceIdx === safeIdx) {
                        setConcCheck(null);
                      }
                      encounter.toggleCondition(monsterId, safeIdx, defaultMaxHp, cond);
                    }}
                    className={`px-2 py-0.5 rounded text-[11px] font-sans font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? cond === 'Concentrating'
                          ? 'bg-cyan-950/60 border-cyan-500/60 text-cyan-200'
                          : 'bg-rose-950/60 border-rose-500/60 text-rose-200'
                        : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
                    }`}
                  >
                    {cond}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export function parseMonsterFromEntry(entry: ArchiveEntry): ParsedMonsterData {
  const body = entry.body || '';
  const lines = body.split(/\r?\n/);

  const data: ParsedMonsterData = {
    name: entry.title,
    sizeType: [entry.size, entry.monster_type || entry.frontmatter?.type, entry.alignment || entry.frontmatter?.alignment].filter(Boolean).join(' • ') || 'Medium creature, unaligned',
    ac: String(entry.ac || entry.frontmatter?.ac || '10'),
    hp: String(entry.hp || entry.frontmatter?.hp || '10'),
    speed: String(entry.speed || entry.frontmatter?.speed || '30 ft.'),
    stats: {
      str: { score: 10, mod: '+0' },
      dex: { score: 10, mod: '+0' },
      con: { score: 10, mod: '+0' },
      int: { score: 10, mod: '+0' },
      wis: { score: 10, mod: '+0' },
      cha: { score: 10, mod: '+0' }
    },
    traits: [],
    actions: [],
    bonusActions: [],
    legendaryActions: []
  };

  let currentSection: 'header' | 'traits' | 'actions' | 'bonus' | 'legendary' = 'header';
  let currentItem: { name: string; desc: string } | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Check size & type line: *Medium undead, lawful evil* or **Tiny Aberration, Patron Alignment**
    const sizeTypeMatch = line.match(/^\*([^*]+)\*$/) || line.match(/^\*\*([^*:\n]+,\s*[^*\n]+)\*\*$/);
    if (sizeTypeMatch && currentSection === 'header') {
      data.sizeType = sizeTypeMatch[1].trim();
      continue;
    }

    // Stop statblock parsing if we hit trailing companion metadata/modifier tables
    if (/^\*\*Ability modifiers and saves\*\*/i.test(line) || /^##\s+(summoned\s+by|granted\s+by|related)/i.test(line)) {
      if (currentItem) pushCurrentItem();
      break;
    }

    // Core vitals
    const acMatch = line.match(/-\s*\*\*Armor Class:\*\*\s*(.*)/i);
    if (acMatch) { data.ac = acMatch[1].trim(); continue; }

    const hpMatch = line.match(/-\s*\*\*Hit Points:\*\*\s*(.*)/i);
    if (hpMatch) { data.hp = hpMatch[1].trim(); continue; }

    const speedMatch = line.match(/-\s*\*\*Speed:\*\*\s*(.*)/i);
    if (speedMatch) { data.speed = speedMatch[1].trim(); continue; }

    // Inline ability scores: - **Ability Scores:** Str 3 (-4), Dex 16 (+3), Con 12 (+1), Int 13 (+1), Wis 10 (+0), Cha 8 (-1)
    const inlineStatsMatch = line.match(/-\s*\*\*Ability Scores:\*\*\s*(.*)/i);
    if (inlineStatsMatch) {
      const text = inlineStatsMatch[1];
      const parseInlineStat = (abbr: string) => {
        const m = text.match(new RegExp(`\\b${abbr}\\s+(\\d+)(?:\\s*\\(([+-]?\\d+)\\))?`, 'i'));
        if (!m) return { score: 10, mod: '+0' };
        const score = parseInt(m[1], 10);
        let mod = m[2];
        if (!mod) {
          const calc = Math.floor((score - 10) / 2);
          mod = calc >= 0 ? `+${calc}` : `${calc}`;
        }
        if (!mod.startsWith('+') && !mod.startsWith('-')) mod = `+${mod}`;
        return { score, mod };
      };
      data.stats = {
        str: parseInlineStat('Str'),
        dex: parseInlineStat('Dex'),
        con: parseInlineStat('Con'),
        int: parseInlineStat('Int'),
        wis: parseInlineStat('Wis'),
        cha: parseInlineStat('Cha')
      };
      continue;
    }

    // Compact "- **Other:** ..." summary line used in scaling familiars
    const otherMatch = line.match(/-\s*\*\*Other:\*\*\s*(.*)/i);
    if (otherMatch) {
      const parts = otherMatch[1].split(';').map(p => p.trim()).filter(Boolean);
      const extraSenses: string[] = [];
      const extraLangs: string[] = [];
      for (const part of parts) {
        if (/^resistance:/i.test(part)) {
          data.damageResistances = part.replace(/^resistance:\s*/i, '').trim();
        } else if (/^damage immunit/i.test(part) || /^immunities?:/i.test(part)) {
          data.damageImmunities = part.replace(/^(?:damage\s+)?immunit(?:y|ies):\s*/i, '').trim();
        } else if (/^condition immunit/i.test(part)) {
          data.conditionImmunities = part.replace(/^condition immunit(?:y|ies):\s*/i, '').trim();
        } else if (/darkvision|blindsight|truesight|tremorsense|passive perception/i.test(part)) {
          extraSenses.push(part);
        } else {
          extraLangs.push(part);
        }
      }
      if (extraSenses.length > 0) data.senses = extraSenses.join('; ');
      if (extraLangs.length > 0) data.languages = extraLangs.join('; ');
      continue;
    }

    const savesMatch = line.match(/-\s*\*\*Saving Throws:\*\*\s*(.*)/i);
    if (savesMatch) { data.savingThrows = savesMatch[1].trim(); continue; }

    const skillsMatch = line.match(/-\s*\*\*Skills:\*\*\s*(.*)/i);
    if (skillsMatch) { data.skills = skillsMatch[1].trim(); continue; }

    const vulnMatch = line.match(/-\s*\*\*Damage Vulnerabilities:\*\*\s*(.*)/i);
    if (vulnMatch) { data.damageVulnerabilities = vulnMatch[1].trim(); continue; }

    const resMatch = line.match(/-\s*\*\*Damage Resistances:\*\*\s*(.*)/i);
    if (resMatch) { data.damageResistances = resMatch[1].trim(); continue; }

    const immMatch = line.match(/-\s*\*\*Damage Immunities:\*\*\s*(.*)/i);
    if (immMatch) { data.damageImmunities = immMatch[1].trim(); continue; }

    const condMatch = line.match(/-\s*\*\*Condition Immunities:\*\*\s*(.*)/i);
    if (condMatch) { data.conditionImmunities = condMatch[1].trim(); continue; }

    const sensesMatch = line.match(/-\s*\*\*Senses:\*\*\s*(.*)/i);
    if (sensesMatch) { data.senses = sensesMatch[1].trim(); continue; }

    const langMatch = line.match(/-\s*\*\*Languages:\*\*\s*(.*)/i);
    if (langMatch) { data.languages = langMatch[1].trim(); continue; }

    const crMatch = line.match(/-\s*\*\*Challenge:\*\*\s*(.*)/i);
    if (crMatch) { data.challenge = crMatch[1].trim(); continue; }

    // Ability scores table: | STR | DEX | CON | INT | WIS | CHA |
    if (line.includes('| STR |') || line.includes('|STR|')) {
      for (let j = i + 1; j < lines.length && j < i + 4; j++) {
        const row = lines[j].trim();
        if (row.startsWith('|') && !row.includes('---') && !row.includes('STR')) {
          const cells = row.split('|').map(c => c.trim()).filter(Boolean);
          if (cells.length >= 6) {
            const parseCell = (cell: string) => {
              const numMatch = cell.match(/(\d+)/);
              const modMatch = cell.match(/\(([+-]?\d+)\)/);
              const score = numMatch ? parseInt(numMatch[1], 10) : 10;
              let mod = modMatch ? modMatch[1] : '';
              if (!mod) {
                const calculated = Math.floor((score - 10) / 2);
                mod = calculated >= 0 ? `+${calculated}` : `${calculated}`;
              }
              if (!mod.startsWith('+') && !mod.startsWith('-')) mod = `+${mod}`;
              return { score, mod };
            };

            data.stats = {
              str: parseCell(cells[0]),
              dex: parseCell(cells[1]),
              con: parseCell(cells[2]),
              int: parseCell(cells[3]),
              wis: parseCell(cells[4]),
              cha: parseCell(cells[5])
            };
            i = j;
            break;
          }
        }
      }
      continue;
    }

    // Section headers
    if (/^###\s+(special\s+traits|traits)/i.test(line)) {
      if (currentItem) pushCurrentItem();
      currentSection = 'traits';
      continue;
    }
    if (/^###\s+actions/i.test(line)) {
      if (currentItem) pushCurrentItem();
      currentSection = 'actions';
      continue;
    }
    if (/^###\s+bonus\s+actions/i.test(line)) {
      if (currentItem) pushCurrentItem();
      currentSection = 'bonus';
      continue;
    }
    if (/^###\s+legendary\s+actions/i.test(line)) {
      if (currentItem) pushCurrentItem();
      currentSection = 'legendary';
      continue;
    }

    function pushCurrentItem() {
      if (!currentItem) return;
      if (currentSection === 'traits') data.traits.push(currentItem);
      else if (currentSection === 'actions') data.actions.push(currentItem);
      else if (currentSection === 'bonus') data.bonusActions.push(currentItem);
      else if (currentSection === 'legendary') data.legendaryActions.push(currentItem);
      currentItem = null;
    }

    // Item inside section: - **Feature Name:** Description
    const itemMatch = line.match(/^-\s*\*\*([^:*]+)[:*]+\s*(.*)$/);
    if (itemMatch && currentSection !== 'header') {
      pushCurrentItem();
      currentItem = {
        name: itemMatch[1].trim(),
        desc: itemMatch[2].trim()
      };
      continue;
    }

    // Plain sentence-style trait/action used by Eldritch Familiars: "Eldritch Bond. When the familiar..."
    if (currentSection !== 'header' && !line.startsWith('-') && !line.startsWith('|') && !line.startsWith('**Prerequisite:')) {
      const plainItemMatch = line.match(/^([A-Z][A-Za-z0-9'’\-\s]{1,40})\.\s+(.+)$/);
      if (plainItemMatch) {
        pushCurrentItem();
        currentItem = {
          name: plainItemMatch[1].trim(),
          desc: plainItemMatch[2].trim()
        };
        continue;
      }
    }

    // Additional paragraphs for the current item or legendary intro
    if (currentItem) {
      if (line.startsWith('- ') || line.startsWith('### ') || line.startsWith('**Prerequisite:')) {
        pushCurrentItem();
      } else {
        currentItem.desc += '\n' + line;
      }
    } else if (currentSection === 'legendary' && !line.startsWith('-') && !line.startsWith('#')) {
      data.legendaryIntro = (data.legendaryIntro ? data.legendaryIntro + ' ' : '') + line;
    }
  }

  if (currentItem) {
    if (currentSection === 'traits') data.traits.push(currentItem);
    else if (currentSection === 'actions') data.actions.push(currentItem);
    else if (currentSection === 'bonus') data.bonusActions.push(currentItem);
    else if (currentSection === 'legendary') data.legendaryActions.push(currentItem);
  }

  // Fallback for challenge if missing
  if (!data.challenge && entry.cr !== undefined && entry.cr !== null) {
    data.challenge = `CR ${entry.cr}`;
  }

  return data;
}

export const MonsterStatblock: React.FC<MonsterStatblockProps> = ({
  entry,
  onNavigate = () => {},
  className = '',
  isCompact = false
}) => {
  const data = useMemo(() => parseMonsterFromEntry(entry), [entry]);
  const isStrahd = entry.campaign_id === 'curse-of-strahd' || entry.id.includes('strahd');
  const isCompanion = isCompanionEntry(entry);
  const dice = useOptionalDice();
  const encounter = useEncounterBuilder();
  const stagedItem = encounter.items.find(i => i.id === entry.id);
  const defaultMaxHp = useMemo(() => {
    const parsedFromBody = String(data.hp || '').trim().match(/^(\d+)/);
    return parsedFromBody ? parseInt(parsedFromBody[1], 10) : getCreatureDefaultHp(entry);
  }, [data.hp, entry]);
  const conSaveMod = useMemo(() => getCreatureConSaveMod(entry), [entry]);

  const grantedByEntries = useMemo(() => {
    const rawList: string[] = Array.isArray(entry.granted_by)
      ? entry.granted_by
      : Array.isArray(entry.frontmatter?.granted_by)
        ? entry.frontmatter.granted_by
        : [];
    const seen = new Set<string>();
    const resolved: Array<{ id?: string; label: string; category?: string }> = [];
    for (const raw of rawList) {
      const cleanRaw = String(raw).replace(/^\[\[([^|\]]+)(?:\|([^\]]+))?\]\]$/, '$1').trim();
      const displayMatch = String(raw).match(/^\[\[[^|\]]+\|([^\]]+)\]\]$/);
      const target = getEntryById(cleanRaw);
      const key = (target?.id || cleanRaw).toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      resolved.push({
        id: target?.id,
        label: displayMatch?.[1]?.trim() || target?.title || cleanRaw.split('/').pop() || cleanRaw,
        category: target?.category
      });
    }
    return resolved;
  }, [entry]);

  const savingThrowSegments = useMemo(
    () => parseRollableModifierSegments(data.savingThrows),
    [data.savingThrows]
  );

  const skillSegments = useMemo(
    () => parseRollableModifierSegments(data.skills),
    [data.skills]
  );

  const dexInitMod = parseInt(data.stats.dex.mod, 10) || 0;
  const dexInitLabel = dexInitMod >= 0 ? `+${dexInitMod}` : `${dexInitMod}`;

  const statList = [
    { label: 'STR', ...data.stats.str },
    { label: 'DEX', ...data.stats.dex },
    { label: 'CON', ...data.stats.con },
    { label: 'INT', ...data.stats.int },
    { label: 'WIS', ...data.stats.wis },
    { label: 'CHA', ...data.stats.cha }
  ];

  const badgeText = data.challenge
    ? data.challenge
    : isCompanion
      ? (entry.min_level ? `Lv ${entry.min_level}+ ${entry.creature_role || 'Familiar'}` : (entry.creature_role || 'Familiar'))
      : null;

  return (
    <div
      className={`rounded-xl border font-sans transition-colors ${
        isCompact ? 'p-4' : 'p-5 sm:p-6'
      } ${
        isStrahd
          ? 'bg-stone-950/95 border-rose-900/70'
          : isCompanion
            ? 'bg-stone-950/95 border-violet-800/60'
            : 'bg-stone-900/90 border-amber-800/60'
      } ${className}`}
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-800/80 pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {isStrahd && <WaxSeal label="S" className="w-5 h-5 text-[9px] shrink-0" />}
            <h2
              className={`font-fantasy font-bold tracking-wide uppercase ${
                isCompact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
              } ${
                isStrahd ? 'text-rose-200' : isCompanion ? 'text-violet-200' : 'text-amber-300'
              }`}
            >
              {data.name}
            </h2>
          </div>
          <div className="font-serif text-xs italic text-stone-400 capitalize mt-0.5">
            {data.sizeType}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const res = dice?.roll(`1d20${dexInitLabel}`, `${data.name}: Initiative`);
              if (res && stagedItem) {
                encounter.setCreatureInitiative(entry.id, res.total);
              }
            }}
            title={`Click to roll initiative (1d20${dexInitLabel})`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-950 border border-stone-800 hover:border-amber-500/60 text-amber-300 hover:text-amber-200 text-xs font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <D20GothicIcon className="w-3.5 h-3.5 text-amber-400" />
            <span>Init {dexInitLabel}</span>
          </button>

          {stagedItem?.initiative !== null && stagedItem?.initiative !== undefined && (
            <span className="px-2 py-1 rounded-lg bg-emerald-950/60 border border-emerald-700/60 text-emerald-300 text-xs font-mono tabular-nums font-bold whitespace-nowrap shrink-0">
              Rolled: {stagedItem.initiative}
            </span>
          )}

          {badgeText && (
            <div className={`px-3 py-1 rounded-lg text-xs font-bold font-mono tabular-nums tracking-wider uppercase border whitespace-nowrap shrink-0 ${
              isStrahd
                ? 'bg-rose-950/70 text-rose-300 border-rose-900/70'
                : isCompanion
                  ? 'bg-violet-950/70 text-violet-300 border-violet-800/70'
                  : 'bg-amber-950/70 text-amber-300 border-amber-900/70'
            }`}>
              {badgeText}
            </div>
          )}
        </div>
      </div>

      {/* Summoned / Granted By Provenance Bar */}
      {grantedByEntries.length > 0 && (
        <div className="mt-3 px-3 py-2 rounded-lg bg-stone-950/80 border border-violet-900/40 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[11px] uppercase tracking-wider font-sans font-bold text-violet-300 flex items-center gap-1.5">
            <LanternIcon className="w-3.5 h-3.5 text-violet-400" />
            <span>Summoned / Granted By:</span>
          </span>
          {grantedByEntries.map((gb, idx) => (
            gb.id ? (
              <button
                key={idx}
                type="button"
                onClick={() => onNavigate(gb.id!)}
                className="px-2.5 py-0.5 rounded border border-violet-700/50 bg-violet-950/50 hover:bg-violet-900/60 hover:border-violet-400/60 text-violet-200 hover:text-white font-sans font-semibold text-xs flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Link2 className="w-3 h-3 text-violet-400" />
                <span>{gb.label}</span>
              </button>
            ) : (
              <span
                key={idx}
                className="px-2.5 py-0.5 rounded border border-stone-700 bg-stone-900 text-stone-300 font-sans text-xs"
              >
                {gb.label}
              </span>
            )
          ))}
        </div>
      )}

      {/* 5e Tapered Rule */}
      <TaperedRule variant={isStrahd ? 'crimson' : isCompanion ? 'violet' : 'amber'} className={isCompact ? 'my-2.5' : 'my-3'} />

      {/* AC, HP, Speed Vitals */}
      <div className="space-y-1.5 text-xs pb-1 text-stone-300">
        <div className="flex flex-wrap items-baseline gap-1.5">
          <strong className="text-amber-400 font-sans font-bold uppercase tracking-wider text-[11px]">Armor Class:</strong>
          <span className="text-stone-200 font-mono tabular-nums font-medium">{data.ac}</span>
        </div>
        <div className="flex flex-wrap items-baseline gap-1.5">
          <strong className="text-amber-400 font-sans font-bold uppercase tracking-wider text-[11px]">Hit Points:</strong>
          <span className="text-stone-200 font-mono tabular-nums font-medium">{data.hp}</span>
        </div>
        <div className="flex flex-wrap items-baseline gap-1.5">
          <strong className="text-amber-400 font-sans font-bold uppercase tracking-wider text-[11px]">Speed:</strong>
          <span className="text-stone-200 font-sans font-medium">{data.speed}</span>
        </div>
      </div>

      <TaperedRule variant={isStrahd ? 'crimson' : isCompanion ? 'violet' : 'amber'} className="mt-2.5 opacity-70" />

      {/* 6 Ability Scores Grid */}
      <div className={`${isCompact ? 'my-2.5 p-2' : 'my-3.5 p-2.5'} grid grid-cols-3 sm:grid-cols-6 gap-2 text-center bg-stone-950/70 rounded-lg border border-stone-800`}>
        {statList.map((st) => (
          <button
            key={st.label}
            type="button"
            onClick={() => {
              const modNum = parseInt(st.mod, 10) || 0;
              const formula = `1d20${modNum >= 0 ? `+${modNum}` : `${modNum}`}`;
              dice?.roll(formula, `${data.name}: ${st.label} Check`);
            }}
            title={`Click to roll ${st.label} check (1d20${st.mod})`}
            className="space-y-0.5 p-1 rounded-lg hover:bg-stone-800/80 hover:border-amber-500/40 border border-transparent transition-all group/stat cursor-pointer text-center"
          >
            <div className="text-[10px] font-sans font-bold text-amber-400 tracking-wider group-hover/stat:text-amber-300">{st.label}</div>
            <div className="text-sm font-semibold text-stone-100 font-mono tabular-nums">{st.score}</div>
            <div className="text-[11px] font-mono tabular-nums text-stone-400 group-hover/stat:text-amber-300">({st.mod})</div>
          </button>
        ))}
      </div>

      <TaperedRule variant={isStrahd ? 'crimson' : isCompanion ? 'violet' : 'amber'} className="mb-3 opacity-70" />

      {/* Defenses, Senses & Languages */}
      <div className="space-y-1.5 text-xs border-b border-stone-800/80 pb-3 text-stone-300">
        {data.savingThrows && (
          <div className="flex flex-wrap items-center gap-1.5">
            <strong className="text-amber-400 font-sans uppercase tracking-wider text-[11px] font-bold">Saving Throws:</strong>
            <div className="flex flex-wrap items-center gap-1.5">
              {savingThrowSegments.map((seg, idx) =>
                seg.label && seg.modStr ? (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => dice?.roll(`1d20${seg.modStr}`, `${data.name}: ${seg.label} Save`)}
                    title={`Click to roll ${seg.label} save (1d20${seg.modStr})`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-950 border border-stone-800 hover:border-amber-500/60 text-stone-200 hover:text-amber-200 font-mono tabular-nums text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <D20GothicIcon className="w-3 h-3 text-amber-400 shrink-0" />
                    <span>{seg.label} {seg.modStr}</span>
                    {seg.trailingNote && <span className="font-sans text-stone-400">{seg.trailingNote}</span>}
                  </button>
                ) : (
                  <span key={idx} className="font-sans text-stone-300">{seg.rawText}</span>
                )
              )}
            </div>
          </div>
        )}
        {data.skills && (
          <div className="flex flex-wrap items-center gap-1.5">
            <strong className="text-amber-400 font-sans uppercase tracking-wider text-[11px] font-bold">Skills:</strong>
            <div className="flex flex-wrap items-center gap-1.5">
              {skillSegments.map((seg, idx) =>
                seg.label && seg.modStr ? (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => dice?.roll(`1d20${seg.modStr}`, `${data.name}: ${seg.label} Check`)}
                    title={`Click to roll ${seg.label} check (1d20${seg.modStr})`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-950 border border-stone-800 hover:border-amber-500/60 text-stone-200 hover:text-amber-200 font-mono tabular-nums text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <D20GothicIcon className="w-3 h-3 text-amber-400 shrink-0" />
                    <span>{seg.label} {seg.modStr}</span>
                    {seg.trailingNote && <span className="font-sans text-stone-400">{seg.trailingNote}</span>}
                  </button>
                ) : (
                  <span key={idx} className="font-sans text-stone-300">{seg.rawText}</span>
                )
              )}
            </div>
          </div>
        )}
        {data.damageVulnerabilities && (
          <div><strong className="text-amber-400 font-sans uppercase tracking-wider text-[11px] font-bold">Damage Vulnerabilities:</strong> <span className="font-sans ml-1">{data.damageVulnerabilities}</span></div>
        )}
        {data.damageResistances && (
          <div><strong className="text-amber-400 font-sans uppercase tracking-wider text-[11px] font-bold">Damage Resistances:</strong> <span className="font-sans ml-1">{data.damageResistances}</span></div>
        )}
        {data.damageImmunities && (
          <div><strong className="text-amber-400 font-sans uppercase tracking-wider text-[11px] font-bold">Damage Immunities:</strong> <span className="font-sans ml-1">{data.damageImmunities}</span></div>
        )}
        {data.conditionImmunities && (
          <div><strong className="text-amber-400 font-sans uppercase tracking-wider text-[11px] font-bold">Condition Immunities:</strong> <span className="font-sans ml-1">{data.conditionImmunities}</span></div>
        )}
        {data.senses && (
          <div><strong className="text-amber-400 font-sans uppercase tracking-wider text-[11px] font-bold">Senses:</strong> <span className="font-sans ml-1">{data.senses}</span></div>
        )}
        {data.languages && (
          <div><strong className="text-amber-400 font-sans uppercase tracking-wider text-[11px] font-bold">Languages:</strong> <span className="font-sans ml-1">{data.languages}</span></div>
        )}
      </div>

      {/* Special Traits */}
      {data.traits.length > 0 && (
        <div className={`${isCompact ? 'my-2.5 pb-2.5' : 'my-3 pb-3'} space-y-2 border-b border-stone-800/80`}>
          {data.traits.map((tr, idx) => (
            <div key={idx} className="text-xs leading-relaxed text-stone-300">
              <strong className="text-amber-300 font-serif font-bold italic mr-1 text-[13px]">{tr.name}.</strong>
              <StatblockFeatureBody text={tr.desc} onNavigate={onNavigate} rollContext={`${data.name} · ${tr.name}`} />
            </div>
          ))}
        </div>
      )}

      {/* Actions */}
      {data.actions.length > 0 && (
        <div className={`${isCompact ? 'my-2.5 space-y-2' : 'my-3 space-y-2.5'}`}>
          <div>
            <h3 className={`font-fantasy text-sm font-bold uppercase tracking-widest pb-1 flex items-center gap-1.5 ${
              isStrahd ? 'text-rose-400' : isCompanion ? 'text-violet-300' : 'text-amber-400'
            }`}>
              <span>Actions</span>
            </h3>
            <TaperedRule variant={isStrahd ? 'crimson' : isCompanion ? 'violet' : 'amber'} className="opacity-70" />
          </div>
          {data.actions.map((act, idx) => (
            <div key={idx} className="text-xs leading-relaxed text-stone-300">
              <strong className="text-amber-300 font-serif font-bold italic mr-1 text-[13px]">{act.name}.</strong>
              <StatblockFeatureBody text={act.desc} onNavigate={onNavigate} rollContext={`${data.name} · ${act.name}`} />
            </div>
          ))}
        </div>
      )}

      {/* Bonus Actions */}
      {data.bonusActions.length > 0 && (
        <div className={`${isCompact ? 'my-2.5 space-y-2' : 'my-3 space-y-2.5'} pt-2`}>
          <div>
            <h3 className={`font-fantasy text-sm font-bold uppercase tracking-widest pb-1 ${
              isStrahd ? 'text-rose-400' : isCompanion ? 'text-violet-300' : 'text-amber-400'
            }`}>
              Bonus Actions
            </h3>
            <TaperedRule variant={isStrahd ? 'crimson' : isCompanion ? 'violet' : 'amber'} className="opacity-70" />
          </div>
          {data.bonusActions.map((ba, idx) => (
            <div key={idx} className="text-xs leading-relaxed text-stone-300">
              <strong className="text-amber-300 font-serif font-bold italic mr-1 text-[13px]">{ba.name}.</strong>
              <StatblockFeatureBody text={ba.desc} onNavigate={onNavigate} rollContext={`${data.name} · ${ba.name}`} />
            </div>
          ))}
        </div>
      )}

      {/* Legendary Actions */}
      {data.legendaryActions.length > 0 && (
        <div className={`${isCompact ? 'my-2.5 space-y-2' : 'my-3 space-y-2.5'} pt-2`}>
          <div>
            <h3 className={`font-fantasy text-sm font-bold uppercase tracking-widest pb-1 ${
              isStrahd ? 'text-rose-400' : isCompanion ? 'text-violet-300' : 'text-amber-400'
            }`}>
              Legendary Actions
            </h3>
            <TaperedRule variant={isStrahd ? 'crimson' : isCompanion ? 'violet' : 'amber'} className="opacity-70" />
          </div>
          {data.legendaryIntro && (
            <p className="text-xs italic text-stone-400 leading-relaxed font-sans">
              {data.legendaryIntro}
            </p>
          )}
          {data.legendaryActions.map((la, idx) => (
            <div key={idx} className="text-xs leading-relaxed text-stone-300">
              <strong className="text-amber-300 font-serif font-bold italic mr-1 text-[13px]">{la.name}.</strong>
              <StatblockFeatureBody text={la.desc} onNavigate={onNavigate} rollContext={`${data.name} · ${la.name}`} />
            </div>
          ))}
        </div>
      )}

      {/* Interactive Encounter HP & Condition Scratchpad (omitted in compact inspector previews) */}
      {!isCompact && (
        <EncounterScratchpad
          key={entry.id}
          monsterId={entry.id}
          creatureName={data.name}
          defaultMaxHp={defaultMaxHp}
          conSaveMod={conSaveMod}
          stagedCount={stagedItem?.count || 0}
          isStrahd={isStrahd}
          isCompanion={isCompanion}
        />
      )}
    </div>
  );
};
