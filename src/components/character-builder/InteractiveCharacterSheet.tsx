import React, { useState, useMemo, useRef } from 'react';
import { CharacterState, AbilityKey, ABILITY_LABELS, ALL_SKILLS, CustomAttack } from './types';
import { ArchiveEntry } from '../../types/archive';
import { archiveDb, getCampaignDisplayName, getRarityColor, getSubclassTerminology } from '../../utils/archiveUtils';
import { DerivedStats, formatModifier, generateDefaultAttacks, getCantripDiceCount, parseHitDieMax } from './builderUtils';
import { useOptionalDice } from '../DiceRoller';
import {
  Shield,
  Heart,
  Zap,
  Eye,
  Copy,
  Share2,
  Download,
  RotateCcw,
  Plus,
  Minus,
  Trash2,
  BookOpen,
  Sword,
  Crosshair,
  Printer,
  FileText,
  Upload,
  Moon,
  Sun,
  Search,
  MoreHorizontal,
  Backpack,
  BookmarkPlus,
  ShieldAlert,
  X
} from 'lucide-react';
import { D20GothicIcon, CrossedSwords, DragonShield, ArcaneSigil, SpellTome } from '../GothicIcons';
import { DeitySymbolCrest } from '../DeitySymbolCrest';
import { PrintableCharacterSheet } from './PrintableCharacterSheet';

interface InteractiveCharacterSheetProps {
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
  derived: DerivedStats;
  onSetName: (name: string) => void;
  onSetGenderOrTitle: (title: string) => void;
  onSetAlignment: (align: string) => void;
  onSetLevel: (level: number) => void;
  onSetSpellcastingAbility: (ability: AbilityKey | null) => void;
  onToggleSkill: (skill: string) => void;
  onToggleSkillExpertise: (skill: string) => void;
  onSetArmor: (armor: string) => void;
  onToggleShield: () => void;
  onSetHpBonus: (bonus: number) => void;
  onSetCurrentHp: (hp: number | null) => void;
  onSetTempHp: (hp: number) => void;
  onToggleSpellSlot: (level: number, slotIndex: number) => void;
  onSetResourceUsed: (label: string, used: number) => void;
  onShortRest: (isPactCaster: boolean, shortRestResourceLabels?: string[]) => void;
  onSpendHitDie: (nextHp: number | null) => void;
  onLongRest: () => void;
  onAddEquipment: (item: string) => void;
  onRemoveEquipment: (index: number) => void;
  onToggleMagicItem: (itemId: string) => void;
  onToggleAttunement: (itemId: string) => void;
  onRemoveClassOption: (id: string) => void;
  onRemoveSpell: (id: string) => void;
  onRemoveFeat: (id: string) => void;
  onClearFightingStyle: () => void;
  onSetNotes: (notes: string) => void;
  onAddAttack: (attack: CustomAttack) => void;
  onRemoveAttack: (id: string) => void;
  onImportState: (raw: Partial<CharacterState>) => void;
  onSaveToRoster: () => void;
  onInspectEntry: (entry: ArchiveEntry) => void;
  onReset: () => void;
}

