import React, { useState } from 'react';
import { CharacterState, AbilityKey, ABILITY_LABELS } from './types';
import { ArchiveEntry } from '../../types/archive';
import { DerivedStats, formatModifier } from './builderUtils';
import { Shield, Heart, Zap, Eye, Wind, ChevronDown, ChevronUp, BookOpen, Award } from 'lucide-react';
import { DragonShield, ArcaneSigil } from '../GothicIcons';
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

  return (
    <div className="sticky top-2 z-30 transition-all duration-200 print:hidden">
      <div className="rounded-2xl border border-amber-900/60 bg-stone-900/95 backdrop-blur-md shadow-xl overflow-hidden">
        
        {/* Main Header Bar */}
        <div className="p-3 md:px-5 md:py-3.5 flex items-center justify-between gap-3 border-b border-stone-800 bg-stone-950/80">
          <div className="flex items-center gap-3 min-w-0">
            {selectedDeity ? (
              <DeitySymbolCrest deity={selectedDeity} size="xs" decorative />
            ) : (
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0">
                <DragonShield className="w-4 h-4 text-amber-400" />
              </div>
            )}
            
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-serif font-bold text-stone-100 text-sm md:text-base truncate">
                  {state.name || 'Nameless Hero'}
                </span>
                <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-900/60 shrink-0">
                  Lvl {derived.level}
                </span>
              </div>
              
              <div className="text-xs text-stone-400 truncate flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-sans">
                <button
                  type="button"
                  onClick={() => onJumpToStep(1)}
                  title="Jump to Step 1: Ancestry / Race"
                  className="text-amber-200/90 hover:text-amber-100 hover:underline underline-offset-4 font-medium cursor-pointer"
                >
                  {selectedRace
                    ? `${selectedRace.title}${derived.rules.raceProfile.activeSubrace ? ` (${derived.rules.raceProfile.activeSubrace.name})` : ''}`
                    : 'Choose Race'}
                </button>
                <span aria-hidden="true" className="text-stone-400">·</span>
                <button
                  type="button"
                  onClick={() => onJumpToStep(2)}
                  title="Jump to Step 2: Class"
                  className="text-stone-200 hover:text-amber-200 hover:underline underline-offset-4 font-medium cursor-pointer"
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
                <span aria-hidden="true" className="text-stone-400 hidden sm:inline">·</span>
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
                    <span aria-hidden="true" className="text-stone-400 hidden md:inline">·</span>
                    <button
                      type="button"
                      onClick={() => onJumpToStep(2, 'builder-section-deity')}
                      title="Jump to Step 2: Patron Deity"
                      className="text-amber-300/90 hover:text-amber-200 hover:underline underline-offset-4 hidden md:inline cursor-pointer"
                    >
                      Faith: {selectedDeity.title}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Quick Stats Highlights */}
          <div className="flex items-center gap-2 md:gap-3 shrink-0">
            {/* HP */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rose-950/60 border border-rose-900 text-rose-300 text-xs font-mono font-bold shadow-inner" title="Maximum Hit Points">
              <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-500/20" />
              <span>{derived.maxHp} HP</span>
            </div>

            {/* AC */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-950/60 border border-emerald-900 text-emerald-300 text-xs font-mono font-bold shadow-inner" title="Armor Class">
              <Shield className="w-3.5 h-3.5 text-emerald-400 fill-emerald-500/20" />
              <span>{derived.armorClass} AC</span>
            </div>

            {/* Initiative */}
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-cyan-950/60 border border-cyan-900 text-cyan-300 text-xs font-mono font-bold shadow-inner" title="Initiative Modifier">
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              <span>{formatModifier(derived.initiative)} Init</span>
            </div>

            {/* Collapse / Expand Toggle */}
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="p-1.5 rounded-lg text-stone-400 hover:text-stone-200 hover:bg-stone-800 transition-colors cursor-pointer"
              title={isCollapsed ? 'Expand Live Stats HUD' : 'Collapse HUD'}
            >
              {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Collapsible Expanded Panel */}
        {!isCollapsed && (
          <div className="p-3 md:p-4 bg-stone-900/60 space-y-3">
            {/* Ability Scores Grid */}
            <div className="grid grid-cols-6 gap-1.5 md:gap-2">
              {(['str', 'dex', 'con', 'int', 'wis', 'cha'] as AbilityKey[]).map((ability) => {
                const score = derived.finalAbilities[ability];
                const mod = derived.modifiers[ability];
                const totalBonus =
                  (derived.rules.abilityBonuses.racial[ability] || 0) +
                  (derived.rules.abilityBonuses.feats[ability] || 0);
                const isProfSave = derived.savingThrows[ability]?.proficient;
                const isPrimary = selectedClass?.frontmatter?.primary_ability?.toLowerCase()?.includes(ability) ||
                                  selectedClass?.frontmatter?.primary_stat?.toLowerCase()?.includes(ability);

                return (
                  <div
                    key={ability}
                    className={`rounded-xl p-1.5 md:p-2 text-center border transition-all ${
                      isPrimary
                        ? 'border-amber-500/80 bg-amber-950/20 shadow-sm'
                        : 'border-stone-800 bg-stone-950/80'
                    }`}
                  >
                    <div className="text-[10px] md:text-xs font-sans font-bold uppercase tracking-wider text-stone-400 flex items-center justify-center gap-1">
                      <span>{ABILITY_LABELS[ability].abbr}</span>
                      {isProfSave && (
                        <span className="text-amber-400 text-[9px] leading-none" title="Proficient in Saving Throw">
                          ◆
                        </span>
                      )}
                    </div>
                    <div className="text-sm md:text-base font-mono font-bold tabular-nums text-stone-100 flex items-baseline justify-center gap-1">
                      <span>{score}</span>
                      {totalBonus > 0 && (
                        <span
                          className="text-[10px] font-mono text-emerald-400 font-semibold"
                          title={`Includes +${totalBonus} from Ancestry & Feats`}
                        >
                          +{totalBonus}
                        </span>
                      )}
                    </div>
                    <div className={`text-[11px] md:text-xs font-mono font-semibold tabular-nums ${
                      mod >= 0 ? 'text-amber-400' : 'text-stone-400'
                    }`}>
                      {formatModifier(mod)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tactical Secondary Row: Speed, Passive Perception, Proficiency Bonus, Spell DC */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-sans">
              <div className="p-2 rounded-xl bg-stone-950/70 border border-stone-800 flex items-center justify-between">
                <span className="text-stone-400 flex items-center gap-1">
                  <Wind className="w-3.5 h-3.5 text-stone-400" />
                  <span>Speed:</span>
                </span>
                <span className="font-mono font-semibold text-stone-200">{derived.speed}</span>
              </div>

              <div className="p-2 rounded-xl bg-stone-950/70 border border-stone-800 flex items-center justify-between">
                <span className="text-stone-400 flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5 text-teal-400" />
                  <span>Pass. Percept.:</span>
                </span>
                <span className="font-mono font-semibold text-teal-300">{derived.passivePerception}</span>
              </div>

              <div className="p-2 rounded-xl bg-stone-950/70 border border-stone-800 flex items-center justify-between">
                <span className="text-stone-400 flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-amber-400" />
                  <span>Proficiency:</span>
                </span>
                <span className="font-mono font-semibold text-amber-300">+{derived.proficiencyBonus}</span>
              </div>

              <div className="p-2 rounded-xl bg-stone-950/70 border border-stone-800 flex items-center justify-between">
                <span className="text-stone-400 flex items-center gap-1">
                  <ArcaneSigil className="w-3.5 h-3.5 text-violet-400" />
                  <span>Spell Save DC:</span>
                </span>
                <span className="font-mono font-semibold text-violet-300">
                  {derived.spellSaveDc ? derived.spellSaveDc : '—'}
                </span>
              </div>
            </div>

            {/* Quick jump to step 6 */}
            {state.step < 6 && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-stone-400">
                <div className="flex flex-wrap items-center gap-2">
                  <span>Changes update stats live.</span>
                  {(state.selectedClassOptionIds.length > 0 || state.selectedSpellIds.length > 0 || state.selectedFeatIds.length > 0) && (
                    <span className="text-amber-300/90 font-mono flex items-center gap-1.5">
                      <BookOpen className="w-3 h-3" />
                      {[
                        state.selectedClassOptionIds.length > 0 ? `${state.selectedClassOptionIds.length} Opt` : '',
                        state.selectedSpellIds.length > 0 ? `${state.selectedSpellIds.length} Spells` : '',
                        state.selectedFeatIds.length > 0 ? `${state.selectedFeatIds.length} Feats` : ''
                      ].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => onJumpToStep(6)}
                  className="text-amber-400 hover:text-amber-200 underline font-medium cursor-pointer"
                >
                  Preview Final Sheet →
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
