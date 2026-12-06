import React, { useMemo } from 'react';
import { CharacterState, AbilityKey, ABILITY_LABELS, ALL_SKILLS } from './types';
import { ArchiveEntry } from '../../types/archive';
import { DerivedStats, formatModifier, getCantripDiceCount } from './builderUtils';
import { getCampaignDisplayName } from '../../utils/archiveUtils';
import { DeitySymbolCrest } from '../DeitySymbolCrest';
import { Skull } from 'lucide-react';

export type PrintSheetEdition = 'parchment' | 'ivory' | 'crimson';

interface PrintableCharacterSheetProps {
  state: CharacterState;
  selectedRace: ArchiveEntry | null;
  selectedClass: ArchiveEntry | null;
  selectedSubclass: ArchiveEntry | null;
  selectedBackground: ArchiveEntry | null;
  selectedFeats: ArchiveEntry[];
  selectedFightingStyle: ArchiveEntry | null;
  selectedClassOptions: ArchiveEntry[];
  selectedSpells: ArchiveEntry[];
  selectedDeity?: ArchiveEntry | null;
  equippedMagicItems?: ArchiveEntry[];
  derived: DerivedStats;
  allAttacks: {
    name: string;
    type: 'melee' | 'ranged' | 'spell';
    bonus: number;
    damageDice: string;
    damageType: string;
  }[];
  portraitSrc?: string | null;
  showPortrait?: boolean;
  edition?: PrintSheetEdition;
  previewMode?: boolean;
}

const ABILITY_ORDER: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const SKILL_GROUP_ORDER: AbilityKey[] = ['str', 'dex', 'int', 'wis', 'cha'];
const ROMAN_CIRCLES = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];

interface EditionPalette {
  pageBg: string;
  cardBg: string;
  bandBg: string;
  subBandBg: string;
  ink: string;
  mutedInk: string;
  accentInk: string;
  outerBorder: string;
  innerBorder: string;
  hairline: string;
  pipFilled: string;
  ornamentStroke: string;
  shieldFill: string;
  shieldStroke: string;
}

const EDITION_PALETTES: Record<PrintSheetEdition, EditionPalette> = {
  parchment: {
    pageBg: 'bg-[#f8f3e8]',
    cardBg: 'bg-[#fdfaf3]',
    bandBg: 'bg-[#ede3ce]',
    subBandBg: 'bg-[#f4ecdc]',
    ink: 'text-[#231b13]',
    mutedInk: 'text-[#62523f]',
    accentInk: 'text-[#734f1d]',
    outerBorder: 'border-[#3a2a19]',
    innerBorder: 'border-[#8a6a3b]/70',
    hairline: 'border-[#cbbba0]',
    pipFilled: 'bg-[#2c2014]',
    ornamentStroke: '#7a592b',
    shieldFill: '#f3ead7',
    shieldStroke: '#3a2a19',
  },
  ivory: {
    pageBg: 'bg-white',
    cardBg: 'bg-white',
    bandBg: 'bg-stone-100',
    subBandBg: 'bg-stone-50',
    ink: 'text-stone-950',
    mutedInk: 'text-stone-600',
    accentInk: 'text-stone-800',
    outerBorder: 'border-stone-900',
    innerBorder: 'border-stone-500',
    hairline: 'border-stone-300',
    pipFilled: 'bg-stone-900',
    ornamentStroke: '#44403c',
    shieldFill: '#f5f5f4',
    shieldStroke: '#1c1917',
  },
  crimson: {
    pageBg: 'bg-[#f7f1ee]',
    cardBg: 'bg-[#fcf9f7]',
    bandBg: 'bg-[#eadcd8]',
    subBandBg: 'bg-[#f3e9e6]',
    ink: 'text-[#1f1415]',
    mutedInk: 'text-[#60494c]',
    accentInk: 'text-[#6f1d27]',
    outerBorder: 'border-[#38141a]',
    innerBorder: 'border-[#7c2d36]/65',
    hairline: 'border-[#d3c1be]',
    pipFilled: 'bg-[#4f161e]',
    ornamentStroke: '#7c2d36',
    shieldFill: '#f1e3e0',
    shieldStroke: '#4f161e',
  },
};

const CornerFlourish: React.FC<{ color: string; flipX?: boolean; flipY?: boolean; className?: string }> = ({
  color,
  flipX = false,
  flipY = false,
  className = '',
}) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    aria-hidden="true"
    className={`w-5 h-5 pointer-events-none ${flipX ? '-scale-x-100' : ''} ${flipY ? '-scale-y-100' : ''} ${className}`}
  >
    <path d="M1 27V6C1 3.2 3.2 1 6 1H27" stroke={color} strokeWidth="1.6" />
    <path d="M5 23V9.5C5 7 7 5 9.5 5H23" stroke={color} strokeWidth="0.75" opacity="0.75" />
    <path d="M5 5L10.5 10.5M1 12H5M12 1V5" stroke={color} strokeWidth="0.75" opacity="0.7" />
    <rect x="3.2" y="3.2" width="3.2" height="3.2" transform="rotate(45 4.8 4.8)" fill={color} />
  </svg>
);

const EngravedRule: React.FC<{ color: string; className?: string }> = ({ color, className = '' }) => (
  <svg
    viewBox="0 0 320 10"
    preserveAspectRatio="none"
    fill="none"
    aria-hidden="true"
    className={`w-full h-2 ${className}`}
  >
    <path d="M0 5H144M176 5H320" stroke={color} strokeWidth="0.9" opacity="0.65" />
    <path d="M160 1.5L165 5L160 8.5L155 5Z" fill={color} />
    <circle cx="149" cy="5" r="1.2" fill={color} opacity="0.7" />
    <circle cx="171" cy="5" r="1.2" fill={color} opacity="0.7" />
  </svg>
);

const SectionBand: React.FC<{
  title: string;
  right?: React.ReactNode;
  palette: EditionPalette;
}> = ({ title, right, palette }) => (
  <div
    className={`${palette.bandBg} border-b ${palette.outerBorder} px-2.5 py-1 flex items-center justify-between gap-2`}
  >
    <span className={`font-fantasy font-semibold text-[8px] uppercase tracking-[0.16em] ${palette.ink}`}>
      {title}
    </span>
    {right && <span className={`font-mono tabular-nums text-[7px] ${palette.accentInk}`}>{right}</span>}
  </div>
);

