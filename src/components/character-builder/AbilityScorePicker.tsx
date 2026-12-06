import React, { useState, useMemo } from 'react';
import { CharacterState, AbilityKey, AbilityMode, ABILITY_LABELS, STANDARD_ARRAY, POINT_BUY_COSTS } from './types';
import { ArchiveEntry } from '../../types/archive';
import { DerivedStats, formatModifier, getAbilityModifier } from './builderUtils';
import { checkFeatPrerequisite, getFeatMetadata } from './rulesEngine';
import { Plus, Minus, RotateCcw, BookOpen, Search, Check, AlertTriangle } from 'lucide-react';
import { ArcaneSigil } from '../GothicIcons';

interface AbilityScorePickerProps {
  state: CharacterState;
  derived: DerivedStats;
  selectedRace: ArchiveEntry | null;
  selectedClass: ArchiveEntry | null;
  onSetMode: (mode: AbilityMode) => void;
  onSetAsiSystem: (sys: 'racial' | 'flexible') => void;
  onSetAbility: (ability: AbilityKey, score: number) => void;
  onSetAllAbilities: (scores: Record<AbilityKey, number>) => void;
  onSetRacialBonus: (type: 'primary' | 'secondary', ability: AbilityKey) => void;
  onSetRacialChoiceAbilities: (abilities: AbilityKey[]) => void;
  onSetFeatAbilityChoice: (featId: string, ability: AbilityKey) => void;
  onToggleFeat: (featId: string) => void;
  onClearFeats: () => void;
  onInspectEntry: (entry: ArchiveEntry) => void;
  feats: ArchiveEntry[];
}