export const InteractiveCharacterSheet: React.FC<InteractiveCharacterSheetProps> = ({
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
  derived,
  onSetName,
  onSetGenderOrTitle,
  onSetAlignment,
  onSetLevel,
  onSetSpellcastingAbility,
  onToggleSkill,
  onToggleSkillExpertise,
  onSetArmor,
  onToggleShield,
  onSetHpBonus,
  onSetCurrentHp,
  onSetTempHp,
  onToggleSpellSlot,
  onSetResourceUsed,
  onShortRest,
  onSpendHitDie,
  onLongRest,
  onAddEquipment,
  onRemoveEquipment,
  onToggleMagicItem,
  onToggleAttunement,
  onRemoveClassOption,
  onRemoveSpell,
  onRemoveFeat,
  onClearFightingStyle,
  onSetNotes,
  onAddAttack,
  onRemoveAttack,
  onImportState,
  onSaveToRoster,
  onInspectEntry,
  onReset
}) => {
  const dice = useOptionalDice();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [restFeedback, setRestFeedback] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showJsonMenu, setShowJsonMenu] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  // Live table combat trackers: exact HP delta, active concentration, death saves
  const [exactHpAmount, setExactHpAmount] = useState('');
  const [concentratingSpell, setConcentratingSpell] = useState<string | null>(null);
  const [concCheckPrompt, setConcCheckPrompt] = useState<{
    spellName: string;
    damage: number;
    dc: number;
    droppedToZero: boolean;
  } | null>(null);
  const [deathSaves, setDeathSaves] = useState<{ successes: number; failures: number }>({
    successes: 0,
    failures: 0
  });

  // New attack form
  const [showAddAttack, setShowAddAttack] = useState(false);
  const [newAttackName, setNewAttackName] = useState('');
  const [newAttackBonus, setNewAttackBonus] = useState(4);
  const [newAttackDice, setNewAttackDice] = useState('1d8+2');
  const [newAttackType, setNewAttackType] = useState('slashing');

  // Equipment & Armory Magic Items picker
  const [newGearItem, setNewGearItem] = useState('');
  const [armorySearch, setArmorySearch] = useState('');
  const [showArmoryPicker, setShowArmoryPicker] = useState(false);

  const allArmoryItems = useMemo(() => {
    return archiveDb.entries
      .filter(e => e.category === 'items' && !e.id.endsWith('/index'))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, []);

  const equippedMagicItems = useMemo(() => {
    const ids = state.equippedMagicItemIds || [];
    return ids
      .map(id => allArmoryItems.find(item => item.id === id))
      .filter((item): item is ArchiveEntry => Boolean(item));
  }, [allArmoryItems, state.equippedMagicItemIds]);

  const filteredArmoryPicker = useMemo(() => {
    const q = armorySearch.toLowerCase().trim();
    const list = q
      ? allArmoryItems.filter(
          i =>
            i.title.toLowerCase().includes(q) ||
            (i.rarity || '').toLowerCase().includes(q) ||
            (i.subcategory || '').toLowerCase().includes(q)
        )
      : allArmoryItems;
    return list.slice(0, 24);
  }, [allArmoryItems, armorySearch]);

  const spellMod = derived.spellcastingAbility ? derived.modifiers[derived.spellcastingAbility] : undefined;

  const isMartialArtist = selectedFeats.some(f => f.title.toLowerCase() === 'martial artist');
  const joatBonus = derived.rules.classProg.jackOfAllTrades ? Math.floor(derived.proficiencyBonus / 2) : 0;

  const defaultAttacks = useMemo(() => {
    return generateDefaultAttacks(
      selectedClass,
      derived.modifiers,
      derived.proficiencyBonus,
      derived.level,
      spellMod,
      derived.rules.styleEffects,
      isMartialArtist,
      derived.rules.raceProfile.naturalWeapons
    );
  }, [selectedClass, derived.modifiers, derived.proficiencyBonus, derived.level, spellMod, derived.rules.styleEffects, isMartialArtist, derived.rules.raceProfile.naturalWeapons]);

  const allAttacks = useMemo(() => {
    const list = [...defaultAttacks];
    state.customAttacks.forEach(a => {
      list.push({
        name: a.name,
        type: a.type === 'ranged' ? 'ranged' : a.type === 'spell' ? 'spell' : 'melee',
        bonus: a.bonus,
        damageDice: a.damageDice,
        damageType: a.damageType
      });
    });
    return list;
  }, [defaultAttacks, state.customAttacks]);

  const effectiveCurrentHp = state.currentHp === null ? derived.maxHp : state.currentHp;

  const adjustCurrentHp = (delta: number) => {
    if (delta === 0) return;

    if (delta < 0) {
      let remainingDamage = Math.abs(delta);
      let nextTemp = Math.max(0, state.tempHp || 0);
      let nextHp = effectiveCurrentHp;

      if (nextTemp > 0) {
        const absorbed = Math.min(nextTemp, remainingDamage);
        nextTemp -= absorbed;
        remainingDamage -= absorbed;
        onSetTempHp(nextTemp);
      }
      if (remainingDamage > 0) {
        nextHp = Math.max(0, nextHp - remainingDamage);
      }

      onSetCurrentHp(nextHp === derived.maxHp ? null : nextHp);

      if (concentratingSpell) {
        const totalDamage = Math.abs(delta);
        const dc = Math.max(10, Math.floor(totalDamage / 2));
        setConcCheckPrompt({
          spellName: concentratingSpell,
          damage: totalDamage,
          dc,
          droppedToZero: nextHp <= 0
        });
      }
      return;
    }

    const next = Math.min(derived.maxHp, effectiveCurrentHp + delta);
    onSetCurrentHp(next >= derived.maxHp ? null : next);
    if (next > 0 && (deathSaves.successes > 0 || deathSaves.failures > 0)) {
      setDeathSaves({ successes: 0, failures: 0 });
    }
  };

  const applyExactHpDelta = (sign: 1 | -1) => {
    const parsed = parseInt(exactHpAmount, 10);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    adjustCurrentHp(sign * parsed);
    setExactHpAmount('');
  };

  const toggleConcentrationSpell = (spellTitle: string) => {
    if (concentratingSpell === spellTitle) {
      setConcentratingSpell(null);
      setConcCheckPrompt(null);
    } else {
      setConcentratingSpell(spellTitle);
      setConcCheckPrompt(null);
    }
  };

  const rollDeathSave = () => {
    const res = dice?.roll('1d20', 'Death Saving Throw');
    const total = res ? res.total : Math.floor(Math.random() * 20) + 1;
    if (total === 20) {
      setDeathSaves({ successes: 0, failures: 0 });
      onSetCurrentHp(Math.min(derived.maxHp, 1));
      setRestFeedback('Natural 20 on Death Save! Regained 1 HP and regained consciousness.');
      setTimeout(() => setRestFeedback(null), 3500);
    } else if (total === 1) {
      setDeathSaves(prev => ({ ...prev, failures: Math.min(3, prev.failures + 2) }));
    } else if (total >= 10) {
      setDeathSaves(prev => ({ ...prev, successes: Math.min(3, prev.successes + 1) }));
    } else {
      setDeathSaves(prev => ({ ...prev, failures: Math.min(3, prev.failures + 1) }));
    }
  };

  // Dice roll actions
  const rollCheck = (ability: AbilityKey, name: string) => {
    const mod = derived.modifiers[ability];
    dice?.roll(`1d20${formatModifier(mod)}`, `${name} Check`);
  };

  const rollSave = (ability: AbilityKey, name: string) => {
    const saveInfo = derived.savingThrows[ability];
    dice?.roll(`1d20${formatModifier(saveInfo.bonus)}`, `${name} Saving Throw`);
  };

  const rollSkill = (skillName: string, ability: AbilityKey) => {
    const isProf = derived.rules.effectiveSkills.includes(skillName);
    const isExp = derived.rules.effectiveExpertSkills.includes(skillName);
    const bonus = isExp ? derived.proficiencyBonus * 2 : isProf ? derived.proficiencyBonus : joatBonus;
    const mod = derived.modifiers[ability] + bonus;
    dice?.roll(`1d20${formatModifier(mod)}`, `${skillName} (${ABILITY_LABELS[ability].abbr}) Check`);
  };

  const rollInitiative = () => {
    dice?.roll(`1d20${formatModifier(derived.initiative)}`, 'Initiative Check');
  };

  const hitDiceRemaining = Math.max(0, derived.level - (state.hitDiceSpent || 0));

  const rollHitDie = () => {
    const dieSides = parseHitDieMax(derived.hitDie);
    const rollResult = dice?.roll(`1${derived.hitDie}${formatModifier(derived.modifiers.con)}`, 'Hit Die Recovery');
    const rolledTotal = rollResult
      ? rollResult.total
      : Math.floor(Math.random() * dieSides) + 1 + derived.modifiers.con;
    const healing = Math.max(1, rolledTotal);

    if (hitDiceRemaining > 0) {
      const nextRaw = Math.min(derived.maxHp, effectiveCurrentHp + healing);
      onSpendHitDie(nextRaw >= derived.maxHp ? null : nextRaw);
      if (nextRaw > 0 && (deathSaves.successes > 0 || deathSaves.failures > 0)) {
        setDeathSaves({ successes: 0, failures: 0 });
      }
      setRestFeedback(`Spent 1${derived.hitDie}: healed ${healing} HP`);
      setTimeout(() => setRestFeedback(null), 2600);
    }
  };

  const { trackableResources, passiveResources } = useMemo(() => {
    const SR_LABELS = new Set([
      'Exploit Dice',
      'Endurance Dice',
      'Channel Divinity',
      'Ki Points',
      'Focus Points',
      'Action Surge',
      'Second Wind',
      'Wild Shape',
    ]);
    const trackable: Array<{
      label: string;
      max: number;
      used: number;
      remaining: number;
      recharge: 'SR' | 'LR';
      note?: string;
    }> = [];
    const passive: Array<{ label: string; value: string }> = [];
    const seen = new Set<string>();

    derived.rules.classProg.resources.forEach(res => {
      if (res.label === 'Bardic Inspiration') {
        const max = Math.max(1, derived.modifiers.cha);
        const used = Math.min(max, Math.max(0, state.usedResources?.[res.label] || 0));
        trackable.push({
          label: res.label,
          max,
          used,
          remaining: max - used,
          recharge: derived.level >= 5 ? 'SR' : 'LR',
          note: res.value,
        });
        seen.add(res.label);
        return;
      }

      if (res.label !== 'Max Infused Items' && res.label !== 'Aura Radius' && /^\d+$/.test(res.value.trim())) {
        const max = parseInt(res.value.trim(), 10);
        if (max > 0) {
          const used = Math.min(max, Math.max(0, state.usedResources?.[res.label] || 0));
          trackable.push({
            label: res.label,
            max,
            used,
            remaining: max - used,
            recharge: SR_LABELS.has(res.label) ? 'SR' : 'LR',
          });
          seen.add(res.label);
          return;
        }
      }

      passive.push(res);
      seen.add(res.label);
    });

    const addSupplement = (label: string, max: number, recharge: 'SR' | 'LR', note?: string) => {
      if (seen.has(label) || max <= 0) return;
      const used = Math.min(max, Math.max(0, state.usedResources?.[label] || 0));
      trackable.push({ label, max, used, remaining: max - used, recharge, note });
      seen.add(label);
    };

    const clsLower = (selectedClass?.title || '').toLowerCase();
    if (clsLower.includes('fighter')) {
      addSupplement('Second Wind', 1, 'SR');
      if (derived.level >= 2) {
        addSupplement('Action Surge', derived.level >= 17 ? 2 : 1, 'SR');
      }
      if (derived.level >= 9) {
        addSupplement('Indomitable', derived.level >= 17 ? 3 : derived.level >= 13 ? 2 : 1, 'LR');
      }
    }
    if (clsLower.includes('monk') && derived.level >= 2) {
      addSupplement('Ki Points', derived.level, 'SR');
    }
    if (clsLower.includes('cleric') && derived.level >= 3) {
      addSupplement('Channel Divinity', derived.level >= 18 ? 3 : 2, 'SR');
    }
    if (clsLower.includes('paladin')) {
      const hasRestoringHands = selectedFeats.some(f => f.title.toLowerCase() === 'restoring hands');
      addSupplement(
        'Lay on Hands',
        derived.level * (hasRestoringHands ? 6 : 5),
        'LR',
        hasRestoringHands ? 'HP Pool · Restoring Hands' : 'HP Pool'
      );
      if (derived.level >= 3) {
        addSupplement('Channel Divinity', 1, 'SR');
      }
    }
    if (clsLower.includes('druid') && derived.level >= 2 && derived.level < 20) {
      addSupplement('Wild Shape', 2, 'SR');
    }

    return { trackableResources: trackable, passiveResources: passive };
  }, [derived.rules.classProg.resources, derived.modifiers.cha, derived.level, state.usedResources, selectedClass, selectedFeats]);

  const handleShortRestClick = () => {
    const isPact = derived.spellSlots.casterType === 'pact';
    const srLabels = trackableResources.filter(r => r.recharge === 'SR').map(r => r.label);
    onShortRest(isPact, srLabels);

    const restoredParts: string[] = [];
    if (isPact) restoredParts.push('Pact Magic slots');
    if (srLabels.length > 0) restoredParts.push(srLabels.join(', '));

    setRestFeedback(
      restoredParts.length > 0
        ? `Short Rest: restored ${restoredParts.join(' & ')}. Spend Hit Dice on HP card if needed.`
        : 'Short Rest taken. Spend Hit Dice on HP card to heal.'
    );
    setTimeout(() => setRestFeedback(null), 3200);
  };

  const handleLongRestClick = () => {
    onLongRest();
    setDeathSaves({ successes: 0, failures: 0 });
    setConcentratingSpell(null);
    setConcCheckPrompt(null);
    setRestFeedback('Long Rest: HP, Hit Dice, Spell Slots & Class Resources restored.');
    setTimeout(() => setRestFeedback(null), 2600);
  };

  const rollAttackToHit = (atkName: string, bonus: number) => {
    dice?.roll(`1d20${formatModifier(bonus)}`, `${atkName} Attack`);
  };

  const rollAttackDamage = (atkName: string, diceFormula: string, dmgType: string) => {
    dice?.roll(diceFormula, `${atkName} Damage (${dmgType})`);
  };

  // Generate complete Markdown sheet
  const buildMarkdownText = () => {
    const spellSlotEntries = Object.entries(derived.spellSlots.slots)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([lvl, count]) => `Level ${lvl}: ${count} slot${count === 1 ? '' : 's'}`);

    const spellsByLevel = new Map<number, ArchiveEntry[]>();
    selectedSpells.forEach(sp => {
      const lvl = typeof sp.level === 'number' ? sp.level : 0;
      if (!spellsByLevel.has(lvl)) spellsByLevel.set(lvl, []);
      spellsByLevel.get(lvl)!.push(sp);
    });

    const raceLabel = selectedRace
      ? `${selectedRace.title}${derived.rules.raceProfile.activeSubrace ? ` (${derived.rules.raceProfile.activeSubrace.name})` : ''}`
      : 'Unknown Ancestry';
    const lines = [
      `# ${state.name || 'Nameless Hero'}${state.genderOrTitle ? ` — ${state.genderOrTitle}` : ''}`,
      `**Level ${derived.level} ${raceLabel} ${selectedClass?.title || 'Adventurer'}${selectedSubclass ? ` (${selectedSubclass.title})` : ''}** | ${state.alignment}`,
      `**Background:** ${selectedBackground?.title || 'None'}${state.campaignId ? ` | **Campaign:** ${getCampaignDisplayName(state.campaignId)}` : ''}${selectedDeity ? ` | **Patron Deity:** ${selectedDeity.title}` : ''}`,
      '',
      '---',
      '',
      `### Core Combat Statistics`,
      `- **Armor Class (AC):** ${derived.armorClass} (${state.customArmor}${state.shieldEquipped ? ' + Shield' : ''})`,
      `- **Hit Points (HP):** ${effectiveCurrentHp} / ${derived.maxHp}${state.tempHp > 0 ? ` (+${state.tempHp} Temp)` : ''} | **Hit Dice:** ${derived.hitDiceTotal}`,
      `- **Speed:** ${derived.speed}`,
      `- **Initiative:** ${formatModifier(derived.initiative)}`,
      `- **Proficiency Bonus:** +${derived.proficiencyBonus}`,
      `- **Passive Perception:** ${derived.passivePerception}`,
      ...(derived.spellSaveDc
        ? [
            `- **Spellcasting (${ABILITY_LABELS[derived.spellcastingAbility || 'cha'].abbr}):** Save DC ${derived.spellSaveDc} | Attack ${formatModifier(derived.spellAttackBonus || 0)}`,
          ]
        : []),
      ...(spellSlotEntries.length > 0 ? [`- **Spell Slots:** ${spellSlotEntries.join(', ')}`] : []),
      '',
      `### Ability Scores`,
      `| Ability | Score | Modifier | Saving Throw |`,
      `| :--- | :---: | :---: | :---: |`,
      ...(['str', 'dex', 'con', 'int', 'wis', 'cha'] as AbilityKey[]).map(
        ab =>
          `| ${ABILITY_LABELS[ab].name} | ${derived.finalAbilities[ab]} | ${formatModifier(derived.modifiers[ab])} | ${formatModifier(derived.savingThrows[ab].bonus)} ${derived.savingThrows[ab].proficient ? '(Proficient)' : ''} |`
      ),
      '',
      `### Skills`,
      ...ALL_SKILLS.filter(s => derived.rules.effectiveSkills.includes(s.name)).map(s => {
        const isExp = derived.rules.effectiveExpertSkills.includes(s.name);
        const mod = derived.modifiers[s.ability] + (isExp ? derived.proficiencyBonus * 2 : derived.proficiencyBonus);
        return `- **${s.name}** (${ABILITY_LABELS[s.ability].abbr}): ${formatModifier(mod)}${isExp ? ' *(Expertise)*' : ''}`;
      }),
      ...(derived.rules.effectiveSkills.length === 0 ? ['- No skill proficiencies selected'] : []),
      '',
      `### Weapons & Attacks`,
      ...allAttacks.map(a => `- **${a.name}** (${a.type}): ${formatModifier(a.bonus)} to hit, ${a.damageDice} ${a.damageType}`),
      '',
      ...(selectedFightingStyle ? [`### Fighting Style: ${selectedFightingStyle.title}`, `${selectedFightingStyle.summary || ''}`, ''] : []),
      ...(selectedClassOptions.length > 0
        ? [
            `### Class Options & Invocations`,
            ...selectedClassOptions.map(
              opt => `- **${opt.title}**${opt.min_level ? ` (Lv ${opt.min_level})` : ''}${opt.summary ? `: ${opt.summary}` : ''}`
            ),
            '',
          ]
        : []),
      ...(selectedFeats.length > 0
        ? [
            `### Feats`,
            ...selectedFeats.map(f => `- **${f.title}**${f.summary ? `: ${f.summary}` : ''}`),
            '',
          ]
        : []),
      ...(derived.rules.innateSpells.length > 0
        ? [
            `### Innate Spells`,
            ...derived.rules.innateSpells.map(s => `- **${s.name}** (${s.source}${s.note ? ` · ${s.note}` : ''})`),
            '',
          ]
        : []),
      ...(selectedSpells.length > 0
        ? [
            `### Known / Prepared Spells`,
            ...Array.from(spellsByLevel.entries())
              .sort(([a], [b]) => a - b)
              .map(([lvl, list]) => `- **${lvl === 0 ? 'Cantrips' : `Level ${lvl}`}:** ${list.map(sp => sp.title).join(', ')}`),
            '',
          ]
        : []),
      ...(derived.rules.raceProfile.traits.length > 0
        ? [
            `### Ancestry & Subrace Features`,
            ...derived.rules.raceProfile.traits.map(t => `- **${t.name}:** ${t.summary}`),
            '',
          ]
        : []),
      `### Proficiencies, Senses & Resources`,
      ...(derived.rules.raceProfile.creatureType && derived.rules.raceProfile.creatureType !== 'Humanoid'
        ? [`- **Creature Type:** ${derived.rules.raceProfile.creatureType}`]
        : []),
      ...(derived.rules.raceProfile.darkvision
        ? [`- **Darkvision:** ${derived.rules.raceProfile.darkvision} ft.`]
        : []),
      ...(derived.rules.raceProfile.resistances.length > 0
        ? [`- **Damage Resistances:** ${derived.rules.raceProfile.resistances.join(', ')}`]
        : []),
      ...(derived.rules.effectiveArmorProficiencies.length > 0
        ? [`- **Armor:** ${derived.rules.effectiveArmorProficiencies.join(', ')}`]
        : []),
      ...(derived.rules.effectiveWeapons.length > 0
        ? [`- **Weapons:** ${derived.rules.effectiveWeapons.join(', ')}`]
        : []),
      ...(derived.rules.effectiveTools.length > 0
        ? [`- **Tools:** ${derived.rules.effectiveTools.join(', ')}`]
        : []),
      ...(derived.rules.effectiveLanguages.length > 0
        ? [`- **Languages:** ${derived.rules.effectiveLanguages.join(', ')}`]
        : []),
      ...(derived.rules.classProg.resources.length > 0
        ? [`- **Class Resources:** ${derived.rules.classProg.resources.map(r => `${r.label} (${r.value})`).join(', ')}`]
        : []),
      '',
      `### Equipment & Inventory`,
      `- **Armor:** ${state.customArmor}${state.shieldEquipped ? ' + Shield' : ''}`,
      ...equippedMagicItems.map(
        item =>
          `- **${item.title}**${(state.attunedItemIds || []).includes(item.id) ? ' *(Attuned)*' : ''}${item.rarity ? ` (${item.rarity})` : ''}`
      ),
      ...derived.rules.effectiveEquipment.map(item => `- ${item}`),
      '',
      `### Character Notes & Backstory`,
      state.notes || 'None recorded.',
      '',
      `*Generated with Campaign Archive 5e Codex Character Builder*`
    ];
    return lines.join('\n');
  };

  // Copy Markdown
  const handleCopyMarkdown = () => {
    navigator.clipboard.writeText(buildMarkdownText());
    setCopiedMarkdown(true);
    setTimeout(() => setCopiedMarkdown(false), 2500);
  };

  // Download Markdown (.md)
  const handleDownloadMarkdown = () => {
    const content = buildMarkdownText();
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = (state.name || 'character').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'character';
    a.download = `${slug}_lvl${derived.level}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // Share link generator
  const copyShareLink = () => {
    try {
      const payload = {
        name: state.name,
        title: state.genderOrTitle,
        alignment: state.alignment,
        level: derived.level,
        race: state.raceId,
        class: state.classId,
        subclass: state.subclassId,
        background: state.backgroundId,
        feat: state.featId,
        feats: state.selectedFeatIds,
        fightingStyle: state.selectedFightingStyleId,
        classOptions: state.selectedClassOptionIds,
        spells: state.selectedSpellIds,
        spellAbility: state.spellcastingAbilityOverride,
        campaign: state.campaignId,
        deity: state.deityId,
        subrace: state.subrace,
        asiSystem: state.asiSystem,
        racialChoiceAbilities: state.racialChoiceAbilities,
        racialSkillChoices: state.racialSkillChoices,
        featAbilityChoices: state.featAbilityChoices,
        classSkillChoices: state.classSkillChoices,
        backgroundSkillChoices: state.backgroundSkillChoices,
        applyBackgroundGear: state.applyBackgroundGear,
        includeSubclassSpells: state.includeSubclassSpells,
        abilities: state.baseAbilities,
        racialBonuses: state.racialBonuses,
        skills: state.selectedSkills,
        expertSkills: state.expertSkills,
        armor: state.customArmor,
        shield: state.shieldEquipped,
        hpBonus: state.hpModifierBonus,
        abilityMode: state.abilityMode,
        equipment: state.equipment,
        equippedMagicItems: state.equippedMagicItemIds,
        attunedItems: state.attunedItemIds,
        usedSpellSlots: state.usedSpellSlots,
        usedResources: state.usedResources,
        currentHp: state.currentHp,
        tempHp: state.tempHp,
        hitDiceSpent: state.hitDiceSpent,
        customAttacks: state.customAttacks,
        notes: state.notes
      };
      const jsonString = JSON.stringify(payload);
      const encoded = btoa(encodeURIComponent(jsonString));
      const url = `${window.location.origin}${window.location.pathname}#character-builder?build=${encoded}`;

      navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Fallback
    }
  };

  // Backup Download JSON
  const downloadJsonBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = (state.name || 'character').toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'character';
    a.download = `${slug}_backup.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setShowJsonMenu(false);
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!parsed || typeof parsed !== 'object') {
          setImportError('Invalid character backup file.');
          return;
        }
        onImportState({ ...parsed, step: 6 });
        setShowJsonMenu(false);
      } catch {
        setImportError('Could not parse JSON backup.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveHeroClick = () => {
    onSaveToRoster();
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2200);
  };

  const handleCreateAttack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAttackName.trim()) return;
    onAddAttack({
      id: `atk_${Date.now()}`,
      name: newAttackName.trim(),
      type: 'melee',
      bonus: newAttackBonus,
      damageDice: newAttackDice,
      damageType: newAttackType
    });
    setNewAttackName('');
    setShowAddAttack(false);
  };

  const handleAddEquipmentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGearItem.trim()) return;
    onAddEquipment(newGearItem.trim());
    setNewGearItem('');
  };

  // Group selected spells by level for display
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

  const subclassBonusSpellIds = useMemo(() => {
    return new Set(
      derived.rules.subclassSpellsUnlocked
        .map(b => b.entry?.id)
        .filter((id): id is string => Boolean(id))
    );
  }, [derived.rules.subclassSpellsUnlocked]);

  const showSpellcastingPanel =
    derived.spellSaveDc !== undefined ||
    selectedSpells.length > 0 ||
    derived.rules.classProg.hasSpellcastingAtLevel ||
    derived.rules.innateSpells.length > 0;

  return (
    <>
      <PrintableCharacterSheet
        state={state}
        selectedRace={selectedRace}
        selectedClass={selectedClass}
        selectedSubclass={selectedSubclass}
        selectedBackground={selectedBackground}
        selectedFeats={selectedFeats}
        selectedFightingStyle={selectedFightingStyle}
        selectedClassOptions={selectedClassOptions}
        selectedSpells={selectedSpells}
        selectedDeity={selectedDeity}
        equippedMagicItems={equippedMagicItems}
        derived={derived}
        allAttacks={allAttacks}
      />
      <div className="space-y-6 print:hidden">
      
      {/* Top Banner & Header Information */}
      <div className="rounded-2xl border border-stone-800 bg-stone-900/90 p-5 md:p-6 shadow-2xl space-y-4 print-card">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-stone-800 pb-5">
          
          {/* Identity fields */}
          <div className="space-y-2 flex-1 min-w-0">
            <div className="flex items-center gap-2 print:hidden">
              <span className="text-[10px] uppercase font-mono tracking-wider text-amber-400 bg-amber-950/80 px-2 py-0.5 rounded border border-amber-900/60 font-semibold">
                Interactive Character Sheet
              </span>
              <span className="text-[10px] uppercase font-mono text-stone-400">
                5e SRD / Homebrew Hybrid
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-3">
              <input
                type="text"
                value={state.name}
                onChange={(e) => onSetName(e.target.value)}
                placeholder="Character Name..."
                className="bg-transparent font-serif text-2xl md:text-3xl font-bold text-stone-100 border-b border-transparent hover:border-stone-700 focus:border-amber-500 focus:outline-none min-w-[220px]"
              />
              <input
                type="text"
                value={state.genderOrTitle}
                onChange={(e) => onSetGenderOrTitle(e.target.value)}
                placeholder="Title / Archetype..."
                className="bg-transparent font-sans text-sm text-stone-400 border-b border-transparent hover:border-stone-700 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400 pt-1 font-sans">
              <span className="text-amber-300 font-semibold">
                {selectedRace
                  ? `${selectedRace.title}${derived.rules.raceProfile.activeSubrace ? ` (${derived.rules.raceProfile.activeSubrace.name})` : ''}`
                  : 'Ancestry Unset'}
              </span>
              <span>•</span>

              {/* Level Stepper */}
              <span className="inline-flex items-center gap-1.5 text-stone-200 font-semibold">
                <button
                  onClick={() => onSetLevel(derived.level - 1)}
                  disabled={derived.level <= 1}
                  className="w-5 h-5 rounded bg-stone-950 border border-stone-700 hover:border-amber-500 text-stone-300 disabled:opacity-40 flex items-center justify-center cursor-pointer print:hidden"
                  title="Decrease character level"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span>
                  Level {derived.level} {selectedClass?.title || 'Class Unset'}
                  {selectedSubclass ? ` (${selectedSubclass.title})` : ''}
                </span>
                <button
                  onClick={() => onSetLevel(derived.level + 1)}
                  disabled={derived.level >= 20}
                  className="w-5 h-5 rounded bg-stone-950 border border-stone-700 hover:border-amber-500 text-stone-300 disabled:opacity-40 flex items-center justify-center cursor-pointer print:hidden"
                  title="Increase character level"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </span>

              <span>•</span>
              <span className="text-stone-400">{selectedBackground?.title || 'Background Unset'}</span>
              {selectedDeity && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1.5 text-amber-200 font-medium">
                    <DeitySymbolCrest deity={selectedDeity} size="xs" decorative />
                    <span>{selectedDeity.title}</span>
                  </span>
                </>
              )}
              {state.campaignId && !selectedDeity && (
                <>
                  <span>•</span>
                  <span className="text-stone-400">{getCampaignDisplayName(state.campaignId)}</span>
                </>
              )}
              <span>•</span>
              <input
                type="text"
                value={state.alignment}
                onChange={(e) => onSetAlignment(e.target.value)}
                className="bg-stone-950 px-2 py-0.5 rounded text-[11px] text-stone-300 border border-stone-800 w-28 text-center focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* Action Tools */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
            <button
              onClick={() => window.print()}
              className="px-3 py-2 rounded-xl bg-amber-500 text-stone-950 hover:bg-amber-400 font-bold text-xs flex items-center gap-1.5 shadow transition-all cursor-pointer whitespace-nowrap shrink-0"
              title="Print character sheet or Save as PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>

            <button
              onClick={handleDownloadMarkdown}
              className="px-3 py-2 rounded-xl bg-stone-950 hover:bg-stone-800 border border-stone-800 text-stone-200 text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Download portable Markdown character sheet (.md)"
            >
              <FileText className="w-3.5 h-3.5 text-amber-400" />
              <span>Download .md</span>
            </button>

            <button
              onClick={handleCopyMarkdown}
              className="px-3 py-2 rounded-xl bg-stone-950 hover:bg-stone-800 border border-stone-800 text-stone-200 text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Copy Markdown character sheet to clipboard"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedMarkdown ? 'Copied!' : 'Copy MD'}</span>
            </button>

            <button
              onClick={copyShareLink}
              className="px-3 py-2 rounded-xl bg-stone-950 hover:bg-stone-800 border border-stone-800 text-stone-200 text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Copy shareable URL link with your build"
            >
              <Share2 className="w-3.5 h-3.5 text-cyan-400" />
              <span>{copiedLink ? 'Link Copied!' : 'Share URL'}</span>
            </button>

            <button
              onClick={handleSaveHeroClick}
              className="px-3 py-2 rounded-xl bg-stone-950 hover:bg-stone-800 border border-stone-800 text-amber-300 text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Save hero to local roster"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>{savedFeedback ? 'Saved!' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={handleShortRestClick}
              className="px-3 py-2 rounded-xl bg-stone-950 hover:bg-amber-950/60 border border-stone-800 hover:border-amber-700 text-amber-300 text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Take a Short Rest (restores Pact Magic slots & lets you spend Hit Dice)"
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Short Rest</span>
            </button>

            <button
              type="button"
              onClick={handleLongRestClick}
              className="px-3 py-2 rounded-xl bg-stone-950 hover:bg-indigo-950/60 border border-stone-800 hover:border-indigo-800 text-indigo-300 text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Restore HP, Hit Dice & expended spell slots"
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Long Rest</span>
            </button>

            {/* Secondary Backup Menu (JSON Export/Import + Reset) */}
            <div className="relative">
              <button
                onClick={() => setShowJsonMenu(!showJsonMenu)}
                className="p-2 rounded-xl bg-stone-950 hover:bg-stone-800 border border-stone-800 text-stone-400 hover:text-stone-200 text-xs transition-colors cursor-pointer"
                title="Backup JSON & Reset options"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {showJsonMenu && (
                <div className="absolute right-0 mt-2 w-52 rounded-xl bg-stone-900 border border-stone-700 shadow-2xl p-1.5 z-40 space-y-1 text-xs">
                  <button
                    onClick={downloadJsonBackup}
                    className="w-full px-3 py-2 rounded-lg text-left text-stone-200 hover:bg-stone-800 flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-stone-400" />
                    <span>Export Backup (.json)</span>
                  </button>
                  <button
                    onClick={() => jsonInputRef.current?.click()}
                    className="w-full px-3 py-2 rounded-lg text-left text-stone-200 hover:bg-stone-800 flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-stone-400" />
                    <span>Import Backup (.json)</span>
                  </button>
                  <div className="border-t border-stone-800 my-1" />
                  <button
                    onClick={() => {
                      setShowJsonMenu(false);
                      setShowResetConfirm(true);
                    }}
                    className="w-full px-3 py-2 rounded-lg text-left text-rose-400 hover:bg-rose-950/60 flex items-center gap-2 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Builder</span>
                  </button>
                </div>
              )}

              <input
                ref={jsonInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportJsonFile}
                className="hidden"
              />
            </div>
          </div>
        </div>

        {importError && (
          <div className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-800 text-xs text-rose-300 flex items-center justify-between print:hidden">
            <span>{importError}</span>
            <button onClick={() => setImportError(null)} className="underline text-rose-200 cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {restFeedback && (
          <div className="px-3 py-2 rounded-lg bg-amber-950/40 border border-amber-800/60 text-xs font-sans text-amber-200 print:hidden">
            {restFeedback}
          </div>
        )}

        {/* Core Vitals Quad: Interactive HP, AC, Initiative, Speed */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Hit Points */}
          <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-900/60 flex flex-col justify-between gap-2 shadow-inner print-card">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-rose-400 block tracking-wider">Hit Points</span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-mono font-bold text-rose-200">{effectiveCurrentHp}</span>
                  <span className="text-xs font-mono text-rose-400/80">/ {derived.maxHp}</span>
                  {state.tempHp > 0 && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-950/70 border border-cyan-800 text-cyan-300">
                      +{state.tempHp} Temp
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-mono tabular-nums text-rose-300/90 block mt-0.5">
                  Hit Dice: {hitDiceRemaining}/{derived.level}{derived.hitDie} · PB +{derived.proficiencyBonus}
                </span>
              </div>
              <button
                type="button"
                onClick={rollHitDie}
                className="p-2 rounded-lg bg-rose-900/50 hover:bg-rose-800/60 text-rose-200 text-xs flex flex-col items-center gap-0.5 transition-colors cursor-pointer print:hidden"
                title={
                  hitDiceRemaining > 0
                    ? `Spend 1 Hit Die (${hitDiceRemaining} left) & heal 1${derived.hitDie}${formatModifier(derived.modifiers.con)}`
                    : `No Hit Dice left until Long Rest (still rolls 1${derived.hitDie}${formatModifier(derived.modifiers.con)})`
                }
              >
                <Heart className="w-4 h-4 text-rose-400" />
                <span className="text-[10px] font-mono font-bold">{hitDiceRemaining > 0 ? 'Heal HD' : 'Roll'}</span>
              </button>
            </div>

            <div className="space-y-1.5 pt-1 border-t border-rose-900/40 text-[10px] font-mono print:hidden">
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => adjustCurrentHp(-5)} className="px-1.5 py-0.5 rounded bg-stone-950 hover:bg-rose-950 text-rose-300 border border-rose-900/50 cursor-pointer tabular-nums">-5</button>
                  <button type="button" onClick={() => adjustCurrentHp(-1)} className="px-1.5 py-0.5 rounded bg-stone-950 hover:bg-rose-950 text-rose-300 border border-rose-900/50 cursor-pointer tabular-nums">-1</button>
                  <button type="button" onClick={() => adjustCurrentHp(1)} className="px-1.5 py-0.5 rounded bg-stone-950 hover:bg-emerald-950 text-emerald-300 border border-emerald-900/50 cursor-pointer tabular-nums">+1</button>
                  <button type="button" onClick={() => adjustCurrentHp(5)} className="px-1.5 py-0.5 rounded bg-stone-950 hover:bg-emerald-950 text-emerald-300 border border-emerald-900/50 cursor-pointer tabular-nums">+5</button>
                </div>
                <label className="flex items-center gap-1 text-stone-400" title="Temporary Hit Points (absorbed first on damage)">
                  <span>Temp:</span>
                  <input
                    type="number"
                    min={0}
                    value={state.tempHp}
                    onChange={(e) => onSetTempHp(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-10 bg-stone-950 border border-stone-800 rounded px-1 py-0.5 text-center text-cyan-300 tabular-nums focus:outline-none focus:border-cyan-500"
                  />
                </label>
              </div>
              <div className="flex items-center justify-between gap-1">
                <input
                  type="number"
                  min={1}
                  max={999}
                  placeholder="Exact amt"
                  value={exactHpAmount}
                  onChange={(e) => setExactHpAmount(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      applyExactHpDelta(-1);
                    }
                  }}
                  aria-label="Exact damage or heal amount"
                  className="w-20 bg-stone-950 border border-stone-800 rounded px-1.5 py-0.5 text-center text-stone-100 placeholder:text-stone-500 tabular-nums focus:outline-none focus:border-amber-500"
                />
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => applyExactHpDelta(-1)}
                    disabled={!exactHpAmount || parseInt(exactHpAmount, 10) <= 0}
                    title="Apply exact damage (absorbs Temp HP first)"
                    className="px-1.5 py-0.5 rounded bg-rose-950/70 hover:bg-rose-900/70 text-rose-200 border border-rose-800/70 font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                  >
                    −Dmg
                  </button>
                  <button
                    type="button"
                    onClick={() => applyExactHpDelta(1)}
                    disabled={!exactHpAmount || parseInt(exactHpAmount, 10) <= 0}
                    title="Apply exact healing"
                    className="px-1.5 py-0.5 rounded bg-emerald-950/70 hover:bg-emerald-900/70 text-emerald-200 border border-emerald-800/70 font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                  >
                    +Heal
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Armor Class */}
          <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-900/60 flex items-center justify-between shadow-inner print-card" title={derived.acBreakdown}>
            <div>
              <span className="text-[10px] uppercase font-bold text-emerald-400 block tracking-wider">Armor Class</span>
              <span className="text-2xl font-mono font-bold text-emerald-200">{derived.armorClass}</span>
              <span className="text-[10px] text-emerald-400/80 block mt-0.5 truncate max-w-[170px]">
                {derived.acBreakdown}
              </span>
            </div>
            <div className="p-2 rounded-lg bg-emerald-900/40 text-emerald-300 print:hidden">
              <Shield className="w-5 h-5 text-emerald-400" />
            </div>
          </div>

          {/* Initiative */}
          <div className="p-3.5 rounded-xl bg-cyan-950/40 border border-cyan-900/60 flex items-center justify-between shadow-inner print-card">
            <div>
              <span className="text-[10px] uppercase font-bold text-cyan-400 block tracking-wider">Initiative</span>
              <span className="text-2xl font-mono font-bold text-cyan-200">{formatModifier(derived.initiative)}</span>
              <span className="text-[10px] text-cyan-400/80 block mt-0.5 truncate max-w-[160px]">
                {derived.initiativeNote || 'Dexterity Modifier'}
              </span>
            </div>
            <button
              onClick={rollInitiative}
              className="p-2 rounded-lg bg-cyan-900/50 hover:bg-cyan-800/60 text-cyan-200 text-xs flex flex-col items-center gap-0.5 transition-colors cursor-pointer print:hidden"
              title="Roll Initiative check"
            >
              <Zap className="w-4 h-4 text-cyan-400" />
              <span className="text-[10px] font-mono font-bold">Roll</span>
            </button>
          </div>

          {/* Speed & Perception */}
          <div className="p-3.5 rounded-xl bg-stone-950 border border-stone-800 flex flex-col justify-between gap-2 shadow-inner print-card">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">Speed / Pass.</span>
                <span className="text-xl font-mono font-bold text-stone-200">{derived.speed}</span>
                <span className="text-[10px] text-teal-400 block mt-0.5">
                  Pass. Percept: <strong>{derived.passivePerception}</strong>
                </span>
              </div>
              <div className="p-2 rounded-lg bg-stone-900 text-stone-400 print:hidden">
                <Eye className="w-5 h-5 text-teal-400" />
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono text-stone-400 pt-1 border-t border-stone-900 print:hidden">
              <span>Misc Max HP Bonus:</span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onSetHpBonus(state.hpModifierBonus - 1)}
                  className="px-1.5 py-0.5 rounded bg-stone-900 hover:bg-stone-800 border border-stone-800 cursor-pointer"
                >
                  -
                </button>
                <span className="w-7 text-center text-stone-200 font-bold">
                  {formatModifier(state.hpModifierBonus)}
                </span>
                <button
                  onClick={() => onSetHpBonus(state.hpModifierBonus + 1)}
                  className="px-1.5 py-0.5 rounded bg-stone-900 hover:bg-stone-800 border border-stone-800 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Active Concentration Status / Auto-DC Check Strip */}
        {(concentratingSpell || concCheckPrompt) && (
          <div className="px-3.5 py-2.5 rounded-xl border border-cyan-700/60 bg-cyan-950/30 flex flex-wrap items-center justify-between gap-2.5 text-xs font-sans print:hidden">
            <div className="flex flex-wrap items-center gap-2 text-cyan-100 min-w-0">
              <ShieldAlert className="w-4 h-4 text-cyan-300 shrink-0" />
              {concCheckPrompt ? (
                <span>
                  {concCheckPrompt.droppedToZero ? (
                    <>
                      <strong className="text-rose-300">0 HP reached</strong> · Concentration on{' '}
                      <strong className="text-cyan-100">{concCheckPrompt.spellName}</strong> broken
                    </>
                  ) : (
                    <>
                      <strong>Concentration Check</strong> ({concCheckPrompt.spellName}) ·{' '}
                      <span className="font-mono tabular-nums font-bold text-cyan-200">
                        DC {concCheckPrompt.dc} CON Save
                      </span>{' '}
                      <span className="font-mono tabular-nums text-cyan-300/80">
                        ({concCheckPrompt.damage} dmg)
                      </span>
                    </>
                  )}
                </span>
              ) : (
                <span>
                  <span className="text-cyan-300 font-semibold">Concentrating:</span>{' '}
                  <strong className="text-stone-100 font-serif">{concentratingSpell}</strong>
                  <span className="text-stone-400 ml-2 text-[11px]">
                    (Taking damage calculates DC automatically)
                  </span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {concCheckPrompt && !concCheckPrompt.droppedToZero && dice && (
                <button
                  type="button"
                  onClick={() =>
                    dice.roll(
                      `1d20${formatModifier(derived.savingThrows.con.bonus)}`,
                      `Concentration Save: ${concCheckPrompt.spellName} (DC ${concCheckPrompt.dc})`
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-900/60 hover:bg-cyan-800/70 border border-cyan-500/60 text-cyan-100 text-[11px] font-mono tabular-nums font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <D20GothicIcon className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Roll CON ({formatModifier(derived.savingThrows.con.bonus)})</span>
                </button>
              )}
              {concCheckPrompt && !concCheckPrompt.droppedToZero && (
                <button
                  type="button"
                  onClick={() => setConcCheckPrompt(null)}
                  className="px-2 py-1 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-700/60 text-emerald-200 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Held
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setConcentratingSpell(null);
                  setConcCheckPrompt(null);
                }}
                className="px-2 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/60 text-rose-200 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                Drop Conc.
              </button>
              {concCheckPrompt && !concentratingSpell && (
                <button
                  type="button"
                  onClick={() => setConcCheckPrompt(null)}
                  aria-label="Dismiss concentration prompt"
                  className="p-1 text-cyan-300/80 hover:text-cyan-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Interactive 5e Death Saving Throws (surfaces automatically at 0 HP) */}
        {effectiveCurrentHp === 0 && (
          <div className="px-3.5 py-3 rounded-xl border border-rose-800/80 bg-rose-950/35 flex flex-wrap items-center justify-between gap-3 text-xs font-sans print:hidden">
            <div className="flex flex-wrap items-center gap-3">
              <div className="space-y-0.5">
                <div className="font-semibold text-rose-200 flex items-center gap-2">
                  <span>Death Saving Throws</span>
                  {deathSaves.successes >= 3 && (
                    <span className="text-[11px] font-mono font-bold text-emerald-300">
                      · Stabilized
                    </span>
                  )}
                  {deathSaves.failures >= 3 && (
                    <span className="text-[11px] font-mono font-bold text-rose-300">
                      · Fallen (3 Failures)
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-stone-400">
                  DC 10 d20 · Nat 20 restores 1 HP · Nat 1 counts as 2 failures
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 pl-2 border-l border-rose-900/60">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-emerald-300">Successes</span>
                  {[1, 2, 3].map(n => {
                    const filled = deathSaves.successes >= n;
                    return (
                      <button
                        key={`succ-${n}`}
                        type="button"
                        onClick={() =>
                          setDeathSaves(prev => ({
                            ...prev,
                            successes: prev.successes === n ? n - 1 : n
                          }))
                        }
                        aria-label={`Toggle death save success ${n}`}
                        className={`w-5 h-5 rounded-full border transition-colors cursor-pointer ${
                          filled
                            ? 'bg-emerald-500 border-emerald-300'
                            : 'bg-stone-950 border-emerald-800/70 hover:border-emerald-500'
                        }`}
                      />
                    );
                  })}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-rose-300">Failures</span>
                  {[1, 2, 3].map(n => {
                    const filled = deathSaves.failures >= n;
                    return (
                      <button
                        key={`fail-${n}`}
                        type="button"
                        onClick={() =>
                          setDeathSaves(prev => ({
                            ...prev,
                            failures: prev.failures === n ? n - 1 : n
                          }))
                        }
                        aria-label={`Toggle death save failure ${n}`}
                        className={`w-5 h-5 rounded-full border transition-colors cursor-pointer ${
                          filled
                            ? 'bg-rose-500 border-rose-300'
                            : 'bg-stone-950 border-rose-800/70 hover:border-rose-500'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={rollDeathSave}
                disabled={deathSaves.successes >= 3 || deathSaves.failures >= 3}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-900/60 hover:bg-rose-800/70 border border-rose-600/60 text-rose-100 text-[11px] font-mono font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
              >
                <D20GothicIcon className="w-3.5 h-3.5 text-rose-200" />
                <span>Roll Death Save</span>
              </button>
              <button
                type="button"
                onClick={() => setDeathSaves({ successes: 0, failures: 0 })}
                className="px-2 py-1 rounded-lg bg-stone-950 hover:bg-stone-900 border border-stone-800 text-stone-300 text-[11px] font-sans cursor-pointer whitespace-nowrap shrink-0"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Sheet Grid: Left (Abilities & Skills) / Right (Spellbook, Armory, Equipment, Features, Notes) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column (5 cols): Abilities & Skills */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Ability Scores Cards */}
          <div className="rounded-2xl border border-stone-800 bg-stone-900/80 p-4 space-y-3 print-card">
            <h3 className="font-serif text-sm font-bold text-amber-200 flex items-center gap-2">
              <D20GothicIcon className="w-4 h-4 text-amber-500" />
              <span>Attributes & Saving Throws</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5">
              {(['str', 'dex', 'con', 'int', 'wis', 'cha'] as AbilityKey[]).map((ability) => {
                const score = derived.finalAbilities[ability];
                const mod = derived.modifiers[ability];
                const save = derived.savingThrows[ability];

                return (
                  <div
                    key={ability}
                    className="p-3 rounded-xl border border-stone-800 bg-stone-950 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs uppercase font-serif font-bold text-stone-300">
                        {ABILITY_LABELS[ability].name}
                      </span>
                      <span className="text-xs font-mono font-bold text-stone-100">
                        {score}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => rollCheck(ability, ABILITY_LABELS[ability].name)}
                        className="flex-1 py-1 px-2 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700/80 text-xs font-mono font-bold text-amber-400 hover:text-amber-300 flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        title={`Roll ${ABILITY_LABELS[ability].name} Check (${formatModifier(mod)})`}
                      >
                        <span>{formatModifier(mod)}</span>
                      </button>

                      <button
                        onClick={() => rollSave(ability, ABILITY_LABELS[ability].name)}
                        className={`py-1 px-2 rounded-lg text-xs font-mono font-bold border transition-colors flex items-center gap-1 cursor-pointer ${
                          save.proficient
                            ? 'bg-amber-950/70 text-amber-300 border-amber-800 hover:bg-amber-900/80'
                            : 'bg-stone-900 text-stone-400 border-stone-800 hover:bg-stone-800 hover:text-stone-200'
                        }`}
                        title={`Roll ${ABILITY_LABELS[ability].name} Save (${formatModifier(save.bonus)}) ${save.proficient ? '(Proficient)' : ''}`}
                      >
                        {save.proficient && <span className="text-amber-400 text-[9px] leading-none" aria-hidden="true">◆</span>}
                        <span>Sv {formatModifier(save.bonus)}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Trained Skills List w/ Automated Sources, Expertise & Jack of All Trades */}
          <div className="rounded-2xl border border-stone-800 bg-stone-900/80 p-4 space-y-3 print-card">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-sm font-bold text-stone-200 flex items-center gap-2">
                <ArcaneSigil className="w-4 h-4 text-amber-400" />
                <span>
                  Skills ({derived.rules.effectiveSkills.length} Prof
                  {derived.rules.effectiveExpertSkills.length > 0 ? ` · ${derived.rules.effectiveExpertSkills.length} Exp` : ''})
                </span>
              </h3>
              <span className="text-[10px] text-stone-400 font-mono">
                PB +{derived.proficiencyBonus}{joatBonus > 0 ? ` · JoAT +${joatBonus}` : ''}
              </span>
            </div>

            <div className="divide-y divide-stone-900 max-h-[420px] overflow-y-auto pr-1">
              {ALL_SKILLS.map((skill) => {
                const autoEntry = derived.rules.autoSkills.find(a => a.name === skill.name);
                const isAuto = Boolean(autoEntry);
                const isManual = state.selectedSkills.includes(skill.name);
                const isProf = isAuto || isManual;
                const isExpert = derived.rules.effectiveExpertSkills.includes(skill.name);
                const abilityMod = derived.modifiers[skill.ability];
                const totalMod =
                  abilityMod +
                  (isExpert ? derived.proficiencyBonus * 2 : isProf ? derived.proficiencyBonus : joatBonus);

                return (
                  <div
                    key={skill.name}
                    className="py-1.5 flex items-center justify-between text-xs hover:bg-stone-950/60 px-2 rounded transition-colors group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={isProf}
                        disabled={isAuto}
                        onChange={() => onToggleSkill(skill.name)}
                        className="rounded border-stone-700 text-amber-500 focus:ring-0 focus:ring-offset-0 bg-stone-950 cursor-pointer disabled:opacity-80"
                        title={isAuto ? `Granted by ${autoEntry!.sources.join(', ')}` : 'Toggle bonus proficiency (+PB)'}
                      />
                      <button
                        onClick={() => onToggleSkillExpertise(skill.name)}
                        className={`px-1 py-0.2 rounded text-[9px] font-mono font-bold border transition-colors cursor-pointer ${
                          isExpert
                            ? 'bg-amber-500 text-stone-950 border-amber-400'
                            : 'bg-stone-950 text-stone-400 border-stone-800 hover:text-amber-300 print:hidden'
                        }`}
                        title="Toggle Expertise (2× Proficiency Bonus)"
                      >
                        E
                      </button>
                      <span className={`font-sans truncate ${isExpert ? 'font-bold text-amber-200' : isProf ? 'font-semibold text-amber-300' : 'text-stone-300'}`}>
                        {skill.name}
                      </span>
                      <span className="text-[10px] font-mono text-stone-400 uppercase">
                        ({ABILITY_LABELS[skill.ability].abbr})
                      </span>
                      {autoEntry && (
                        <span className="text-[9px] font-mono text-amber-400/80 bg-amber-950/40 px-1 rounded truncate max-w-[72px]" title={`Granted by ${autoEntry.sources.join(', ')}`}>
                          {autoEntry.sources[0]}
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => rollSkill(skill.name, skill.ability)}
                      className="px-2 py-0.5 rounded bg-stone-900 group-hover:bg-amber-950/60 border border-stone-800 group-hover:border-amber-800 font-mono text-[11px] font-bold text-stone-200 group-hover:text-amber-300 transition-colors cursor-pointer shrink-0"
                      title={`Roll ${skill.name} (${formatModifier(totalMod)})`}
                    >
                      {formatModifier(totalMod)}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column (7 cols): Spellbook, Combat Armory, Equipment, Features, Notes */}
        <div className="lg:col-span-7 space-y-6">

          {/* Spellcasting & Spellbook Card */}
          {showSpellcastingPanel && (
            <div className="rounded-2xl border border-violet-900/50 bg-stone-900/80 p-4 space-y-4 print-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-3">
                <h3 className="font-serif text-sm font-bold text-violet-200 flex items-center gap-2">
                  <SpellTome className="w-4 h-4 text-violet-400" />
                  <span>Spellcasting & Grimoire</span>
                </h3>

                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  {derived.allowsSpellcastingChoice && (
                    <select
                      value={derived.spellcastingAbility || 'cha'}
                      onChange={(e) => onSetSpellcastingAbility(e.target.value as AbilityKey)}
                      className="bg-stone-950 border border-violet-800/60 text-violet-200 rounded-lg px-2 py-0.5 text-[11px] focus:outline-none print:hidden"
                      title="Choose Spellcasting Ability"
                    >
                      <option value="int">INT</option>
                      <option value="wis">WIS</option>
                      <option value="cha">CHA</option>
                    </select>
                  )}
                  {derived.spellSaveDc !== undefined && (
                    <>
                      <span className="px-2 py-0.5 rounded bg-violet-950/70 border border-violet-800/60 text-violet-200">
                        DC {derived.spellSaveDc}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-violet-950/70 border border-violet-800/60 text-violet-200">
                        Atk {formatModifier(derived.spellAttackBonus || 0)}
                      </span>
                    </>
                  )}
                  {derived.cantripsKnown > 0 && (
                    <span className="px-2 py-0.5 rounded bg-stone-950 border border-stone-800 text-stone-300">
                      Cantrips: {derived.cantripsKnown}
                    </span>
                  )}
                  {derived.spellsKnown !== null && derived.spellsKnown > 0 && (
                    <span className="px-2 py-0.5 rounded bg-stone-950 border border-stone-800 text-stone-300">
                      Known: {derived.spellsKnown}
                    </span>
                  )}
                  {derived.preparedSpellLimit !== null && (
                    <span className="px-2 py-0.5 rounded bg-stone-950 border border-stone-800 text-stone-300">
                      Prepare: {derived.preparedSpellLimit}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded bg-stone-950 border border-stone-800 text-stone-300">
                    Cantrip ×{getCantripDiceCount(derived.level)}
                  </span>
                </div>
              </div>

              {/* Innate Spells from Ancestry & Feats */}
              {(derived.rules.innateSpells.length > 0 || derived.rules.raceProfile.innateSpells.some(s => s.minLevel > derived.level)) && (
                <div className="rounded-xl bg-stone-950/90 border border-violet-900/40 p-2.5 space-y-1.5">
                  <div className="text-[10px] uppercase font-mono text-violet-300">
                    Innate Spells (Ancestry / Feats)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {derived.rules.innateSpells.map((sp, i) => {
                      const cleanName = sp.name.toLowerCase().replace(/`[^`]*`/g, '').replace(/\([^)]*\)/g, '').replace(/&/g, 'and').replace(/\s+/g, ' ').trim();
                      const spellEntry = archiveDb.entries.find(
                        e =>
                          e.category === 'spells' &&
                          !e.id.endsWith('/index') &&
                          e.title.toLowerCase().replace(/&/g, 'and').replace(/\s+/g, ' ').trim() === cleanName
                      );
                      return spellEntry ? (
                        <button
                          key={`${sp.name}_${i}`}
                          type="button"
                          onClick={() => onInspectEntry(spellEntry)}
                          className="px-2 py-0.5 rounded bg-violet-950/60 hover:bg-violet-900/70 border border-violet-800/50 hover:border-violet-500 text-[11px] text-violet-200 hover:text-white transition-colors cursor-pointer"
                          title={`Inspect ${spellEntry.title}`}
                        >
                          {sp.name} <span className="text-[9px] text-violet-300">({sp.source})</span>
                        </button>
                      ) : (
                        <span
                          key={`${sp.name}_${i}`}
                          className="px-2 py-0.5 rounded bg-violet-950/60 border border-violet-800/50 text-[11px] text-violet-200"
                        >
                          {sp.name} <span className="text-[9px] text-violet-400">({sp.source})</span>
                        </span>
                      );
                    })}
                    {derived.rules.raceProfile.innateSpells
                      .filter(s => s.minLevel > derived.level)
                      .map((sp, i) => {
                        const cleanName = sp.name.toLowerCase().replace(/`[^`]*`/g, '').replace(/\([^)]*\)/g, '').replace(/&/g, 'and').replace(/\s+/g, ' ').trim();
                        const spellEntry = archiveDb.entries.find(
                          e =>
                            e.category === 'spells' &&
                            !e.id.endsWith('/index') &&
                            e.title.toLowerCase().replace(/&/g, 'and').replace(/\s+/g, ' ').trim() === cleanName
                        );
                        return spellEntry ? (
                          <button
                            key={`future_${sp.name}_${i}`}
                            type="button"
                            onClick={() => onInspectEntry(spellEntry)}
                            className="px-2 py-0.5 rounded bg-stone-900/80 hover:bg-stone-800 border border-stone-800 hover:border-violet-600/60 text-[11px] text-stone-300 hover:text-violet-200 transition-colors cursor-pointer"
                            title={`Inspect ${spellEntry.title}`}
                          >
                            {sp.name} <span className="text-[9px] text-stone-400">(Unlocks Lv {sp.minLevel})</span>
                          </button>
                        ) : (
                          <span
                            key={`future_${sp.name}_${i}`}
                            className="px-2 py-0.5 rounded bg-stone-900/80 border border-stone-800 text-[11px] text-stone-400"
                          >
                            {sp.name} <span className="text-[9px] text-stone-500">(Unlocks Lv {sp.minLevel})</span>
                          </span>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Interactive Spell Slot Tracker */}
              {Object.keys(derived.spellSlots.slots).length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-sans font-semibold text-stone-300">
                    {derived.spellSlots.casterType === 'pact' ? 'Pact Magic Slots (Short Rest)' : 'Spell Slots (Click Pips to Expend / Recover)'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(derived.spellSlots.slots)
                      .sort(([a], [b]) => Number(a) - Number(b))
                      .map(([lvlStr, maxSlots]) => {
                        const slotLvl = Number(lvlStr);
                        const used = Math.min(maxSlots, state.usedSpellSlots[slotLvl] || 0);
                        return (
                          <div
                            key={slotLvl}
                            className="px-2.5 py-1.5 rounded-xl bg-stone-950 border border-stone-800 flex items-center gap-2"
                          >
                            <span className="text-[11px] font-mono text-violet-300 font-bold">
                              Lv {slotLvl}
                            </span>
                            <div className="flex items-center gap-1">
                              {Array.from({ length: maxSlots }).map((_, idx) => {
                                const isExpended = idx < used;
                                return (
                                  <button
                                    key={idx}
                                    onClick={() => onToggleSpellSlot(slotLvl, idx)}
                                    className={`w-4 h-4 rounded-sm border transition-all cursor-pointer ${
                                      isExpended
                                        ? 'bg-stone-900 border-stone-700 opacity-40'
                                        : 'bg-violet-500 border-violet-300 shadow-[0_0_6px_rgba(139,92,246,0.5)]'
                                    }`}
                                    title={isExpended ? 'Recover slot' : 'Expend slot'}
                                  />
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Selected Spells List */}
              {spellsByLevel.length > 0 ? (
                <div className="space-y-2.5">
                  {spellsByLevel.map(([lvl, list]) => (
                    <div key={lvl} className="space-y-1">
                      <div className="text-[10px] uppercase font-mono text-stone-400">
                        {lvl === 0 ? 'Cantrips' : `Level ${lvl} Spells`}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {list.map(sp => {
                          const isManualSpell = state.selectedSpellIds.includes(sp.id);
                          const isSubclassAuto = !isManualSpell && subclassBonusSpellIds.has(sp.id);
                          return (
                            <div
                              key={sp.id}
                              className="px-2.5 py-1.5 rounded-lg bg-stone-950 border border-stone-800 flex items-center justify-between gap-2 text-xs"
                            >
                              <button
                                onClick={() => onInspectEntry(sp)}
                                className="text-left text-stone-200 hover:text-amber-300 font-serif truncate cursor-pointer"
                                title="Inspect full spell description"
                              >
                                {sp.title}
                              </button>
                              <div className="flex items-center gap-1.5 shrink-0 print:hidden">
                                {isSubclassAuto && (
                                  <span
                                    className="text-[9px] font-mono px-1 rounded bg-violet-950 text-violet-300 border border-violet-800/60"
                                    title="Always prepared / granted by archetype"
                                  >
                                    Sub
                                  </span>
                                )}
                                {sp.concentration && (
                                  <button
                                    type="button"
                                    onClick={() => toggleConcentrationSpell(sp.title)}
                                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                      concentratingSpell === sp.title
                                        ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                                        : 'bg-stone-900 border-cyan-900/60 text-cyan-300 hover:border-cyan-500/70 hover:text-cyan-100'
                                    }`}
                                    title={
                                      concentratingSpell === sp.title
                                        ? `Stop concentrating on ${sp.title}`
                                        : `Track active concentration on ${sp.title}`
                                    }
                                  >
                                    {concentratingSpell === sp.title ? 'Conc ✓' : 'C'}
                                  </button>
                                )}
                                {sp.ritual && (
                                  <span className="text-[9px] font-mono text-amber-400" title="Ritual">R</span>
                                )}
                                {isManualSpell && (
                                  <button
                                    onClick={() => onRemoveSpell(sp.id)}
                                    className="text-stone-400 hover:text-rose-400 cursor-pointer"
                                    title={`Remove ${sp.title}`}
                                  >
                                    ×
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-stone-400 italic">
                  No spells added to your grimoire yet. Pick spells in Step 4 to see them here.
                </p>
              )}
            </div>
          )}

          {/* Armory & Attacks with Click-to-Roll */}
          <div className="rounded-2xl border border-stone-800 bg-stone-900/80 p-4 space-y-4 print-card">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="font-serif text-sm font-bold text-stone-200 flex items-center gap-2">
                <CrossedSwords className="w-4 h-4 text-rose-400" />
                <span>Weapons & Actions</span>
              </h3>

              <button
                onClick={() => setShowAddAttack(!showAddAttack)}
                className="px-2.5 py-1 rounded-lg bg-stone-950 hover:bg-stone-800 border border-stone-800 text-[11px] text-amber-400 hover:text-amber-200 flex items-center gap-1 transition-colors cursor-pointer print:hidden"
              >
                <Plus className="w-3 h-3" />
                <span>Add Attack</span>
              </button>
            </div>

            {/* Custom attack form if opened */}
            {showAddAttack && (
              <form onSubmit={handleCreateAttack} className="p-3 rounded-xl bg-stone-950 border border-stone-800 space-y-3 print:hidden">
                <div className="text-xs font-bold text-stone-200">Add Weapon or Spell Attack</div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    placeholder="Attack Name (e.g. Greatsword)"
                    value={newAttackName}
                    onChange={(e) => setNewAttackName(e.target.value)}
                    className="sm:col-span-2 bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-500"
                    required
                  />
                  <input
                    type="number"
                    placeholder="Bonus (+5)"
                    value={newAttackBonus}
                    onChange={(e) => setNewAttackBonus(parseInt(e.target.value, 10) || 0)}
                    className="bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-500"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Dice (1d10+3)"
                    value={newAttackDice}
                    onChange={(e) => setNewAttackDice(e.target.value)}
                    className="bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-500"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Damage Type (e.g. slashing, radiant)"
                    value={newAttackType}
                    onChange={(e) => setNewAttackType(e.target.value)}
                    className="bg-stone-900 border border-stone-700 rounded-lg px-2.5 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-500"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddAttack(false)}
                      className="px-3 py-1 rounded-lg text-xs text-stone-400 hover:text-stone-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1 rounded-lg bg-amber-500 text-stone-950 text-xs font-bold hover:bg-amber-400 cursor-pointer"
                    >
                      Save Attack
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Attacks Table */}
            <div className="space-y-2">
              {allAttacks.map((atk, index) => (
                <div
                  key={`${atk.name}_${index}`}
                  className="p-3 rounded-xl border border-stone-800/90 bg-stone-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm hover:border-amber-900/60 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-serif font-bold text-stone-200 text-sm">{atk.name}</span>
                      <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-stone-900 text-stone-400 border border-stone-800">
                        {atk.type}
                      </span>
                    </div>
                    <div className="text-xs text-stone-400 font-mono mt-0.5">
                      {atk.damageDice} {atk.damageType}
                    </div>
                  </div>

                  {/* Dual Roll Buttons: Attack & Damage */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => rollAttackToHit(atk.name, atk.bonus)}
                      className="px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/80 border border-rose-900 text-rose-300 font-mono text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-inner"
                      title={`Roll ${atk.name} To-Hit attack (1d20${formatModifier(atk.bonus)})`}
                    >
                      <Crosshair className="w-3.5 h-3.5 text-rose-400" />
                      <span>{formatModifier(atk.bonus)} Hit</span>
                    </button>

                    <button
                      onClick={() => rollAttackDamage(atk.name, atk.damageDice, atk.damageType)}
                      className="px-3 py-1.5 rounded-lg bg-amber-950/60 hover:bg-amber-900/80 border border-amber-900 text-amber-300 font-mono text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-inner"
                      title={`Roll ${atk.name} Damage (${atk.damageDice})`}
                    >
                      <Sword className="w-3.5 h-3.5 text-amber-400" />
                      <span>Damage</span>
                    </button>

                    {index >= defaultAttacks.length && (
                      <button
                        onClick={() => onRemoveAttack(state.customAttacks[index - defaultAttacks.length]?.id)}
                        className="p-1.5 text-stone-400 hover:text-rose-400 cursor-pointer print:hidden"
                        title="Delete custom attack"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Armor & Shield Equipment Configuration */}
            <div className="pt-3 border-t border-stone-800/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-stone-400 block">Equipped Armor:</label>
                <select
                  value={state.customArmor}
                  onChange={(e) => onSetArmor(e.target.value)}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs rounded-xl p-2 focus:outline-none focus:border-amber-500"
                >
                  <option value="Unarmored">Unarmored (10 + Dex mod)</option>
                  <option value="Leather">Leather Armor (11 + Dex mod)</option>
                  <option value="Studded Leather">Studded Leather (12 + Dex mod)</option>
                  <option value="Scale Mail">Scale Mail (14 + min(Dex, 2))</option>
                  <option value="Breastplate">Breastplate (14 + min(Dex, 2))</option>
                  <option value="Half Plate">Half Plate (15 + min(Dex, 2))</option>
                  <option value="Ring Mail">Ring Mail (14 flat)</option>
                  <option value="Chain Mail">Chain Mail (16 flat)</option>
                  <option value="Plate">Plate Armor (18 flat)</option>
                </select>
              </div>

              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-stone-300 hover:text-white">
                  <input
                    type="checkbox"
                    checked={state.shieldEquipped}
                    onChange={onToggleShield}
                    className="rounded border-stone-700 text-amber-500 focus:ring-0 bg-stone-950 cursor-pointer"
                  />
                  <span>Equip Shield (+2 AC)</span>
                </label>
              </div>
            </div>
          </div>

          {/* Equipment, Armory Magic Items & Attunement */}
          <div className="rounded-2xl border border-stone-800 bg-stone-900/80 p-4 space-y-4 print-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-3">
              <h3 className="font-serif text-sm font-bold text-stone-200 flex items-center gap-2">
                <Backpack className="w-4 h-4 text-amber-400" />
                <span>Equipment &amp; Armory Relics</span>
              </h3>

              <div className="flex items-center gap-2 print:hidden">
                <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded bg-purple-950/60 border border-purple-700/50 text-purple-200">
                  Attuned {(state.attunedItemIds || []).length}/3
                </span>
                <button
                  type="button"
                  onClick={() => setShowArmoryPicker(!showArmoryPicker)}
                  className="px-2.5 py-1 rounded-lg bg-stone-950 hover:bg-stone-800 border border-stone-800 text-[11px] font-sans text-amber-300 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArcaneSigil className="w-3.5 h-3.5 text-purple-300" />
                  <span>{showArmoryPicker ? 'Close Armory' : 'Attach Relic'}</span>
                </button>
              </div>
            </div>

            {/* Armory Relic Picker */}
            {showArmoryPicker && (
              <div className="p-3 rounded-xl bg-stone-950 border border-stone-800 space-y-2.5 print:hidden">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search 5e Armory items (e.g. Sun Blade, Bag of Holding, Cloak)..."
                    value={armorySearch}
                    onChange={(e) => setArmorySearch(e.target.value)}
                    className="w-full bg-stone-900 border border-stone-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="max-h-44 overflow-y-auto divide-y divide-stone-800/70 rounded-lg border border-stone-800/80 bg-stone-900/50">
                  {filteredArmoryPicker.map(item => {
                    const isEquipped = (state.equippedMagicItemIds || []).includes(item.id);
                    const rc = item.rarity ? getRarityColor(item.rarity) : null;
                    return (
                      <div key={item.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-stone-200 truncate">{item.title}</span>
                            {rc && (
                              <span className={`text-[10px] px-1.5 py-0.2 rounded border shrink-0 ${rc.bg} ${rc.text} ${rc.border}`}>
                                {item.rarity}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-stone-400 truncate">
                            {item.subcategory || item.item_type || 'Magic Item'}
                            {item.attunement ? ' · Requires Attunement' : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onInspectEntry(item)}
                            className="p-1 rounded bg-stone-900 border border-stone-800 text-stone-300 hover:text-amber-300 cursor-pointer"
                            title={`Inspect ${item.title}`}
                          >
                            <BookOpen className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleMagicItem(item.id)}
                            className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                              isEquipped
                                ? 'bg-amber-500 text-stone-950'
                                : 'bg-stone-800 hover:bg-stone-700 text-stone-200'
                            }`}
                          >
                            {isEquipped ? 'Equipped' : 'Add'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Equipped Armory Magic Items */}
            {equippedMagicItems.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-sans font-semibold text-stone-300">
                  Equipped Armory Relics
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {equippedMagicItems.map(item => {
                    const rc = item.rarity ? getRarityColor(item.rarity) : null;
                    const isAttuned = (state.attunedItemIds || []).includes(item.id);
                    const attuneFull = (state.attunedItemIds || []).length >= 3 && !isAttuned;

                    return (
                      <div
                        key={item.id}
                        className={`p-2.5 rounded-xl border flex items-start justify-between gap-2 text-xs ${
                          isAttuned ? 'bg-purple-950/25 border-purple-700/60' : 'bg-stone-950 border-stone-800'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <button
                            type="button"
                            onClick={() => onInspectEntry(item)}
                            className="font-serif font-bold text-stone-100 hover:text-amber-300 text-left truncate block w-full cursor-pointer"
                          >
                            {item.title}
                          </button>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                            {rc && (
                              <span className={`px-1.5 py-0.2 rounded border ${rc.bg} ${rc.text} ${rc.border}`}>
                                {item.rarity}
                              </span>
                            )}
                            {item.attunement && (
                              <button
                                type="button"
                                onClick={() => onToggleAttunement(item.id)}
                                disabled={attuneFull}
                                title={
                                  attuneFull
                                    ? 'Maximum 3 attuned items reached'
                                    : isAttuned
                                    ? 'Unattune item'
                                    : 'Attune item (uses 1 of 3 slots)'
                                }
                                className={`px-1.5 py-0.2 rounded border font-sans cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                  isAttuned
                                    ? 'bg-purple-600 text-white border-purple-400 font-semibold'
                                    : 'bg-stone-900 text-stone-300 border-stone-700 hover:border-purple-500'
                                }`}
                              >
                                {isAttuned ? 'Attuned ✓' : 'Attune'}
                              </button>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleMagicItem(item.id)}
                          className="text-stone-400 hover:text-rose-400 cursor-pointer print:hidden shrink-0"
                          title={`Unequip ${item.title}`}
                        >
                          ×
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {derived.rules.effectiveEquipment.length > 0 ? (
                derived.rules.effectiveEquipment.map((item, idx) => {
                  const manualIdx = (state.equipment || []).indexOf(item);
                  const isManual = manualIdx >= 0;
                  return (
                    <span
                      key={`${item}_${idx}`}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs ${
                        isManual
                          ? 'bg-stone-950 border-stone-800 text-stone-200'
                          : 'bg-amber-950/30 border-amber-900/50 text-amber-200'
                      }`}
                    >
                      <span>{item}</span>
                      {!isManual && (
                        <span className="text-[9px] font-mono text-amber-400/80" title="Auto-granted by background">
                          BG
                        </span>
                      )}
                      {isManual && (
                        <button
                          onClick={() => onRemoveEquipment(manualIdx)}
                          className="text-stone-400 hover:text-rose-400 cursor-pointer print:hidden"
                          title={`Remove ${item}`}
                        >
                          ×
                        </button>
                      )}
                    </span>
                  );
                })
              ) : (
                <span className="text-xs text-stone-400 italic">No gear listed yet.</span>
              )}
            </div>

            <form onSubmit={handleAddEquipmentSubmit} className="flex gap-2 print:hidden">
              <input
                type="text"
                placeholder="Add item, potion, focus, or coin pouch..."
                value={newGearItem}
                onChange={(e) => setNewGearItem(e.target.value)}
                className="flex-1 bg-stone-950 border border-stone-800 rounded-xl px-3 py-1.5 text-xs text-stone-200 placeholder:text-stone-500 focus:outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                disabled={!newGearItem.trim()}
                className="px-3 py-1.5 rounded-xl bg-stone-950 hover:bg-stone-800 disabled:opacity-40 border border-stone-800 text-xs text-amber-300 font-semibold cursor-pointer"
              >
                Add Item
              </button>
            </form>
          </div>

          {/* Features, Fighting Style, Class Options, Feats & Patron */}
          <div className="rounded-2xl border border-stone-800 bg-stone-900/80 p-4 space-y-4 print-card">
            <h3 className="font-serif text-sm font-bold text-stone-200 flex items-center gap-2">
              <DragonShield className="w-4 h-4 text-amber-500" />
              <span>Features, Style, Class Options &amp; Feats</span>
            </h3>

            {/* Proficiencies, Languages & Active Class Resources Strip */}
            {(derived.rules.effectiveArmorProficiencies.length > 0 ||
              derived.rules.effectiveWeapons.length > 0 ||
              derived.rules.effectiveTools.length > 0 ||
              derived.rules.effectiveLanguages.length > 0 ||
              derived.rules.raceProfile.resistances.length > 0 ||
              Boolean(derived.rules.raceProfile.darkvision) ||
              derived.rules.raceProfile.creatureType !== 'Humanoid' ||
              trackableResources.length > 0 ||
              passiveResources.length > 0) && (
              <div className="rounded-xl bg-stone-950/90 border border-stone-800/90 p-3 space-y-2.5 text-[11px]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-stone-300">
                  {derived.rules.raceProfile.creatureType !== 'Humanoid' && (
                    <div>
                      <span className="text-stone-400 font-mono uppercase text-[10px]">Creature Type: </span>
                      <span>{derived.rules.raceProfile.creatureType}</span>
                    </div>
                  )}
                  {derived.rules.raceProfile.darkvision && (
                    <div>
                      <span className="text-stone-400 font-mono uppercase text-[10px]">Senses: </span>
                      <span>Darkvision {derived.rules.raceProfile.darkvision} ft.</span>
                    </div>
                  )}
                  {derived.rules.raceProfile.resistances.length > 0 && (
                    <div>
                      <span className="text-stone-400 font-mono uppercase text-[10px]">Resistances: </span>
                      <span className="text-emerald-300">{derived.rules.raceProfile.resistances.join(', ')}</span>
                    </div>
                  )}
                  {derived.rules.effectiveArmorProficiencies.length > 0 && (
                    <div>
                      <span className="text-stone-400 font-mono uppercase text-[10px]">Armor: </span>
                      <span>{derived.rules.effectiveArmorProficiencies.join(', ')}</span>
                    </div>
                  )}
                  {derived.rules.effectiveWeapons.length > 0 && (
                    <div>
                      <span className="text-stone-400 font-mono uppercase text-[10px]">Weapons: </span>
                      <span>{derived.rules.effectiveWeapons.join(', ')}</span>
                    </div>
                  )}
                  {derived.rules.effectiveTools.length > 0 && (
                    <div>
                      <span className="text-stone-400 font-mono uppercase text-[10px]">Tools: </span>
                      <span>{derived.rules.effectiveTools.join(', ')}</span>
                    </div>
                  )}
                  {derived.rules.effectiveLanguages.length > 0 && (
                    <div>
                      <span className="text-stone-400 font-mono uppercase text-[10px]">Languages: </span>
                      <span>{derived.rules.effectiveLanguages.join(', ')}</span>
                    </div>
                  )}
                </div>

                {trackableResources.length > 0 && (
                  <div className="pt-2 border-t border-stone-900 space-y-1.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                      Trackable Class Resources (Synced with Rest)
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {trackableResources.map(res => {
                        const isLargePool = res.max > 10;
                        const adjustRemaining = (delta: number) => {
                          const nextRemaining = Math.max(0, Math.min(res.max, res.remaining + delta));
                          onSetResourceUsed(res.label, res.max - nextRemaining);
                        };
                        return (
                          <div
                            key={res.label}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border transition-colors ${
                              res.remaining === 0
                                ? 'bg-stone-950 border-stone-800/70 text-stone-400'
                                : 'bg-stone-900 border-stone-700/80 text-stone-200'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-[11px] text-amber-300">
                                {res.label}
                                {res.note ? ` (${res.note})` : ''}
                              </span>
                              <span
                                className={`text-[9px] font-mono uppercase px-1 py-0.5 rounded border ${
                                  res.recharge === 'SR'
                                    ? 'bg-emerald-950/50 border-emerald-800/60 text-emerald-300'
                                    : 'bg-sky-950/50 border-sky-800/60 text-sky-300'
                                }`}
                                title={res.recharge === 'SR' ? 'Restores on Short or Long Rest' : 'Restores on Long Rest'}
                              >
                                {res.recharge}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 print:hidden">
                              {isLargePool && (
                                <button
                                  type="button"
                                  onClick={() => adjustRemaining(-5)}
                                  disabled={res.remaining <= 0}
                                  className="px-1.5 py-0.5 rounded bg-stone-950 hover:bg-stone-800 disabled:opacity-35 border border-stone-800 text-[10px] font-mono tabular-nums cursor-pointer"
                                  title={`Spend 5 ${res.label}`}
                                >
                                  -5
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => adjustRemaining(-1)}
                                disabled={res.remaining <= 0}
                                className="w-5 h-5 rounded bg-stone-950 hover:bg-stone-800 disabled:opacity-35 border border-stone-800 flex items-center justify-center cursor-pointer"
                                title={`Spend 1 ${res.label}`}
                                aria-label={`Spend 1 ${res.label}`}
                              >
                                <Minus className="w-2.5 h-2.5" />
                              </button>
                              <span className="font-mono tabular-nums text-[11px] font-bold px-1 text-stone-100">
                                {res.remaining}/{res.max}
                              </span>
                              <button
                                type="button"
                                onClick={() => adjustRemaining(1)}
                                disabled={res.remaining >= res.max}
                                className="w-5 h-5 rounded bg-stone-950 hover:bg-stone-800 disabled:opacity-35 border border-stone-800 flex items-center justify-center cursor-pointer"
                                title={`Restore 1 ${res.label}`}
                                aria-label={`Restore 1 ${res.label}`}
                              >
                                <Plus className="w-2.5 h-2.5" />
                              </button>
                              {isLargePool && (
                                <button
                                  type="button"
                                  onClick={() => adjustRemaining(5)}
                                  disabled={res.remaining >= res.max}
                                  className="px-1.5 py-0.5 rounded bg-stone-950 hover:bg-stone-800 disabled:opacity-35 border border-stone-800 text-[10px] font-mono tabular-nums cursor-pointer"
                                  title={`Restore 5 ${res.label}`}
                                >
                                  +5
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {passiveResources.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-stone-900">
                    {passiveResources.map(res => (
                      <span
                        key={res.label}
                        className="px-2 py-0.5 rounded bg-stone-900 border border-stone-800 font-mono tabular-nums text-[10px] text-amber-300"
                      >
                        {res.label}: {res.value}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Race & Subrace Ancestry Card */}
              {selectedRace && (
                <div className="p-3 rounded-xl bg-stone-950 border border-stone-800 space-y-2 sm:col-span-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase font-bold text-stone-400 block">
                        Ancestry{derived.rules.raceProfile.activeSubrace ? ` · ${derived.rules.raceProfile.activeSubrace.name}` : ''}
                      </span>
                      <span className="font-serif font-bold text-stone-200 text-xs block">
                        {selectedRace.title}
                        {derived.rules.raceProfile.activeSubrace ? ` (${derived.rules.raceProfile.activeSubrace.name})` : ''}
                      </span>
                    </div>
                    <button
                      onClick={() => onInspectEntry(selectedRace)}
                      className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-amber-400 hover:text-amber-200 transition-colors shrink-0 cursor-pointer print:hidden"
                      title="Read full ancestry traits in rulebook"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {derived.rules.raceProfile.traits.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 border-t border-stone-900">
                      {derived.rules.raceProfile.traits.map(tr => (
                        <div key={`${tr.source}_${tr.name}`} className="text-[11px] text-stone-300 leading-snug">
                          <strong className={tr.source === 'subrace' ? 'text-emerald-300' : 'text-amber-300'}>
                            {tr.name}:
                          </strong>{' '}
                          <span className="text-stone-400">{tr.summary}</span>
                        </div>
                      ))}
                    </div>
                  ) : selectedRace.summary ? (
                    <p className="text-[11px] text-stone-400">{selectedRace.summary}</p>
                  ) : null}
                </div>
              )}

              {/* Class Card */}
              {selectedClass && (
                <div className="p-3 rounded-xl bg-stone-950 border border-stone-800 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-bold text-stone-400 block">Class Features</span>
                    <span className="font-serif font-bold text-stone-200 text-xs truncate block">{selectedClass.title}</span>
                    <p className="text-[11px] text-stone-400 line-clamp-1 mt-0.5">{selectedClass.summary}</p>
                  </div>
                  <button
                    onClick={() => onInspectEntry(selectedClass)}
                    className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-amber-400 hover:text-amber-200 transition-colors shrink-0 cursor-pointer print:hidden"
                    title="Read full class rules & progression in rulebook"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Subclass Card */}
              {selectedSubclass && (
                <div className="p-3 rounded-xl bg-stone-950 border border-stone-800 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-bold text-stone-400 block">
                      {getSubclassTerminology(selectedClass?.title).singular}
                    </span>
                    <span className="font-serif font-bold text-stone-200 text-xs truncate block">{selectedSubclass.title}</span>
                    <p className="text-[11px] text-stone-400 line-clamp-1 mt-0.5">{selectedSubclass.summary}</p>
                  </div>
                  <button
                    onClick={() => onInspectEntry(selectedSubclass)}
                    className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-amber-400 hover:text-amber-200 transition-colors shrink-0 cursor-pointer print:hidden"
                    title="Read subclass tenets & features"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Fighting Style Card */}
              {selectedFightingStyle && (
                <div className="p-3 rounded-xl bg-stone-950 border border-stone-800 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-bold text-emerald-400 block">Fighting Style</span>
                    <span className="font-serif font-bold text-stone-200 text-xs truncate block">{selectedFightingStyle.title}</span>
                    <p className="text-[11px] text-stone-400 line-clamp-1 mt-0.5">{selectedFightingStyle.summary}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 print:hidden">
                    <button
                      onClick={() => onInspectEntry(selectedFightingStyle)}
                      className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-amber-400 hover:text-amber-200 transition-colors cursor-pointer"
                      title="Inspect fighting style"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={onClearFightingStyle}
                      className="p-1 text-stone-400 hover:text-rose-400 text-xs cursor-pointer"
                      title="Clear fighting style"
                    >
                      ×
                    </button>
                  </div>
                </div>
              )}

              {/* Class Options Cards */}
              {selectedClassOptions.map(opt => (
                <div key={opt.id} className="p-3 rounded-xl bg-stone-950 border border-stone-800 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-bold text-cyan-400 block">
                      Class Option{opt.min_level ? ` · Lv ${opt.min_level}` : ''}
                    </span>
                    <span className="font-serif font-bold text-stone-200 text-xs truncate block">{opt.title}</span>
                    {opt.prerequisite && (
                      <span className="text-[10px] text-stone-400 font-mono block truncate">Prereq: {opt.prerequisite}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0 print:hidden">
                    <button
                      onClick={() => onInspectEntry(opt)}
                      className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-amber-400 hover:text-amber-200 transition-colors cursor-pointer"
                      title="Inspect class option"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onRemoveClassOption(opt.id)}
                      className="p-1 text-stone-400 hover:text-rose-400 text-xs cursor-pointer"
                      title={`Remove ${opt.title}`}
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}

              {/* Selected Feats Cards */}
              {selectedFeats.length > 0 ? (
                selectedFeats.map(feat => (
                  <div key={feat.id} className="p-3 rounded-xl bg-stone-950 border border-stone-800 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase font-bold text-amber-400 block">Feat</span>
                      <span className="font-serif font-bold text-stone-200 text-xs truncate block">{feat.title}</span>
                      <p className="text-[11px] text-stone-400 line-clamp-1 mt-0.5">{feat.summary}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 print:hidden">
                      <button
                        onClick={() => onInspectEntry(feat)}
                        className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-amber-400 hover:text-amber-200 transition-colors cursor-pointer"
                        title="Inspect feat details"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onRemoveFeat(feat.id)}
                        className="p-1 text-stone-400 hover:text-rose-400 text-xs cursor-pointer"
                        title={`Remove ${feat.title}`}
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-3 rounded-xl bg-stone-950/50 border border-stone-800/60 flex items-center text-xs text-stone-400 italic">
                  No feats chosen.
                </div>
              )}

              {/* Deity / Patron Card */}
              {selectedDeity && (
                <div className="sm:col-span-2 p-3 rounded-xl bg-stone-950 border border-amber-900/50 flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <DeitySymbolCrest deity={selectedDeity} size="sm" decorative />
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase font-bold text-amber-400 block">
                        Patron Deity · {getCampaignDisplayName(selectedDeity.campaign_id)}
                      </span>
                      <span className="font-serif font-bold text-stone-200 text-xs truncate block">
                        {selectedDeity.title} ({selectedDeity.alignment || 'Unaligned'})
                      </span>
                      <p className="text-[11px] text-stone-400 line-clamp-1 mt-0.5">
                        Domains: {(selectedDeity.domains || []).join(', ')}
                        {selectedDeity.symbol ? ` · Symbol: ${selectedDeity.symbol}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => onInspectEntry(selectedDeity)}
                    className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-amber-400 hover:text-amber-200 transition-colors shrink-0 cursor-pointer print:hidden"
                    title="Read deity lore & tenets"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Notes & Backstory */}
          <div className="rounded-2xl border border-stone-800 bg-stone-900/80 p-4 space-y-2 print-card">
            <h3 className="font-serif text-sm font-bold text-stone-200">
              Character Lore, Quests & Notes
            </h3>
            <textarea
              value={state.notes}
              onChange={(e) => onSetNotes(e.target.value)}
              placeholder="Record your character's personality traits, bonds, sacred relics, or backstory notes..."
              rows={4}
              className="w-full bg-stone-950 border border-stone-800 rounded-xl p-3 text-xs text-stone-200 focus:outline-none focus:border-amber-500 font-sans"
            />
          </div>
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/80 backdrop-blur-sm animate-in fade-in print:hidden">
          <div className="bg-stone-900 border border-amber-900/80 rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h4 className="font-serif text-lg font-bold text-stone-100">
              Reset Character Builder?
            </h4>
            <p className="text-xs text-stone-400 leading-relaxed">
              This will clear your current character selections, scores, and notes back to the starting step. This cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 rounded-xl text-xs text-stone-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowResetConfirm(false);
                  onReset();
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow cursor-pointer"
              >
                Reset Everything
              </button>
            </div>
          </div>
        </div>
      )}

      </div>
    </>
  );
};
