import React, { useState, useMemo, useRef, useEffect } from 'react';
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
  Camera,
  Link2,
  Check,
  X
} from 'lucide-react';
import { D20GothicIcon, CrossedSwords, DragonShield, ArcaneSigil, SpellTome } from '../GothicIcons';
import { DeitySymbolCrest } from '../DeitySymbolCrest';
import { DeityBackdropLayer, EngravedMotifSvg, resolveDeityAtmosphere } from '../DeityBackdrop';
import { resolveHeroFrontispiece } from './builderAtmosphere';
import { PrintableCharacterSheet, PrintSheetEdition } from './PrintableCharacterSheet';
import { useCharacterPortrait, compressImageFile } from '../../utils/mediaStorageUtils';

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

  // Character portrait cameo (stored locally in browser localStorage) & Print Preview
  const { portraitSrc, savePortrait, removePortrait } = useCharacterPortrait(state.id, state.name);
  const userPickedEditionRef = useRef(false);
  const [printEdition, setPrintEdition] = useState<PrintSheetEdition>(() =>
    state.campaignId === 'curse-of-strahd' ? 'crimson' : 'parchment'
  );
  const [showPrintPortrait, setShowPrintPortrait] = useState(true);
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [portraitDialogOpen, setPortraitDialogOpen] = useState(false);
  const [portraitUrlInput, setPortraitUrlInput] = useState('');
  const [portraitError, setPortraitError] = useState<string | null>(null);
  const [portraitBusy, setPortraitBusy] = useState(false);
  const portraitFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!userPickedEditionRef.current) {
      setPrintEdition(state.campaignId === 'curse-of-strahd' ? 'crimson' : 'parchment');
    }
  }, [state.campaignId]);

  useEffect(() => {
    if (!printPreviewOpen && !portraitDialogOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (portraitDialogOpen) {
          setPortraitDialogOpen(false);
        } else if (printPreviewOpen) {
          setPrintPreviewOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [printPreviewOpen, portraitDialogOpen]);

  const heroInitials = useMemo(() => {
    const clean = (state.name || '').trim();
    if (!clean) return selectedClass?.title?.slice(0, 2).toUpperCase() || 'PC';
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }, [state.name, selectedClass?.title]);

  const openPortraitDialog = () => {
    setPortraitError(null);
    setPortraitUrlInput(portraitSrc && /^https?:\/\//i.test(portraitSrc) ? portraitSrc : '');
    setPortraitDialogOpen(true);
  };

  const handlePortraitFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPortraitError(null);
    setPortraitBusy(true);
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 600,
        maxHeight: 750,
        quality: 0.85
      });
      const res = savePortrait(compressed);
      if (!res.ok) {
        setPortraitError(res.error || 'Could not save portrait.');
      } else {
        setPortraitDialogOpen(false);
      }
    } catch (err) {
      setPortraitError(err instanceof Error ? err.message : 'Could not process image file.');
    } finally {
      setPortraitBusy(false);
    }
  };

  const handlePortraitUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPortraitError(null);
    const trimmed = portraitUrlInput.trim();
    if (!trimmed) {
      setPortraitError('Paste an https:// image link or choose a file above.');
      return;
    }
    const res = savePortrait(trimmed);
    if (!res.ok) {
      setPortraitError(res.error || 'Invalid image URL.');
    } else {
      setPortraitDialogOpen(false);
    }
  };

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
        portraitSrc={portraitSrc}
        showPortrait={showPrintPortrait}
        edition={printEdition}
      />
      <div className="space-y-6 print:hidden">
      
      {/* Top Atmospheric Dossier Banner & Header Information */}
      <div className="relative overflow-hidden rounded-md border border-stone-800/90 bg-[#110f0d] p-5 md:p-6 shadow-2xl space-y-4 print-card">
        {(() => {
          const sheetPlate = resolveHeroFrontispiece({
            selectedDeity,
            selectedClass,
            selectedRace,
            selectedBackground,
            campaignId: state.campaignId
          });
          return (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 h-52 overflow-hidden print:hidden ${sheetPlate.fallbackBgClass}`}
            >
              <img
                src={sheetPlate.src}
                alt=""
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover opacity-45 ${sheetPlate.objectPos}`}
              />
              <div className={`absolute inset-0 ${sheetPlate.washClass}`} />
              <div className="absolute inset-0 bg-gradient-to-r from-[#110f0d]/95 via-[#110f0d]/78 to-[#110f0d]/35" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#110f0d] via-[#110f0d]/45 to-[#110f0d]/40" />
            </div>
          );
        })()}

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-stone-800/80 pb-5">
          {/* Portrait Cameo + Identity fields */}
          <div className="flex items-start gap-4 flex-1 min-w-0">
            <button
              type="button"
              onClick={openPortraitDialog}
              className="group relative w-20 h-24 sm:w-24 sm:h-[112px] shrink-0 rounded-xs border border-stone-700/90 hover:border-amber-400/85 bg-[#0d0b09] overflow-hidden shadow-lg transition-colors cursor-pointer print:hidden"
              title={portraitSrc ? 'Change or remove character portrait' : 'Add character portrait'}
              aria-label={portraitSrc ? 'Change character portrait' : 'Add character portrait'}
            >
              {portraitSrc ? (
                <>
                  <img
                    src={portraitSrc}
                    alt={`${state.name || 'Character'} portrait`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                  <span className="absolute inset-x-0 bottom-0 py-1 bg-[#0b0908]/85 border-t border-stone-700/80 text-[10px] font-sans tracking-wide text-amber-200 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                    <Camera className="w-2.5 h-2.5" />
                    Edit
                  </span>
                </>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-1 p-1.5 bg-[#0e0c0a] relative">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-1 border border-dashed border-stone-700/80 group-hover:border-amber-500/50 transition-colors"
                  />
                  <span className="font-fantasy text-xl sm:text-2xl tracking-wider text-stone-400 group-hover:text-amber-200 transition-colors leading-none">
                    {heroInitials}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[9px] font-sans uppercase tracking-[0.12em] text-stone-500 group-hover:text-amber-300/90 transition-colors">
                    <Camera className="w-2.5 h-2.5" />
                    Portrait
                  </span>
                </div>
              )}
            </button>

            <div className="space-y-2 flex-1 min-w-0 drop-shadow-[0_1px_5px_rgba(0,0,0,0.88)]">
            <div className="flex items-center gap-2 text-[11px] font-sans text-stone-400 print:hidden">
              <span className="text-amber-300/90 tracking-[0.12em]">Character Dossier</span>
              <span aria-hidden="true" className="text-stone-600">·</span>
              <span className="font-serif italic text-stone-300">5e Archival Edition</span>
            </div>

            <div className="flex flex-wrap items-baseline gap-3">
              <input
                type="text"
                value={state.name}
                onChange={(e) => onSetName(e.target.value)}
                placeholder="Character Name..."
                className="bg-transparent font-fantasy text-2xl md:text-3xl font-medium text-stone-50 border-b border-transparent hover:border-stone-600 focus:border-amber-400 focus:outline-none min-w-[220px]"
              />
              <input
                type="text"
                value={state.genderOrTitle}
                onChange={(e) => onSetGenderOrTitle(e.target.value)}
                placeholder="Title / Epithet..."
                className="bg-transparent font-serif italic text-base text-amber-200/85 border-b border-transparent hover:border-stone-600 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-300 pt-1 font-sans">
              <span className="text-amber-200 font-medium">
                {selectedRace
                  ? `${selectedRace.title}${derived.rules.raceProfile.activeSubrace ? ` (${derived.rules.raceProfile.activeSubrace.name})` : ''}`
                  : 'Ancestry Unset'}
              </span>
              <span aria-hidden="true" className="text-stone-600">·</span>

              {/* Level Stepper */}
              <span className="inline-flex items-center gap-1.5 text-stone-100 font-medium">
                <button
                  type="button"
                  onClick={() => onSetLevel(derived.level - 1)}
                  disabled={derived.level <= 1}
                  className="w-5 h-5 rounded-xs bg-[#0e0c0a]/85 border border-stone-700 hover:border-amber-400 text-stone-300 disabled:opacity-40 flex items-center justify-center cursor-pointer print:hidden"
                  title="Decrease character level"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="tabular-nums">
                  Level {derived.level} {selectedClass?.title || 'Class Unset'}
                  {selectedSubclass ? ` (${selectedSubclass.title})` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => onSetLevel(derived.level + 1)}
                  disabled={derived.level >= 20}
                  className="w-5 h-5 rounded-xs bg-[#0e0c0a]/85 border border-stone-700 hover:border-amber-400 text-stone-300 disabled:opacity-40 flex items-center justify-center cursor-pointer print:hidden"
                  title="Increase character level"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </span>

              <span aria-hidden="true" className="text-stone-600">·</span>
              <span className="text-stone-300">{selectedBackground?.title || 'Background Unset'}</span>
              {selectedDeity && (
                <>
                  <span aria-hidden="true" className="text-stone-600">·</span>
                  <span className="inline-flex items-center gap-1.5 text-amber-200 font-serif italic">
                    <DeitySymbolCrest deity={selectedDeity} size="xs" decorative />
                    <span>{selectedDeity.title}</span>
                  </span>
                </>
              )}
              {state.campaignId && !selectedDeity && (
                <>
                  <span aria-hidden="true" className="text-stone-600">·</span>
                  <span className="text-stone-300">{getCampaignDisplayName(state.campaignId)}</span>
                </>
              )}
              <span aria-hidden="true" className="text-stone-600">·</span>
              <input
                type="text"
                value={state.alignment}
                onChange={(e) => onSetAlignment(e.target.value)}
                className="bg-[#0e0c0a]/85 px-2 py-0.5 rounded-xs text-[11px] font-mono text-stone-200 border border-stone-700/80 w-28 text-center focus:outline-none focus:border-amber-400"
              />
            </div>
            </div>
          </div>

          {/* Action Tools */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0 print:hidden">
            <button
              type="button"
              onClick={() => setPrintPreviewOpen(true)}
              className="px-3.5 py-2 rounded-sm bg-amber-400 text-stone-950 hover:bg-amber-300 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Preview archival folio and print or save as PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="px-3 py-2 rounded-sm bg-[#0e0c0a]/85 backdrop-blur-xs hover:bg-stone-900 border border-stone-700/85 text-stone-200 text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Download portable Markdown character sheet (.md)"
            >
              <FileText className="w-3.5 h-3.5 text-amber-300" />
              <span>Export .md</span>
            </button>

            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="px-3 py-2 rounded-sm bg-[#0e0c0a]/85 backdrop-blur-xs hover:bg-stone-900 border border-stone-700/85 text-stone-200 text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Copy Markdown character sheet to clipboard"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedMarkdown ? 'Copied!' : 'Copy MD'}</span>
            </button>

            <button
              type="button"
              onClick={copyShareLink}
              className="px-3 py-2 rounded-sm bg-[#0e0c0a]/85 backdrop-blur-xs hover:bg-stone-900 border border-stone-700/85 text-stone-200 text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Copy shareable URL link with your build"
            >
              <Share2 className="w-3.5 h-3.5 text-cyan-300" />
              <span>{copiedLink ? 'Copied!' : 'Share'}</span>
            </button>

            <button
              type="button"
              onClick={handleSaveHeroClick}
              className="px-3 py-2 rounded-sm bg-[#0e0c0a]/85 backdrop-blur-xs hover:bg-stone-900 border border-stone-700/85 text-amber-200 text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Save hero to local roster"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>{savedFeedback ? 'Saved!' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={handleShortRestClick}
              className="px-3 py-2 rounded-sm bg-[#0e0c0a]/85 backdrop-blur-xs hover:bg-[#1a150e] border border-stone-700/85 hover:border-amber-600/60 text-amber-200 text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Take a Short Rest (restores Pact Magic slots & lets you spend Hit Dice)"
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Short Rest</span>
            </button>

            <button
              type="button"
              onClick={handleLongRestClick}
              className="px-3 py-2 rounded-sm bg-[#0e0c0a]/85 backdrop-blur-xs hover:bg-[#161320] border border-stone-700/85 hover:border-violet-500/60 text-violet-200 text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Restore HP, Hit Dice & expended spell slots"
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Long Rest</span>
            </button>

            {/* Secondary Backup Menu (JSON Export/Import + Reset) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowJsonMenu(!showJsonMenu)}
                className="p-2 rounded-sm bg-[#0e0c0a]/85 backdrop-blur-xs hover:bg-stone-900 border border-stone-700/85 text-stone-300 hover:text-stone-100 text-xs transition-colors cursor-pointer"
                title="Backup JSON & Reset options"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {showJsonMenu && (
                <div className="absolute right-0 mt-2 w-52 rounded-sm bg-[#12100e] border border-stone-700/90 shadow-2xl p-1 z-40 space-y-0.5 text-xs">
                  <button
                    type="button"
                    onClick={downloadJsonBackup}
                    className="w-full px-3 py-2 rounded-xs text-left text-stone-200 hover:bg-stone-800/80 flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-stone-400" />
                    <span>Export Backup (.json)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => jsonInputRef.current?.click()}
                    className="w-full px-3 py-2 rounded-xs text-left text-stone-200 hover:bg-stone-800/80 flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-stone-400" />
                    <span>Import Backup (.json)</span>
                  </button>
                  <div className="border-t border-stone-800 my-1" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowJsonMenu(false);
                      setShowResetConfirm(true);
                    }}
                    className="w-full px-3 py-2 rounded-xs text-left text-rose-300 hover:bg-rose-950/50 flex items-center gap-2 cursor-pointer"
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
          <div className="relative z-10 px-3.5 py-2.5 rounded-sm bg-[#1c1012] border border-rose-800/70 text-xs text-rose-200 flex items-center justify-between print:hidden">
            <span>{importError}</span>
            <button type="button" onClick={() => setImportError(null)} className="underline underline-offset-4 text-rose-200 hover:text-stone-50 cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {restFeedback && (
          <div className="relative z-10 px-3.5 py-2 rounded-sm bg-[#1a150e] border border-amber-700/50 text-xs font-serif italic text-amber-200 print:hidden">
            {restFeedback}
          </div>
        )}

        {/* Core Vitals Quad: Monolithic Hairline Combat Ledger */}
        <div className="relative z-10 border border-stone-800/85 rounded-md overflow-hidden bg-stone-800/55 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px">
          {/* Hit Points */}
          <div className="p-4 bg-[#151011] flex flex-col justify-between gap-2.5 print-card">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10.5px] font-mono text-rose-300/90 block">Hit Points</span>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-2xl font-mono font-medium tabular-nums text-stone-50">{effectiveCurrentHp}</span>
                  <span className="text-xs font-mono tabular-nums text-stone-400">/ {derived.maxHp}</span>
                  {state.tempHp > 0 && (
                    <span className="text-[10.5px] font-mono tabular-nums text-cyan-300">
                      +{state.tempHp} tmp
                    </span>
                  )}
                </div>
                <span className="text-[10.5px] font-mono tabular-nums text-stone-400 block mt-0.5">
                  HD {hitDiceRemaining}/{derived.level}{derived.hitDie} · PB +{derived.proficiencyBonus}
                </span>
              </div>
              <button
                type="button"
                onClick={rollHitDie}
                className="px-2.5 py-1.5 rounded-sm bg-[#1e1416] hover:bg-[#2a1a1d] border border-rose-900/60 hover:border-rose-600/60 text-rose-200 text-xs flex flex-col items-center gap-0.5 transition-colors cursor-pointer print:hidden shrink-0"
                title={
                  hitDiceRemaining > 0
                    ? `Spend 1 Hit Die (${hitDiceRemaining} left) & heal 1${derived.hitDie}${formatModifier(derived.modifiers.con)}`
                    : `No Hit Dice left until Long Rest (still rolls 1${derived.hitDie}${formatModifier(derived.modifiers.con)})`
                }
              >
                <Heart className="w-3.5 h-3.5 text-rose-400" />
                <span className="text-[9.5px] font-mono">{hitDiceRemaining > 0 ? 'Heal HD' : 'Roll'}</span>
              </button>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-stone-800/75 text-[10px] font-mono print:hidden">
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => adjustCurrentHp(-5)} className="px-1.5 py-0.5 rounded-xs bg-[#0e0c0a] hover:bg-[#261417] text-rose-300 border border-stone-800 hover:border-rose-800/70 cursor-pointer tabular-nums">-5</button>
                  <button type="button" onClick={() => adjustCurrentHp(-1)} className="px-1.5 py-0.5 rounded-xs bg-[#0e0c0a] hover:bg-[#261417] text-rose-300 border border-stone-800 hover:border-rose-800/70 cursor-pointer tabular-nums">-1</button>
                  <button type="button" onClick={() => adjustCurrentHp(1)} className="px-1.5 py-0.5 rounded-xs bg-[#0e0c0a] hover:bg-[#211a10] text-amber-300 border border-stone-800 hover:border-amber-700/70 cursor-pointer tabular-nums">+1</button>
                  <button type="button" onClick={() => adjustCurrentHp(5)} className="px-1.5 py-0.5 rounded-xs bg-[#0e0c0a] hover:bg-[#211a10] text-amber-300 border border-stone-800 hover:border-amber-700/70 cursor-pointer tabular-nums">+5</button>
                </div>
                <label className="flex items-center gap-1 text-stone-400" title="Temporary Hit Points (absorbed first on damage)">
                  <span>Tmp</span>
                  <input
                    type="number"
                    min={0}
                    value={state.tempHp}
                    onChange={(e) => onSetTempHp(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-10 bg-[#0e0c0a] border border-stone-800 rounded-xs px-1 py-0.5 text-center text-cyan-200 tabular-nums focus:outline-none focus:border-cyan-400/70"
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
                  className="w-20 bg-[#0e0c0a] border border-stone-800 rounded-xs px-1.5 py-0.5 text-center text-stone-100 placeholder:text-stone-500 tabular-nums focus:outline-none focus:border-amber-400/70"
                />
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => applyExactHpDelta(-1)}
                    disabled={!exactHpAmount || parseInt(exactHpAmount, 10) <= 0}
                    title="Apply exact damage (absorbs Temp HP first)"
                    className="px-1.5 py-0.5 rounded-xs bg-[#241316] hover:bg-[#31181c] text-rose-200 border border-rose-800/60 font-medium disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                  >
                    −Dmg
                  </button>
                  <button
                    type="button"
                    onClick={() => applyExactHpDelta(1)}
                    disabled={!exactHpAmount || parseInt(exactHpAmount, 10) <= 0}
                    title="Apply exact healing"
                    className="px-1.5 py-0.5 rounded-xs bg-[#211a10] hover:bg-[#2d2315] text-amber-200 border border-amber-700/60 font-medium disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                  >
                    +Heal
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Armor Class */}
          <div className="p-4 bg-[#12100e] flex items-start justify-between gap-2 print-card" title={derived.acBreakdown}>
            <div className="min-w-0">
              <span className="text-[10.5px] font-mono text-amber-300/90 block">Armor Class</span>
              <span className="text-2xl font-mono font-medium tabular-nums text-stone-50 block mt-0.5">{derived.armorClass}</span>
              <span className="text-[11px] font-serif italic text-stone-400 block mt-1 leading-snug line-clamp-2">
                {derived.acBreakdown}
              </span>
            </div>
            <Shield className="w-4 h-4 text-amber-300/70 mt-0.5 shrink-0 print:hidden" />
          </div>

          {/* Initiative */}
          <div className="p-4 bg-[#12100e] flex items-start justify-between gap-2 print-card">
            <div className="min-w-0">
              <span className="text-[10.5px] font-mono text-cyan-300/90 block">Initiative</span>
              <span className="text-2xl font-mono font-medium tabular-nums text-stone-50 block mt-0.5">{formatModifier(derived.initiative)}</span>
              <span className="text-[11px] font-serif italic text-stone-400 block mt-1 truncate">
                {derived.initiativeNote || 'Dexterity Modifier'}
              </span>
            </div>
            <button
              type="button"
              onClick={rollInitiative}
              className="px-2.5 py-1.5 rounded-sm bg-[#10181c] hover:bg-[#162228] border border-cyan-900/60 hover:border-cyan-500/60 text-cyan-200 text-xs flex flex-col items-center gap-0.5 transition-colors cursor-pointer print:hidden shrink-0"
              title="Roll Initiative check"
            >
              <Zap className="w-3.5 h-3.5 text-cyan-300" />
              <span className="text-[9.5px] font-mono">Roll</span>
            </button>
          </div>

          {/* Speed & Perception */}
          <div className="p-4 bg-[#12100e] flex flex-col justify-between gap-2.5 print-card">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10.5px] font-mono text-stone-400 block">Speed · Senses</span>
                <span className="text-2xl font-mono font-medium tabular-nums text-stone-50 block mt-0.5">{derived.speed}</span>
                <span className="text-[11px] font-sans text-stone-400 block mt-1">
                  Pass. Perception{' '}
                  <strong className="font-mono tabular-nums text-amber-200 font-semibold">{derived.passivePerception}</strong>
                </span>
              </div>
              <Eye className="w-4 h-4 text-stone-500 mt-0.5 shrink-0 print:hidden" />
            </div>

            <div className="flex items-center justify-between text-[10.5px] font-mono text-stone-400 pt-2 border-t border-stone-800/75 print:hidden">
              <span className="font-sans">Misc HP bonus</span>
              <div className="inline-flex items-center border border-stone-800 rounded-xs bg-[#0e0c0a] overflow-hidden">
                <button
                  type="button"
                  onClick={() => onSetHpBonus(state.hpModifierBonus - 1)}
                  className="px-1.5 py-0.5 hover:bg-stone-800 text-stone-300 cursor-pointer"
                >
                  −
                </button>
                <span className="w-7 text-center text-stone-100 tabular-nums border-x border-stone-800 py-0.5">
                  {formatModifier(state.hpModifierBonus)}
                </span>
                <button
                  type="button"
                  onClick={() => onSetHpBonus(state.hpModifierBonus + 1)}
                  className="px-1.5 py-0.5 hover:bg-stone-800 text-stone-300 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Active Concentration Status / Auto-DC Check Strip */}
        {(concentratingSpell || concCheckPrompt) && (
          <div className="relative z-10 px-4 py-2.5 rounded-sm border border-cyan-800/55 bg-[#10171a] flex flex-wrap items-center justify-between gap-2.5 text-xs font-sans print:hidden">
            <div className="flex flex-wrap items-center gap-2 text-cyan-100 min-w-0">
              <ShieldAlert className="w-4 h-4 text-cyan-300 shrink-0" />
              {concCheckPrompt ? (
                <span>
                  {concCheckPrompt.droppedToZero ? (
                    <>
                      <strong className="text-rose-300">0 HP reached</strong> · Concentration on{' '}
                      <strong className="text-cyan-100 font-serif">{concCheckPrompt.spellName}</strong> broken
                    </>
                  ) : (
                    <>
                      <strong>Concentration Check</strong> ({concCheckPrompt.spellName}) ·{' '}
                      <span className="font-mono tabular-nums font-semibold text-cyan-200">
                        DC {concCheckPrompt.dc} CON Save
                      </span>{' '}
                      <span className="font-mono tabular-nums text-stone-400">
                        ({concCheckPrompt.damage} dmg)
                      </span>
                    </>
                  )}
                </span>
              ) : (
                <span>
                  <span className="text-cyan-300 font-medium">Concentrating:</span>{' '}
                  <strong className="text-stone-100 font-serif">{concentratingSpell}</strong>
                  <span className="text-stone-400 ml-2 text-[11px] font-serif italic">
                    Damage calculates DC automatically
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
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-[#16252b] hover:bg-[#1d3139] border border-cyan-500/60 text-cyan-100 text-[11px] font-mono tabular-nums font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <D20GothicIcon className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Roll CON ({formatModifier(derived.savingThrows.con.bonus)})</span>
                </button>
              )}
              {concCheckPrompt && !concCheckPrompt.droppedToZero && (
                <button
                  type="button"
                  onClick={() => setConcCheckPrompt(null)}
                  className="px-2.5 py-1 rounded-sm bg-[#1f1910] hover:bg-[#2a2215] border border-amber-700/60 text-amber-200 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0"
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
                className="px-2.5 py-1 rounded-sm bg-[#241316] hover:bg-[#31181c] border border-rose-800/60 text-rose-200 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0"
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
          <div className="relative z-10 px-4 py-3 rounded-sm border border-rose-800/70 bg-[#190f11] flex flex-wrap items-center justify-between gap-3 text-xs font-sans print:hidden">
            <div className="flex flex-wrap items-center gap-4">
              <div className="space-y-0.5">
                <div className="font-fantasy font-medium text-rose-200 tracking-wide flex items-center gap-2">
                  <span>Death Saving Throws</span>
                  {deathSaves.successes >= 3 && (
                    <span className="text-[11px] font-mono text-amber-300">
                      · Stabilized
                    </span>
                  )}
                  {deathSaves.failures >= 3 && (
                    <span className="text-[11px] font-mono text-rose-300">
                      · Fallen (3 Failures)
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-serif italic text-stone-400">
                  DC 10 d20 · Nat 20 restores 1 HP · Nat 1 counts as 2 failures
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 pl-3 border-l border-rose-900/50">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-amber-200">Successes</span>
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
                        className={`w-4 h-4 rounded-xs border transition-colors cursor-pointer ${
                          filled
                            ? 'bg-amber-400 border-amber-200'
                            : 'bg-[#0e0c0a] border-amber-800/70 hover:border-amber-400'
                        }`}
                      />
                    );
                  })}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-rose-300">Failures</span>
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
                        className={`w-4 h-4 rounded-xs border transition-colors cursor-pointer ${
                          filled
                            ? 'bg-rose-500 border-rose-300'
                            : 'bg-[#0e0c0a] border-rose-800/70 hover:border-rose-400'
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[#2a1518] hover:bg-[#381b20] border border-rose-600/60 text-rose-100 text-[11px] font-mono font-semibold disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
              >
                <D20GothicIcon className="w-3.5 h-3.5 text-rose-200" />
                <span>Roll Death Save</span>
              </button>
              <button
                type="button"
                onClick={() => setDeathSaves({ successes: 0, failures: 0 })}
                className="px-2.5 py-1.5 rounded-sm bg-[#0e0c0a] hover:bg-stone-900 border border-stone-800 text-stone-300 text-[11px] font-sans cursor-pointer whitespace-nowrap shrink-0"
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

          {/* Ability Scores & Saving Throws Ledger */}
          <div className="folio-sheet rounded-md border border-stone-800/85 overflow-hidden print-card">
            <div className="px-4 py-3 border-b border-stone-800/80 bg-[#0e0c0a] flex items-center justify-between">
              <h3 className="font-fantasy text-sm font-medium text-amber-200 tracking-wide flex items-center gap-2">
                <D20GothicIcon className="w-4 h-4 text-amber-300/90" />
                <span>Attributes &amp; Saving Throws</span>
              </h3>
              <span className="text-[10.5px] font-serif italic text-stone-500">Click to roll</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-px bg-stone-800/55">
              {(['str', 'dex', 'con', 'int', 'wis', 'cha'] as AbilityKey[]).map((ability) => {
                const score = derived.finalAbilities[ability];
                const mod = derived.modifiers[ability];
                const save = derived.savingThrows[ability];

                return (
                  <div
                    key={ability}
                    className="p-3.5 bg-[#12100e] space-y-2.5"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-fantasy font-medium text-stone-200 tracking-wide">
                        {ABILITY_LABELS[ability].name}
                      </span>
                      <span className="text-sm font-mono font-medium tabular-nums text-stone-50">
                        {score}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => rollCheck(ability, ABILITY_LABELS[ability].name)}
                        className="flex-1 py-1.5 px-2 rounded-xs bg-[#0e0c0a] hover:bg-[#1c1711] border border-stone-800 hover:border-amber-600/60 text-xs font-mono tabular-nums font-semibold text-amber-300 hover:text-amber-100 flex items-center justify-center transition-colors cursor-pointer"
                        title={`Roll ${ABILITY_LABELS[ability].name} Check (${formatModifier(mod)})`}
                      >
                        {formatModifier(mod)}
                      </button>

                      <button
                        type="button"
                        onClick={() => rollSave(ability, ABILITY_LABELS[ability].name)}
                        className={`py-1.5 px-2 rounded-xs text-xs font-mono tabular-nums font-medium border transition-colors flex items-center gap-1 cursor-pointer ${
                          save.proficient
                            ? 'bg-[#1b150e] text-amber-200 border-amber-700/60 hover:bg-[#261e13]'
                            : 'bg-[#0e0c0a] text-stone-400 border-stone-800 hover:bg-stone-900 hover:text-stone-200'
                        }`}
                        title={`Roll ${ABILITY_LABELS[ability].name} Save (${formatModifier(save.bonus)}) ${save.proficient ? '(Proficient)' : ''}`}
                      >
                        {save.proficient && <span className="text-amber-400 text-[8px] leading-none" aria-hidden="true">◆</span>}
                        <span>Sv {formatModifier(save.bonus)}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Trained Skills List w/ Automated Sources, Expertise & Jack of All Trades */}
          <div className="folio-sheet rounded-md border border-stone-800/85 overflow-hidden print-card">
            <div className="px-4 py-3 border-b border-stone-800/80 bg-[#0e0c0a] flex items-baseline justify-between gap-2">
              <h3 className="font-fantasy text-sm font-medium text-stone-100 tracking-wide flex items-center gap-2">
                <ArcaneSigil className="w-4 h-4 text-amber-300/90" />
                <span>Skills Ledger</span>
                <span className="font-mono text-[11px] tabular-nums text-amber-300/90">
                  {derived.rules.effectiveSkills.length}P
                  {derived.rules.effectiveExpertSkills.length > 0 ? ` · ${derived.rules.effectiveExpertSkills.length}E` : ''}
                </span>
              </h3>
              <span className="text-[10.5px] text-stone-400 font-mono tabular-nums">
                PB +{derived.proficiencyBonus}{joatBonus > 0 ? ` · JoAT +${joatBonus}` : ''}
              </span>
            </div>

            <div className="divide-y divide-stone-800/50 bg-[#12100e] max-h-[460px] overflow-y-auto">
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
                    className="py-1.5 px-3.5 flex items-center justify-between text-xs hover:bg-[#181511] transition-colors group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={isProf}
                        disabled={isAuto}
                        onChange={() => onToggleSkill(skill.name)}
                        className="rounded-xs border-stone-700 text-amber-400 focus:ring-0 focus:ring-offset-0 bg-[#0e0c0a] cursor-pointer disabled:opacity-80"
                        title={isAuto ? `Granted by ${autoEntry!.sources.join(', ')}` : 'Toggle bonus proficiency (+PB)'}
                      />
                      <button
                        type="button"
                        onClick={() => onToggleSkillExpertise(skill.name)}
                        className={`w-4 h-4 rounded-xs text-[9px] font-mono font-bold border transition-colors flex items-center justify-center cursor-pointer shrink-0 ${
                          isExpert
                            ? 'bg-amber-400 text-stone-950 border-amber-300'
                            : 'bg-[#0e0c0a] text-stone-500 border-stone-800 hover:text-amber-300 hover:border-stone-700 print:hidden'
                        }`}
                        title="Toggle Expertise (2× Proficiency Bonus)"
                      >
                        E
                      </button>
                      <span className={`font-sans truncate ${isExpert ? 'font-semibold text-amber-100' : isProf ? 'font-medium text-amber-200/95' : 'text-stone-300'}`}>
                        {skill.name}
                      </span>
                      <span className="text-[10px] font-mono text-stone-500">
                        {ABILITY_LABELS[skill.ability].abbr}
                      </span>
                      {autoEntry && (
                        <span className="text-[10px] font-serif italic text-amber-300/70 truncate max-w-[78px]" title={`Granted by ${autoEntry.sources.join(', ')}`}>
                          {autoEntry.sources[0]}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => rollSkill(skill.name, skill.ability)}
                      className="px-2 py-0.5 rounded-xs bg-[#0e0c0a] group-hover:bg-[#1f1911] border border-stone-800 group-hover:border-amber-700/60 font-mono tabular-nums text-[11px] font-medium text-stone-200 group-hover:text-amber-200 transition-colors cursor-pointer shrink-0"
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

          {/* Spellcasting & Spellbook Ledger */}
          {showSpellcastingPanel && (
            <div className="folio-sheet rounded-md border border-stone-800/85 overflow-hidden print-card">
              <div className="px-4 py-3 border-b border-stone-800/80 bg-[#110f15] flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-fantasy text-sm font-medium text-violet-200 tracking-wide flex items-center gap-2">
                  <SpellTome className="w-4 h-4 text-violet-300" />
                  <span>Spellcasting &amp; Grimoire</span>
                </h3>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-stone-300">
                  {derived.allowsSpellcastingChoice && (
                    <select
                      value={derived.spellcastingAbility || 'cha'}
                      onChange={(e) => onSetSpellcastingAbility(e.target.value as AbilityKey)}
                      className="bg-[#0c0a0e] border border-violet-800/60 text-violet-200 rounded-xs px-2 py-0.5 text-[11px] focus:outline-none cursor-pointer print:hidden"
                      title="Choose Spellcasting Ability"
                    >
                      <option value="int">INT</option>
                      <option value="wis">WIS</option>
                      <option value="cha">CHA</option>
                    </select>
                  )}
                  {derived.spellSaveDc !== undefined && (
                    <>
                      <span className="text-violet-200 font-semibold">DC {derived.spellSaveDc}</span>
                      <span className="text-violet-200 font-semibold">Atk {formatModifier(derived.spellAttackBonus || 0)}</span>
                    </>
                  )}
                  {derived.cantripsKnown > 0 && (
                    <span>Cantrips {derived.cantripsKnown}</span>
                  )}
                  {derived.spellsKnown !== null && derived.spellsKnown > 0 && (
                    <span>Known {derived.spellsKnown}</span>
                  )}
                  {derived.preparedSpellLimit !== null && (
                    <span>Prep {derived.preparedSpellLimit}</span>
                  )}
                  <span className="text-stone-400">Cantrip ×{getCantripDiceCount(derived.level)}</span>
                </div>
              </div>

              <div className="p-4 space-y-4 bg-[#12100e]">
                {/* Innate Spells from Ancestry & Feats */}
                {(derived.rules.innateSpells.length > 0 || derived.rules.raceProfile.innateSpells.some(s => s.minLevel > derived.level)) && (
                  <div className="rounded-sm bg-[#121016] border border-violet-800/40 px-3.5 py-2.5 space-y-1.5">
                    <div className="text-[10.5px] font-mono text-violet-300/90">
                      Innate Magic · Ancestry &amp; Feats
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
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
                            className="font-serif text-violet-200 hover:text-stone-50 underline underline-offset-4 decoration-violet-500/40 transition-colors cursor-pointer"
                            title={`Inspect ${spellEntry.title}`}
                          >
                            {sp.name} <span className="text-[10px] font-sans text-stone-400">({sp.source})</span>
                          </button>
                        ) : (
                          <span key={`${sp.name}_${i}`} className="font-serif text-violet-200/90">
                            {sp.name} <span className="text-[10px] font-sans text-stone-400">({sp.source})</span>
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
                              className="font-serif text-stone-400 hover:text-violet-200 transition-colors cursor-pointer"
                              title={`Inspect ${spellEntry.title}`}
                            >
                              {sp.name} <span className="text-[10px] font-mono text-stone-500">(Lv {sp.minLevel})</span>
                            </button>
                          ) : (
                            <span key={`future_${sp.name}_${i}`} className="font-serif text-stone-500">
                              {sp.name} <span className="text-[10px] font-mono">(Lv {sp.minLevel})</span>
                            </span>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* Interactive Spell Slot Tracker */}
                {Object.keys(derived.spellSlots.slots).length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-serif italic text-stone-400">
                      {derived.spellSlots.casterType === 'pact' ? 'Pact Magic slots · restore on Short Rest' : 'Spell slots · click pips to expend or recover'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(derived.spellSlots.slots)
                        .sort(([a], [b]) => Number(a) - Number(b))
                        .map(([lvlStr, maxSlots]) => {
                          const slotLvl = Number(lvlStr);
                          const used = Math.min(maxSlots, state.usedSpellSlots[slotLvl] || 0);
                          return (
                            <div
                              key={slotLvl}
                              className="px-2.5 py-1.5 rounded-sm bg-[#0e0c0a] border border-stone-800/90 flex items-center gap-2"
                            >
                              <span className="text-[10.5px] font-mono tabular-nums text-violet-300">
                                Lv {slotLvl}
                              </span>
                              <div className="flex items-center gap-1">
                                {Array.from({ length: maxSlots }).map((_, idx) => {
                                  const isExpended = idx < used;
                                  return (
                                    <button
                                      type="button"
                                      key={idx}
                                      onClick={() => onToggleSpellSlot(slotLvl, idx)}
                                      aria-label={`Level ${slotLvl} slot ${idx + 1} (${isExpended ? 'expended' : 'available'})`}
                                      className={`w-3.5 h-3.5 rounded-xs border transition-colors cursor-pointer ${
                                        isExpended
                                          ? 'bg-[#14120f] border-stone-700/80 opacity-45'
                                          : 'bg-violet-400 border-violet-200'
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

                {/* Selected Spells Ledger */}
                {spellsByLevel.length > 0 ? (
                  <div className="space-y-3">
                    {spellsByLevel.map(([lvl, list]) => (
                      <div key={lvl} className="space-y-1.5">
                        <div className="text-[10.5px] font-mono text-stone-400">
                          {lvl === 0 ? 'Cantrips' : `Level ${lvl} Spells`}
                        </div>
                        <div className="border border-stone-800/80 rounded-sm overflow-hidden bg-stone-800/55 grid grid-cols-1 sm:grid-cols-2 gap-px">
                          {list.map(sp => {
                            const isManualSpell = state.selectedSpellIds.includes(sp.id);
                            const isSubclassAuto = !isManualSpell && subclassBonusSpellIds.has(sp.id);
                            return (
                              <div
                                key={sp.id}
                                className="px-3 py-2 bg-[#0e0c0a] hover:bg-[#16131a] flex items-center justify-between gap-2 text-xs transition-colors"
                              >
                                <button
                                  type="button"
                                  onClick={() => onInspectEntry(sp)}
                                  className="text-left text-stone-200 hover:text-amber-200 font-serif truncate cursor-pointer"
                                  title="Inspect full spell description"
                                >
                                  {sp.title}
                                </button>
                                <div className="flex items-center gap-1.5 shrink-0 print:hidden">
                                  {isSubclassAuto && (
                                    <span
                                      className="text-[9.5px] font-serif italic text-violet-300/85"
                                      title="Always prepared / granted by archetype"
                                    >
                                      Domain
                                    </span>
                                  )}
                                  {sp.concentration && (
                                    <button
                                      type="button"
                                      onClick={() => toggleConcentrationSpell(sp.title)}
                                      className={`text-[9.5px] font-mono font-semibold px-1.5 py-0.5 rounded-xs border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                        concentratingSpell === sp.title
                                          ? 'bg-cyan-400/20 border-cyan-400 text-cyan-100'
                                          : 'bg-[#12100e] border-cyan-900/60 text-cyan-300 hover:border-cyan-500/70'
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
                                    <span className="text-[10px] font-mono text-amber-300/90" title="Ritual">R</span>
                                  )}
                                  {isManualSpell && (
                                    <button
                                      type="button"
                                      onClick={() => onRemoveSpell(sp.id)}
                                      className="text-stone-500 hover:text-rose-300 cursor-pointer"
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
                  <p className="text-xs font-serif italic text-stone-400">
                    No spells added to your grimoire yet. Pick spells in Chapter 04 to populate this ledger.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Armory & Attacks with Click-to-Roll */}
          <div className="folio-sheet rounded-md border border-stone-800/85 overflow-hidden print-card">
            <div className="px-4 py-3 border-b border-stone-800/80 bg-[#0e0c0a] flex items-center justify-between">
              <h3 className="font-fantasy text-sm font-medium text-stone-100 tracking-wide flex items-center gap-2">
                <CrossedSwords className="w-4 h-4 text-rose-300/90" />
                <span>Weapons &amp; Actions</span>
              </h3>

              <button
                type="button"
                onClick={() => setShowAddAttack(!showAddAttack)}
                className="px-2.5 py-1 rounded-sm bg-[#14120f] hover:bg-stone-800 border border-stone-800 text-[11px] font-sans text-amber-200 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 print:hidden"
              >
                <Plus className="w-3 h-3" />
                <span>Add Attack</span>
              </button>
            </div>

            {/* Custom attack form if opened */}
            {showAddAttack && (
              <form onSubmit={handleCreateAttack} className="p-4 bg-[#0f0d0b] border-b border-stone-800/80 space-y-3 print:hidden">
                <div className="text-xs font-fantasy font-medium text-amber-200 tracking-wide">Add Weapon or Spell Attack</div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    placeholder="Attack Name (e.g. Greatsword)"
                    value={newAttackName}
                    onChange={(e) => setNewAttackName(e.target.value)}
                    className="sm:col-span-2 bg-[#14120f] border border-stone-800 rounded-sm px-2.5 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-400/70"
                    required
                  />
                  <input
                    type="number"
                    placeholder="Bonus (+5)"
                    value={newAttackBonus}
                    onChange={(e) => setNewAttackBonus(parseInt(e.target.value, 10) || 0)}
                    className="bg-[#14120f] border border-stone-800 rounded-sm px-2.5 py-1.5 text-xs font-mono text-stone-100 focus:outline-none focus:border-amber-400/70"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Dice (1d10+3)"
                    value={newAttackDice}
                    onChange={(e) => setNewAttackDice(e.target.value)}
                    className="bg-[#14120f] border border-stone-800 rounded-sm px-2.5 py-1.5 text-xs font-mono text-stone-100 focus:outline-none focus:border-amber-400/70"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Damage Type (e.g. slashing, radiant)"
                    value={newAttackType}
                    onChange={(e) => setNewAttackType(e.target.value)}
                    className="bg-[#14120f] border border-stone-800 rounded-sm px-2.5 py-1.5 text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-400/70"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddAttack(false)}
                      className="px-3 py-1.5 rounded-sm text-xs text-stone-400 hover:text-stone-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-sm bg-amber-400 text-stone-950 text-xs font-semibold hover:bg-amber-300 cursor-pointer"
                    >
                      Save Attack
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Attacks Ledger */}
            <div className="divide-y divide-stone-800/60 bg-[#12100e]">
              {allAttacks.map((atk, index) => (
                <div
                  key={`${atk.name}_${index}`}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#171411] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-fantasy font-medium text-stone-100 text-sm">{atk.name}</span>
                      <span className="text-[10.5px] font-serif italic text-stone-500">
                        {atk.type}
                      </span>
                    </div>
                    <div className="text-xs text-stone-400 font-mono tabular-nums mt-0.5">
                      {atk.damageDice} {atk.damageType}
                    </div>
                  </div>

                  {/* Dual Roll Buttons: Attack & Damage */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => rollAttackToHit(atk.name, atk.bonus)}
                      className="px-3 py-1.5 rounded-sm bg-[#211316] hover:bg-[#2d191d] border border-rose-900/70 hover:border-rose-600/60 text-rose-200 font-mono tabular-nums text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      title={`Roll ${atk.name} To-Hit attack (1d20${formatModifier(atk.bonus)})`}
                    >
                      <Crosshair className="w-3.5 h-3.5 text-rose-400" />
                      <span>{formatModifier(atk.bonus)} Hit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => rollAttackDamage(atk.name, atk.damageDice, atk.damageType)}
                      className="px-3 py-1.5 rounded-sm bg-[#1f1810] hover:bg-[#2b2115] border border-amber-800/60 hover:border-amber-500/60 text-amber-200 font-mono text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      title={`Roll ${atk.name} Damage (${atk.damageDice})`}
                    >
                      <Sword className="w-3.5 h-3.5 text-amber-300" />
                      <span>Damage</span>
                    </button>

                    {index >= defaultAttacks.length && (
                      <button
                        type="button"
                        onClick={() => onRemoveAttack(state.customAttacks[index - defaultAttacks.length]?.id)}
                        className="p-1.5 text-stone-500 hover:text-rose-300 cursor-pointer print:hidden"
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
            <div className="px-4 py-3 border-t border-stone-800/80 bg-[#0e0c0a] grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div className="space-y-1">
                <label className="text-[11px] font-sans text-stone-400 block">Equipped Armor</label>
                <select
                  value={state.customArmor}
                  onChange={(e) => onSetArmor(e.target.value)}
                  className="w-full bg-[#14120f] border border-stone-800 text-stone-200 text-xs rounded-sm px-2.5 py-1.5 focus:outline-none focus:border-amber-400/70 cursor-pointer"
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

              <div className="pb-1.5">
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-stone-300 hover:text-amber-100">
                  <input
                    type="checkbox"
                    checked={state.shieldEquipped}
                    onChange={onToggleShield}
                    className="rounded-xs border-stone-700 text-amber-400 focus:ring-0 bg-[#14120f] cursor-pointer"
                  />
                  <span>Equip Shield (+2 AC)</span>
                </label>
              </div>
            </div>
          </div>

          {/* Equipment, Armory Magic Items & Attunement */}
          <div className="folio-sheet rounded-md border border-stone-800/85 overflow-hidden print-card">
            <div className="px-4 py-3 border-b border-stone-800/80 bg-[#0e0c0a] flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-fantasy text-sm font-medium text-stone-100 tracking-wide flex items-center gap-2">
                <Backpack className="w-4 h-4 text-amber-300/90" />
                <span>Equipment &amp; Armory Relics</span>
              </h3>

              <div className="flex items-center gap-3 print:hidden">
                <span className="text-[11px] font-mono tabular-nums text-violet-300">
                  Attuned {(state.attunedItemIds || []).length}/3
                </span>
                <button
                  type="button"
                  onClick={() => setShowArmoryPicker(!showArmoryPicker)}
                  className="px-2.5 py-1 rounded-sm bg-[#14120f] hover:bg-stone-800 border border-stone-800 text-[11px] font-sans text-amber-200 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArcaneSigil className="w-3.5 h-3.5 text-violet-300" />
                  <span>{showArmoryPicker ? 'Close Armory' : 'Attach Relic'}</span>
                </button>
              </div>
            </div>

            <div className="p-4 space-y-4 bg-[#12100e]">
              {/* Armory Relic Picker */}
              {showArmoryPicker && (
                <div className="p-3 rounded-sm bg-[#0e0c0a] border border-stone-800 space-y-2.5 print:hidden">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Search Armory relics (e.g. Sun Blade, Bag of Holding, Cloak)..."
                      value={armorySearch}
                      onChange={(e) => setArmorySearch(e.target.value)}
                      className="w-full bg-[#14120f] border border-stone-800 rounded-sm pl-8 pr-3 py-1.5 text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-400/70"
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-stone-800/65 rounded-sm border border-stone-800/80 bg-[#12100e]">
                    {filteredArmoryPicker.map(item => {
                      const isEquipped = (state.equippedMagicItemIds || []).includes(item.id);
                      const rc = item.rarity ? getRarityColor(item.rarity) : null;
                      return (
                        <div key={item.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-[#171411]">
                          <div className="min-w-0">
                            <div className="flex items-baseline gap-2">
                              <span className="font-serif text-stone-100 truncate">{item.title}</span>
                              {rc && (
                                <span className={`text-[10px] font-mono shrink-0 ${rc.text}`}>
                                  {item.rarity}
                                </span>
                              )}
                            </div>
                            <div className="text-[10.5px] font-serif italic text-stone-500 truncate">
                              {item.subcategory || item.item_type || 'Magic Item'}
                              {item.attunement ? ' · Requires Attunement' : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onInspectEntry(item)}
                              className="p-1.5 rounded-xs bg-[#0e0c0a] border border-stone-800 text-stone-400 hover:text-amber-200 cursor-pointer"
                              title={`Inspect ${item.title}`}
                            >
                              <BookOpen className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleMagicItem(item.id)}
                              className={`px-2.5 py-1 rounded-xs text-[11px] font-sans font-medium cursor-pointer ${
                                isEquipped
                                  ? 'bg-amber-400 text-stone-950 font-semibold'
                                  : 'bg-[#1a1714] hover:bg-stone-800 border border-stone-700 text-stone-200'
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
                  <div className="text-[10.5px] font-mono text-stone-400">
                    Equipped Relics
                  </div>
                  <div className="border border-stone-800/80 rounded-sm overflow-hidden bg-stone-800/55 grid grid-cols-1 sm:grid-cols-2 gap-px">
                    {equippedMagicItems.map(item => {
                      const rc = item.rarity ? getRarityColor(item.rarity) : null;
                      const isAttuned = (state.attunedItemIds || []).includes(item.id);
                      const attuneFull = (state.attunedItemIds || []).length >= 3 && !isAttuned;

                      return (
                        <div
                          key={item.id}
                          className={`p-3 flex items-start justify-between gap-2 text-xs ${
                            isAttuned ? 'bg-[#171320] ring-1 ring-inset ring-violet-400/45' : 'bg-[#0e0c0a]'
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <button
                              type="button"
                              onClick={() => onInspectEntry(item)}
                              className="font-fantasy font-medium text-stone-100 hover:text-amber-200 text-left truncate block w-full cursor-pointer"
                            >
                              {item.title}
                            </button>
                            <div className="flex flex-wrap items-center gap-2 text-[10.5px]">
                              {rc && (
                                <span className={`font-serif italic ${rc.text}`}>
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
                                  className={`px-1.5 py-0.5 rounded-xs border font-sans text-[10px] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed transition-colors ${
                                    isAttuned
                                      ? 'bg-violet-400 text-stone-950 border-violet-300 font-semibold'
                                      : 'bg-[#14120f] text-stone-300 border-stone-700 hover:border-violet-400/70'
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
                            className="text-stone-500 hover:text-rose-300 cursor-pointer print:hidden shrink-0"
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
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xs border text-xs font-serif ${
                          isManual
                            ? 'bg-[#0e0c0a] border-stone-800 text-stone-200'
                            : 'bg-[#17130d] border-amber-800/45 text-amber-100'
                        }`}
                      >
                        <span>{item}</span>
                        {!isManual && (
                          <span className="text-[9.5px] font-mono text-amber-300/75" title="Auto-granted by background">
                            BG
                          </span>
                        )}
                        {isManual && (
                          <button
                            type="button"
                            onClick={() => onRemoveEquipment(manualIdx)}
                            className="text-stone-500 hover:text-rose-300 cursor-pointer print:hidden"
                            title={`Remove ${item}`}
                          >
                            ×
                          </button>
                        )}
                      </span>
                    );
                  })
                ) : (
                  <span className="text-xs font-serif italic text-stone-400">No gear listed yet.</span>
                )}
              </div>

              <form onSubmit={handleAddEquipmentSubmit} className="flex gap-2 print:hidden">
                <input
                  type="text"
                  placeholder="Add item, potion, focus, or coin pouch..."
                  value={newGearItem}
                  onChange={(e) => setNewGearItem(e.target.value)}
                  className="flex-1 bg-[#0e0c0a] border border-stone-800 rounded-sm px-3 py-1.5 text-xs text-stone-200 placeholder:text-stone-500 focus:outline-none focus:border-amber-400/70"
                />
                <button
                  type="submit"
                  disabled={!newGearItem.trim()}
                  className="px-3.5 py-1.5 rounded-sm bg-[#16130f] hover:bg-stone-800 disabled:opacity-35 border border-stone-800 text-xs text-amber-200 font-medium cursor-pointer whitespace-nowrap shrink-0"
                >
                  Add Item
                </button>
              </form>
            </div>
          </div>

          {/* Features, Fighting Style, Class Options, Feats & Patron */}
          <div className="folio-sheet rounded-md border border-stone-800/85 overflow-hidden print-card">
            <div className="px-4 py-3 border-b border-stone-800/80 bg-[#0e0c0a]">
              <h3 className="font-fantasy text-sm font-medium text-stone-100 tracking-wide flex items-center gap-2">
                <DragonShield className="w-4 h-4 text-amber-300/90" />
                <span>Features, Proficiencies &amp; Talents</span>
              </h3>
            </div>

            <div className="p-4 space-y-4 bg-[#12100e]">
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
                <div className="rounded-sm bg-[#0e0c0a] border border-stone-800/85 p-3.5 space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-stone-300">
                    {derived.rules.raceProfile.creatureType !== 'Humanoid' && (
                      <div>
                        <span className="text-stone-500 font-mono text-[10px]">Creature Type · </span>
                        <span>{derived.rules.raceProfile.creatureType}</span>
                      </div>
                    )}
                    {derived.rules.raceProfile.darkvision && (
                      <div>
                        <span className="text-stone-500 font-mono text-[10px]">Senses · </span>
                        <span>Darkvision {derived.rules.raceProfile.darkvision} ft.</span>
                      </div>
                    )}
                    {derived.rules.raceProfile.resistances.length > 0 && (
                      <div>
                        <span className="text-stone-500 font-mono text-[10px]">Resistances · </span>
                        <span className="text-cyan-200">{derived.rules.raceProfile.resistances.join(', ')}</span>
                      </div>
                    )}
                    {derived.rules.effectiveArmorProficiencies.length > 0 && (
                      <div>
                        <span className="text-stone-500 font-mono text-[10px]">Armor · </span>
                        <span>{derived.rules.effectiveArmorProficiencies.join(', ')}</span>
                      </div>
                    )}
                    {derived.rules.effectiveWeapons.length > 0 && (
                      <div>
                        <span className="text-stone-500 font-mono text-[10px]">Weapons · </span>
                        <span>{derived.rules.effectiveWeapons.join(', ')}</span>
                      </div>
                    )}
                    {derived.rules.effectiveTools.length > 0 && (
                      <div>
                        <span className="text-stone-500 font-mono text-[10px]">Tools · </span>
                        <span>{derived.rules.effectiveTools.join(', ')}</span>
                      </div>
                    )}
                    {derived.rules.effectiveLanguages.length > 0 && (
                      <div>
                        <span className="text-stone-500 font-mono text-[10px]">Languages · </span>
                        <span>{derived.rules.effectiveLanguages.join(', ')}</span>
                      </div>
                    )}
                  </div>

                  {trackableResources.length > 0 && (
                    <div className="pt-2.5 border-t border-stone-800/75 space-y-2">
                      <div className="text-[10.5px] font-serif italic text-stone-400">
                        Trackable class resources · synced with Short &amp; Long Rest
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
                              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-sm border transition-colors ${
                                res.remaining === 0
                                  ? 'bg-[#0c0a08] border-stone-800/70 text-stone-500'
                                  : 'bg-[#14120f] border-stone-700/80 text-stone-200'
                              }`}
                            >
                              <div className="flex items-baseline gap-1.5">
                                <span className="font-medium text-[11.5px] text-amber-200">
                                  {res.label}
                                  {res.note ? ` (${res.note})` : ''}
                                </span>
                                <span
                                  className={`text-[9.5px] font-mono ${
                                    res.recharge === 'SR' ? 'text-amber-300/85' : 'text-cyan-300/85'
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
                                    className="px-1.5 py-0.5 rounded-xs bg-[#0e0c0a] hover:bg-stone-800 disabled:opacity-35 border border-stone-800 text-[10px] font-mono tabular-nums cursor-pointer"
                                    title={`Spend 5 ${res.label}`}
                                  >
                                    -5
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => adjustRemaining(-1)}
                                  disabled={res.remaining <= 0}
                                  className="w-5 h-5 rounded-xs bg-[#0e0c0a] hover:bg-stone-800 disabled:opacity-35 border border-stone-800 flex items-center justify-center cursor-pointer"
                                  title={`Spend 1 ${res.label}`}
                                  aria-label={`Spend 1 ${res.label}`}
                                >
                                  <Minus className="w-2.5 h-2.5" />
                                </button>
                                <span className="font-mono tabular-nums text-[11px] font-semibold px-1 text-stone-100">
                                  {res.remaining}/{res.max}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => adjustRemaining(1)}
                                  disabled={res.remaining >= res.max}
                                  className="w-5 h-5 rounded-xs bg-[#0e0c0a] hover:bg-stone-800 disabled:opacity-35 border border-stone-800 flex items-center justify-center cursor-pointer"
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
                                    className="px-1.5 py-0.5 rounded-xs bg-[#0e0c0a] hover:bg-stone-800 disabled:opacity-35 border border-stone-800 text-[10px] font-mono tabular-nums cursor-pointer"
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
                    <div className="flex flex-wrap gap-x-4 gap-y-1 pt-2 border-t border-stone-800/75 font-mono tabular-nums text-[11px] text-amber-200">
                      {passiveResources.map(res => (
                        <span key={res.label}>
                          <span className="text-stone-400">{res.label}:</span> {res.value}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Unified Hairline Features & Traits Grid */}
              <div className="border border-stone-800/85 rounded-sm overflow-hidden bg-stone-800/55 grid grid-cols-1 sm:grid-cols-2 gap-px">
                {/* Race & Subrace Ancestry Card */}
                {selectedRace && (
                  <div className="p-3.5 bg-[#0e0c0a] space-y-2.5 sm:col-span-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono text-amber-300/85 block">
                          Lineage{derived.rules.raceProfile.activeSubrace ? ` · ${derived.rules.raceProfile.activeSubrace.name}` : ''}
                        </span>
                        <span className="font-fantasy font-medium text-stone-100 text-xs block mt-0.5">
                          {selectedRace.title}
                          {derived.rules.raceProfile.activeSubrace ? ` (${derived.rules.raceProfile.activeSubrace.name})` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onInspectEntry(selectedRace)}
                        className="p-1.5 rounded-xs bg-[#14120f] hover:bg-stone-800 border border-stone-800 text-amber-300 hover:text-amber-100 transition-colors shrink-0 cursor-pointer print:hidden"
                        title="Read full ancestry traits in rulebook"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {derived.rules.raceProfile.traits.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-stone-800/65">
                        {derived.rules.raceProfile.traits.map(tr => (
                          <div key={`${tr.source}_${tr.name}`} className="text-[11.5px] font-serif text-stone-300 leading-relaxed">
                            <strong className={`font-medium ${tr.source === 'subrace' ? 'text-cyan-200' : 'text-amber-200'}`}>
                              {tr.name}:
                            </strong>{' '}
                            <span className="text-stone-400">{tr.summary}</span>
                          </div>
                        ))}
                      </div>
                    ) : selectedRace.summary ? (
                      <p className="text-xs font-serif text-stone-400">{selectedRace.summary}</p>
                    ) : null}
                  </div>
                )}

                {/* Class Card */}
                {selectedClass && (
                  <div className="p-3.5 bg-[#0e0c0a] flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono text-stone-400 block">Class Features</span>
                      <span className="font-fantasy font-medium text-stone-100 text-xs truncate block mt-0.5">{selectedClass.title}</span>
                      <p className="text-[11.5px] font-serif text-stone-400 line-clamp-1 mt-0.5">{selectedClass.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspectEntry(selectedClass)}
                      className="p-1.5 rounded-xs bg-[#14120f] hover:bg-stone-800 border border-stone-800 text-amber-300 hover:text-amber-100 transition-colors shrink-0 cursor-pointer print:hidden"
                      title="Read full class rules & progression in rulebook"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Subclass Card */}
                {selectedSubclass && (
                  <div className="p-3.5 bg-[#0e0c0a] flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono text-stone-400 block">
                        {getSubclassTerminology(selectedClass?.title).singular}
                      </span>
                      <span className="font-fantasy font-medium text-stone-100 text-xs truncate block mt-0.5">{selectedSubclass.title}</span>
                      <p className="text-[11.5px] font-serif text-stone-400 line-clamp-1 mt-0.5">{selectedSubclass.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspectEntry(selectedSubclass)}
                      className="p-1.5 rounded-xs bg-[#14120f] hover:bg-stone-800 border border-stone-800 text-amber-300 hover:text-amber-100 transition-colors shrink-0 cursor-pointer print:hidden"
                      title="Read subclass tenets & features"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Fighting Style Card */}
                {selectedFightingStyle && (
                  <div className="p-3.5 bg-[#0e0c0a] flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono text-amber-300/90 block">Fighting Style</span>
                      <span className="font-fantasy font-medium text-stone-100 text-xs truncate block mt-0.5">{selectedFightingStyle.title}</span>
                      <p className="text-[11.5px] font-serif text-stone-400 line-clamp-1 mt-0.5">{selectedFightingStyle.summary}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 print:hidden">
                      <button
                        type="button"
                        onClick={() => onInspectEntry(selectedFightingStyle)}
                        className="p-1.5 rounded-xs bg-[#14120f] hover:bg-stone-800 border border-stone-800 text-amber-300 hover:text-amber-100 transition-colors cursor-pointer"
                        title="Inspect fighting style"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={onClearFightingStyle}
                        className="p-1 text-stone-500 hover:text-rose-300 text-xs cursor-pointer"
                        title="Clear fighting style"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                )}

                {/* Class Options Cards */}
                {selectedClassOptions.map(opt => (
                  <div key={opt.id} className="p-3.5 bg-[#0e0c0a] flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono text-cyan-300/90 block">
                        Class Option{opt.min_level ? ` · Lv ${opt.min_level}` : ''}
                      </span>
                      <span className="font-fantasy font-medium text-stone-100 text-xs truncate block mt-0.5">{opt.title}</span>
                      {opt.prerequisite && (
                        <span className="text-[10.5px] text-stone-400 font-serif italic block truncate">Prereq: {opt.prerequisite}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0 print:hidden">
                      <button
                        type="button"
                        onClick={() => onInspectEntry(opt)}
                        className="p-1.5 rounded-xs bg-[#14120f] hover:bg-stone-800 border border-stone-800 text-amber-300 hover:text-amber-100 transition-colors cursor-pointer"
                        title="Inspect class option"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveClassOption(opt.id)}
                        className="p-1 text-stone-500 hover:text-rose-300 text-xs cursor-pointer"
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
                    <div key={feat.id} className="p-3.5 bg-[#0e0c0a] flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono text-amber-300/90 block">Feat</span>
                        <span className="font-fantasy font-medium text-stone-100 text-xs truncate block mt-0.5">{feat.title}</span>
                        <p className="text-[11.5px] font-serif text-stone-400 line-clamp-1 mt-0.5">{feat.summary}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0 print:hidden">
                        <button
                          type="button"
                          onClick={() => onInspectEntry(feat)}
                          className="p-1.5 rounded-xs bg-[#14120f] hover:bg-stone-800 border border-stone-800 text-amber-300 hover:text-amber-100 transition-colors cursor-pointer"
                          title="Inspect feat details"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveFeat(feat.id)}
                          className="p-1 text-stone-500 hover:text-rose-300 text-xs cursor-pointer"
                          title={`Remove ${feat.title}`}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-3.5 bg-[#0e0c0a] flex items-center text-xs font-serif italic text-stone-500">
                    No feats chosen.
                  </div>
                )}

                {/* Illustrated Patron Deity Sanctuary Stage */}
                {selectedDeity && (() => {
                  const deityAtm = resolveDeityAtmosphere(selectedDeity);
                  return (
                    <div className={`relative overflow-hidden sm:col-span-2 p-4 flex items-center justify-between gap-3 ${deityAtm.palette.fallbackBgClass}`}>
                      <div className="print:hidden">
                        <DeityBackdropLayer
                          key={selectedDeity.id}
                          atmosphere={deityAtm}
                          variant="profile"
                        />
                      </div>
                      <div className="relative z-10 flex items-center gap-3.5 min-w-0 drop-shadow-[0_1px_5px_rgba(0,0,0,0.92)]">
                        <div className="relative flex items-center justify-center shrink-0 w-12 h-12">
                          <EngravedMotifSvg
                            motif={deityAtm.motif}
                            accent={deityAtm.palette.accentHex}
                            secondary={deityAtm.palette.secondaryHex}
                            className="pointer-events-none absolute w-16 h-16 opacity-60 print:hidden"
                          />
                          <div className={`relative z-10 p-0.5 rounded-full bg-[#0d0b09]/92 ring-1 ${deityAtm.palette.collarRingClass}`}>
                            <DeitySymbolCrest deity={selectedDeity} size="sm" decorative />
                          </div>
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] font-mono text-amber-300/90 block">
                            Patron Deity · {getCampaignDisplayName(selectedDeity.campaign_id)}
                          </span>
                          <span className="font-fantasy font-medium text-stone-50 text-sm truncate block mt-0.5">
                            {selectedDeity.title}{' '}
                            <span className="font-mono text-[11px] text-stone-300 font-normal">
                              ({selectedDeity.alignment || 'Unaligned'})
                            </span>
                          </span>
                          <p className="text-xs font-serif italic text-stone-300/90 line-clamp-1 mt-0.5">
                            {(selectedDeity.domains || []).join(' · ')}
                            {selectedDeity.symbol ? ` — ${selectedDeity.symbol}` : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onInspectEntry(selectedDeity)}
                        className="relative z-10 px-2.5 py-1.5 rounded-sm bg-[#0e0c0a]/85 hover:bg-stone-900 border border-stone-700/80 text-amber-200 text-xs flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer print:hidden"
                        title="Read deity lore & tenets"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Inspect</span>
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* Notes & Backstory */}
          <div className="folio-sheet rounded-md border border-stone-800/85 overflow-hidden print-card">
            <div className="px-4 py-3 border-b border-stone-800/80 bg-[#0e0c0a]">
              <h3 className="font-fantasy text-sm font-medium text-stone-100 tracking-wide">
                Chronicle, Bonds &amp; Notes
              </h3>
            </div>
            <div className="p-4 bg-[#12100e]">
              <textarea
                value={state.notes}
                onChange={(e) => onSetNotes(e.target.value)}
                placeholder="Record personality traits, sacred vows, relics, contacts, or campaign chronicle notes..."
                rows={4}
                className="w-full bg-[#0e0c0a] border border-stone-800 rounded-sm p-3 text-xs font-serif leading-relaxed text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-400/70"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs print:hidden">
          <div className="bg-[#12100e] border border-stone-700/90 rounded-md p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h4 className="font-fantasy text-lg font-medium text-stone-100 tracking-wide">
              Reset Character Builder?
            </h4>
            <p className="text-xs font-serif text-stone-400 leading-relaxed">
              This will clear your current character selections, ability scores, and chronicle notes back to the starting step. This cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800/80">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 rounded-sm text-xs font-sans text-stone-300 hover:text-stone-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetConfirm(false);
                  onReset();
                }}
                className="px-4 py-2 rounded-sm bg-rose-600 hover:bg-rose-500 text-stone-50 font-semibold text-xs cursor-pointer"
              >
                Reset Everything
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Character Portrait Modal */}
      {portraitDialogOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Character Portrait Cameo"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPortraitDialogOpen(false);
          }}
        >
          <div className="bg-[#12100e] border border-stone-700/90 rounded-sm max-w-md w-full shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-stone-800 bg-[#0d0b09]">
              <div>
                <p className="text-[10px] font-sans uppercase tracking-[0.14em] text-amber-300/85">
                  Character Cameo
                </p>
                <h4 className="font-fantasy text-base font-medium text-stone-100">
                  Attach Portrait Artwork
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setPortraitDialogOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-100 cursor-pointer"
                aria-label="Close portrait dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-start gap-4">
                <div className="w-24 h-28 shrink-0 rounded-xs border border-stone-700 bg-[#0b0908] overflow-hidden flex items-center justify-center">
                  {portraitSrc ? (
                    <img
                      src={portraitSrc}
                      alt="Current portrait preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <span className="font-fantasy text-2xl text-stone-500 tracking-wider">
                      {heroInitials}
                    </span>
                  )}
                </div>

                <div className="flex-1 space-y-2.5 text-xs font-sans">
                  <p className="text-stone-300 leading-relaxed font-serif text-sm">
                    Appears on the live character dossier and inside the engraved cameo frame of your printed PDF folio.
                  </p>
                  <input
                    ref={portraitFileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handlePortraitFileChange}
                    className="hidden"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={portraitBusy}
                      onClick={() => portraitFileInputRef.current?.click()}
                      className="px-3 py-2 rounded-xs bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-stone-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{portraitBusy ? 'Processing…' : 'Upload Image'}</span>
                    </button>
                    {portraitSrc && (
                      <button
                        type="button"
                        onClick={() => {
                          removePortrait();
                          setPortraitUrlInput('');
                          setPortraitError(null);
                        }}
                        className="px-2.5 py-2 rounded-xs bg-[#0d0b09] hover:bg-rose-950/50 border border-stone-700 hover:border-rose-700/70 text-stone-300 hover:text-rose-200 text-xs inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-stone-500">
                    PNG, JPG, or WebP · auto-sized for fast printing.
                  </p>
                </div>
              </div>

              <div className="border-t border-stone-800/80 pt-4">
                <form onSubmit={handlePortraitUrlSubmit} className="space-y-2">
                  <label className="flex items-center gap-1.5 text-[11px] font-sans uppercase tracking-[0.1em] text-stone-400">
                    <Link2 className="w-3 h-3 text-amber-400/80" />
                    <span>Or Paste Hosted Image URL</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={portraitUrlInput}
                      onChange={(e) => setPortraitUrlInput(e.target.value)}
                      placeholder="https://example.com/character-portrait.jpg"
                      className="flex-1 min-w-0 bg-[#0b0908] border border-stone-700/90 focus:border-amber-400 rounded-xs px-3 py-2 text-xs font-sans text-stone-100 placeholder-stone-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xs bg-stone-800 hover:bg-stone-700 border border-stone-600 text-stone-100 text-xs font-sans font-medium cursor-pointer shrink-0 transition-colors"
                    >
                      Apply
                    </button>
                  </div>
                </form>
              </div>

              {portraitError && (
                <p className="text-xs font-sans text-rose-300 bg-rose-950/40 border border-rose-800/60 rounded-xs px-3 py-2">
                  {portraitError}
                </p>
              )}

              <p className="text-[11px] font-sans text-stone-500 leading-relaxed border-t border-stone-800/70 pt-3">
                Saved locally in this browser so shareable character URLs stay compact.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Live Archival Print / PDF Preview Modal */}
      {printPreviewOpen && (
        <div
          className="fixed inset-0 z-[60] flex flex-col bg-[#090807]/95 backdrop-blur-xs print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Archival Character Sheet Print Preview"
        >
          {/* Sticky Edition Toolbar */}
          <div className="shrink-0 border-b border-stone-800 bg-[#110f0d] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Printer className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <h4 className="font-fantasy text-sm sm:text-base font-medium text-stone-100 truncate">
                  Archival Folio Print Preview
                </h4>
                <p className="text-[11px] font-sans text-stone-400 hidden sm:block">
                  Two-page engraved monograph · Enable &ldquo;Background graphics&rdquo; in your PDF dialog for full parchment tone.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Edition Switcher */}
              <div
                className="inline-flex items-center bg-[#0a0908] border border-stone-800 rounded-xs p-0.5 text-xs font-sans"
                role="group"
                aria-label="Print sheet edition"
              >
                {(
                  [
                    { id: 'parchment', label: 'Parchment', swatch: 'bg-[#f4ecdc] border-[#b48a4e]' },
                    { id: 'ivory', label: 'Ivory (Ink-Saver)', swatch: 'bg-white border-stone-400' },
                    { id: 'crimson', label: 'Crimson', swatch: 'bg-[#f6eeee] border-[#7f1d1d]' }
                  ] as const
                ).map((opt) => {
                  const active = printEdition === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        userPickedEditionRef.current = true;
                        setPrintEdition(opt.id);
                      }}
                      className={`px-2.5 py-1.5 rounded-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-amber-400/20 text-amber-200 font-semibold border border-amber-500/50'
                          : 'text-stone-400 hover:text-stone-200 border border-transparent'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-2.5 h-2.5 rounded-xs border ${opt.swatch}`}
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Portrait Cameo Toggle */}
              <button
                type="button"
                onClick={() => setShowPrintPortrait((v) => !v)}
                className={`px-2.5 py-1.5 rounded-xs border text-xs font-sans inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  showPrintPortrait
                    ? 'bg-stone-900 border-stone-600 text-stone-100'
                    : 'bg-[#0a0908] border-stone-800 text-stone-400 hover:text-stone-200'
                }`}
              >
                {showPrintPortrait && <Check className="w-3 h-3 text-amber-400" />}
                <span>Portrait Cameo</span>
              </button>

              <button
                type="button"
                onClick={openPortraitDialog}
                className="px-2.5 py-1.5 rounded-xs bg-[#0a0908] hover:bg-stone-900 border border-stone-700 text-stone-200 text-xs font-sans inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5 text-amber-300" />
                <span>{portraitSrc ? 'Change Portrait' : 'Add Portrait'}</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-1.5 rounded-xs bg-amber-400 hover:bg-amber-300 text-stone-950 font-semibold text-xs font-sans inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print / Save PDF</span>
              </button>

              <button
                type="button"
                onClick={() => setPrintPreviewOpen(false)}
                className="p-1.5 rounded-xs border border-stone-800 hover:border-stone-600 text-stone-300 hover:text-stone-50 cursor-pointer"
                aria-label="Close print preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Monograph Canvas */}
          <div className="flex-1 overflow-auto p-4 sm:p-8 bg-[#0b0908]">
            <div className="mx-auto max-w-[8.5in] space-y-6">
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
                portraitSrc={portraitSrc}
                showPortrait={showPrintPortrait}
                edition={printEdition}
                previewMode
              />
            </div>
          </div>
        </div>
      )}

      </div>
    </>
  );
};