export const AbilityScorePicker: React.FC<AbilityScorePickerProps> = ({
  state,
  derived,
  selectedRace,
  selectedClass,
  onSetMode,
  onSetAsiSystem,
  onSetAbility,
  onSetAllAbilities,
  onSetRacialBonus,
  onSetRacialChoiceAbilities,
  onSetFeatAbilityChoice,
  onToggleFeat,
  onClearFeats,
  onInspectEntry,
  feats
}) => {
  const [featSearch, setFeatSearch] = useState('');

  const abilities: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const { rules } = derived;

  // Point buy calculation
  const totalPointsSpent = useMemo(() => {
    return abilities.reduce((sum, key) => {
      const score = state.baseAbilities[key] || 8;
      return sum + (POINT_BUY_COSTS[score] ?? 0);
    }, 0);
  }, [state.baseAbilities]);

  const pointsRemaining = 27 - totalPointsSpent;

  const handleStandardArrayChange = (targetAbility: AbilityKey, newScore: number) => {
    const newAbilities = { ...state.baseAbilities };
    const oldScore = newAbilities[targetAbility];
    const currentOwner = abilities.find(a => a !== targetAbility && newAbilities[a] === newScore);
    if (currentOwner) {
      newAbilities[currentOwner] = oldScore;
    }
    newAbilities[targetAbility] = newScore;
    onSetAllAbilities(newAbilities);
  };

  const handlePointBuyAdjust = (ability: AbilityKey, delta: number) => {
    const current = state.baseAbilities[ability];
    const target = current + delta;
    if (target < 8 || target > 15) return;

    const currentCost = POINT_BUY_COSTS[current] || 0;
    const targetCost = POINT_BUY_COSTS[target] || 0;
    if (targetCost - currentCost > pointsRemaining) return;

    onSetAbility(ability, target);
  };

  const resetToStandard = () => {
    onSetAllAbilities({
      str: 15,
      dex: 14,
      con: 13,
      int: 12,
      wis: 10,
      cha: 8
    });
  };

  const resetToPointBuy = () => {
    onSetAllAbilities({
      str: 8,
      dex: 8,
      con: 8,
      int: 8,
      wis: 8,
      cha: 8
    });
  };

  const toggleRacialChoiceAbility = (ab: AbilityKey) => {
    const spec = rules.raceProfile.asiChoice;
    if (!spec) return;
    const current = (state.racialChoiceAbilities || []).filter(k => spec.allowed.includes(k));
    if (current.includes(ab)) {
      onSetRacialChoiceAbilities(current.filter(k => k !== ab));
    } else if (current.length < spec.count) {
      onSetRacialChoiceAbilities([...current, ab]);
    } else {
      onSetRacialChoiceAbilities([...current.slice(1), ab]);
    }
  };

  // Filtered feats
  const filteredFeats = useMemo(() => {
    if (!featSearch.trim()) return feats;
    const q = featSearch.toLowerCase();
    return feats.filter(
      f =>
        f.title.toLowerCase().includes(q) ||
        f.summary?.toLowerCase().includes(q) ||
        f.prerequisite?.toLowerCase().includes(q)
    );
  }, [feats, featSearch]);

  const selectedFeatEntries = useMemo(() => {
    return feats.filter(f => state.selectedFeatIds.includes(f.id));
  }, [feats, state.selectedFeatIds]);

  const featsWithChoiceAsi = useMemo(() => {
    return selectedFeatEntries
      .map(feat => ({ feat, meta: getFeatMetadata(feat) }))
      .filter(item => Boolean(item.meta.asiChoice));
  }, [selectedFeatEntries]);

  return (
    <div id="builder-section-abilities" className="scroll-mt-20 space-y-6">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-stone-800/75 pb-4">
        <div className="space-y-1">
          <div className="text-[11px] font-mono text-amber-300/85">05 · Prowess &amp; Talents</div>
          <h2 className="font-fantasy text-xl sm:text-2xl font-medium text-stone-100 tracking-tight">
            Ability Scores &amp; Feats
          </h2>
          <p className="text-sm font-serif italic text-stone-400">
            Racial and Feat ASIs apply automatically. At Level {state.level}, your class
            {rules.raceProfile.grantsBonusFeat > 0 ? ' + Variant Human' : ''} grants{' '}
            <strong className="not-italic font-mono tabular-nums text-amber-300 font-medium">{derived.asiCount}</strong> ASI / Feat milestone{derived.asiCount === 1 ? '' : 's'}.
          </p>
        </div>

        {/* Mode Buttons */}
        <div className="flex items-center gap-1 bg-[#0e0c0a] p-1 rounded-sm border border-stone-800/90 shrink-0">
          <button
            type="button"
            onClick={() => {
              onSetMode('standard');
              const sorted = abilities.map(a => state.baseAbilities[a]).sort((a, b) => b - a);
              const isStandardPermutation =
                sorted.length === STANDARD_ARRAY.length &&
                sorted.every((val, idx) => val === STANDARD_ARRAY[idx]);
              if (!isStandardPermutation) {
                resetToStandard();
              }
            }}
            className={`px-3 py-1.5 rounded-xs text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              state.abilityMode === 'standard'
                ? 'bg-amber-400 text-stone-950 font-semibold'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            Standard Array
          </button>
          <button
            type="button"
            onClick={() => {
              onSetMode('pointbuy');
              const allInRange = abilities.every(a => {
                const v = state.baseAbilities[a];
                return v >= 8 && v <= 15;
              });
              if (!allInRange || totalPointsSpent > 27) {
                resetToPointBuy();
              }
            }}
            className={`px-3 py-1.5 rounded-xs text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              state.abilityMode === 'pointbuy'
                ? 'bg-amber-400 text-stone-950 font-semibold'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            Point Buy (27)
          </button>
          <button
            type="button"
            onClick={() => onSetMode('custom')}
            className={`px-3 py-1.5 rounded-xs text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              state.abilityMode === 'custom'
                ? 'bg-amber-400 text-stone-950 font-semibold'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            Custom
          </button>
        </div>
      </div>

      {/* Point Buy Status Bar */}
      {state.abilityMode === 'pointbuy' && (
        <div className="px-4 py-3 rounded-sm bg-[#16130e] border border-amber-800/45 flex flex-wrap items-center justify-between gap-2 text-xs font-sans">
          <div className="flex items-center gap-2">
            <span className="text-amber-300 font-medium">Point Buy Pool</span>
            <span aria-hidden="true" className="text-stone-600">·</span>
            <span className="font-serif italic text-stone-300">Base scores 8 to 15</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono tabular-nums text-xs text-stone-300">
              Remaining:{' '}
              <strong className={pointsRemaining >= 0 ? 'text-amber-300 font-semibold' : 'text-rose-400 font-semibold'}>
                {pointsRemaining}
              </strong>{' '}
              / 27
            </span>
            <button
              type="button"
              onClick={resetToPointBuy}
              className="text-stone-400 hover:text-amber-200 text-xs flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>
        </div>
      )}

      {/* Ability Scores Configurator Ledger */}
      <div className="border border-stone-800/85 rounded-md overflow-hidden bg-stone-800/55 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px">
        {abilities.map((ability) => {
          const base = state.baseAbilities[ability];
          const racialBonus = rules.abilityBonuses.racial[ability] || 0;
          const featBonus = rules.abilityBonuses.feats[ability] || 0;
          const total = derived.finalAbilities[ability];
          const mod = getAbilityModifier(total);

          return (
            <div
              key={ability}
              className="p-4 bg-[#12100e] space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-fantasy text-sm font-medium text-stone-100 tracking-wide">
                    {ABILITY_LABELS[ability].name}
                  </span>
                  <div className="text-[11px] font-serif italic text-stone-400">
                    {ABILITY_LABELS[ability].desc}
                  </div>
                </div>

                <div className="text-right font-mono tabular-nums shrink-0">
                  <div className="text-lg leading-none font-medium text-stone-50">
                    {total}
                  </div>
                  <div className={`text-[11px] mt-1 ${mod >= 0 ? 'text-amber-300' : 'text-stone-400'}`}>
                    {formatModifier(mod)} mod
                  </div>
                </div>
              </div>

              {/* Mode-Specific Controls */}
              <div className="pt-2.5 border-t border-stone-800/65 flex items-center justify-between gap-2">
                <span className="text-[11px] text-stone-400 font-sans">Base score</span>

                {state.abilityMode === 'standard' && (
                  <select
                    value={base}
                    onChange={(e) => handleStandardArrayChange(ability, parseInt(e.target.value, 10))}
                    className="bg-[#0e0c0a] border border-stone-800 text-stone-100 text-xs font-mono tabular-nums font-semibold rounded-sm px-2.5 py-1 focus:border-amber-400/70 focus:outline-none cursor-pointer"
                  >
                    {STANDARD_ARRAY.map((score) => (
                      <option key={score} value={score}>
                        {score}
                      </option>
                    ))}
                  </select>
                )}

                {state.abilityMode === 'pointbuy' && (
                  <div className="inline-flex items-center border border-stone-800 rounded-sm bg-[#0e0c0a] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => handlePointBuyAdjust(ability, -1)}
                      disabled={base <= 8}
                      aria-label={`Decrease ${ABILITY_LABELS[ability].name}`}
                      className="p-1.5 hover:bg-stone-800 text-stone-300 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="font-mono tabular-nums font-semibold text-stone-100 text-xs w-7 text-center border-x border-stone-800 py-1">
                      {base}
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePointBuyAdjust(ability, 1)}
                      disabled={base >= 15 || pointsRemaining <= 0}
                      aria-label={`Increase ${ABILITY_LABELS[ability].name}`}
                      className="p-1.5 hover:bg-stone-800 text-stone-300 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {state.abilityMode === 'custom' && (
                  <input
                    type="number"
                    min={3}
                    max={30}
                    value={base}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!isNaN(val)) onSetAbility(ability, Math.max(1, Math.min(30, val)));
                    }}
                    className="w-16 bg-[#0e0c0a] border border-stone-800 text-stone-100 text-xs font-mono tabular-nums font-semibold rounded-sm px-2 py-1 text-center focus:border-amber-400/70 focus:outline-none"
                  />
                )}
              </div>

              {/* Automated Bonus Breakdown */}
              {(racialBonus > 0 || featBonus > 0) && (
                <div className="space-y-1 pt-1 border-t border-stone-800/45 text-[10.5px] font-mono tabular-nums">
                  {racialBonus > 0 && (
                    <div className="text-amber-300/90 flex items-center justify-between gap-2">
                      <span className="truncate font-serif italic text-[11px]">
                        {state.asiSystem === 'flexible'
                          ? 'Flexible Ancestry'
                          : `${selectedRace?.title || 'Ancestry'}${rules.raceProfile.activeSubrace ? ` (${rules.raceProfile.activeSubrace.name})` : ''}`}
                      </span>
                      <span className="shrink-0">+{racialBonus}</span>
                    </div>
                  )}
                  {featBonus > 0 && (
                    <div className="text-cyan-200/90 flex items-center justify-between gap-2">
                      <span className="font-serif italic text-[11px]">Feat bonus</span>
                      <span className="shrink-0">+{featBonus}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Racial / Ancestry Modifiers Panel */}
      <div id="builder-section-ancestry-asi" className="scroll-mt-20 p-4 sm:p-5 rounded-md bg-[#0e0c0a] border border-stone-800/85 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-800/75 pb-3">
          <div className="flex items-start gap-2.5">
            <ArcaneSigil className="w-4 h-4 text-amber-300/90 mt-0.5 shrink-0" />
            <div className="space-y-0.5">
              <h3 className="font-fantasy text-sm font-medium text-stone-100 tracking-wide">
                Ancestry Ability Increases ·{' '}
                <span className="text-amber-200">
                  {selectedRace
                    ? `${selectedRace.title}${rules.raceProfile.activeSubrace ? ` (${rules.raceProfile.activeSubrace.name})` : ''}`
                    : 'Unset'}
                </span>
              </h3>
              <p className="text-xs font-serif italic text-stone-400">
                {state.asiSystem === 'racial'
                  ? 'Automatically applying exact archive racial and subrace bonuses.'
                  : 'Custom override active: assign +2 Primary and +1 Secondary anywhere.'}
              </p>
            </div>
          </div>

          <div className="inline-flex items-center p-0.5 rounded-sm bg-[#13110e] border border-stone-800 shrink-0 text-[11px] font-sans">
            <button
              type="button"
              onClick={() => onSetAsiSystem('racial')}
              className={`px-2.5 py-1 rounded-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                state.asiSystem === 'racial'
                  ? 'bg-amber-400 text-stone-950 font-semibold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Archive ASIs
            </button>
            <button
              type="button"
              onClick={() => onSetAsiSystem('flexible')}
              className={`px-2.5 py-1 rounded-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                state.asiSystem === 'flexible'
                  ? 'bg-amber-400 text-stone-950 font-semibold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Flexible (+2 / +1)
            </button>
          </div>
        </div>

        {state.asiSystem === 'racial' ? (
          <div className="space-y-3">
            {!selectedRace ? (
              <div className="text-xs font-serif italic text-stone-400">
                Select an ancestry in Chapter 01 to apply its lineage ability bonuses.
              </div>
            ) : (
              <>
                {abilities.some((ab) => (rules.raceProfile.fixedAsi[ab] || 0) > 0) && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-amber-200">
                    <span className="text-[11px] font-sans text-stone-400">Fixed bonuses:</span>
                    {abilities
                      .filter((ab) => (rules.raceProfile.fixedAsi[ab] || 0) > 0)
                      .map((ab) => (
                        <span key={ab} className="font-semibold">
                          +{rules.raceProfile.fixedAsi[ab]} {ABILITY_LABELS[ab].abbr}
                        </span>
                      ))}
                  </div>
                )}
                {!abilities.some((ab) => (rules.raceProfile.fixedAsi[ab] || 0) > 0) && !rules.raceProfile.asiChoice && (
                  <div className="text-xs font-serif italic text-stone-400">
                    This lineage does not grant fixed ability increases under archive rules.
                  </div>
                )}

                {rules.raceProfile.asiChoice && (
                  <div className="p-3.5 rounded-sm bg-[#13110e] border border-amber-800/40 space-y-2.5">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-fantasy font-medium text-amber-200 tracking-wide">
                        {rules.raceProfile.asiChoice.label}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-amber-300">
                        {(state.racialChoiceAbilities || []).filter((a) =>
                          rules.raceProfile.asiChoice!.allowed.includes(a)
                        ).length}{' '}
                        / {rules.raceProfile.asiChoice.count} selected
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {rules.raceProfile.asiChoice.allowed.map((ab) => {
                        const active = (state.racialChoiceAbilities || []).includes(ab);
                        return (
                          <button
                            type="button"
                            key={ab}
                            onClick={() => toggleRacialChoiceAbility(ab)}
                            className={`px-3 py-1 rounded-sm text-xs font-mono tabular-nums font-semibold border transition-colors cursor-pointer ${
                              active
                                ? 'bg-amber-400 text-stone-950 border-amber-300'
                                : 'bg-[#0e0c0a] text-stone-300 border-stone-800 hover:border-amber-600/60 hover:text-amber-100'
                            }`}
                          >
                            +{rules.raceProfile.asiChoice!.amount} {ABILITY_LABELS[ab].abbr}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-sans text-stone-400 block">+2 Primary Bonus</label>
              <select
                value={state.racialBonuses.primary}
                onChange={(e) => onSetRacialBonus('primary', e.target.value as AbilityKey)}
                className="w-full bg-[#13110e] border border-stone-800 text-stone-100 text-xs font-sans rounded-sm px-3 py-2 focus:border-amber-400/70 focus:outline-none cursor-pointer"
              >
                {abilities.map((key) => (
                  <option key={key} value={key}>
                    {ABILITY_LABELS[key].name} ({ABILITY_LABELS[key].abbr})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-sans text-stone-400 block">+1 Secondary Bonus</label>
              <select
                value={state.racialBonuses.secondary}
                onChange={(e) => onSetRacialBonus('secondary', e.target.value as AbilityKey)}
                className="w-full bg-[#13110e] border border-stone-800 text-stone-100 text-xs font-sans rounded-sm px-3 py-2 focus:border-amber-400/70 focus:outline-none cursor-pointer"
              >
                {abilities
                  .filter((key) => key !== state.racialBonuses.primary)
                  .map((key) => (
                    <option key={key} value={key}>
                      {ABILITY_LABELS[key].name} ({ABILITY_LABELS[key].abbr})
                    </option>
                  ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Multi-Feat Selection Section */}
      <div id="builder-section-feats" className="scroll-mt-20 p-4 sm:p-5 rounded-md bg-[#0e0c0a] border border-stone-800/85 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-stone-800/75 pb-3">
          <div className="flex items-start gap-2.5">
            <BookOpen className="w-4 h-4 text-amber-300/90 mt-0.5 shrink-0" />
            <div className="space-y-0.5">
              <h3 className="font-fantasy text-sm font-medium text-stone-100 tracking-wide">
                Feats &amp; Origin Talents{' '}
                <span className="font-mono text-xs tabular-nums text-amber-300">
                  · {selectedFeatEntries.length} selected
                </span>
                <span className="font-mono text-xs tabular-nums text-stone-500"> · {feats.length} available</span>
              </h3>
              <p className="text-xs font-serif italic text-stone-400">
                Half-feat ability bonuses, speeds, skills, saves, and AC modifiers apply automatically.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {selectedFeatEntries.length > 0 && (
              <button
                type="button"
                onClick={onClearFeats}
                className="text-xs font-sans text-rose-300 hover:text-rose-100 underline underline-offset-4 decoration-rose-500/40 shrink-0 cursor-pointer whitespace-nowrap"
              >
                Clear All ({selectedFeatEntries.length})
              </button>
            )}
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search feats..."
                value={featSearch}
                onChange={(e) => setFeatSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-sm bg-[#13110e] border border-stone-800/90 text-xs font-sans text-stone-200 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/70"
              />
            </div>
          </div>
        </div>

        {/* Selected Feat Ledger Chips */}
        {selectedFeatEntries.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {selectedFeatEntries.map(f => {
                const warn = rules.featPrereqWarnings[f.id];
                return (
                  <span
                    key={f.id}
                    className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-sm border text-xs font-serif ${
                      warn
                        ? 'bg-[#1c1012] border-rose-700/60 text-rose-200'
                        : 'bg-[#1a150e] border-amber-700/55 text-amber-100'
                    }`}
                  >
                    <span>{f.title}</span>
                    {warn && (
                      <span className="text-[10px] font-mono text-rose-300" title={warn}>
                        ({warn})
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleFeat(f.id)}
                      className="text-stone-400 hover:text-stone-50 text-xs font-mono cursor-pointer"
                      title={`Remove ${f.title}`}
                    >
                      ×
                    </button>
                  </span>
                );
              })}
            </div>

            {/* Choice ASI pickers for selected feats that grant +1 choice */}
            {featsWithChoiceAsi.map(({ feat, meta }) => {
              const choice = meta.asiChoice!;
              const picked = state.featAbilityChoices?.[feat.id];
              return (
                <div
                  key={`asi_${feat.id}`}
                  className="p-3 rounded-sm bg-[#11191c] border border-cyan-800/45 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <span className="font-fantasy font-medium text-cyan-200 tracking-wide">
                    {feat.title} · <span className="font-serif italic font-normal text-stone-300">{choice.label}</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {choice.allowed.map(ab => (
                      <button
                        type="button"
                        key={ab}
                        onClick={() => onSetFeatAbilityChoice(feat.id, ab)}
                        className={`px-2.5 py-1 rounded-sm font-mono tabular-nums font-semibold text-[11px] border cursor-pointer transition-colors ${
                          picked === ab
                            ? 'bg-cyan-400 text-stone-950 border-cyan-300'
                            : 'bg-[#0e0c0a] text-stone-300 border-stone-800 hover:border-cyan-600/60'
                        }`}
                      >
                        +1 {ABILITY_LABELS[ab].abbr}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Unified Hairline Feats Grid */}
        <div className="border border-stone-800/85 rounded-md overflow-hidden bg-stone-800/55 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px max-h-80 overflow-y-auto">
          {filteredFeats.map((feat) => {
            const isSelected = state.selectedFeatIds.includes(feat.id);
            const meta = getFeatMetadata(feat);
            const selectedSpellTitles = (state.selectedSpellIds || [])
              .map(id => derived.rules.subclassSpellsUnlocked.find(s => s.entry?.id === id)?.name || id.split('/').pop()?.replace(/-/g, ' ') || '')
              .concat(derived.rules.innateSpells.map(s => s.name));
            const prereqStatus = checkFeatPrerequisite(
              feat,
              derived.finalAbilities,
              selectedRace?.title || '',
              selectedClass?.title || '',
              rules.effectiveSkills,
              rules.classProg.hasSpellcastingAtLevel,
              {
                level: derived.level,
                alignment: state.alignment,
                selectedSpellTitles,
                subclassTitle: state.subclassId?.split('/').pop()?.replace(/-/g, ' ') || ''
              }
            );

            const autoBadges: string[] = [];
            if (meta.fixedAsi) {
              Object.entries(meta.fixedAsi).forEach(([k, v]) =>
                autoBadges.push(`+${v} ${k.toUpperCase()}`)
              );
            }
            if (meta.asiChoice) autoBadges.push(meta.asiChoice.label);
            if (meta.flySpeed) autoBadges.push(`Fly ${meta.flySpeed} ft.`);
            if (meta.overrideFlySpeed) autoBadges.push(`Fly ${meta.overrideFlySpeed} ft.`);
            if (meta.swimSpeed) autoBadges.push(`Swim ${meta.swimSpeed} ft.`);
            if (meta.fixedSkills) autoBadges.push(meta.fixedSkills.join(', '));
            if (meta.allSavesBonus) autoBadges.push(`+${meta.allSavesBonus} Saves`);
            if (meta.hardyPhysique) autoBadges.push('CON Armor AC');
            if (meta.martialArtist) autoBadges.push('10+STR+DEX AC');

            return (
              <div
                key={feat.id}
                className={`p-3.5 text-left transition-colors flex flex-col justify-between gap-2.5 group ${
                  isSelected
                    ? 'bg-[#1c1711] ring-1 ring-inset ring-amber-400/55'
                    : 'bg-[#12100e] hover:bg-[#171411]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={`font-fantasy font-medium text-xs truncate ${
                      isSelected ? 'text-amber-100' : 'text-stone-100 group-hover:text-amber-200'
                    }`}>
                      {feat.title}
                    </span>
                    {isSelected && (
                      <span className="text-[10px] text-amber-300 font-mono flex items-center gap-0.5 shrink-0">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                  </div>

                  {feat.prerequisite && (
                    <div
                      className={`text-[10.5px] font-mono flex items-center gap-1 truncate ${
                        prereqStatus.met ? 'text-stone-400' : 'text-rose-300'
                      }`}
                    >
                      {!prereqStatus.met && <AlertTriangle className="w-2.5 h-2.5 shrink-0" />}
                      <span className="truncate">Prereq: {feat.prerequisite}</span>
                    </div>
                  )}

                  {autoBadges.length > 0 && (
                    <div className="text-[10.5px] font-mono text-cyan-200/90 truncate">
                      {autoBadges.join(' · ')}
                    </div>
                  )}

                  {feat.summary && (
                    <p className="text-[11.5px] font-serif text-stone-400 line-clamp-2 leading-relaxed">
                      {feat.summary}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-stone-800/65 text-[11px] font-sans">
                  <button
                    type="button"
                    onClick={() => onToggleFeat(feat.id)}
                    className={`font-medium cursor-pointer ${
                      isSelected ? 'text-amber-300' : 'text-stone-300 hover:text-amber-100'
                    }`}
                  >
                    {isSelected ? 'Remove Feat' : 'Add Feat'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onInspectEntry(feat)}
                    className="text-stone-400 hover:text-amber-200 flex items-center gap-1 transition-colors cursor-pointer"
                    title="Inspect RAW feat rules"
                  >
                    <BookOpen className="w-3 h-3" />
                    <span>Inspect</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