export const PrintableCharacterSheet: React.FC<PrintableCharacterSheetProps> = ({
  state,
  selectedRace,
  selectedClass,
  selectedSubclass,
  selectedBackground,
  selectedFeats,
  selectedFightingStyle,
  selectedClassOptions,
  selectedSpells,
  selectedDeity,
  equippedMagicItems = [],
  derived,
  allAttacks,
  portraitSrc = null,
  showPortrait = true,
  edition = 'parchment',
  previewMode = false,
}) => {
  const palette = EDITION_PALETTES[edition];
  const effectiveCurrentHp = state.currentHp === null ? derived.maxHp : state.currentHp;
  const campaignName = state.campaignId ? getCampaignDisplayName(state.campaignId) : 'Fifth Edition Codex';

  const heroInitials = useMemo(() => {
    const raw = (state.name || 'NH').trim();
    const parts = raw.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
  }, [state.name]);

  const groupedSkills = useMemo(() => {
    return SKILL_GROUP_ORDER.map(ab => ({
      ability: ab,
      abbr: ABILITY_LABELS[ab].abbr,
      skills: ALL_SKILLS.filter(s => s.ability === ab),
    }));
  }, []);

  const joatBonus = derived.rules.classProg.jackOfAllTrades
    ? Math.floor(derived.proficiencyBonus / 2)
    : 0;

  const getSkillBonus = (name: string, ability: AbilityKey) => {
    const isExp = derived.rules.effectiveExpertSkills.includes(name);
    const isProf = derived.rules.effectiveSkills.includes(name);
    return (
      derived.modifiers[ability] +
      (isExp ? derived.proficiencyBonus * 2 : isProf ? derived.proficiencyBonus : joatBonus)
    );
  };

  const passiveInvestigation = 10 + getSkillBonus('Investigation', 'int');
  const passiveInsight = 10 + getSkillBonus('Insight', 'wis');

  const spellsByLevel = useMemo(() => {
    const map = new Map<number, ArchiveEntry[]>();
    selectedSpells
      .slice()
      .sort((a, b) => (a.level || 0) - (b.level || 0) || a.title.localeCompare(b.title))
      .forEach(sp => {
        const lvl = typeof sp.level === 'number' ? sp.level : 0;
        if (!map.has(lvl)) map.set(lvl, []);
        map.get(lvl)!.push(sp);
      });
    return Array.from(map.entries()).sort(([a], [b]) => a - b);
  }, [selectedSpells]);

  const proficienciesList = useMemo(() => {
    const items: Array<{ label: string; value: string }> = [];
    if (derived.rules.effectiveArmorProficiencies.length > 0) {
      items.push({ label: 'Armor', value: derived.rules.effectiveArmorProficiencies.join(', ') });
    }
    if (derived.rules.effectiveWeapons.length > 0) {
      items.push({ label: 'Weapons', value: derived.rules.effectiveWeapons.join(', ') });
    }
    if (derived.rules.effectiveTools.length > 0) {
      items.push({ label: 'Tools', value: derived.rules.effectiveTools.join(', ') });
    }
    if (derived.rules.effectiveLanguages.length > 0) {
      items.push({ label: 'Languages', value: derived.rules.effectiveLanguages.join(', ') });
    }
    if (selectedClass?.saving_throws && selectedClass.saving_throws.length > 0) {
      items.push({
        label: 'Saves',
        value: `${selectedClass.saving_throws.join(', ')}${
          derived.rules.allSavesBonus > 0 ? ` (+${derived.rules.allSavesBonus} all)` : ''
        }`,
      });
    } else if (derived.rules.allSavesBonus > 0) {
      items.push({ label: 'Saves', value: `+${derived.rules.allSavesBonus} to all saves` });
    }
    return items;
  }, [derived.rules, selectedClass]);

  const spellSlotEntries = Object.entries(derived.spellSlots.slots).sort(
    ([a], [b]) => Number(a) - Number(b)
  );

  const blankAttackRows = Math.max(0, 5 - allAttacks.length);
  const equipmentItems = derived.rules.effectiveEquipment || [];
  const blankInventoryLines = Math.max(0, 8 - equipmentItems.length - equippedMagicItems.length);
  const attunedIds = state.attunedItemIds || [];
  const hasSpellPage = selectedSpells.length > 0;
  const totalPages = hasSpellPage ? 2 : 1;

  const wrapperClass = previewMode
    ? 'block space-y-6 font-sans text-[10px] leading-tight select-text'
    : 'hidden print:block font-sans text-[10px] leading-tight';

  const pageFrameClass = `relative ${palette.pageBg} ${palette.ink} border-[2px] ${palette.outerBorder} p-3 ${
    previewMode ? 'shadow-2xl mx-auto w-[790px] max-w-full' : ''
  }`;

  return (
    <div className={wrapperClass}>
      {/* ==================== PAGE 1: ILLUMINATED CHARACTER FOLIO ==================== */}
      <section className={pageFrameClass}>
        <CornerFlourish color={palette.ornamentStroke} className="absolute top-1 left-1" />
        <CornerFlourish color={palette.ornamentStroke} flipX className="absolute top-1 right-1" />
        <CornerFlourish color={palette.ornamentStroke} flipY className="absolute bottom-1 left-1" />
        <CornerFlourish color={palette.ornamentStroke} flipX flipY className="absolute bottom-1 right-1" />

        <div className={`border ${palette.innerBorder} p-2.5 space-y-2.5`}>
          {/* FOLIO MASTHEAD */}
          <header className="space-y-1.5">
            <div className="flex items-center justify-between text-[7px] font-mono uppercase tracking-[0.2em]">
              <span className={palette.accentInk}>{campaignName}</span>
              <span className={palette.mutedInk}>Archival Character Dossier · 5e</span>
              <span className={palette.mutedInk}>Folio I of {totalPages === 2 ? 'II' : 'I'}</span>
            </div>

            <div className={`grid grid-cols-12 gap-2 items-stretch border-y-[1.5px] ${palette.outerBorder} ${palette.cardBg} py-2 px-2.5`}>
              {/* Optional Portrait Cameo */}
              {showPortrait && (
                <div className="col-span-2 flex items-center justify-center">
                  <div
                    className={`w-full aspect-[4/5] max-h-[82px] border-[1.5px] ${palette.outerBorder} ${palette.subBandBg} overflow-hidden relative flex items-center justify-center`}
                  >
                    {portraitSrc ? (
                      <img
                        src={portraitSrc}
                        alt={state.name || 'Character Portrait'}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="text-center px-1">
                        <div className={`font-fantasy text-lg font-semibold tracking-wider leading-none ${palette.accentInk}`}>
                          {heroInitials}
                        </div>
                        <div className={`text-[5.5px] font-serif italic mt-1 ${palette.mutedInk}`}>
                          Portrait
                        </div>
                      </div>
                    )}
                    <div className={`pointer-events-none absolute inset-[2px] border ${palette.innerBorder} opacity-50`} />
                  </div>
                </div>
              )}

              {/* Identity & Calling */}
              <div className={`${showPortrait ? 'col-span-6' : 'col-span-8'} flex flex-col justify-between min-w-0 pr-1`}>
                <div className={`border-b ${palette.hairline} pb-1`}>
                  <div className={`text-[6.5px] font-mono uppercase tracking-[0.18em] ${palette.mutedInk}`}>
                    Name &amp; Epithet
                  </div>
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <h1 className={`font-fantasy font-semibold text-xl leading-tight tracking-wide truncate ${palette.ink}`}>
                      {state.name || 'Nameless Hero'}
                    </h1>
                    {state.genderOrTitle && (
                      <span className={`font-serif italic text-[11px] truncate ${palette.accentInk}`}>
                        {state.genderOrTitle}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-1 pt-1 text-[8px]">
                  <div className="truncate">
                    <span className={`block text-[6px] font-mono uppercase tracking-[0.14em] ${palette.mutedInk}`}>
                      Class &amp; Level
                    </span>
                    <span className="font-serif font-semibold text-[9.5px]">
                      Lv {derived.level} {selectedClass?.title || 'Unset'}
                      {selectedSubclass ? ` · ${selectedSubclass.title}` : ''}
                    </span>
                  </div>
                  <div className="truncate">
                    <span className={`block text-[6px] font-mono uppercase tracking-[0.14em] ${palette.mutedInk}`}>
                      Lineage &amp; Subrace
                    </span>
                    <span className="font-serif font-semibold text-[9.5px]">
                      {selectedRace?.title || 'Unset'}
                      {derived.rules.raceProfile.activeSubrace
                        ? ` (${derived.rules.raceProfile.activeSubrace.name})`
                        : ''}
                    </span>
                  </div>
                  <div className="truncate">
                    <span className={`block text-[6px] font-mono uppercase tracking-[0.14em] ${palette.mutedInk}`}>
                      Background
                    </span>
                    <span className="font-serif text-[9px]">{selectedBackground?.title || 'Unset'}</span>
                  </div>
                  <div className="truncate">
                    <span className={`block text-[6px] font-mono uppercase tracking-[0.14em] ${palette.mutedInk}`}>
                      Alignment &amp; Faith
                    </span>
                    <span className="font-serif text-[9px]">
                      {state.alignment || '—'}
                      {selectedDeity ? ` · ${selectedDeity.title}` : ''}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Masthead: Engraved AC Shield + Inspiration + Proficiency */}
              <div className={`col-span-4 border-l ${palette.hairline} pl-2.5 flex items-center justify-between gap-2`}>
                {/* Engraved Gothic Heater Shield AC */}
                <div className="relative w-[68px] h-[78px] shrink-0 flex flex-col items-center justify-center">
                  <svg
                    viewBox="0 0 68 78"
                    fill="none"
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full"
                  >
                    <path
                      d="M34 3L63 12V37C63 54.5 50.5 66.8 34 75C17.5 66.8 5 54.5 5 37V12L34 3Z"
                      fill={palette.shieldFill}
                      stroke={palette.shieldStroke}
                      strokeWidth="2.2"
                    />
                    <path
                      d="M34 7.5L58.5 15V36.8C58.5 51.6 48 62.2 34 69.5C20 62.2 9.5 51.6 9.5 36.8V15L34 7.5Z"
                      stroke={palette.ornamentStroke}
                      strokeWidth="0.85"
                      opacity="0.75"
                    />
                  </svg>
                  <span className={`relative z-10 text-[6px] font-fantasy font-semibold uppercase tracking-[0.18em] -mt-1 ${palette.accentInk}`}>
                    Armor
                  </span>
                  <span className={`relative z-10 font-mono tabular-nums font-bold text-2xl leading-none ${palette.ink}`}>
                    {derived.armorClass}
                  </span>
                  <span className={`relative z-10 text-[5.5px] font-mono uppercase mt-0.5 ${palette.mutedInk}`}>
                    {state.shieldEquipped ? '+Shield' : 'Class'}
                  </span>
                </div>

                {/* Stacked Seals */}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className={`border ${palette.outerBorder} ${palette.subBandBg} px-2 py-1 flex items-center justify-between`}>
                    <span className={`font-fantasy text-[6.5px] uppercase tracking-[0.12em] font-semibold ${palette.ink}`}>
                      Proficiency
                    </span>
                    <span className="font-mono tabular-nums font-bold text-xs">
                      +{derived.proficiencyBonus}
                    </span>
                  </div>
                  <div className={`border ${palette.outerBorder} ${palette.subBandBg} px-2 py-1 flex items-center justify-between`}>
                    <span className={`font-fantasy text-[6.5px] uppercase tracking-[0.12em] font-semibold ${palette.ink}`}>
                      Inspiration
                    </span>
                    <span className={`w-3.5 h-3.5 rotate-45 border-[1.2px] ${palette.outerBorder} ${palette.cardBg} inline-block`} />
                  </div>
                  <div className={`border ${palette.innerBorder} ${palette.cardBg} px-2 py-0.5 text-[7px] truncate ${palette.mutedInk}`}>
                    <strong className={palette.ink}>{state.customArmor}</strong>
                    {derived.spellSaveDc ? ` · DC ${derived.spellSaveDc}` : ''}
                  </div>
                </div>
              </div>
            </div>
          </header>

          {/* MAIN 3-COLUMN MONOGRAPH BODY */}
          <div className="grid grid-cols-12 gap-2.5 items-start">
            {/* ==================== COLUMN 1: ABILITIES, SAVES, SKILLS, ARMS ==================== */}
            <div className="col-span-4 space-y-2">
              <div className="flex gap-1.5 items-stretch">
                {/* 6 Engraved Ability Score Medallions */}
                <div className="w-[58px] shrink-0 flex flex-col justify-between gap-1.5">
                  {ABILITY_ORDER.map(ab => {
                    const score = derived.finalAbilities[ab];
                    const mod = derived.modifiers[ab];
                    return (
                      <div
                        key={ab}
                        className={`border-[1.25px] ${palette.outerBorder} ${palette.cardBg} flex flex-col items-center overflow-hidden`}
                      >
                        <div
                          className={`w-full ${palette.bandBg} border-b ${palette.innerBorder} text-center py-0.5 font-fantasy font-semibold text-[6.5px] uppercase tracking-[0.14em]`}
                        >
                          {ABILITY_LABELS[ab].abbr}
                        </div>
                        <div className="font-mono tabular-nums font-bold text-[15px] py-1.5 leading-none">
                          {formatModifier(mod)}
                        </div>
                        <div
                          className={`w-full border-t ${palette.hairline} ${palette.subBandBg} text-center py-0.5 font-mono tabular-nums text-[8.5px] font-semibold ${palette.mutedInk}`}
                        >
                          {score}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Saving Throws + Passive Senses + Grouped Skills */}
                <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                  <div className={`border-[1.25px] ${palette.outerBorder} ${palette.cardBg} overflow-hidden`}>
                    <SectionBand title="Saving Throws" palette={palette} />
                    <div className="p-1.5 grid grid-cols-2 gap-x-2 gap-y-1">
                      {ABILITY_ORDER.map(ab => {
                        const save = derived.savingThrows[ab];
                        return (
                          <div key={ab} className="flex items-center gap-1 text-[8px]">
                            <span
                              className={`inline-block w-2 h-2 rotate-45 border ${palette.outerBorder} shrink-0 ${
                                save.proficient ? palette.pipFilled : palette.cardBg
                              }`}
                            />
                            <span className={`font-mono tabular-nums font-bold w-4.5 text-right border-b ${palette.hairline}`}>
                              {formatModifier(save.bonus)}
                            </span>
                            <span className="font-fantasy uppercase text-[7px] font-semibold tracking-wider">
                              {ABILITY_LABELS[ab].abbr}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Passive Senses Strip */}
                  <div className={`border-[1.25px] ${palette.outerBorder} ${palette.subBandBg} grid grid-cols-3 divide-x ${palette.hairline} text-center`}>
                    <div className="py-1 px-0.5">
                      <div className="font-mono tabular-nums font-bold text-[10px] leading-none">
                        {derived.passivePerception}
                      </div>
                      <div className={`text-[5.5px] uppercase tracking-wider mt-0.5 ${palette.mutedInk}`}>
                        Percep.
                      </div>
                    </div>
                    <div className="py-1 px-0.5">
                      <div className="font-mono tabular-nums font-bold text-[10px] leading-none">
                        {passiveInvestigation}
                      </div>
                      <div className={`text-[5.5px] uppercase tracking-wider mt-0.5 ${palette.mutedInk}`}>
                        Invest.
                      </div>
                    </div>
                    <div className="py-1 px-0.5">
                      <div className="font-mono tabular-nums font-bold text-[10px] leading-none">
                        {passiveInsight}
                      </div>
                      <div className={`text-[5.5px] uppercase tracking-wider mt-0.5 ${palette.mutedInk}`}>
                        Insight
                      </div>
                    </div>
                  </div>

                  {/* Grouped Skills */}
                  <div className={`border-[1.25px] ${palette.outerBorder} ${palette.cardBg} overflow-hidden flex-1 flex flex-col`}>
                    <SectionBand title="Skills" palette={palette} />
                    <div className="p-1.5 space-y-1 flex-1">
                      {groupedSkills.map(group => (
                        <div key={group.ability} className="space-y-0.5">
                          <div
                            className={`text-[6px] font-mono uppercase tracking-[0.16em] ${palette.accentInk} border-b ${palette.hairline} text-right pr-0.5`}
                          >
                            {group.abbr}
                          </div>
                          {group.skills.map(sk => {
                            const isProf = derived.rules.effectiveSkills.includes(sk.name);
                            const isExp = derived.rules.effectiveExpertSkills.includes(sk.name);
                            const mod = getSkillBonus(sk.name, sk.ability);
                            return (
                              <div key={sk.name} className="flex items-center gap-1 text-[7.75px] leading-tight">
                                <span
                                  className={`inline-block w-2 h-2 rounded-full border ${palette.outerBorder} shrink-0 ${
                                    isExp
                                      ? `${palette.pipFilled} ring-1 ring-inset ring-white`
                                      : isProf
                                        ? palette.pipFilled
                                        : palette.cardBg
                                  }`}
                                />
                                <span className={`font-mono tabular-nums font-bold w-4 text-right border-b ${palette.hairline} shrink-0`}>
                                  {formatModifier(mod)}
                                </span>
                                <span className={`truncate font-serif text-[8.5px] ${isProf || isExp ? 'font-bold' : ''}`}>
                                  {sk.name}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                    <div className={`border-t ${palette.hairline} ${palette.subBandBg} px-1.5 py-0.5 text-[6px] ${palette.mutedInk} flex justify-between`}>
                      <span>○ Base{joatBonus > 0 ? ` (+${joatBonus})` : ''}</span>
                      <span>● Prof</span>
                      <span>◉ Expert</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Arms & Spell Attacks Ledger */}
              <div className={`border-[1.25px] ${palette.outerBorder} ${palette.cardBg} overflow-hidden`}>
                <SectionBand title="Attacks &amp; Arms" palette={palette} />
                <div className={`grid grid-cols-12 ${palette.subBandBg} border-b ${palette.hairline} text-[6.5px] font-mono uppercase tracking-wider ${palette.mutedInk}`}>
                  <div className={`col-span-5 px-1.5 py-0.5 border-r ${palette.hairline}`}>Weapon / Atk</div>
                  <div className={`col-span-2 px-1 py-0.5 border-r ${palette.hairline} text-center`}>Hit</div>
                  <div className="col-span-5 px-1.5 py-0.5">Damage / Type</div>
                </div>
                <div className={`divide-y ${palette.hairline}`}>
                  {allAttacks.map((atk, idx) => (
                    <div key={`${atk.name}_${idx}`} className="grid grid-cols-12 text-[7.75px] items-center">
                      <div className={`col-span-5 px-1.5 py-1 border-r ${palette.hairline} font-serif font-semibold truncate`}>
                        {atk.name}
                      </div>
                      <div className={`col-span-2 px-1 py-1 border-r ${palette.hairline} text-center font-mono tabular-nums font-bold`}>
                        {formatModifier(atk.bonus)}
                      </div>
                      <div className="col-span-5 px-1.5 py-1 font-mono tabular-nums text-[7px] truncate">
                        {atk.damageDice} {atk.damageType}
                      </div>
                    </div>
                  ))}
                  {Array.from({ length: blankAttackRows }).map((_, i) => (
                    <div key={`blank_atk_${i}`} className="grid grid-cols-12 h-[18px]">
                      <div className={`col-span-5 border-r ${palette.hairline}`} />
                      <div className={`col-span-2 border-r ${palette.hairline}`} />
                      <div className="col-span-5" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Coinage Vault */}
              <div className={`border-[1.25px] ${palette.outerBorder} ${palette.cardBg} overflow-hidden`}>
                <SectionBand title="Coinage &amp; Treasury" palette={palette} />
                <div className={`grid grid-cols-5 ${palette.subBandBg} border-b ${palette.hairline} text-[6.5px] font-mono uppercase text-center ${palette.accentInk}`}>
                  {['PP', 'GP', 'EP', 'SP', 'CP'].map((coin, i) => (
                    <div key={coin} className={`py-0.5 ${i < 4 ? `border-r ${palette.hairline}` : ''}`}>
                      {coin}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-5 h-6">
                  {[0, 1, 2, 3, 4].map(i => (
                    <div key={i} className={i < 4 ? `border-r ${palette.hairline}` : ''} />
                  ))}
                </div>
              </div>
            </div>

            {/* ==================== COLUMN 2: VITALS, SLOTS, RELICS, FAITH ==================== */}
            <div className="col-span-4 space-y-2">
              {/* Vitals & Mobility */}
              <div className={`border-[1.25px] ${palette.outerBorder} ${palette.cardBg} overflow-hidden`}>
                <SectionBand title="Combat Vitals" palette={palette} />
                <div className="p-2 space-y-2">
                  <div className={`grid grid-cols-3 divide-x ${palette.hairline} border ${palette.innerBorder} ${palette.subBandBg} text-center`}>
                    <div className="py-1 px-1">
                      <div className={`text-[6px] font-mono uppercase ${palette.mutedInk}`}>Initiative</div>
                      <div className="font-mono tabular-nums font-bold text-sm leading-tight">
                        {formatModifier(derived.initiative)}
                      </div>
                    </div>
                    <div className="py-1 px-1">
                      <div className={`text-[6px] font-mono uppercase ${palette.mutedInk}`}>Speed</div>
                      <div className="font-mono tabular-nums font-bold text-sm leading-tight">
                        {derived.speed}
                      </div>
                    </div>
                    <div className="py-1 px-1">
                      <div className={`text-[6px] font-mono uppercase ${palette.mutedInk}`}>Vision</div>
                      <div className="font-mono tabular-nums font-bold text-[10px] leading-tight mt-0.5">
                        {derived.rules.raceProfile.darkvision
                          ? `DV ${derived.rules.raceProfile.darkvision}ft`
                          : 'Normal'}
                      </div>
                    </div>
                  </div>

                  <div className={`border-[1.25px] ${palette.outerBorder} ${palette.subBandBg} p-2 text-center space-y-1`}>
                    <div className={`flex items-center justify-between text-[7px] font-mono border-b ${palette.hairline} pb-1`}>
                      <span className={palette.mutedInk}>
                        MAX <strong className={`${palette.ink} text-[9px] ml-0.5`}>{derived.maxHp}</strong>
                      </span>
                      <span className={palette.mutedInk}>
                        TEMP <strong className={`${palette.ink} text-[9px] ml-0.5`}>{state.tempHp > 0 ? state.tempHp : '—'}</strong>
                      </span>
                    </div>
                    <div className="pt-0.5">
                      <div className={`text-[6.5px] font-fantasy uppercase tracking-[0.18em] ${palette.accentInk}`}>
                        Current Hit Points
                      </div>
                      <div className="font-mono tabular-nums font-bold text-2xl leading-none mt-0.5">
                        {effectiveCurrentHp}
                      </div>
                    </div>
                  </div>

                  {/* Death Saves & Hit Dice */}
                  <div className={`flex items-center justify-between border-t ${palette.hairline} pt-1.5`}>
                    <div className="text-center">
                      <div className={`text-[6px] font-mono uppercase mb-0.5 ${palette.mutedInk}`}>Success</div>
                      <div className="flex gap-1">
                        {[0, 1, 2].map(n => (
                          <span key={n} className={`w-2.5 h-2.5 rounded-full border ${palette.outerBorder} inline-block`} />
                        ))}
                      </div>
                    </div>
                    <Skull className={`w-4 h-4 ${palette.accentInk}`} />
                    <div className="text-center">
                      <div className={`text-[6px] font-mono uppercase mb-0.5 ${palette.mutedInk}`}>Failure</div>
                      <div className="flex gap-1">
                        {[0, 1, 2].map(n => (
                          <span key={n} className={`w-2.5 h-2.5 rounded-full border ${palette.outerBorder} inline-block`} />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className={`flex items-center justify-between border-t ${palette.hairline} pt-1.5 text-[7.5px]`}>
                    <div>
                      <span className={`font-mono uppercase text-[6px] block ${palette.mutedInk}`}>Hit Dice</span>
                      <span className="font-mono tabular-nums font-bold text-[10px]">{derived.hitDiceTotal}</span>
                    </div>
                    <div className="text-right">
                      <span className={`font-mono uppercase text-[6px] block mb-0.5 ${palette.mutedInk}`}>Exhaustion</span>
                      <div className="flex gap-1 justify-end">
                        {[1, 2, 3, 4, 5, 6].map(n => (
                          <span
                            key={n}
                            className={`w-2.5 h-2.5 border ${palette.outerBorder} inline-flex items-center justify-center font-mono text-[5.5px] ${palette.mutedInk}`}
                          >
                            {n}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Spell Slots & Class Resources */}
              <div className={`border-[1.25px] ${palette.outerBorder} ${palette.cardBg} overflow-hidden`}>
                <SectionBand
                  title={spellSlotEntries.length > 0 ? 'Spell Circles & Reserves' : 'Class Reserves'}
                  palette={palette}
                />
                <div className="p-2 space-y-1">
                  {spellSlotEntries.length > 0 ? (
                    <>
                      {derived.spellSaveDc && (
                        <div className={`grid grid-cols-3 text-center text-[7px] font-mono border ${palette.hairline} ${palette.subBandBg} py-1 mb-1.5`}>
                          <div>
                            <span className={`block text-[5.5px] uppercase ${palette.mutedInk}`}>Ability</span>
                            <strong>{ABILITY_LABELS[derived.spellcastingAbility || 'cha'].abbr}</strong>
                          </div>
                          <div className={`border-x ${palette.hairline}`}>
                            <span className={`block text-[5.5px] uppercase ${palette.mutedInk}`}>Save DC</span>
                            <strong>{derived.spellSaveDc}</strong>
                          </div>
                          <div>
                            <span className={`block text-[5.5px] uppercase ${palette.mutedInk}`}>Attack</span>
                            <strong>{formatModifier(derived.spellAttackBonus || 0)}</strong>
                          </div>
                        </div>
                      )}
                      {spellSlotEntries.map(([lvlStr, maxSlots]) => {
                        const slotLvl = Number(lvlStr);
                        const used = Math.min(maxSlots, state.usedSpellSlots[slotLvl] || 0);
                        return (
                          <div
                            key={lvlStr}
                            className={`flex items-center justify-between text-[8px] border-b ${palette.hairline} pb-0.5`}
                          >
                            <span className="font-serif font-semibold">
                              {derived.spellSlots.casterType === 'pact'
                                ? `Pact Circle ${ROMAN_CIRCLES[slotLvl] || lvlStr}`
                                : `Circle ${ROMAN_CIRCLES[slotLvl] || lvlStr}`}
                            </span>
                            <div className="flex gap-1">
                              {Array.from({ length: maxSlots }).map((_, idx) => (
                                <span
                                  key={idx}
                                  className={`w-2.5 h-2.5 rotate-45 border ${palette.outerBorder} inline-block ${
                                    idx < used ? palette.pipFilled : palette.cardBg
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                        );
                      })}
                      {derived.rules.classProg.resources.map(res => (
                        <div
                          key={res.label}
                          className={`flex items-center justify-between text-[8px] border-b ${palette.hairline} pb-0.5`}
                        >
                          <span className="font-serif font-semibold">{res.label}</span>
                          <span className="font-mono tabular-nums font-bold">{res.value}</span>
                        </div>
                      ))}
                    </>
                  ) : derived.rules.classProg.resources.length > 0 ? (
                    derived.rules.classProg.resources.map(res => (
                      <div
                        key={res.label}
                        className={`flex items-center justify-between border-b ${palette.hairline} py-0.5 text-[8.5px]`}
                      >
                        <span className="font-serif font-semibold">{res.label}</span>
                        <span className="font-mono tabular-nums font-bold">{res.value}</span>
                      </div>
                    ))
                  ) : (
                    Array.from({ length: 4 }).map((_, i) => (
                      <div key={`res_${i}`} className={`flex items-center justify-between border-b ${palette.hairline} h-4`}>
                        <span className={`text-[7px] font-serif italic ${palette.mutedInk}`}>Reserve</span>
                        <div className="flex gap-1">
                          {[1, 2, 3, 4].map(c => (
                            <span key={c} className={`w-2.5 h-2.5 rounded-full border ${palette.outerBorder} inline-block`} />
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Relics, Attunement & Pack */}
              <div className={`border-[1.25px] ${palette.outerBorder} ${palette.cardBg} overflow-hidden`}>
                <SectionBand
                  title="Pack &amp; Relics"
                  right={
                    <span className="inline-flex items-center gap-1">
                      <span>Attuned</span>
                      {[0, 1, 2].map(slotIdx => (
                        <span
                          key={slotIdx}
                          className={`w-1.5 h-1.5 rotate-45 border ${palette.outerBorder} inline-block ${
                            slotIdx < attunedIds.length ? palette.pipFilled : palette.cardBg
                          }`}
                        />
                      ))}
                    </span>
                  }
                  palette={palette}
                />
                <div className={`divide-y ${palette.hairline} px-2 py-0.5`}>
                  {equippedMagicItems.map(relic => {
                    const isAttuned = attunedIds.includes(relic.id);
                    return (
                      <div key={relic.id} className="py-1 text-[8px] flex items-center justify-between gap-1 font-serif font-semibold">
                        <span className="truncate">
                          <span className={palette.accentInk}>✦</span> {relic.title}
                        </span>
                        {isAttuned && (
                          <span className={`font-mono text-[6px] uppercase shrink-0 ${palette.accentInk}`}>
                            Attuned
                          </span>
                        )}
                      </div>
                    );
                  })}
                  {equipmentItems.map((item, idx) => (
                    <div key={`${item}_${idx}`} className="py-0.5 text-[8px] font-serif truncate">
                      · {item}
                    </div>
                  ))}
                  {Array.from({ length: blankInventoryLines }).map((_, idx) => (
                    <div key={`inv_blank_${idx}`} className="h-[16px]" />
                  ))}
                </div>
              </div>

              {/* Proficiencies, Languages & Patron Deity */}
              <div className={`border-[1.25px] ${palette.outerBorder} ${palette.cardBg} overflow-hidden`}>
                <SectionBand title="Proficiencies &amp; Devotion" palette={palette} />
                <div className="p-2 space-y-1 text-[7.75px] leading-snug">
                  {proficienciesList.length > 0 ? (
                    proficienciesList.map(item => (
                      <div key={item.label}>
                        <strong className={`font-fantasy text-[6.5px] uppercase tracking-wider ${palette.accentInk}`}>
                          {item.label}:{' '}
                        </strong>
                        <span className="font-serif text-[8.25px]">{item.value}</span>
                      </div>
                    ))
                  ) : (
                    <div className={`font-serif italic ${palette.mutedInk}`}>
                      Saves: {(selectedClass?.saving_throws || []).join(', ') || 'See Class'}
                    </div>
                  )}

                  {selectedDeity && (
                    <div className={`mt-1.5 pt-1.5 border-t ${palette.hairline} flex items-center gap-2`}>
                      <DeitySymbolCrest deity={selectedDeity} size="xs" decorative />
                      <div className="min-w-0 leading-snug">
                        <div className="font-fantasy font-semibold text-[8px] truncate">
                          {selectedDeity.title}
                        </div>
                        <div className={`text-[7px] font-serif italic ${palette.mutedInk} truncate`}>
                          {selectedDeity.alignment || 'Unaligned'}
                          {selectedDeity.domains && selectedDeity.domains.length > 0
                            ? ` · ${selectedDeity.domains.join(', ')}`
                            : ''}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ==================== COLUMN 3: CHRONICLE NOTES & FEATURES ==================== */}
            <div className="col-span-4 space-y-2">
              <div className={`border-[1.25px] ${palette.outerBorder} ${palette.cardBg} overflow-hidden`}>
                <SectionBand title="Personality, Vows &amp; Notes" palette={palette} />
                <div className="p-2 text-[8.5px] font-serif leading-snug min-h-[105px] whitespace-pre-wrap">
                  {state.notes ? (
                    state.notes
                  ) : (
                    <div className={`divide-y ${palette.hairline}`}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="h-[18px]" />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className={`border-[1.25px] ${palette.outerBorder} ${palette.cardBg} overflow-hidden`}>
                <SectionBand title="Lineage, Features &amp; Feats" palette={palette} />
                <div className="p-2 space-y-1.5 text-[7.75px] leading-snug">
                  {selectedRace && (
                    <div className={`border-b ${palette.hairline} pb-1 space-y-0.5`}>
                      <div className={`font-fantasy font-semibold uppercase text-[7px] tracking-wider ${palette.accentInk}`}>
                        {selectedRace.title}
                        {derived.rules.raceProfile.activeSubrace
                          ? ` · ${derived.rules.raceProfile.activeSubrace.name}`
                          : ''}
                        {derived.rules.raceProfile.creatureType &&
                        derived.rules.raceProfile.creatureType !== 'Humanoid'
                          ? ` (${derived.rules.raceProfile.creatureType})`
                          : ''}
                      </div>
                      {derived.rules.raceProfile.resistances.length > 0 && (
                        <div className="text-[7.25px] font-serif">
                          <strong>Resistances:</strong> {derived.rules.raceProfile.resistances.join(', ')}
                        </div>
                      )}
                      {derived.rules.raceProfile.traits.length > 0 ? (
                        <div className="space-y-0.5 font-serif text-[8px]">
                          {derived.rules.raceProfile.traits.map(tr => (
                            <div key={`${tr.source}_${tr.name}`}>
                              <strong>{tr.name}.</strong> {tr.summary}
                            </div>
                          ))}
                        </div>
                      ) : selectedRace.traits && selectedRace.traits.length > 0 ? (
                        <div className="font-serif text-[8px]">{selectedRace.traits.join(' · ')}</div>
                      ) : selectedRace.summary ? (
                        <div className="font-serif text-[8px]">{selectedRace.summary}</div>
                      ) : null}
                      {derived.rules.innateSpells.length > 0 && (
                        <div className="text-[7.25px] font-serif italic">
                          Innate: {derived.rules.innateSpells.map(s => s.name).join(', ')}
                        </div>
                      )}
                    </div>
                  )}

                  {selectedClass && (
                    <div className={`border-b ${palette.hairline} pb-1`}>
                      <div className={`font-fantasy font-semibold uppercase text-[7px] tracking-wider ${palette.accentInk}`}>
                        {selectedClass.title} · Hit Die {selectedClass.hit_die || 'd8'}
                      </div>
                      {selectedClass.summary && <div className="font-serif text-[8px]">{selectedClass.summary}</div>}
                    </div>
                  )}

                  {selectedSubclass && (
                    <div className={`border-b ${palette.hairline} pb-1`}>
                      <div className={`font-fantasy font-semibold uppercase text-[7px] tracking-wider ${palette.accentInk}`}>
                        Archetype · {selectedSubclass.title}
                      </div>
                      {selectedSubclass.summary && (
                        <div className="font-serif text-[8px]">{selectedSubclass.summary}</div>
                      )}
                    </div>
                  )}

                  {selectedBackground && (
                    <div className={`border-b ${palette.hairline} pb-1`}>
                      <div className={`font-fantasy font-semibold uppercase text-[7px] tracking-wider ${palette.accentInk}`}>
                        Background · {selectedBackground.title}
                      </div>
                      {selectedBackground.summary && (
                        <div className="font-serif text-[8px]">{selectedBackground.summary}</div>
                      )}
                    </div>
                  )}

                  {selectedFightingStyle && (
                    <div className={`border-b ${palette.hairline} pb-1`}>
                      <div className={`font-fantasy font-semibold uppercase text-[7px] tracking-wider ${palette.accentInk}`}>
                        Style · {selectedFightingStyle.title}
                      </div>
                      {selectedFightingStyle.summary && (
                        <div className="font-serif text-[8px]">{selectedFightingStyle.summary}</div>
                      )}
                    </div>
                  )}

                  {selectedClassOptions.length > 0 && (
                    <div className={`border-b ${palette.hairline} pb-1 space-y-0.5`}>
                      <div className={`font-fantasy font-semibold uppercase text-[7px] tracking-wider ${palette.accentInk}`}>
                        Class Options &amp; Powers
                      </div>
                      {selectedClassOptions.map(opt => (
                        <div key={opt.id} className="font-serif text-[8px]">
                          <strong>{opt.title}</strong>
                          {opt.min_level ? ` (Lv ${opt.min_level})` : ''}
                          {opt.summary ? `. ${opt.summary}` : ''}
                        </div>
                      ))}
                    </div>
                  )}

                  {selectedFeats.length > 0 && (
                    <div className={`border-b ${palette.hairline} pb-1 space-y-0.5`}>
                      <div className={`font-fantasy font-semibold uppercase text-[7px] tracking-wider ${palette.accentInk}`}>
                        Feats
                      </div>
                      {selectedFeats.map(feat => (
                        <div key={feat.id} className="font-serif text-[8px]">
                          <strong>{feat.title}.</strong> {feat.summary || ''}
                        </div>
                      ))}
                    </div>
                  )}

                  {selectedSpells.length > 0 && (
                    <div className="pt-0.5">
                      <div className={`font-fantasy font-semibold uppercase text-[7px] tracking-wider ${palette.accentInk}`}>
                        Grimoire Index ({selectedSpells.length} — Full Text on Folio II)
                      </div>
                      <div className={`text-[7.5px] font-serif italic ${palette.mutedInk}`}>
                        {selectedSpells.map(s => s.title).join(' · ')}
                      </div>
                    </div>
                  )}

                  {/* Ruled field notes */}
                  <div className={`divide-y ${palette.hairline} pt-1`}>
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <div key={`trait_line_${idx}`} className="h-[16px]" />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <EngravedRule color={palette.ornamentStroke} />
          <footer className={`flex items-center justify-between text-[6.5px] font-serif italic ${palette.mutedInk}`}>
            <span>Campaign Archive — {campaignName}</span>
            <span>
              {state.name || 'Nameless Hero'} · Level {derived.level} {selectedClass?.title || 'Adventurer'}
            </span>
          </footer>
        </div>
      </section>

      {/* ==================== PAGE 2: ILLUMINATED SPELLBOOK GRIMOIRE ==================== */}
      {hasSpellPage && (
        <section className={`${pageFrameClass} break-before-page`}>
          <CornerFlourish color={palette.ornamentStroke} className="absolute top-1 left-1" />
          <CornerFlourish color={palette.ornamentStroke} flipX className="absolute top-1 right-1" />
          <CornerFlourish color={palette.ornamentStroke} flipY className="absolute bottom-1 left-1" />
          <CornerFlourish color={palette.ornamentStroke} flipX flipY className="absolute bottom-1 right-1" />

          <div className={`border ${palette.innerBorder} p-2.5 space-y-2.5`}>
            <header className="space-y-1.5">
              <div className="flex items-center justify-between text-[7px] font-mono uppercase tracking-[0.2em]">
                <span className={palette.accentInk}>{campaignName}</span>
                <span className={palette.mutedInk}>Personal Spellcasting Grimoire</span>
                <span className={palette.mutedInk}>Folio II of II</span>
              </div>

              <div className={`border-y-[1.5px] ${palette.outerBorder} ${palette.bandBg} px-3 py-2 flex items-center justify-between gap-4`}>
                <div>
                  <div className={`text-[6.5px] font-mono uppercase tracking-[0.18em] ${palette.accentInk}`}>
                    Inscribed Spells ({selectedSpells.length})
                  </div>
                  <div className="font-fantasy font-semibold text-base tracking-wide">
                    {state.name || 'Nameless Hero'} — Level {derived.level} {selectedClass?.title || 'Caster'}
                  </div>
                </div>

                <div className={`flex items-center divide-x ${palette.hairline} border ${palette.innerBorder} ${palette.cardBg} text-center font-mono`}>
                  {derived.spellSaveDc && (
                    <>
                      <div className="px-2.5 py-1">
                        <span className={`text-[5.5px] uppercase block ${palette.mutedInk}`}>Ability</span>
                        <strong className="text-xs">
                          {ABILITY_LABELS[derived.spellcastingAbility || 'cha'].abbr}
                        </strong>
                      </div>
                      <div className="px-2.5 py-1">
                        <span className={`text-[5.5px] uppercase block ${palette.mutedInk}`}>Save DC</span>
                        <strong className="text-xs">{derived.spellSaveDc}</strong>
                      </div>
                      <div className="px-2.5 py-1">
                        <span className={`text-[5.5px] uppercase block ${palette.mutedInk}`}>Spell Atk</span>
                        <strong className="text-xs">{formatModifier(derived.spellAttackBonus || 0)}</strong>
                      </div>
                    </>
                  )}
                  <div className="px-2.5 py-1">
                    <span className={`text-[5.5px] uppercase block ${palette.mutedInk}`}>Cantrips</span>
                    <strong className="text-xs">×{getCantripDiceCount(derived.level)}</strong>
                  </div>
                </div>
              </div>
            </header>

            <div className="space-y-2">
              {spellsByLevel.map(([lvl, list]) => (
                <div
                  key={lvl}
                  className={`border-[1.25px] ${palette.outerBorder} ${palette.cardBg} overflow-hidden break-inside-avoid`}
                >
                  <SectionBand
                    title={
                      lvl === 0
                        ? '0 · Cantrips (At Will)'
                        : `${ROMAN_CIRCLES[lvl] || lvl} · Level ${lvl} Spells`
                    }
                    right={
                      derived.spellSlots.slots[lvl] ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span>Slots</span>
                          {Array.from({ length: derived.spellSlots.slots[lvl] }).map((_, idx) => (
                            <span
                              key={idx}
                              className={`w-2.5 h-2.5 rotate-45 border ${palette.outerBorder} ${palette.cardBg} inline-block`}
                            />
                          ))}
                        </span>
                      ) : (
                        `${list.length} known`
                      )
                    }
                    palette={palette}
                  />
                  <div className={`grid grid-cols-2 divide-x ${palette.hairline}`}>
                    {list.map(sp => (
                      <div key={sp.id} className={`p-2 border-b ${palette.hairline} space-y-0.5 text-[7.75px]`}>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-fantasy font-semibold text-[8.75px] truncate">
                            {sp.title}
                          </span>
                          <span className={`text-[6.25px] font-mono uppercase shrink-0 ${palette.accentInk}`}>
                            {sp.school || 'Spell'}
                            {sp.concentration ? ' · C' : ''}
                            {sp.ritual ? ' · R' : ''}
                          </span>
                        </div>
                        {(sp.casting_time || sp.range || sp.duration || sp.components) && (
                          <div className={`text-[6.75px] font-mono ${palette.mutedInk}`}>
                            {[sp.casting_time, sp.range, sp.components, sp.duration]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                        {sp.summary && (
                          <div className="font-serif text-[8px] leading-snug">{sp.summary}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <EngravedRule color={palette.ornamentStroke} />
            <footer className={`flex items-center justify-between text-[6.5px] font-serif italic ${palette.mutedInk}`}>
              <span>C = Concentration · R = Ritual</span>
              <span>Campaign Archive · Personal Grimoire</span>
            </footer>
          </div>
        </section>
      )}
    </div>
  );
};
