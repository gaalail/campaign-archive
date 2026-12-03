import React, { useEffect, useMemo, useState } from 'react';
import { ArchiveEntry } from '../types/archive';
import {
  combineDiceWithUpcast,
  formatSlotOrdinal,
  getCantripTierIndex,
  parseSpellUpcastInfo
} from '../utils/spellScalingUtils';
import { useOptionalDice } from './DiceRoller';
import { D20GothicIcon } from './GothicIcons';

interface SpellUpcastBarProps {
  spell: ArchiveEntry;
  compact?: boolean;
  initialCasterLevel?: number;
}

const CANTRIP_TIERS = [
  { level: 1, label: 'Lv 1–4' },
  { level: 5, label: 'Lv 5–10' },
  { level: 11, label: 'Lv 11–16' },
  { level: 17, label: 'Lv 17+' }
] as const;

function resolveCantripTierLevel(casterLevel?: number): number {
  if (!casterLevel || casterLevel < 5) return 1;
  if (casterLevel >= 17) return 17;
  if (casterLevel >= 11) return 11;
  return 5;
}

export const SpellUpcastBar: React.FC<SpellUpcastBarProps> = ({
  spell,
  compact = false,
  initialCasterLevel
}) => {
  const dice = useOptionalDice();
  const scaling = useMemo(() => parseSpellUpcastInfo(spell), [spell]);
  const [castLevel, setCastLevel] = useState<number>(scaling?.baseLevel || 1);
  const [cantripLevel, setCantripLevel] = useState<number>(() =>
    resolveCantripTierLevel(initialCasterLevel)
  );

  useEffect(() => {
    setCastLevel(scaling?.baseLevel || 1);
    setCantripLevel(resolveCantripTierLevel(initialCasterLevel));
  }, [spell.id, scaling?.baseLevel, initialCasterLevel]);

  if (!scaling) return null;
  if (!scaling.baseFormula && !scaling.canScaleSlots && !scaling.isCantripScaling) return null;

  const isCantripMode = scaling.baseLevel === 0 && scaling.isCantripScaling;
  const cantripTier = isCantripMode ? getCantripTierIndex(cantripLevel) : 0;

  const slotDelta = isCantripMode
    ? cantripTier
    : Math.max(0, castLevel - scaling.baseLevel);

  const effectiveSteps =
    scaling.slotStepDivisor > 0 ? Math.floor(slotDelta / scaling.slotStepDivisor) : slotDelta;

  const scaledFormula = combineDiceWithUpcast(
    scaling.baseFormula,
    scaling.incrementPerLevel,
    slotDelta,
    isCantripMode ? 1 : scaling.slotStepDivisor
  );

  const scaledTargets =
    scaling.baseTargetCount !== null && scaling.targetIncrementPerLevel !== null
      ? scaling.baseTargetCount + scaling.targetIncrementPerLevel * effectiveSteps
      : null;

  const slotLevels: number[] = [];
  if (scaling.canScaleSlots) {
    for (let lvl = scaling.baseLevel; lvl <= 9; lvl++) {
      slotLevels.push(lvl);
    }
  }

  const rollLabel = isCantripMode
    ? `${spell.title} (Lv ${cantripLevel}+)`
    : scaling.baseLevel > 0
      ? `${spell.title} (${formatSlotOrdinal(castLevel)} Lv)`
      : spell.title;

  return (
    <div
      className={`rounded-lg border border-violet-900/50 bg-stone-900/70 space-y-2.5 ${
        compact ? 'p-3' : 'p-3.5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] font-sans font-bold uppercase tracking-wider text-violet-300">
          {isCantripMode
            ? 'Cantrip Caster Tier'
            : scaling.canScaleSlots
              ? 'Cast at Spell Slot Level'
              : 'Spell Effect Roll'}
        </div>

        {scaledFormula && dice && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => dice.roll(scaledFormula, rollLabel)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-200 hover:text-amber-100 text-xs font-mono font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <D20GothicIcon className="w-3.5 h-3.5 text-amber-300" />
              <span>
                {scaledTargets !== null && scaledTargets > 1
                  ? `Roll 1 (${scaledFormula})`
                  : `Roll ${scaledFormula}`}
              </span>
            </button>

            {scaledTargets !== null && scaledTargets > 1 && (
              <button
                type="button"
                onClick={() => {
                  const unitLabel = scaling.targetUnit
                    ? scaling.targetUnit.charAt(0).toUpperCase() + scaling.targetUnit.slice(1)
                    : 'Target';
                  const requests = Array.from({ length: scaledTargets }, (_, idx) => ({
                    formula: scaledFormula,
                    label: `${unitLabel} ${idx + 1}`
                  }));
                  dice.rollBatch(requests, `${rollLabel} (${scaledTargets}×)`, 'sum');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-600/25 hover:bg-violet-600/40 border border-violet-500/50 text-violet-200 hover:text-white text-xs font-mono font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <D20GothicIcon className="w-3.5 h-3.5 text-violet-300" />
                <span>Roll All ({scaledTargets}×)</span>
              </button>
            )}
          </div>
        )}
      </div>

      {isCantripMode && (
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Cantrip caster level">
          {CANTRIP_TIERS.map(tier => {
            const active = cantripLevel === tier.level;
            return (
              <button
                key={tier.level}
                type="button"
                onClick={() => setCantripLevel(tier.level)}
                className={`px-2 py-1 rounded text-[11px] font-mono tabular-nums border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-violet-600 text-white border-violet-400 font-bold'
                    : 'bg-stone-950 text-stone-300 border-stone-800 hover:border-violet-600/60 hover:text-violet-200'
                }`}
              >
                {tier.label}
              </button>
            );
          })}
        </div>
      )}

      {scaling.canScaleSlots && (
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Spell slot level">
          {slotLevels.map(lvl => {
            const active = castLevel === lvl;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => setCastLevel(lvl)}
                className={`px-2 py-1 rounded text-[11px] font-mono tabular-nums border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-violet-600 text-white border-violet-400 font-bold'
                    : 'bg-stone-950 text-stone-300 border-stone-800 hover:border-violet-600/60 hover:text-violet-200'
                }`}
              >
                {formatSlotOrdinal(lvl)}
              </button>
            );
          })}
        </div>
      )}

      {(scaledTargets !== null ||
        (effectiveSteps > 0 && scaling.incrementPerLevel) ||
        (slotDelta > 0 && scaling.upcastSummary)) && (
        <div className="text-[11px] font-sans text-stone-300 space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {effectiveSteps > 0 && scaling.incrementPerLevel && scaledFormula && (
              <span>
                {isCantripMode ? `Tier Lv ${cantripLevel}+` : `Upcast (+${slotDelta} slot${slotDelta > 1 ? 's' : ''})`}:{' '}
                <strong className="font-mono text-amber-200">{scaledFormula}</strong>
              </span>
            )}
            {scaledTargets !== null && scaling.targetUnit && (
              <span>
                Total capacity:{' '}
                <strong className="font-mono text-violet-200">
                  {scaledTargets} {scaling.targetUnit}
                  {scaledTargets === 1 ? '' : 's'}
                </strong>
              </span>
            )}
            {effectiveSteps > 0 && scaling.flatBonusPerSlot && (
              <span>
                Bonus:{' '}
                <strong className="font-mono text-emerald-300">
                  +{scaling.flatBonusPerSlot * effectiveSteps} {scaling.flatBonusUnit || ''}
                </strong>
              </span>
            )}
          </div>

          {slotDelta > 0 &&
            scaling.upcastSummary &&
            !scaling.incrementPerLevel &&
            scaledTargets === null && (
              <p className="text-[11px] text-stone-300/90 leading-snug bg-stone-950/60 border border-stone-800/80 rounded px-2.5 py-1.5">
                {scaling.upcastSummary}
              </p>
            )}
        </div>
      )}
    </div>
  );
};
