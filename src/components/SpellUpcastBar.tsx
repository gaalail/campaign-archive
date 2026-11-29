import React, { useEffect, useMemo, useState } from 'react';
import { ArchiveEntry } from '../types/archive';
import {
  combineDiceWithUpcast,
  formatSlotOrdinal,
  parseSpellUpcastInfo
} from '../utils/spellScalingUtils';
import { useOptionalDice } from './DiceRoller';
import { D20GothicIcon } from './GothicIcons';

interface SpellUpcastBarProps {
  spell: ArchiveEntry;
  compact?: boolean;
}

export const SpellUpcastBar: React.FC<SpellUpcastBarProps> = ({ spell, compact = false }) => {
  const dice = useOptionalDice();
  const scaling = useMemo(() => parseSpellUpcastInfo(spell), [spell]);
  const [castLevel, setCastLevel] = useState<number>(scaling?.baseLevel || 1);

  useEffect(() => {
    setCastLevel(scaling?.baseLevel || 1);
  }, [spell.id, scaling?.baseLevel]);

  if (!scaling) return null;
  if (!scaling.baseFormula && !scaling.canScaleSlots) return null;

  const slotDelta = Math.max(0, castLevel - scaling.baseLevel);
  const scaledFormula = combineDiceWithUpcast(
    scaling.baseFormula,
    scaling.incrementPerLevel,
    slotDelta
  );

  const scaledTargets =
    scaling.baseTargetCount !== null && scaling.targetIncrementPerLevel !== null
      ? scaling.baseTargetCount + scaling.targetIncrementPerLevel * slotDelta
      : null;

  const slotLevels: number[] = [];
  if (scaling.canScaleSlots) {
    for (let lvl = scaling.baseLevel; lvl <= 9; lvl++) {
      slotLevels.push(lvl);
    }
  }

  return (
    <div
      className={`rounded-lg border border-violet-900/50 bg-stone-900/70 space-y-2.5 ${
        compact ? 'p-3' : 'p-3.5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] font-sans font-bold uppercase tracking-wider text-violet-300">
          {scaling.canScaleSlots ? 'Cast at Spell Slot Level' : 'Spell Effect Roll'}
        </div>

        {scaledFormula && dice && (
          <button
            type="button"
            onClick={() =>
              dice.roll(
                scaledFormula,
                scaling.baseLevel > 0
                  ? `${spell.title} (${formatSlotOrdinal(castLevel)} Lv)`
                  : spell.title
              )
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-200 hover:text-amber-100 text-xs font-mono font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <D20GothicIcon className="w-3.5 h-3.5 text-amber-300" />
            <span>Roll {scaledFormula}</span>
          </button>
        )}
      </div>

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

      {(scaledTargets !== null || (slotDelta > 0 && scaling.incrementPerLevel)) && (
        <div className="text-[11px] font-sans text-stone-300 flex flex-wrap items-center gap-x-2 gap-y-1">
          {slotDelta > 0 && scaling.incrementPerLevel && scaledFormula && (
            <span>
              Upcast (+{slotDelta} slot{slotDelta > 1 ? 's' : ''}):{' '}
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
        </div>
      )}
    </div>
  );
};
