import React, { useMemo, useState } from 'react';
import { ArchiveEntry } from '../types/archive';
import { TaperedRule, D20GothicIcon } from './GothicIcons';
import { InlineContent } from './MarkdownView';
import { useOptionalDice } from './DiceRoller';
import { archiveDb, getCampaignDisplayName, getEntryById, isCompanionEntry } from '../utils/archiveUtils';
import { useEncounterBuilder, getCreatureDefaultHp, getCreatureConSaveMod } from '../utils/encounterUtils';
import { resolveCreatureAtmosphere } from './character-builder/builderAtmosphere';
import { Link2, Heart, RotateCcw, ShieldAlert, X, ChevronDown, ChevronUp } from 'lucide-react';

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
                <span aria-hidden="true" className="text-amber-300/75 select-none shrink-0">
                  ·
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
  const barFillHex =
    hpPct <= 25
      ? '#f43f5e'
      : hpPct <= 55
        ? '#f59e0b'
        : '#67e8f9';

  const hasChanges =
    vitals.conditions.length > 0 ||
    vitals.currentHp !== vitals.maxHp ||
    vitals.tempHp > 0 ||
    stagedCount > 0;

  return (
    <div className="mt-5 pt-3.5 border-t border-stone-800/85">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsOpen(prev => !prev)}
          className="inline-flex items-center gap-2 text-xs font-sans font-medium text-stone-300 hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Heart className={`w-3.5 h-3.5 ${isStrahd ? 'text-rose-400' : isCompanion ? 'text-violet-300' : 'text-amber-300'}`} />
          <span>Encounter HP &amp; Condition Tracker</span>
          {hasChanges && (
            <span className="font-mono tabular-nums text-[11px] text-amber-200/95">
              · {instanceCount > 1 ? `#${safeIdx + 1} ` : ''}
              {vitals.currentHp}/{vitals.maxHp}
              {vitals.tempHp > 0 ? ` (+${vitals.tempHp})` : ''}
              {vitals.conditions.length > 0 ? ` · ${vitals.conditions.length} cond` : ''}
            </span>
          )}
          {isOpen ? (
            <ChevronUp className="w-3.5 h-3.5 text-stone-500" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-stone-500" />
          )}
        </button>

        <div className="flex items-center gap-2.5 shrink-0">
          {!isCompanion && stagedCount === 0 && (
            <button
              type="button"
              onClick={() => encounter.addMonster(monsterId, defaultMaxHp)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xs bg-amber-950/55 hover:bg-amber-900/60 border border-amber-600/45 text-[11px] font-sans font-medium text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title={`Stage ${creatureName} in the DM Encounter Workbench`}
            >
              <span>+ Stage in encounter</span>
            </button>
          )}
          {isOpen && (
            <button
              type="button"
              onClick={() => {
                encounter.resetCreatureVitals(monsterId, safeIdx, defaultMaxHp);
                if (concCheck?.instanceIdx === safeIdx) setConcCheck(null);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-sans text-stone-400 hover:text-stone-100 cursor-pointer whitespace-nowrap shrink-0"
              title={`Reset ${creatureName} vitals`}
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset{instanceCount > 1 ? ` #${safeIdx + 1}` : ''}</span>
            </button>
          )}
        </div>
      </div>

      {isOpen && (
        <div className="mt-3 p-3.5 rounded-sm bg-[#0b0908] border border-stone-800/90 space-y-3 font-sans">
          {instanceCount > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 pb-2.5 border-b border-stone-800/80">
              <span className="text-[11px] font-serif italic text-stone-400 mr-1">
                Instance
              </span>
              {Array.from({ length: instanceCount }, (_, idx) => {
                const instVitals = encounter.getVitals(monsterId, idx, defaultMaxHp);
                const selected = idx === safeIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`px-2 py-0.5 rounded-xs text-[11px] font-mono tabular-nums border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      selected
                        ? 'bg-amber-950/75 text-amber-100 border-amber-500/60 font-medium'
                        : instVitals.currentHp === 0
                          ? 'bg-rose-950/35 text-rose-300 border-rose-800/55 line-through'
                          : 'bg-[#12100e] text-stone-300 border-stone-800 hover:border-stone-600'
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
                <label className="text-[11px] text-stone-400">HP</label>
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
                  className="w-16 px-2 py-1 rounded-xs bg-[#12100e] border border-stone-700 text-xs font-mono tabular-nums text-stone-100 focus:outline-none focus:border-amber-500/70"
                />
                <span className="text-stone-500 font-mono text-xs">/</span>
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
                  className="w-16 px-2 py-1 rounded-xs bg-[#12100e] border border-stone-800 text-xs font-mono tabular-nums text-stone-300 focus:outline-none focus:border-amber-500/70"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <label className="text-[11px] text-stone-400">Temp</label>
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
                  className="w-14 px-2 py-1 rounded-xs bg-[#12100e] border border-stone-800 text-xs font-mono tabular-nums text-cyan-200 focus:outline-none focus:border-cyan-500/60"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center border border-stone-800 rounded-xs divide-x divide-stone-800 overflow-hidden">
                {[-10, -5, -1, +1, +5].map(delta => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() => applyDelta(delta)}
                    className={`px-2 py-1 text-xs font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      delta < 0
                        ? 'bg-rose-950/35 text-rose-200 hover:bg-rose-900/55'
                        : 'bg-amber-950/35 text-amber-200 hover:bg-amber-900/55'
                    }`}
                  >
                    {delta > 0 ? `+${delta}` : delta}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1">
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
                  className="w-14 px-1.5 py-1 rounded-xs bg-[#12100e] border border-stone-700 text-xs font-mono tabular-nums text-stone-100 placeholder:text-stone-500 text-center focus:outline-none focus:border-amber-500/70"
                />
                <button
                  type="button"
                  onClick={() => applyExactDelta(-1)}
                  disabled={!exactAmount || parseInt(exactAmount, 10) <= 0}
                  className="px-2 py-1 rounded-xs text-xs font-mono border border-rose-800/65 bg-rose-950/50 text-rose-200 hover:bg-rose-900/65 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                  title="Apply exact damage (absorbs Temp HP first)"
                >
                  −Dmg
                </button>
                <button
                  type="button"
                  onClick={() => applyExactDelta(1)}
                  disabled={!exactAmount || parseInt(exactAmount, 10) <= 0}
                  className="px-2 py-1 rounded-xs text-xs font-mono border border-amber-700/60 bg-amber-950/50 text-amber-200 hover:bg-amber-900/65 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                  title="Apply exact healing"
                >
                  +Heal
                </button>
              </div>
            </div>
          </div>

          <div className="h-1.5 w-full rounded-xs bg-stone-900 overflow-hidden border border-stone-800/80">
            <svg viewBox="0 0 100 4" preserveAspectRatio="none" className="w-full h-full block" aria-hidden="true">
              <rect x="0" y="0" width={hpPct} height="4" fill={barFillHex} />
            </svg>
          </div>

          {concCheck &&
            concCheck.instanceIdx === safeIdx &&
            vitals.conditions.includes('Concentrating') && (
              <div className="px-3 py-2 rounded-xs border border-cyan-700/55 bg-[#0d191c] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-cyan-100">
                  <ShieldAlert className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span>
                    {concCheck.droppedToZero ? (
                      <>
                        <strong className="text-rose-200 font-medium">0 HP reached</strong> · Concentration broken
                      </>
                    ) : (
                      <>
                        <strong className="font-medium">Concentration check</strong> ·{' '}
                        <span className="font-mono tabular-nums text-cyan-200">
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
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-cyan-950/75 hover:bg-cyan-900/60 border border-cyan-600/55 text-cyan-100 text-[11px] font-mono tabular-nums cursor-pointer whitespace-nowrap shrink-0"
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
                    className="px-2 py-0.5 rounded-xs bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/60 text-rose-200 text-[11px] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Drop
                  </button>
                  <button
                    type="button"
                    onClick={() => setConcCheck(null)}
                    aria-label="Dismiss concentration check"
                    className="p-0.5 rounded-xs text-cyan-300/80 hover:text-cyan-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

          <div className="space-y-1.5">
            <div className="text-[11px] font-serif italic text-stone-400">
              Active conditions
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
                    className={`px-2 py-0.5 rounded-xs text-[11px] font-sans border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? cond === 'Concentrating'
                          ? 'bg-cyan-950/65 border-cyan-500/55 text-cyan-100 font-medium'
                          : 'bg-rose-950/65 border-rose-500/55 text-rose-100 font-medium'
                        : 'bg-[#12100e] border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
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
    sizeType:
      [entry.size, entry.monster_type || entry.frontmatter?.type, entry.alignment || entry.frontmatter?.alignment]
        .filter(Boolean)
        .join(' · ') || 'Medium creature, unaligned',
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

    const sizeTypeMatch = line.match(/^\*([^*]+)\*$/) || line.match(/^\*\*([^*:\n]+,\s*[^*\n]+)\*\*$/);
    if (sizeTypeMatch && currentSection === 'header') {
      data.sizeType = sizeTypeMatch[1].trim();
      continue;
    }

    if (/^\*\*Ability modifiers and saves\*\*/i.test(line) || /^##\s+(summoned\s+by|granted\s+by|related)/i.test(line)) {
      if (currentItem) pushCurrentItem();
      break;
    }

    const acMatch = line.match(/-\s*\*\*Armor Class:\*\*\s*(.*)/i);
    if (acMatch) { data.ac = acMatch[1].trim(); continue; }

    const hpMatch = line.match(/-\s*\*\*Hit Points:\*\*\s*(.*)/i);
    if (hpMatch) { data.hp = hpMatch[1].trim(); continue; }

    const speedMatch = line.match(/-\s*\*\*Speed:\*\*\s*(.*)/i);
    if (speedMatch) { data.speed = speedMatch[1].trim(); continue; }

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

    const itemMatch = line.match(/^-\s*\*\*([^:*]+)[:*]+\s*(.*)$/);
    if (itemMatch && currentSection !== 'header') {
      pushCurrentItem();
      currentItem = {
        name: itemMatch[1].trim(),
        desc: itemMatch[2].trim()
      };
      continue;
    }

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
  const atmosphere = useMemo(() => resolveCreatureAtmosphere(entry), [entry]);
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

  const challengeLabel = data.challenge
    ? data.challenge
    : isCompanion
      ? entry.min_level
        ? `Lv ${entry.min_level}+ ${entry.creature_role || 'Familiar'}`
        : entry.creature_role || 'Familiar'
      : null;

  const headingAccent = isStrahd
    ? 'text-rose-200'
    : isCompanion
      ? 'text-violet-200'
      : 'text-amber-200';

  const ruleVariant = isStrahd ? 'crimson' : isCompanion ? 'violet' : 'amber';

  const hasDefenseRows = Boolean(
    data.savingThrows ||
      data.skills ||
      data.damageVulnerabilities ||
      data.damageResistances ||
      data.damageImmunities ||
      data.conditionImmunities ||
      data.senses ||
      data.languages
  );

  return (
    <article
      className={`rounded-md border overflow-hidden font-sans bg-[#110f0d] shadow-[inset_0_1px_0_rgba(230,179,90,0.06)] ${
        isStrahd
          ? 'border-rose-900/55'
          : isCompanion
            ? 'border-violet-800/50'
            : 'border-stone-800/95'
      } ${className}`}
    >
      {/* Top Specimen Header (Chiaroscuro Painted Plate in Full View; Quiet Header in Compact Drawer) */}
      {!isCompact ? (
        <header
          className={`relative overflow-hidden border-b border-stone-800/90 px-5 py-5 sm:px-6 sm:py-6 ${atmosphere.fallbackBgClass}`}
        >
          <div className="absolute inset-0 pointer-events-none select-none overflow-hidden print:hidden">
            <div className={`w-full h-full ${atmosphere.flipped ? '-scale-x-100' : ''}`}>
              <img
                key={`${entry.id}-${atmosphere.plate.src}`}
                src={atmosphere.plate.src}
                alt={atmosphere.plate.alt}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover opacity-65 ${atmosphere.heroPos}`}
              />
            </div>
            <div className={`absolute inset-0 ${atmosphere.washClass}`} />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0e0c0a]/96 via-[#0e0c0a]/72 to-[#0e0c0a]/24" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#110f0d] via-transparent to-[#0e0c0a]/30" />
          </div>

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <div className={`text-[11px] font-sans tracking-wide drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] ${atmosphere.accentTextClass}`}>
                <span>{atmosphere.disciplineLabel}</span>
                {(entry.campaign_id || entry.source) && (
                  <>
                    <span aria-hidden="true" className="mx-1.5 text-stone-500">·</span>
                    <span className="text-stone-300">
                      {entry.campaign_id ? getCampaignDisplayName(entry.campaign_id) : entry.source}
                    </span>
                  </>
                )}
              </div>
              <h2 className="font-fantasy text-2xl sm:text-[1.95rem] font-medium text-stone-50 leading-tight tracking-tight text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.92)]">
                {data.name}
              </h2>
              <p className="font-serif italic text-[0.94rem] text-stone-300/95 capitalize drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
                {data.sizeType}
              </p>
            </div>

            <div className="flex flex-col sm:items-end gap-2 shrink-0">
              {challengeLabel && (
                <div className={`font-mono tabular-nums text-xs font-medium capitalize drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] ${headingAccent}`}>
                  {challengeLabel}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {stagedItem?.initiative !== null && stagedItem?.initiative !== undefined && (
                  <span className="text-xs font-mono tabular-nums text-amber-200 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                    Init rolled {stagedItem.initiative}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const res = dice?.roll(`1d20${dexInitLabel}`, `${data.name}: Initiative`);
                    if (res && stagedItem) {
                      encounter.setCreatureInitiative(entry.id, res.total);
                    }
                  }}
                  title={`Click to roll initiative (1d20${dexInitLabel})`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xs bg-[#0d0b09]/88 border border-stone-700/80 hover:border-amber-500/65 text-stone-100 hover:text-amber-200 text-xs font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <D20GothicIcon className="w-3.5 h-3.5 text-amber-300" />
                  <span>Init {dexInitLabel}</span>
                </button>
              </div>
              <span className="hidden sm:inline text-[10px] font-serif italic text-stone-400/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] print:hidden">
                {atmosphere.plate.caption}
              </span>
            </div>
          </div>
        </header>
      ) : (
        <header className="px-4 py-3 border-b border-stone-800/85 bg-[#0e0c0a] flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-fantasy text-xl font-medium text-stone-50 leading-tight truncate">
              {data.name}
            </h2>
            <p className="font-serif italic text-xs text-stone-400 capitalize mt-0.5">
              {data.sizeType}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {challengeLabel && (
              <span className={`font-mono tabular-nums text-xs capitalize ${headingAccent}`}>
                {challengeLabel}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                const res = dice?.roll(`1d20${dexInitLabel}`, `${data.name}: Initiative`);
                if (res && stagedItem) {
                  encounter.setCreatureInitiative(entry.id, res.total);
                }
              }}
              title={`Click to roll initiative (1d20${dexInitLabel})`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-[#141210] border border-stone-800 hover:border-amber-500/60 text-amber-200 text-[11px] font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <D20GothicIcon className="w-3 h-3 text-amber-300" />
              <span>Init {dexInitLabel}</span>
            </button>
          </div>
        </header>
      )}

      {/* Body Padding */}
      <div className={isCompact ? 'p-4 space-y-3.5' : 'p-5 sm:p-6 space-y-4'}>
        {/* Summoned / Granted By Provenance Strip */}
        {grantedByEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs pb-3 border-b border-stone-800/80">
            <span className="font-serif italic text-stone-400 mr-0.5">
              Summoned or granted by
            </span>
            {grantedByEntries.map((gb, idx) =>
              gb.id ? (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onNavigate(gb.id!)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs border border-violet-700/45 bg-violet-950/35 hover:bg-violet-900/50 hover:border-violet-400/60 text-violet-200 hover:text-stone-50 font-sans text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Link2 className="w-2.5 h-2.5 text-violet-300" />
                  <span>{gb.label}</span>
                </button>
              ) : (
                <span key={idx} className="text-stone-300 text-[11px]">
                  {gb.label}
                </span>
              )
            )}
          </div>
        )}

        {/* Unified 3-Column Vitals Hairline Ledger */}
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-stone-800/65 border border-stone-800/90 rounded-sm overflow-hidden text-xs">
          <div className="bg-[#0d0b09] px-3.5 py-2.5 space-y-0.5">
            <dt className="text-[11px] font-serif italic text-stone-400">Armor Class</dt>
            <dd className="text-stone-100 font-mono tabular-nums font-medium leading-snug">{data.ac}</dd>
          </div>
          <div className="bg-[#0d0b09] px-3.5 py-2.5 space-y-0.5">
            <dt className="text-[11px] font-serif italic text-stone-400">Hit Points</dt>
            <dd className="text-stone-100 font-mono tabular-nums font-medium leading-snug">{data.hp}</dd>
          </div>
          <div className="bg-[#0d0b09] px-3.5 py-2.5 space-y-0.5">
            <dt className="text-[11px] font-serif italic text-stone-400">Speed</dt>
            <dd className="text-stone-200 font-sans leading-snug">{data.speed}</dd>
          </div>
        </dl>

        {/* Unified 6-Column Rollable Ability Scores Ledger */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-px bg-stone-800/65 border border-stone-800/90 rounded-sm overflow-hidden">
          {statList.map(st => (
            <button
              key={st.label}
              type="button"
              onClick={() => {
                const modNum = parseInt(st.mod, 10) || 0;
                const formula = `1d20${modNum >= 0 ? `+${modNum}` : `${modNum}`}`;
                dice?.roll(formula, `${data.name}: ${st.label} Check`);
              }}
              title={`Roll ${st.label} check (1d20${st.mod})`}
              className="bg-[#0d0b09] hover:bg-[#191511] py-2.5 px-1.5 text-center transition-colors group/stat cursor-pointer"
            >
              <div className="font-fantasy text-[10px] tracking-[0.14em] text-stone-400 group-hover/stat:text-amber-300 transition-colors">
                {st.label}
              </div>
              <div className="font-mono tabular-nums text-[0.98rem] font-medium text-stone-50 mt-0.5 leading-none">
                {st.score}
              </div>
              <div className="font-mono tabular-nums text-[11px] text-amber-200/85 group-hover/stat:text-amber-200 mt-1 leading-none">
                {st.mod}
              </div>
            </button>
          ))}
        </div>

        {/* Defenses, Senses & Languages Accession List */}
        {hasDefenseRows && (
          <div className="divide-y divide-stone-800/65 border-y border-stone-800/85 text-xs text-stone-300">
            {data.savingThrows && (
              <div className="py-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                <span className="text-stone-400 font-serif italic shrink-0 min-w-[7.25rem]">
                  Saving Throws
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {savingThrowSegments.map((seg, idx) =>
                    seg.label && seg.modStr ? (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => dice?.roll(`1d20${seg.modStr}`, `${data.name}: ${seg.label} Save`)}
                        title={`Roll ${seg.label} save (1d20${seg.modStr})`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-[#0d0b09] border border-stone-800 hover:border-amber-500/60 text-stone-200 hover:text-amber-200 font-mono tabular-nums text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <D20GothicIcon className="w-2.5 h-2.5 text-amber-300/85 shrink-0" />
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
              <div className="py-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                <span className="text-stone-400 font-serif italic shrink-0 min-w-[7.25rem]">
                  Skills
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {skillSegments.map((seg, idx) =>
                    seg.label && seg.modStr ? (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => dice?.roll(`1d20${seg.modStr}`, `${data.name}: ${seg.label} Check`)}
                        title={`Roll ${seg.label} check (1d20${seg.modStr})`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-[#0d0b09] border border-stone-800 hover:border-amber-500/60 text-stone-200 hover:text-amber-200 font-mono tabular-nums text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <D20GothicIcon className="w-2.5 h-2.5 text-amber-300/85 shrink-0" />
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
              <div className="py-2 flex flex-col sm:flex-row sm:gap-2.5">
                <span className="text-stone-400 font-serif italic shrink-0 sm:min-w-[7.25rem]">
                  Vulnerabilities
                </span>
                <span className="text-rose-200/95">{data.damageVulnerabilities}</span>
              </div>
            )}

            {data.damageResistances && (
              <div className="py-2 flex flex-col sm:flex-row sm:gap-2.5">
                <span className="text-stone-400 font-serif italic shrink-0 sm:min-w-[7.25rem]">
                  Resistances
                </span>
                <span className="text-stone-200">{data.damageResistances}</span>
              </div>
            )}

            {data.damageImmunities && (
              <div className="py-2 flex flex-col sm:flex-row sm:gap-2.5">
                <span className="text-stone-400 font-serif italic shrink-0 sm:min-w-[7.25rem]">
                  Immunities
                </span>
                <span className="text-stone-200">{data.damageImmunities}</span>
              </div>
            )}

            {data.conditionImmunities && (
              <div className="py-2 flex flex-col sm:flex-row sm:gap-2.5">
                <span className="text-stone-400 font-serif italic shrink-0 sm:min-w-[7.25rem]">
                  Conditions
                </span>
                <span className="text-stone-200">{data.conditionImmunities}</span>
              </div>
            )}

            {data.senses && (
              <div className="py-2 flex flex-col sm:flex-row sm:gap-2.5">
                <span className="text-stone-400 font-serif italic shrink-0 sm:min-w-[7.25rem]">
                  Senses
                </span>
                <span className="text-stone-200">{data.senses}</span>
              </div>
            )}

            {data.languages && (
              <div className="py-2 flex flex-col sm:flex-row sm:gap-2.5">
                <span className="text-stone-400 font-serif italic shrink-0 sm:min-w-[7.25rem]">
                  Languages
                </span>
                <span className="text-stone-200">{data.languages}</span>
              </div>
            )}
          </div>
        )}

        {/* Special Traits */}
        {data.traits.length > 0 && (
          <div className="space-y-2.5 pt-1">
            {data.traits.map((tr, idx) => (
              <div key={idx} className="text-[13px] leading-relaxed text-stone-300">
                <strong className={`font-serif font-semibold italic mr-1.5 text-[14.5px] ${headingAccent}`}>
                  {tr.name}.
                </strong>
                <StatblockFeatureBody
                  text={tr.desc}
                  onNavigate={onNavigate}
                  rollContext={`${data.name} · ${tr.name}`}
                />
              </div>
            ))}
          </div>
        )}

        {/* Actions */}
        {data.actions.length > 0 && (
          <section className="space-y-2.5 pt-2">
            <div>
              <h3 className={`font-fantasy text-[0.95rem] font-medium tracking-wide pb-1 ${headingAccent}`}>
                Actions
              </h3>
              <TaperedRule variant={ruleVariant} className="opacity-70" />
            </div>
            {data.actions.map((act, idx) => (
              <div key={idx} className="text-[13px] leading-relaxed text-stone-300">
                <strong className={`font-serif font-semibold italic mr-1.5 text-[14.5px] ${headingAccent}`}>
                  {act.name}.
                </strong>
                <StatblockFeatureBody
                  text={act.desc}
                  onNavigate={onNavigate}
                  rollContext={`${data.name} · ${act.name}`}
                />
              </div>
            ))}
          </section>
        )}

        {/* Bonus Actions */}
        {data.bonusActions.length > 0 && (
          <section className="space-y-2.5 pt-2">
            <div>
              <h3 className={`font-fantasy text-[0.95rem] font-medium tracking-wide pb-1 ${headingAccent}`}>
                Bonus Actions
              </h3>
              <TaperedRule variant={ruleVariant} className="opacity-70" />
            </div>
            {data.bonusActions.map((ba, idx) => (
              <div key={idx} className="text-[13px] leading-relaxed text-stone-300">
                <strong className={`font-serif font-semibold italic mr-1.5 text-[14.5px] ${headingAccent}`}>
                  {ba.name}.
                </strong>
                <StatblockFeatureBody
                  text={ba.desc}
                  onNavigate={onNavigate}
                  rollContext={`${data.name} · ${ba.name}`}
                />
              </div>
            ))}
          </section>
        )}

        {/* Legendary Actions */}
        {data.legendaryActions.length > 0 && (
          <section className="space-y-2.5 pt-2">
            <div>
              <h3 className={`font-fantasy text-[0.95rem] font-medium tracking-wide pb-1 ${headingAccent}`}>
                Legendary Actions
              </h3>
              <TaperedRule variant={ruleVariant} className="opacity-70" />
            </div>
            {data.legendaryIntro && (
              <p className="text-[13px] font-serif italic text-stone-400 leading-relaxed">
                {data.legendaryIntro}
              </p>
            )}
            {data.legendaryActions.map((la, idx) => (
              <div key={idx} className="text-[13px] leading-relaxed text-stone-300">
                <strong className={`font-serif font-semibold italic mr-1.5 text-[14.5px] ${headingAccent}`}>
                  {la.name}.
                </strong>
                <StatblockFeatureBody
                  text={la.desc}
                  onNavigate={onNavigate}
                  rollContext={`${data.name} · ${la.name}`}
                />
              </div>
            ))}
          </section>
        )}

        {/* Interactive Encounter HP & Condition Scratchpad */}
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
    </article>
  );
};
