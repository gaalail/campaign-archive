import React, { useState } from 'react';
import { CharacterState, AbilityKey, ABILITY_LABELS } from './types';
import { ArchiveEntry } from '../../types/archive';
import { DerivedStats, formatModifier } from './builderUtils';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { DragonShield } from '../GothicIcons';
import { DeitySymbolCrest } from '../DeitySymbolCrest';

interface CharacterHudProps {
  state: CharacterState;
  selectedRace: ArchiveEntry | null;
  selectedClass: ArchiveEntry | null;
  selectedSubclass: ArchiveEntry | null;
  selectedBackground: ArchiveEntry | null;
  selectedDeity?: ArchiveEntry | null;
  derived: DerivedStats;
  onJumpToStep: (step: number, sectionId?: string) => void;
}

export const CharacterHud: React.FC<CharacterHudProps> = ({
  state,
  selectedRace,
  selectedClass,
  selectedSubclass,
  selectedBackground,
  selectedDeity,
  derived,
  onJumpToStep
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const selectionCounts = [
    state.selectedClassOptionIds.length > 0 ? `${state.selectedClassOptionIds.length} Opt` : '',
    state.selectedSpellIds.length > 0 ? `${state.selectedSpellIds.length} Spells` : '',
    state.selectedFeatIds.length > 0 ? `${state.selectedFeatIds.length} Feats` : ''
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="sticky top-2 z-30 transition-all duration-200 print:hidden">
      <div className="rounded-md border border-stone-800/90 bg-[#0e0c0a]/95 backdrop-blur-md shadow-[0_12px_32px_rgba(0,0,0,0.55)] overflow-hidden">
        {/* Compact Monolithic Running Ledger Bar */}
        <div className="px-4 py-2.5 md:px-5 md:py-3 flex items-center justify-between gap-3 bg-[#0c0a08]">
          <div className="flex items-center gap-3 min-w-0">
            {selectedDeity ? (
              <DeitySymbolCrest deity={selectedDeity} size="xs" decorative />
            ) : (
              <div className="w-7 h-7 rounded-full bg-[#161310] border border-amber-700/40 flex items-center justify-center shrink-0">
                <DragonShield className="w-3.5 h-3.5 text-amber-300/90" />
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="font-fantasy font-medium text-stone-100 text-sm md:text-[15px] tracking-tight truncate">
                  {state.name || 'Nameless Hero'}
                </span>
                <span aria-hidden="true" className="text-stone-600 text-xs">·</span>
                <span className="text-[11px] font-mono tabular-nums text-amber-300/95 shrink-0">
                  Lv {derived.level}
                </span>
              </div>

              <div className="text-[11.5px] text-stone-400 truncate flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-sans">
                <button
                  type="button"
                  onClick={() => onJumpToStep(1)}
                  title="Jump to Step 1: Ancestry / Race"
                  className="text-amber-200/90 hover:text-amber-100 hover:underline underline-offset-4 cursor-pointer"
                >
                  {selectedRace
                    ? `${selectedRace.title}${derived.rules.raceProfile.activeSubrace ? ` (${derived.rules.raceProfile.activeSubrace.name})` : ''}`
                    : 'Choose Ancestry'}
                </button>
                <span aria-hidden="true" className="text-stone-600">/</span>
                <button
                  type="button"
                  onClick={() => onJumpToStep(2)}
                  title="Jump to Step 2: Class"
                  className="text-stone-200 hover:text-amber-200 hover:underline underline-offset-4 cursor-pointer"
                >
                  {selectedClass?.title || 'Choose Class'}
                </button>
                {selectedSubclass && (
                  <button
                    type="button"
                    onClick={() => onJumpToStep(3)}
                    title="Jump to Step 3: Archetype / Subclass"
                    className="text-stone-300 hover:text-amber-200 hover:underline underline-offset-4 cursor-pointer"
                  >
                    ({selectedSubclass.title})
                  </button>
                )}
                <span aria-hidden="true" className="text-stone-600 hidden sm:inline">/</span>
                <button
                  type="button"
                  onClick={() => onJumpToStep(4)}
                  title="Jump to Step 4: Background, Options & Spells"
                  className="text-stone-300 hover:text-amber-200 hover:underline underline-offset-4 hidden sm:inline cursor-pointer"
                >
                  {selectedBackground?.title || 'Background'}
                </button>
                {selectedDeity && (
                  <>
                    <span aria-hidden="true" className="text-stone-600 hidden md:inline">/</span>
                    <button
                      type="button"
                      onClick={() => onJumpToStep(2, 'builder-section-deity')}
                      title="Jump to Step 2: Patron Deity"
                      className="text-amber-300/85 hover:text-amber-200 hover:underline underline-offset-4 hidden md:inline font-serif italic cursor-pointer"
                    >
                      {selectedDeity.title}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Unboxed Hairline-Divided Combat Vitals */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center divide-x divide-stone-800 text-xs font-mono tabular-nums">
              <div className="px-2.5 first:pl-0 flex items-baseline gap-1" title="Maximum Hit Points">
                <span className="text-stone-100 font-semibold text-[13px]">{derived.maxHp}</span>
                <span className="text-[10px] font-sans text-rose-300/90">HP</span>
              </div>
              <div className="px-2.5 flex items-baseline gap-1" title="Armor Class">
                <span className="text-stone-100 font-semibold text-[13px]">{derived.armorClass}</span>
                <span className="text-[10px] font-sans text-amber-200/85">AC</span>
              </div>
              <div className="hidden sm:flex px-2.5 last:pr-0 items-baseline gap-1" title="Initiative Modifier">
                <span className="text-stone-100 font-semibold text-[13px]">{formatModifier(derived.initiative)}</span>
                <span className="text-[10px] font-sans text-cyan-300/90">Init</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsCollapsed(!isCollapsed)}
              aria-label={isCollapsed ? 'Expand live stats ledger' : 'Collapse live stats ledger'}
              className="p-1.5 rounded-sm border border-stone-800/80 text-stone-400 hover:text-amber-200 hover:border-stone-700 transition-colors cursor-pointer shrink-0"
              title={isCollapsed ? 'Expand Live Ledger' : 'Collapse Ledger'}
            >
              {isCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Collapsible Hairline Accession Stat Strip */}
        {!isCollapsed && (
          <div className="border-t border-stone-800/85">
            {/* 6-Column Ability Ledger */}
            <div className="grid grid-cols-6 gap-px bg-stone-800/55">
              {(['str', 'dex', 'con', 'int', 'wis', 'cha'] as AbilityKey[]).map((ability) => {
                const score = derived.finalAbilities[ability];
                const mod = derived.modifiers[ability];
                const totalBonus =
                  (derived.rules.abilityBonuses.racial[ability] || 0) +
                  (derived.rules.abilityBonuses.feats[ability] || 0);
                const isProfSave = derived.savingThrows[ability]?.proficient;
                const isPrimary =
                  selectedClass?.frontmatter?.primary_ability?.toLowerCase()?.includes(ability) ||
                  selectedClass?.frontmatter?.primary_stat?.toLowerCase()?.includes(ability);

                return (
                  <div
                    key={ability}
                    className={`px-1.5 py-2 md:py-2.5 text-center transition-colors ${
                      isPrimary
                        ? 'bg-[#191510] ring-1 ring-inset ring-amber-500/25'
                        : 'bg-[#12100e]'
                    }`}
                  >
                    <div className="text-[10px] font-mono tracking-wider text-stone-400 flex items-center justify-center gap-1">
                      <span>{ABILITY_LABELS[ability].abbr}</span>
                      {isProfSave && (
                        <span
                          className="text-amber-400 text-[8px] leading-none"
                          title="Proficient in Saving Throw"
                        >
                          ◆
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-sm md:text-[15px] font-mono font-medium tabular-nums text-stone-100 flex items-baseline justify-center gap-1">
                      <span>{score}</span>
                      {totalBonus > 0 && (
                        <span
                          className="text-[9.5px] font-mono text-amber-200/80"
                          title={`Includes +${totalBonus} from Ancestry & Feats`}
                        >
                          +{totalBonus}
                        </span>
                      )}
                    </div>
                    <div
                      className={`text-[11px] font-mono tabular-nums ${
                        mod >= 0 ? 'text-amber-300/95' : 'text-stone-400'
                      }`}
                    >
                      {formatModifier(mod)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Secondary Metrics & Sheet Jump Footer */}
            <div className="border-t border-stone-800/75 bg-[#0f0d0b] px-4 md:px-5 py-2 flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 text-[11.5px] font-sans text-stone-400">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>
                  Speed <span className="font-mono tabular-nums text-stone-200 ml-1">{derived.speed}</span>
                </span>
                <span aria-hidden="true" className="text-stone-700 hidden sm:inline">·</span>
                <span>
                  Pass. Perception{' '}
                  <span className="font-mono tabular-nums text-stone-200 ml-1">
                    {derived.passivePerception}
                  </span>
                </span>
                <span aria-hidden="true" className="text-stone-700 hidden sm:inline">·</span>
                <span>
                  Proficiency{' '}
                  <span className="font-mono tabular-nums text-amber-300 ml-1">
                    +{derived.proficiencyBonus}
                  </span>
                </span>
                {derived.spellSaveDc ? (
                  <>
                    <span aria-hidden="true" className="text-stone-700 hidden sm:inline">·</span>
                    <span>
                      Spell DC{' '}
                      <span className="font-mono tabular-nums text-violet-300 ml-1">
                        {derived.spellSaveDc}
                      </span>
                    </span>
                  </>
                ) : null}
                {selectionCounts && (
                  <>
                    <span aria-hidden="true" className="text-stone-700 hidden md:inline">·</span>
                    <span className="font-mono tabular-nums text-amber-200/85 hidden md:inline">
                      {selectionCounts}
                    </span>
                  </>
                )}
              </div>

              {state.step < 6 && (
                <button
                  type="button"
                  onClick={() => onJumpToStep(6)}
                  className="text-amber-300 hover:text-amber-100 underline underline-offset-4 decoration-amber-500/40 font-medium cursor-pointer whitespace-nowrap shrink-0"
                >
                  Preview Sheet →
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
