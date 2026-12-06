import { ArchiveEntry } from '../../types/archive';
import { ARCHIVAL_PLATES, ArchivalPlateKey } from '../../utils/archivalPlates';
import { resolveDeityAtmosphere } from '../DeityBackdrop';

export interface ClassAtmosphere {
  plateKey: ArchivalPlateKey;
  plate: (typeof ARCHIVAL_PLATES)[ArchivalPlateKey];
  objectPos: string;
  heroPos: string;
  flipped: boolean;
  washClass: string;
  selectedRingClass: string;
  accentTextClass: string;
  fallbackBgClass: string;
  disciplineLabel: string;
}

export type CardAtmosphere = ClassAtmosphere;

type AtmosphereSpec = Omit<ClassAtmosphere, 'plate'>;

function hydrate(spec: AtmosphereSpec): ClassAtmosphere {
  return {
    ...spec,
    plate: ARCHIVAL_PLATES[spec.plateKey]
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const DEFAULT_ATMOSPHERE: ClassAtmosphere = {
  plateKey: 'builderDossier',
  plate: ARCHIVAL_PLATES.builderDossier,
  objectPos: 'object-[68%_50%]',
  heroPos: 'object-[72%_52%]',
  flipped: false,
  washClass: 'bg-gradient-to-br from-amber-700/18 via-stone-950/15 to-transparent',
  selectedRingClass: 'ring-amber-400/70',
  accentTextClass: 'text-amber-200',
  fallbackBgClass: 'bg-gradient-to-br from-[#211911] via-[#13100d] to-[#0c0a08]',
  disciplineLabel: 'Archive Entry'
};

// 18 Archive Classes
const CLASS_MAP: Record<string, AtmosphereSpec> = {
  fighter: {
    plateKey: 'classArmory',
    objectPos: 'object-[62%_48%]',
    heroPos: 'object-[68%_46%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-800/18 via-stone-900/20 to-transparent',
    selectedRingClass: 'ring-amber-400/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#221a14] via-[#14110e] to-[#0c0a09]',
    disciplineLabel: 'Martial Discipline'
  },
  barbarian: {
    plateKey: 'deityInfernal',
    objectPos: 'object-[36%_56%]',
    heroPos: 'object-[42%_54%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-rose-900/26 via-amber-950/20 to-transparent',
    selectedRingClass: 'ring-rose-400/65',
    accentTextClass: 'text-rose-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#281310] via-[#160e0c] to-[#0c0908]',
    disciplineLabel: 'Primal Fury'
  },
  paladin: {
    plateKey: 'deityCelestial',
    objectPos: 'object-[60%_30%]',
    heroPos: 'object-[64%_32%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-500/20 via-amber-950/15 to-transparent',
    selectedRingClass: 'ring-amber-300/75',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#271e11] via-[#16120c] to-[#0c0a08]',
    disciplineLabel: 'Sacred Oath'
  },
  cleric: {
    plateKey: 'pantheonSanctuary',
    objectPos: 'object-[72%_44%]',
    heroPos: 'object-[76%_46%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-600/20 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-amber-400/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#241c12] via-[#14110d] to-[#0c0a08]',
    disciplineLabel: 'Divine Mandate'
  },
  paragon: {
    plateKey: 'raGolvek',
    objectPos: 'object-[64%_38%]',
    heroPos: 'object-[68%_38%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-500/18 via-cyan-950/18 to-transparent',
    selectedRingClass: 'ring-amber-300/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#221d15] via-[#131314] to-[#0b0b0c]',
    disciplineLabel: 'Exemplar Vow'
  },
  monk: {
    plateKey: 'raGolvek',
    objectPos: 'object-[46%_40%]',
    heroPos: 'object-[54%_38%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-cyan-900/22 via-amber-950/15 to-transparent',
    selectedRingClass: 'ring-cyan-400/60',
    accentTextClass: 'text-cyan-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#162126] via-[#111518] to-[#0a0c0e]',
    disciplineLabel: 'Monastic Way'
  },
  druid: {
    plateKey: 'deitySylvan',
    objectPos: 'object-[46%_38%]',
    heroPos: 'object-[52%_38%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-900/18 via-stone-950/20 to-transparent',
    selectedRingClass: 'ring-amber-300/65',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#15211b] via-[#0e1511] to-[#090c0a]',
    disciplineLabel: 'Elder Circle'
  },
  ranger: {
    plateKey: 'vyrun',
    objectPos: 'object-[64%_42%]',
    heroPos: 'object-[68%_46%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-950/22 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-amber-300/65',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#191f17] via-[#121510] to-[#0b0c0a]',
    disciplineLabel: 'Frontier Stalker'
  },
  warden: {
    plateKey: 'vyrun',
    objectPos: 'object-[44%_48%]',
    heroPos: 'object-[56%_46%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-stone-700/22 via-stone-950/20 to-transparent',
    selectedRingClass: 'ring-amber-300/60',
    accentTextClass: 'text-stone-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1c1f19] via-[#131411] to-[#0b0c0a]',
    disciplineLabel: 'Bulwark Vigil'
  },
  primal: {
    plateKey: 'deitySylvan',
    objectPos: 'object-[60%_50%]',
    heroPos: 'object-[62%_44%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-amber-800/22 via-stone-950/20 to-transparent',
    selectedRingClass: 'ring-amber-400/60',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1d1e13] via-[#12140e] to-[#0a0b09]',
    disciplineLabel: 'Untamed Blood'
  },
  tamer: {
    plateKey: 'deitySylvan',
    objectPos: 'object-[36%_52%]',
    heroPos: 'object-[48%_46%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-cyan-950/24 via-amber-950/16 to-transparent',
    selectedRingClass: 'ring-cyan-400/60',
    accentTextClass: 'text-cyan-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#12221e] via-[#0e1513] to-[#090c0b]',
    disciplineLabel: 'Companion Bond'
  },
  wizard: {
    plateKey: 'classArcane',
    objectPos: 'object-[58%_44%]',
    heroPos: 'object-[62%_46%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-cyan-950/28 via-violet-950/18 to-transparent',
    selectedRingClass: 'ring-cyan-400/65',
    accentTextClass: 'text-cyan-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#151c2e] via-[#10131d] to-[#090b11]',
    disciplineLabel: 'Arcane Study'
  },
  artificer: {
    plateKey: 'classArcane',
    objectPos: 'object-[76%_56%]',
    heroPos: 'object-[72%_52%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-800/24 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-amber-400/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#241810] via-[#15110d] to-[#0c0a08]',
    disciplineLabel: 'Arcane Craft'
  },
  sorcerer: {
    plateKey: 'deityTempest',
    objectPos: 'object-[62%_48%]',
    heroPos: 'object-[64%_48%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-cyan-900/26 via-violet-950/20 to-transparent',
    selectedRingClass: 'ring-violet-400/65',
    accentTextClass: 'text-violet-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#15202b] via-[#11141c] to-[#0a0b10]',
    disciplineLabel: 'Innate Conduit'
  },
  bard: {
    plateKey: 'heroCodex',
    objectPos: 'object-[66%_46%]',
    heroPos: 'object-[72%_48%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-700/22 via-rose-950/18 to-transparent',
    selectedRingClass: 'ring-amber-300/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#251814] via-[#16100e] to-[#0d0a09]',
    disciplineLabel: 'Bardic Lore'
  },
  rogue: {
    plateKey: 'classShadow',
    objectPos: 'object-[56%_44%]',
    heroPos: 'object-[62%_44%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-stone-800/26 via-stone-950/20 to-transparent',
    selectedRingClass: 'ring-stone-300/60',
    accentTextClass: 'text-stone-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#171c22] via-[#101317] to-[#0a0b0d]',
    disciplineLabel: 'Guile & Shadow'
  },
  warlock: {
    plateKey: 'deityAbyssal',
    objectPos: 'object-[50%_36%]',
    heroPos: 'object-[58%_36%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-violet-950/32 via-rose-950/22 to-transparent',
    selectedRingClass: 'ring-violet-400/70',
    accentTextClass: 'text-violet-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#221220] via-[#140d14] to-[#0b080b]',
    disciplineLabel: 'Eldritch Pact'
  },
  thanatomancer: {
    plateKey: 'deityNocturne',
    objectPos: 'object-[56%_34%]',
    heroPos: 'object-[60%_36%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-violet-950/28 via-stone-950/22 to-transparent',
    selectedRingClass: 'ring-violet-300/65',
    accentTextClass: 'text-violet-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#191624] via-[#111018] to-[#0a090d]',
    disciplineLabel: 'Deathcraft'
  }
};

// 24 Archive Ancestries / Lineages
const RACE_MAP: Record<string, AtmosphereSpec> = {
  aengel: {
    plateKey: 'deityCelestial',
    objectPos: 'object-[64%_28%]',
    heroPos: 'object-[66%_30%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-500/20 via-stone-950/14 to-transparent',
    selectedRingClass: 'ring-amber-300/75',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#271e12] via-[#15120c] to-[#0c0a08]',
    disciplineLabel: 'Celestial Blood'
  },
  'light-touched': {
    plateKey: 'pantheonSanctuary',
    objectPos: 'object-[68%_38%]',
    heroPos: 'object-[72%_40%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-400/18 via-stone-950/16 to-transparent',
    selectedRingClass: 'ring-amber-300/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#261e14] via-[#15120d] to-[#0c0a08]',
    disciplineLabel: 'Dawn-Touched'
  },
  cnidaran: {
    plateKey: 'deityTempest',
    objectPos: 'object-[58%_54%]',
    heroPos: 'object-[62%_50%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-cyan-900/28 via-stone-950/20 to-transparent',
    selectedRingClass: 'ring-cyan-400/65',
    accentTextClass: 'text-cyan-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#112228] via-[#0d1519] to-[#090c0e]',
    disciplineLabel: 'Abyssal Tide'
  },
  lotol: {
    plateKey: 'lineageCavern',
    objectPos: 'object-[72%_66%]',
    heroPos: 'object-[70%_60%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-cyan-950/26 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-cyan-400/65',
    accentTextClass: 'text-cyan-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#122021] via-[#0d1414] to-[#090c0c]',
    disciplineLabel: 'Cavern Pool'
  },
  mycelian: {
    plateKey: 'lineageCavern',
    objectPos: 'object-[78%_48%]',
    heroPos: 'object-[74%_48%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-900/20 via-cyan-950/20 to-transparent',
    selectedRingClass: 'ring-amber-300/65',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#192019] via-[#111511] to-[#090c0a]',
    disciplineLabel: 'Spore Collective'
  },
  oozekin: {
    plateKey: 'lineageCavern',
    objectPos: 'object-[52%_62%]',
    heroPos: 'object-[58%_58%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-violet-950/22 via-cyan-950/22 to-transparent',
    selectedRingClass: 'ring-cyan-400/60',
    accentTextClass: 'text-cyan-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#131d1f] via-[#0e1315] to-[#090b0c]',
    disciplineLabel: 'Alchemical Form'
  },
  dwarf: {
    plateKey: 'lineageCavern',
    objectPos: 'object-[46%_46%]',
    heroPos: 'object-[48%_46%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-800/22 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-amber-400/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#231b13] via-[#14110d] to-[#0c0a08]',
    disciplineLabel: 'Deep Hall'
  },
  cyclopian: {
    plateKey: 'raGolvek',
    objectPos: 'object-[56%_36%]',
    heroPos: 'object-[62%_38%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-stone-700/22 via-amber-950/18 to-transparent',
    selectedRingClass: 'ring-amber-300/65',
    accentTextClass: 'text-stone-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1e1d1a] via-[#131210] to-[#0b0a09]',
    disciplineLabel: 'Elder Stone'
  },
  golynn: {
    plateKey: 'raGolvek',
    objectPos: 'object-[70%_44%]',
    heroPos: 'object-[68%_42%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-cyan-950/20 via-stone-950/20 to-transparent',
    selectedRingClass: 'ring-stone-300/65',
    accentTextClass: 'text-stone-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#191d20] via-[#111315] to-[#0a0b0c]',
    disciplineLabel: 'Highland Born'
  },
  dragonborn: {
    plateKey: 'deityInfernal',
    objectPos: 'object-[44%_56%]',
    heroPos: 'object-[46%_54%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-700/24 via-rose-950/20 to-transparent',
    selectedRingClass: 'ring-amber-400/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#281610] via-[#160f0c] to-[#0c0908]',
    disciplineLabel: 'Draconic Kin'
  },
  peri: {
    plateKey: 'deityInfernal',
    objectPos: 'object-[58%_48%]',
    heroPos: 'object-[56%_46%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-rose-800/22 via-amber-900/18 to-transparent',
    selectedRingClass: 'ring-rose-400/65',
    accentTextClass: 'text-rose-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#261412] via-[#160e0d] to-[#0c0908]',
    disciplineLabel: 'Ember Spirit'
  },
  tiefling: {
    plateKey: 'deityAbyssal',
    objectPos: 'object-[52%_36%]',
    heroPos: 'object-[56%_36%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-rose-950/30 via-violet-950/20 to-transparent',
    selectedRingClass: 'ring-rose-400/70',
    accentTextClass: 'text-rose-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#261218] via-[#150d10] to-[#0c0809]',
    disciplineLabel: 'Infernal Pact'
  },
  'redeemed fiend': {
    plateKey: 'deityAbyssal',
    objectPos: 'object-[44%_30%]',
    heroPos: 'object-[48%_32%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-amber-700/20 via-rose-950/22 to-transparent',
    selectedRingClass: 'ring-amber-300/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#241614] via-[#140e0d] to-[#0b0908]',
    disciplineLabel: 'Broken Chains'
  },
  elf: {
    plateKey: 'deitySylvan',
    objectPos: 'object-[48%_36%]',
    heroPos: 'object-[52%_38%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-700/14 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-amber-300/65',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#162119] via-[#0f1511] to-[#0a0c0a]',
    disciplineLabel: 'Elder Wood'
  },
  'half-elf': {
    plateKey: 'deitySylvan',
    objectPos: 'object-[64%_46%]',
    heroPos: 'object-[62%_44%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-amber-600/18 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-amber-300/65',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1b1f16] via-[#121410] to-[#0a0b09]',
    disciplineLabel: 'Twin Heritage'
  },
  'half-orc': {
    plateKey: 'vyrun',
    objectPos: 'object-[58%_44%]',
    heroPos: 'object-[64%_44%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-rose-950/20 via-amber-950/18 to-transparent',
    selectedRingClass: 'ring-amber-400/65',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#201914] via-[#13110e] to-[#0b0a09]',
    disciplineLabel: 'Iron Frontier'
  },
  opteran: {
    plateKey: 'vyrun',
    objectPos: 'object-[42%_38%]',
    heroPos: 'object-[48%_40%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-amber-800/20 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-amber-300/65',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1c1d15] via-[#12130f] to-[#0a0b09]',
    disciplineLabel: 'Carapace Kin'
  },
  gobboc: {
    plateKey: 'vyrun',
    objectPos: 'object-[70%_54%]',
    heroPos: 'object-[68%_50%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-700/18 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-amber-400/65',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1e1b14] via-[#13110e] to-[#0b0a09]',
    disciplineLabel: 'Roost & Moor'
  },
  gnome: {
    plateKey: 'classArcane',
    objectPos: 'object-[68%_54%]',
    heroPos: 'object-[68%_50%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-700/20 via-cyan-950/18 to-transparent',
    selectedRingClass: 'ring-amber-400/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1f1a15] via-[#13110f] to-[#0b0a09]',
    disciplineLabel: 'Clockwork Kin'
  },
  halfling: {
    plateKey: 'backgroundHearth',
    objectPos: 'object-[68%_58%]',
    heroPos: 'object-[70%_56%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-600/20 via-stone-950/14 to-transparent',
    selectedRingClass: 'ring-amber-400/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#251a11] via-[#15100c] to-[#0c0a08]',
    disciplineLabel: 'Hearth & Shire'
  },
  human: {
    plateKey: 'builderDossier',
    objectPos: 'object-[72%_52%]',
    heroPos: 'object-[74%_50%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-700/18 via-stone-950/16 to-transparent',
    selectedRingClass: 'ring-amber-400/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#221a12] via-[#14100d] to-[#0c0a08]',
    disciplineLabel: 'Mortal Realm'
  },
  rakin: {
    plateKey: 'classShadow',
    objectPos: 'object-[60%_46%]',
    heroPos: 'object-[64%_46%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-900/18 via-stone-950/20 to-transparent',
    selectedRingClass: 'ring-amber-300/60',
    accentTextClass: 'text-stone-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1b1a17] via-[#12110f] to-[#0a0a09]',
    disciplineLabel: 'Alley & Warren'
  },
  ombrask: {
    plateKey: 'deityNocturne',
    objectPos: 'object-[58%_34%]',
    heroPos: 'object-[60%_34%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-violet-950/28 via-stone-950/22 to-transparent',
    selectedRingClass: 'ring-violet-400/65',
    accentTextClass: 'text-violet-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#181524] via-[#100f18] to-[#09090d]',
    disciplineLabel: 'Shadow Veil'
  },
  stranger: {
    plateKey: 'barovia',
    objectPos: 'object-[64%_38%]',
    heroPos: 'object-[66%_38%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-violet-950/24 via-rose-950/18 to-transparent',
    selectedRingClass: 'ring-violet-300/65',
    accentTextClass: 'text-violet-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1d141c] via-[#120e12] to-[#0a080a]',
    disciplineLabel: 'Beyond the Veil'
  }
};

// 27 Archive Backgrounds
const BACKGROUND_MAP: Record<string, AtmosphereSpec> = {
  acolyte: {
    plateKey: 'pantheonSanctuary',
    objectPos: 'object-[70%_42%]',
    heroPos: 'object-[72%_44%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-600/18 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-amber-400/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#231b12] via-[#14110d] to-[#0c0a08]',
    disciplineLabel: 'Temple Vow'
  },
  apothecary: {
    plateKey: 'backgroundHearth',
    objectPos: 'object-[84%_66%]',
    heroPos: 'object-[80%_62%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-700/20 via-stone-950/16 to-transparent',
    selectedRingClass: 'ring-amber-400/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#241a12] via-[#14100c] to-[#0c0a08]',
    disciplineLabel: 'Herbal Craft'
  },
  benefactor: {
    plateKey: 'builderDossier',
    objectPos: 'object-[68%_46%]',
    heroPos: 'object-[72%_48%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-600/20 via-rose-950/14 to-transparent',
    selectedRingClass: 'ring-amber-300/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#251b12] via-[#15110d] to-[#0c0a08]',
    disciplineLabel: 'Patron House'
  },
  'blessed child': {
    plateKey: 'deityCelestial',
    objectPos: 'object-[62%_30%]',
    heroPos: 'object-[64%_32%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-400/20 via-stone-950/16 to-transparent',
    selectedRingClass: 'ring-amber-300/75',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#271f13] via-[#15120d] to-[#0c0a08]',
    disciplineLabel: 'Radiant Omen'
  },
  commoner: {
    plateKey: 'backgroundHearth',
    objectPos: 'object-[62%_56%]',
    heroPos: 'object-[66%_54%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-stone-700/18 via-amber-950/18 to-transparent',
    selectedRingClass: 'ring-amber-400/65',
    accentTextClass: 'text-stone-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#201913] via-[#13100d] to-[#0b0a09]',
    disciplineLabel: 'Hearth & Field'
  },
  exile: {
    plateKey: 'vyrun',
    objectPos: 'object-[62%_42%]',
    heroPos: 'object-[66%_44%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-stone-800/22 via-amber-950/16 to-transparent',
    selectedRingClass: 'ring-stone-300/60',
    accentTextClass: 'text-stone-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1b1b16] via-[#12120f] to-[#0a0a09]',
    disciplineLabel: 'Wandering Road'
  },
  gambler: {
    plateKey: 'classShadow',
    objectPos: 'object-[54%_50%]',
    heroPos: 'object-[60%_48%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-rose-950/24 via-amber-900/18 to-transparent',
    selectedRingClass: 'ring-rose-400/65',
    accentTextClass: 'text-rose-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#241516] via-[#140f0f] to-[#0b0909]',
    disciplineLabel: 'Velvet & Dice'
  },
  gravekeeper: {
    plateKey: 'deityNocturne',
    objectPos: 'object-[60%_42%]',
    heroPos: 'object-[62%_40%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-stone-800/26 via-violet-950/20 to-transparent',
    selectedRingClass: 'ring-stone-300/65',
    accentTextClass: 'text-stone-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#18171d] via-[#101014] to-[#09090b]',
    disciplineLabel: 'Silent Barrows'
  },
  healer: {
    plateKey: 'backgroundHearth',
    objectPos: 'object-[76%_50%]',
    heroPos: 'object-[74%_50%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-600/18 via-stone-950/16 to-transparent',
    selectedRingClass: 'ring-amber-300/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#231a12] via-[#14100c] to-[#0c0a08]',
    disciplineLabel: 'Lantern & Balm'
  },
  hermit: {
    plateKey: 'deitySylvan',
    objectPos: 'object-[50%_40%]',
    heroPos: 'object-[54%_40%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-stone-800/18 via-amber-950/18 to-transparent',
    selectedRingClass: 'ring-amber-300/65',
    accentTextClass: 'text-stone-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#171f18] via-[#101410] to-[#0a0c0a]',
    disciplineLabel: 'Deep Solitude'
  },
  librarian: {
    plateKey: 'heroCodex',
    objectPos: 'object-[68%_46%]',
    heroPos: 'object-[70%_48%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-700/20 via-stone-950/16 to-transparent',
    selectedRingClass: 'ring-amber-400/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#241b13] via-[#14100c] to-[#0c0a08]',
    disciplineLabel: 'Quiet Stacks'
  },
  'magic-touched': {
    plateKey: 'classArcane',
    objectPos: 'object-[58%_44%]',
    heroPos: 'object-[62%_46%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-violet-950/28 via-cyan-950/18 to-transparent',
    selectedRingClass: 'ring-violet-400/65',
    accentTextClass: 'text-violet-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1a162a] via-[#11101a] to-[#0a090e]',
    disciplineLabel: 'Arcane Scar'
  },
  marauder: {
    plateKey: 'deityInfernal',
    objectPos: 'object-[38%_54%]',
    heroPos: 'object-[42%_52%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-rose-900/26 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-rose-400/65',
    accentTextClass: 'text-rose-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#271411] via-[#150e0c] to-[#0c0908]',
    disciplineLabel: 'Blood & Ash'
  },
  martyr: {
    plateKey: 'barovia',
    objectPos: 'object-[62%_34%]',
    heroPos: 'object-[66%_36%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-rose-950/30 via-amber-950/16 to-transparent',
    selectedRingClass: 'ring-rose-400/70',
    accentTextClass: 'text-rose-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#251216] via-[#140d0f] to-[#0b0809]',
    disciplineLabel: 'Crimson Witness'
  },
  medium: {
    plateKey: 'deityNocturne',
    objectPos: 'object-[52%_32%]',
    heroPos: 'object-[56%_34%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-violet-950/30 via-cyan-950/18 to-transparent',
    selectedRingClass: 'ring-violet-400/65',
    accentTextClass: 'text-violet-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#191625] via-[#110f18] to-[#09090d]',
    disciplineLabel: 'Spirit Veil'
  },
  nanny: {
    plateKey: 'backgroundHearth',
    objectPos: 'object-[54%_60%]',
    heroPos: 'object-[58%_56%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-700/16 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-amber-300/65',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#221912] via-[#14100c] to-[#0c0a08]',
    disciplineLabel: 'Manor Hearth'
  },
  noble: {
    plateKey: 'barovia',
    objectPos: 'object-[68%_38%]',
    heroPos: 'object-[70%_38%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-amber-700/20 via-rose-950/18 to-transparent',
    selectedRingClass: 'ring-amber-300/75',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#241715] via-[#150f0e] to-[#0c0909]',
    disciplineLabel: 'Crested Estate'
  },
  outcast: {
    plateKey: 'lineageCavern',
    objectPos: 'object-[44%_48%]',
    heroPos: 'object-[48%_48%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-stone-800/24 via-stone-950/20 to-transparent',
    selectedRingClass: 'ring-stone-300/60',
    accentTextClass: 'text-stone-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#191816] via-[#11100f] to-[#0a0909]',
    disciplineLabel: 'Outer Mist'
  },
  penitent: {
    plateKey: 'pantheonSanctuary',
    objectPos: 'object-[54%_48%]',
    heroPos: 'object-[58%_48%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-rose-950/22 via-stone-950/20 to-transparent',
    selectedRingClass: 'ring-rose-300/65',
    accentTextClass: 'text-stone-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#201615] via-[#130f0e] to-[#0b0909]',
    disciplineLabel: 'Ash & Penance'
  },
  pilgrim: {
    plateKey: 'raGolvek',
    objectPos: 'object-[64%_40%]',
    heroPos: 'object-[66%_40%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-600/18 via-cyan-950/16 to-transparent',
    selectedRingClass: 'ring-amber-300/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1e1b16] via-[#131210] to-[#0b0a09]',
    disciplineLabel: 'Sacred Road'
  },
  seer: {
    plateKey: 'classArcane',
    objectPos: 'object-[48%_36%]',
    heroPos: 'object-[52%_38%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-cyan-900/26 via-violet-950/20 to-transparent',
    selectedRingClass: 'ring-cyan-400/65',
    accentTextClass: 'text-cyan-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#141d28] via-[#0f131a] to-[#090b0f]',
    disciplineLabel: 'Veiled Sight'
  },
  sheltered: {
    plateKey: 'heroCodex',
    objectPos: 'object-[48%_44%]',
    heroPos: 'object-[54%_44%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-amber-800/18 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-amber-300/65',
    accentTextClass: 'text-stone-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#201914] via-[#13100d] to-[#0b0a09]',
    disciplineLabel: 'Cloistered Hall'
  },
  soldier: {
    plateKey: 'classArmory',
    objectPos: 'object-[62%_46%]',
    heroPos: 'object-[66%_46%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-rose-950/20 via-amber-900/18 to-transparent',
    selectedRingClass: 'ring-amber-400/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#221914] via-[#14100d] to-[#0c0a08]',
    disciplineLabel: 'Garrison Oath'
  },
  'temple guard': {
    plateKey: 'classArmory',
    objectPos: 'object-[46%_42%]',
    heroPos: 'object-[52%_42%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-amber-600/20 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-amber-300/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#241b13] via-[#14110d] to-[#0c0a08]',
    disciplineLabel: 'Sanctum Watch'
  },
  'town doctor': {
    plateKey: 'builderDossier',
    objectPos: 'object-[56%_56%]',
    heroPos: 'object-[60%_54%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-amber-800/18 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-amber-400/65',
    accentTextClass: 'text-stone-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#201913] via-[#13100d] to-[#0b0a09]',
    disciplineLabel: 'Tincture & Blade'
  },
  'urban legend': {
    plateKey: 'classShadow',
    objectPos: 'object-[58%_42%]',
    heroPos: 'object-[62%_42%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-violet-950/22 via-stone-950/22 to-transparent',
    selectedRingClass: 'ring-stone-300/65',
    accentTextClass: 'text-stone-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#171a20] via-[#101216] to-[#090a0c]',
    disciplineLabel: 'Midnight Rumor'
  },
  witch: {
    plateKey: 'deitySylvan',
    objectPos: 'object-[60%_38%]',
    heroPos: 'object-[62%_38%]',
    flipped: true,
    washClass: 'bg-gradient-to-br from-violet-950/26 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-violet-400/65',
    accentTextClass: 'text-violet-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#191721] via-[#111016] to-[#0a090c]',
    disciplineLabel: 'Hollow Oak'
  }
};

const CROP_VARIATIONS = [
  'object-[48%_36%]',
  'object-[62%_44%]',
  'object-[56%_54%]',
  'object-[70%_38%]',
  'object-[44%_48%]',
  'object-[64%_52%]'
];

export function resolveClassAtmosphere(entry?: Pick<ArchiveEntry, 'title'> | null): ClassAtmosphere {
  if (!entry) return DEFAULT_ATMOSPHERE;
  const key = entry.title.toLowerCase().trim();
  const hit = CLASS_MAP[key];
  return hit ? hydrate(hit) : { ...DEFAULT_ATMOSPHERE, disciplineLabel: 'Adventurer' };
}

export function resolveRaceAtmosphere(entry?: Pick<ArchiveEntry, 'title'> | null): CardAtmosphere {
  if (!entry) return { ...DEFAULT_ATMOSPHERE, disciplineLabel: 'Lineage' };
  const key = entry.title.toLowerCase().trim();
  const hit = RACE_MAP[key];
  if (hit) return hydrate(hit);
  const h = hashString(key);
  const fallbackKeys: ArchivalPlateKey[] = ['vyrun', 'lineageCavern', 'raGolvek', 'backgroundHearth', 'deitySylvan'];
  const plateKey = fallbackKeys[h % fallbackKeys.length];
  return hydrate({
    plateKey,
    objectPos: CROP_VARIATIONS[h % CROP_VARIATIONS.length],
    heroPos: CROP_VARIATIONS[(h + 1) % CROP_VARIATIONS.length],
    flipped: h % 2 === 1,
    washClass: 'bg-gradient-to-br from-amber-800/18 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-amber-400/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#201913] via-[#13100d] to-[#0b0a09]',
    disciplineLabel: 'Archive Lineage'
  });
}

export function resolveBackgroundAtmosphere(entry?: Pick<ArchiveEntry, 'title'> | null): CardAtmosphere {
  if (!entry) return { ...DEFAULT_ATMOSPHERE, disciplineLabel: 'Origin' };
  const key = entry.title.toLowerCase().trim();
  const hit = BACKGROUND_MAP[key];
  if (hit) return hydrate(hit);
  const h = hashString(key);
  const fallbackKeys: ArchivalPlateKey[] = ['backgroundHearth', 'heroCodex', 'builderDossier', 'classShadow', 'pantheonSanctuary'];
  const plateKey = fallbackKeys[h % fallbackKeys.length];
  return hydrate({
    plateKey,
    objectPos: CROP_VARIATIONS[h % CROP_VARIATIONS.length],
    heroPos: CROP_VARIATIONS[(h + 1) % CROP_VARIATIONS.length],
    flipped: h % 2 === 1,
    washClass: 'bg-gradient-to-br from-amber-800/18 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-amber-400/70',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#211912] via-[#13100d] to-[#0b0a09]',
    disciplineLabel: 'Archive Origin'
  });
}

export function resolveSubclassAtmosphere(
  entry?: Pick<ArchiveEntry, 'title' | 'summary'> | null,
  parentClass?: Pick<ArchiveEntry, 'title'> | null
): CardAtmosphere {
  const base = resolveClassAtmosphere(parentClass);
  if (!entry) return base;
  const hay = `${entry.title} ${entry.summary || ''}`.toLowerCase();
  const h = hashString(entry.title.toLowerCase());
  const objectPos = CROP_VARIATIONS[h % CROP_VARIATIONS.length];
  const flipped = h % 2 === 1;

  if (/\b(light|dawn|sun|solar|radiant|celestial|angel|seraph|heaven|day|star|glory|devotion|redemption|life|peace)\b/.test(hay)) {
    return hydrate({
      plateKey: 'deityCelestial',
      objectPos,
      heroPos: objectPos,
      flipped,
      washClass: 'bg-gradient-to-br from-amber-500/20 via-stone-950/16 to-transparent',
      selectedRingClass: 'ring-amber-300/75',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#261e12] via-[#15110c] to-[#0c0a08]',
      disciplineLabel: 'Radiant Calling'
    });
  }
  if (/\b(blood|crimson|vampir|hemomanc|carnage|slaughter|berserk|conquest|vengeance|fury|flame|fire|pyro|forge|ash|ember|cinder|infernal|hell|fiend|demon|devil|dragon)\b/.test(hay)) {
    return hydrate({
      plateKey: 'deityInfernal',
      objectPos,
      heroPos: objectPos,
      flipped,
      washClass: 'bg-gradient-to-br from-rose-900/28 via-amber-950/18 to-transparent',
      selectedRingClass: 'ring-rose-400/65',
      accentTextClass: 'text-rose-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#271311] via-[#150e0c] to-[#0c0908]',
      disciplineLabel: 'Crimson & Forge'
    });
  }
  if (/\b(abyss|void|eldritch|eclipse|old one|fathom|madness|ruin|entropy|curse|hex|doom|chaos|undying|blight|plague)\b/.test(hay)) {
    return hydrate({
      plateKey: 'deityAbyssal',
      objectPos,
      heroPos: objectPos,
      flipped,
      washClass: 'bg-gradient-to-br from-violet-950/32 via-rose-950/20 to-transparent',
      selectedRingClass: 'ring-violet-400/70',
      accentTextClass: 'text-violet-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#211220] via-[#140d14] to-[#0b080b]',
      disciplineLabel: 'Riven Pact'
    });
  }
  if (/\b(night|moon|lunar|twilight|grave|death|necro|undead|spirit|ghost|phantom|reaper|soul|dusk|gloom|shadow|whisper|witch|raven)\b/.test(hay)) {
    return hydrate({
      plateKey: 'deityNocturne',
      objectPos,
      heroPos: objectPos,
      flipped,
      washClass: 'bg-gradient-to-br from-violet-950/26 via-stone-950/22 to-transparent',
      selectedRingClass: 'ring-violet-300/65',
      accentTextClass: 'text-violet-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#191624] via-[#111018] to-[#0a090d]',
      disciplineLabel: 'Nocturne Rite'
    });
  }
  if (/\b(storm|tempest|sea|ocean|tide|wave|lightning|thunder|frost|winter|ice|wind|sky|kraken|corsair|pirate|swash)\b/.test(hay)) {
    return hydrate({
      plateKey: 'deityTempest',
      objectPos,
      heroPos: objectPos,
      flipped,
      washClass: 'bg-gradient-to-br from-cyan-900/26 via-stone-950/18 to-transparent',
      selectedRingClass: 'ring-cyan-400/65',
      accentTextClass: 'text-cyan-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#122028] via-[#0e1419] to-[#090b0e]',
      disciplineLabel: 'Tempest & Tide'
    });
  }
  if (/\b(wild|fey|forest|grove|leaf|bloom|beast|shepherd|nature|earth|thorn|hunt|stalker|warden|dream|verdant|moss|fung|spore)\b/.test(hay)) {
    return hydrate({
      plateKey: /\b(fung|spore|deep|stone|earth|cavern|underdark|ooze)\b/.test(hay) ? 'lineageCavern' : 'deitySylvan',
      objectPos,
      heroPos: objectPos,
      flipped,
      washClass: 'bg-gradient-to-br from-amber-900/18 via-stone-950/20 to-transparent',
      selectedRingClass: 'ring-amber-300/65',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#162019] via-[#0f1410] to-[#090c0a]',
      disciplineLabel: 'Verdant Path'
    });
  }
  if (/\b(clock|alchem|artific|rune|chrono|time|divin|illus|enchan|transmut|abjur|evoc|conjur|scribe|lore|arcana|astr|psych|mind|telep|order|knowledge)\b/.test(hay)) {
    return hydrate({
      plateKey: 'classArcane',
      objectPos,
      heroPos: objectPos,
      flipped,
      washClass: 'bg-gradient-to-br from-cyan-950/24 via-violet-950/18 to-transparent',
      selectedRingClass: 'ring-cyan-400/65',
      accentTextClass: 'text-cyan-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#151c2a] via-[#10131b] to-[#090b10]',
      disciplineLabel: 'Arcane Inquiry'
    });
  }
  if (/\b(assassin|thief|inquisit|mastermind|scout|spy|trick|rogue|mask|crime|street|lantern|hunter)\b/.test(hay)) {
    return hydrate({
      plateKey: 'classShadow',
      objectPos,
      heroPos: objectPos,
      flipped,
      washClass: 'bg-gradient-to-br from-stone-800/24 via-stone-950/20 to-transparent',
      selectedRingClass: 'ring-stone-300/60',
      accentTextClass: 'text-stone-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#171b20] via-[#101216] to-[#090a0c]',
      disciplineLabel: 'Shadow Craft'
    });
  }
  if (/\b(battle|war|blade|sword|knight|cavalier|champion|shield|bulwark|banner|crown|marshal|vanguard|samurai|steel|iron|weapon|armor|guardian)\b/.test(hay)) {
    return hydrate({
      plateKey: 'classArmory',
      objectPos,
      heroPos: objectPos,
      flipped,
      washClass: 'bg-gradient-to-br from-amber-800/20 via-stone-950/18 to-transparent',
      selectedRingClass: 'ring-amber-400/70',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#221a14] via-[#14100d] to-[#0c0a08]',
      disciplineLabel: 'Martial Order'
    });
  }

  return {
    ...base,
    objectPos,
    flipped
  };
}

export function resolveCreatureAtmosphere(entry?: ArchiveEntry | null): CardAtmosphere {
  if (!entry) {
    return hydrate({
      plateKey: 'bestiaryMenagerie',
      objectPos: 'object-[78%_44%]',
      heroPos: 'object-[80%_46%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-rose-950/32 via-stone-950/20 to-transparent',
      selectedRingClass: 'ring-rose-400/65',
      accentTextClass: 'text-rose-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#211214] via-[#130c0d] to-[#0a0808]',
      disciplineLabel: 'Bestiary Specimen'
    });
  }

  const title = (entry.title || '').toLowerCase();
  const type = String(entry.monster_type || entry.frontmatter?.type || '').toLowerCase();
  const isCompanion =
    entry.creature_role === 'familiar' ||
    entry.creature_role === 'companion' ||
    entry.creature_role === 'summon' ||
    entry.id.includes('/familiars/');

  // Bespoke 1-to-1 monster plates
  if (title.includes('strahd von zarovich')) {
    return hydrate({
      plateKey: 'barovia',
      objectPos: 'object-[68%_34%]',
      heroPos: 'object-[70%_36%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-rose-950/38 via-stone-950/24 to-transparent',
      selectedRingClass: 'ring-rose-400/75',
      accentTextClass: 'text-rose-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#281116] via-[#150b0e] to-[#0a0708]',
      disciplineLabel: 'Darklord of Barovia'
    });
  }
  if (title.includes('vampire spawn')) {
    return hydrate({
      plateKey: 'bestiaryMenagerie',
      objectPos: 'object-[82%_36%]',
      heroPos: 'object-[82%_38%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-rose-950/35 via-stone-950/20 to-transparent',
      selectedRingClass: 'ring-rose-400/70',
      accentTextClass: 'text-rose-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#251215] via-[#140c0e] to-[#0a0808]',
      disciplineLabel: 'Nocturnal Predator'
    });
  }
  if (title.includes('werewolf')) {
    return hydrate({
      plateKey: 'deityNocturne',
      objectPos: 'object-[60%_28%]',
      heroPos: 'object-[62%_30%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-rose-950/28 via-stone-950/22 to-transparent',
      selectedRingClass: 'ring-rose-400/70',
      accentTextClass: 'text-rose-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#1d151b] via-[#110e12] to-[#0a090b]',
      disciplineLabel: 'Svalich Lycanthrope'
    });
  }
  if (title.includes('dire wolf')) {
    return hydrate({
      plateKey: 'deityNocturne',
      objectPos: 'object-[42%_42%]',
      heroPos: 'object-[46%_40%]',
      flipped: true,
      washClass: 'bg-gradient-to-br from-rose-950/24 via-amber-950/18 to-transparent',
      selectedRingClass: 'ring-rose-400/65',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#1b1718] via-[#110f10] to-[#0a0909]',
      disciplineLabel: 'Pack Hunter'
    });
  }
  if (title.includes('barovian witch')) {
    return hydrate({
      plateKey: 'bestiaryFamiliar',
      objectPos: 'object-[78%_44%]',
      heroPos: 'object-[80%_44%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-rose-950/26 via-violet-950/24 to-transparent',
      selectedRingClass: 'ring-rose-400/65',
      accentTextClass: 'text-rose-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#201420] via-[#130d13] to-[#0a080a]',
      disciplineLabel: 'Coven Caster'
    });
  }
  if (title === 'shadow' || title.includes('shadow ')) {
    return hydrate({
      plateKey: 'classShadow',
      objectPos: 'object-[56%_40%]',
      heroPos: 'object-[58%_40%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-stone-950/38 via-rose-950/22 to-transparent',
      selectedRingClass: 'ring-rose-400/65',
      accentTextClass: 'text-stone-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#18161a] via-[#0f0e11] to-[#080809]',
      disciplineLabel: 'Incorporeal Shade'
    });
  }
  if (title.includes('zombie')) {
    return hydrate({
      plateKey: 'deityAbyssal',
      objectPos: 'object-[54%_38%]',
      heroPos: 'object-[56%_38%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-rose-950/34 via-stone-950/22 to-transparent',
      selectedRingClass: 'ring-rose-400/65',
      accentTextClass: 'text-rose-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#221315] via-[#130c0d] to-[#0a0808]',
      disciplineLabel: 'Barovian Undead'
    });
  }
  if (title.includes('sahuagin')) {
    return hydrate({
      plateKey: 'deityTempest',
      objectPos: 'object-[64%_46%]',
      heroPos: 'object-[66%_46%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-cyan-950/30 via-stone-950/20 to-transparent',
      selectedRingClass: 'ring-cyan-400/65',
      accentTextClass: 'text-cyan-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#131f24] via-[#0d1417] to-[#080b0d]',
      disciplineLabel: 'Abyssal Warlord'
    });
  }
  if (title.includes('sea hag')) {
    return hydrate({
      plateKey: 'deityTempest',
      objectPos: 'object-[44%_56%]',
      heroPos: 'object-[46%_54%]',
      flipped: true,
      washClass: 'bg-gradient-to-br from-cyan-950/26 via-violet-950/20 to-transparent',
      selectedRingClass: 'ring-cyan-400/60',
      accentTextClass: 'text-cyan-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#141d22] via-[#0e1317] to-[#080a0c]',
      disciplineLabel: 'Brine-Pool Crone'
    });
  }
  if (title.includes('treant')) {
    return hydrate({
      plateKey: 'deitySylvan',
      objectPos: 'object-[52%_38%]',
      heroPos: 'object-[54%_40%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-amber-900/22 via-cyan-950/18 to-transparent',
      selectedRingClass: 'ring-amber-400/65',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#191f18] via-[#101410] to-[#090b09]',
      disciplineLabel: 'Elder Guardian'
    });
  }
  if (title.includes('owlbear')) {
    return hydrate({
      plateKey: 'vyrun',
      objectPos: 'object-[64%_42%]',
      heroPos: 'object-[66%_44%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-amber-900/24 via-stone-950/20 to-transparent',
      selectedRingClass: 'ring-amber-400/65',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#1d1c16] via-[#12110e] to-[#0a0a08]',
      disciplineLabel: 'Frontier Apex'
    });
  }

  // Bespoke Hexbound familiars
  if (title.includes('etherfire cat')) {
    return hydrate({
      plateKey: 'bestiaryFamiliar',
      objectPos: 'object-[82%_54%]',
      heroPos: 'object-[80%_52%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-violet-950/32 via-cyan-950/22 to-transparent',
      selectedRingClass: 'ring-violet-400/70',
      accentTextClass: 'text-violet-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#1c1626] via-[#110e17] to-[#09080c]',
      disciplineLabel: 'Spectral Hearthkin'
    });
  }
  if (title.includes('one-eyed raven')) {
    return hydrate({
      plateKey: 'bestiaryFamiliar',
      objectPos: 'object-[70%_38%]',
      heroPos: 'object-[72%_38%]',
      flipped: true,
      washClass: 'bg-gradient-to-br from-violet-950/28 via-amber-950/20 to-transparent',
      selectedRingClass: 'ring-violet-400/65',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#1c1721] via-[#120f15] to-[#0a080b]',
      disciplineLabel: 'Gilded Augur'
    });
  }
  if (title.includes('dog remnant')) {
    return hydrate({
      plateKey: 'deityNocturne',
      objectPos: 'object-[56%_36%]',
      heroPos: 'object-[58%_36%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-violet-950/28 via-stone-950/22 to-transparent',
      selectedRingClass: 'ring-violet-400/65',
      accentTextClass: 'text-violet-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#191622] via-[#100e15] to-[#09080c]',
      disciplineLabel: 'Ethereal Hound'
    });
  }
  if (title.includes('incipient')) {
    return hydrate({
      plateKey: 'classArcane',
      objectPos: 'object-[64%_42%]',
      heroPos: 'object-[66%_42%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-violet-950/32 via-cyan-950/18 to-transparent',
      selectedRingClass: 'ring-violet-400/70',
      accentTextClass: 'text-violet-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#171826] via-[#0f101a] to-[#09090e]',
      disciplineLabel: 'Unfinished Spirit'
    });
  }
  if (title.includes('jackalope')) {
    return hydrate({
      plateKey: 'backgroundHearth',
      objectPos: 'object-[70%_54%]',
      heroPos: 'object-[72%_52%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-amber-900/20 via-violet-950/18 to-transparent',
      selectedRingClass: 'ring-violet-400/60',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#211914] via-[#130f0c] to-[#0a0908]',
      disciplineLabel: 'Hearthland Beast'
    });
  }
  if (title.includes('weather fish')) {
    return hydrate({
      plateKey: 'deityTempest',
      objectPos: 'object-[58%_50%]',
      heroPos: 'object-[60%_50%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-cyan-950/28 via-violet-950/20 to-transparent',
      selectedRingClass: 'ring-cyan-400/65',
      accentTextClass: 'text-cyan-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#141e25] via-[#0d1318] to-[#080a0d]',
      disciplineLabel: 'Tide-Glass Omen'
    });
  }

  // Type-based resolution covering all 12 Alternate Warlock familiars & any future specimens
  if (type.includes('aberration')) {
    return hydrate({
      plateKey: 'deityAbyssal',
      objectPos: 'object-[52%_34%]',
      heroPos: 'object-[54%_34%]',
      flipped: true,
      washClass: 'bg-gradient-to-br from-violet-950/34 via-rose-950/18 to-transparent',
      selectedRingClass: 'ring-violet-400/70',
      accentTextClass: 'text-violet-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#201324] via-[#130c16] to-[#0a080b]',
      disciplineLabel: isCompanion ? 'Eldritch Familiar' : 'Aberration'
    });
  }
  if (type.includes('celestial')) {
    return hydrate({
      plateKey: 'deityCelestial',
      objectPos: 'object-[56%_36%]',
      heroPos: 'object-[56%_36%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-amber-700/20 via-violet-950/16 to-transparent',
      selectedRingClass: 'ring-amber-300/70',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#241e14] via-[#14110c] to-[#0b0a08]',
      disciplineLabel: isCompanion ? 'Celestial Emissary' : 'Celestial'
    });
  }
  if (type.includes('dragon')) {
    return hydrate({
      plateKey: 'deityInfernal',
      objectPos: 'object-[50%_46%]',
      heroPos: 'object-[52%_46%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-amber-800/24 via-rose-950/22 to-transparent',
      selectedRingClass: 'ring-amber-400/70',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#261510] via-[#150e0b] to-[#0b0807]',
      disciplineLabel: isCompanion ? 'Draconic Brood' : 'Dragon'
    });
  }
  if (type.includes('fiend')) {
    return hydrate({
      plateKey: 'deityInfernal',
      objectPos: 'object-[44%_56%]',
      heroPos: 'object-[46%_54%]',
      flipped: true,
      washClass: 'bg-gradient-to-br from-rose-950/34 via-amber-950/18 to-transparent',
      selectedRingClass: 'ring-rose-400/70',
      accentTextClass: 'text-rose-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#281212] via-[#150c0c] to-[#0b0808]',
      disciplineLabel: isCompanion ? 'Infernal Pact Form' : 'Fiend'
    });
  }
  if (type.includes('fey')) {
    return hydrate({
      plateKey: 'deitySylvan',
      objectPos: 'object-[46%_38%]',
      heroPos: 'object-[48%_38%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-violet-950/24 via-cyan-950/18 to-transparent',
      selectedRingClass: 'ring-violet-400/65',
      accentTextClass: 'text-violet-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#191d1d] via-[#101313] to-[#090a0a]',
      disciplineLabel: isCompanion ? 'Fey Sprite' : 'Fey Creature'
    });
  }
  if (type.includes('plant')) {
    return hydrate({
      plateKey: 'deitySylvan',
      objectPos: 'object-[60%_48%]',
      heroPos: 'object-[62%_48%]',
      flipped: true,
      washClass: 'bg-gradient-to-br from-cyan-950/22 via-amber-950/16 to-transparent',
      selectedRingClass: 'ring-amber-400/65',
      accentTextClass: 'text-cyan-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#161e17] via-[#0f1410] to-[#080a08]',
      disciplineLabel: isCompanion ? 'Bramble Sprite' : 'Awakened Flora'
    });
  }
  if (type.includes('ooze')) {
    return hydrate({
      plateKey: 'lineageCavern',
      objectPos: 'object-[66%_52%]',
      heroPos: 'object-[68%_50%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-cyan-950/28 via-violet-950/18 to-transparent',
      selectedRingClass: 'ring-cyan-400/65',
      accentTextClass: 'text-cyan-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#141d1d] via-[#0d1213] to-[#080a0b]',
      disciplineLabel: isCompanion ? 'Alchemical Ooze' : 'Subterranean Ooze'
    });
  }
  if (type.includes('elemental')) {
    return hydrate({
      plateKey: 'deityTempest',
      objectPos: 'object-[66%_44%]',
      heroPos: 'object-[68%_44%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-cyan-950/28 via-amber-950/16 to-transparent',
      selectedRingClass: 'ring-cyan-400/65',
      accentTextClass: 'text-cyan-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#141f24] via-[#0d1417] to-[#080b0d]',
      disciplineLabel: isCompanion ? 'Elemental Spark' : 'Elemental'
    });
  }
  if (type.includes('construct')) {
    return hydrate({
      plateKey: 'classArmory',
      objectPos: 'object-[58%_42%]',
      heroPos: 'object-[60%_42%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-amber-800/20 via-violet-950/16 to-transparent',
      selectedRingClass: 'ring-violet-400/65',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#201914] via-[#130f0c] to-[#0a0908]',
      disciplineLabel: isCompanion ? 'Wrought Construct' : 'Construct'
    });
  }
  if (type.includes('giant')) {
    return hydrate({
      plateKey: 'vyrun',
      objectPos: 'object-[56%_40%]',
      heroPos: 'object-[58%_40%]',
      flipped: true,
      washClass: 'bg-gradient-to-br from-amber-900/22 via-stone-950/20 to-transparent',
      selectedRingClass: 'ring-amber-400/65',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#1e1b16] via-[#12100d] to-[#0a0908]',
      disciplineLabel: isCompanion ? 'Jotun Kin' : 'Giant'
    });
  }
  if (type.includes('undead')) {
    return hydrate({
      plateKey: 'classShadow',
      objectPos: 'object-[54%_42%]',
      heroPos: 'object-[56%_42%]',
      flipped: true,
      washClass: 'bg-gradient-to-br from-rose-950/28 via-violet-950/22 to-transparent',
      selectedRingClass: 'ring-rose-400/65',
      accentTextClass: 'text-rose-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#1d141a] via-[#110c10] to-[#090709]',
      disciplineLabel: isCompanion ? 'Bound Undead' : 'Undead Specimen'
    });
  }
  if (type.includes('monstrosity')) {
    return hydrate({
      plateKey: 'bestiaryMenagerie',
      objectPos: 'object-[76%_48%]',
      heroPos: 'object-[78%_48%]',
      flipped: true,
      washClass: 'bg-gradient-to-br from-amber-900/22 via-rose-950/20 to-transparent',
      selectedRingClass: 'ring-amber-400/65',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#211614] via-[#130d0c] to-[#0a0808]',
      disciplineLabel: isCompanion ? 'Pact Monstrosity' : 'Monstrosity'
    });
  }

  return hydrate({
    plateKey: isCompanion ? 'bestiaryFamiliar' : 'bestiaryMenagerie',
    objectPos: 'object-[78%_46%]',
    heroPos: 'object-[80%_46%]',
    flipped: false,
    washClass: isCompanion
      ? 'bg-gradient-to-br from-violet-950/30 via-stone-950/20 to-transparent'
      : 'bg-gradient-to-br from-rose-950/28 via-amber-950/18 to-transparent',
    selectedRingClass: isCompanion ? 'ring-violet-400/65' : 'ring-amber-400/65',
    accentTextClass: isCompanion ? 'text-violet-200' : 'text-amber-200',
    fallbackBgClass: isCompanion
      ? 'bg-gradient-to-br from-[#1c1624] via-[#110e16] to-[#09080c]'
      : 'bg-gradient-to-br from-[#201414] via-[#130d0d] to-[#0a0808]',
    disciplineLabel: isCompanion ? 'Bound Familiar' : 'Bestiary Specimen'
  });
}

const SCHOOL_BASE_MAP: Record<string, AtmosphereSpec> = {
  abjuration: {
    plateKey: 'pantheonSanctuary',
    objectPos: 'object-[72%_42%]',
    heroPos: 'object-[74%_44%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-600/18 via-cyan-950/16 to-transparent',
    selectedRingClass: 'ring-amber-300/65',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#211b14] via-[#13110e] to-[#0b0a09]',
    disciplineLabel: 'Ward & Aegis'
  },
  conjuration: {
    plateKey: 'deityAbyssal',
    objectPos: 'object-[54%_36%]',
    heroPos: 'object-[58%_38%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-violet-950/32 via-stone-950/18 to-transparent',
    selectedRingClass: 'ring-violet-400/65',
    accentTextClass: 'text-violet-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1f1322] via-[#130d15] to-[#0a080b]',
    disciplineLabel: 'Rift & Calling'
  },
  divination: {
    plateKey: 'graphAtlas',
    objectPos: 'object-[76%_50%]',
    heroPos: 'object-[78%_50%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-cyan-950/28 via-amber-950/16 to-transparent',
    selectedRingClass: 'ring-cyan-400/60',
    accentTextClass: 'text-cyan-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#141c22] via-[#0f1316] to-[#090b0d]',
    disciplineLabel: 'Sight & Omen'
  },
  enchantment: {
    plateKey: 'grimoireMirror',
    objectPos: 'object-[80%_48%]',
    heroPos: 'object-[80%_46%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-violet-950/30 via-rose-950/18 to-transparent',
    selectedRingClass: 'ring-violet-400/65',
    accentTextClass: 'text-violet-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#211524] via-[#140e16] to-[#0b080c]',
    disciplineLabel: 'Veil & Compulsion'
  },
  evocation: {
    plateKey: 'deityInfernal',
    objectPos: 'object-[46%_54%]',
    heroPos: 'object-[50%_54%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-rose-900/26 via-amber-950/18 to-transparent',
    selectedRingClass: 'ring-rose-400/65',
    accentTextClass: 'text-rose-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#261411] via-[#150e0c] to-[#0c0908]',
    disciplineLabel: 'Crucible & Force'
  },
  illusion: {
    plateKey: 'grimoireMirror',
    objectPos: 'object-[78%_40%]',
    heroPos: 'object-[78%_42%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-violet-950/34 via-cyan-950/18 to-transparent',
    selectedRingClass: 'ring-violet-400/65',
    accentTextClass: 'text-violet-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1b1526] via-[#110e18] to-[#09080d]',
    disciplineLabel: 'Mirage & Phantasm'
  },
  necromancy: {
    plateKey: 'grimoireReliquary',
    objectPos: 'object-[78%_50%]',
    heroPos: 'object-[78%_48%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-rose-950/30 via-violet-950/22 to-transparent',
    selectedRingClass: 'ring-rose-400/65',
    accentTextClass: 'text-rose-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1d1318] via-[#120d10] to-[#090708]',
    disciplineLabel: 'Ash & Reliquary'
  },
  transmutation: {
    plateKey: 'classArcane',
    objectPos: 'object-[60%_44%]',
    heroPos: 'object-[64%_44%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-amber-800/22 via-cyan-950/16 to-transparent',
    selectedRingClass: 'ring-amber-400/65',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#211a14] via-[#14100d] to-[#0b0a08]',
    disciplineLabel: 'Alchemy & Form'
  },
  biomancy: {
    plateKey: 'grimoireBiomancy',
    objectPos: 'object-[78%_50%]',
    heroPos: 'object-[78%_48%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-cyan-950/28 via-amber-950/18 to-transparent',
    selectedRingClass: 'ring-cyan-400/65',
    accentTextClass: 'text-cyan-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#151e1c] via-[#0f1413] to-[#090b0a]',
    disciplineLabel: 'Flesh & Vessel'
  }
};

const SPELL_CROP_VARIANTS: Partial<Record<ArchivalPlateKey, string[]>> = {
  deityInfernal: ['object-[40%_56%]', 'object-[48%_52%]', 'object-[34%_50%]', 'object-[54%_58%]'],
  deityTempest: ['object-[60%_48%]', 'object-[52%_54%]', 'object-[66%_42%]', 'object-[46%_58%]'],
  deityCelestial: ['object-[62%_28%]', 'object-[54%_36%]', 'object-[68%_24%]', 'object-[48%_42%]'],
  deityNocturne: ['object-[58%_32%]', 'object-[50%_38%]', 'object-[64%_42%]', 'object-[44%_34%]'],
  deityAbyssal: ['object-[52%_36%]', 'object-[46%_40%]', 'object-[58%_34%]', 'object-[50%_28%]'],
  deitySylvan: ['object-[46%_38%]', 'object-[56%_44%]', 'object-[50%_30%]', 'object-[62%_50%]'],
  pantheonSanctuary: ['object-[72%_42%]', 'object-[66%_48%]', 'object-[78%_46%]', 'object-[60%_38%]'],
  raGolvek: ['object-[66%_36%]', 'object-[58%_44%]', 'object-[72%_32%]', 'object-[52%_40%]'],
  vyrun: ['object-[64%_42%]', 'object-[54%_48%]', 'object-[70%_46%]', 'object-[58%_36%]'],
  classArcane: ['object-[60%_42%]', 'object-[54%_48%]', 'object-[66%_38%]', 'object-[48%_44%]'],
  classArmory: ['object-[60%_44%]', 'object-[52%_48%]', 'object-[68%_40%]'],
  lineageCavern: ['object-[68%_50%]', 'object-[58%_48%]', 'object-[74%_54%]'],
  graphAtlas: ['object-[76%_50%]', 'object-[70%_46%]', 'object-[82%_52%]'],
  bestiaryFamiliar: ['object-[76%_46%]', 'object-[70%_50%]', 'object-[82%_44%]'],
  grimoireLectern: ['object-[78%_52%]', 'object-[72%_48%]', 'object-[84%_54%]'],
  grimoireMirror: ['object-[80%_46%]', 'object-[74%_52%]', 'object-[82%_40%]'],
  grimoireBiomancy: ['object-[78%_50%]', 'object-[72%_46%]', 'object-[82%_54%]'],
  grimoireReliquary: ['object-[78%_50%]', 'object-[72%_44%]', 'object-[84%_54%]']
};

export function resolveSchoolAtmosphere(schoolName?: string | null): ClassAtmosphere {
  const key = (schoolName || '').toLowerCase().trim();
  const base = SCHOOL_BASE_MAP[key];
  if (base) return hydrate(base);
  return hydrate({
    plateKey: 'grimoireLectern',
    objectPos: 'object-[78%_52%]',
    heroPos: 'object-[78%_52%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-violet-950/24 via-amber-950/16 to-transparent',
    selectedRingClass: 'ring-violet-400/65',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1d1712] via-[#120e0b] to-[#090807]',
    disciplineLabel: 'Arcane Treatise'
  });
}

export function resolveSpellAtmosphere(
  spell?: Pick<ArchiveEntry, 'id' | 'title' | 'summary' | 'school' | 'ritual' | 'frontmatter'> | null
): ClassAtmosphere {
  if (!spell) return resolveSchoolAtmosphere();

  const school = (spell.school || String(spell.frontmatter?.school || '')).toLowerCase().trim();
  const title = spell.title.toLowerCase();
  const text = `${title} ${(spell.summary || '').toLowerCase()}`;
  const isRitual = Boolean(spell.ritual ?? spell.frontmatter?.ritual);
  const hash = hashString(spell.id || spell.title);

  const has = (...terms: string[]) => terms.some(t => text.includes(t));
  const titleHas = (...terms: string[]) => terms.some(t => title.includes(t));

  let spec: AtmosphereSpec = SCHOOL_BASE_MAP[school] || {
    plateKey: 'grimoireLectern',
    objectPos: 'object-[78%_52%]',
    heroPos: 'object-[78%_52%]',
    flipped: false,
    washClass: 'bg-gradient-to-br from-violet-950/24 via-amber-950/16 to-transparent',
    selectedRingClass: 'ring-violet-400/65',
    accentTextClass: 'text-amber-200',
    fallbackBgClass: 'bg-gradient-to-br from-[#1d1712] via-[#120e0b] to-[#090807]',
    disciplineLabel: 'Grimoire Entry'
  };

  if (school === 'evocation') {
    if (titleHas('cure', 'heal', 'prayer', 'mass healing', 'aura of vitality') || has('radiant', 'sunbeam', 'sunburst', 'daylight', 'dawn', 'sacred flame', 'guiding bolt', 'starry')) {
      spec = { ...spec, plateKey: 'deityCelestial', washClass: 'bg-gradient-to-br from-amber-600/22 via-amber-950/16 to-transparent', selectedRingClass: 'ring-amber-300/65', accentTextClass: 'text-amber-200', fallbackBgClass: 'bg-gradient-to-br from-[#251d11] via-[#15110c] to-[#0b0907]' };
    } else if (has('frost', 'cold', 'ice', 'rime', 'snow', 'freezing', 'lightning', 'thunder', 'storm', 'shatter', 'booming', 'shocking', 'tempest', 'witch bolt')) {
      spec = { ...spec, plateKey: 'deityTempest', washClass: 'bg-gradient-to-br from-cyan-900/28 via-stone-950/18 to-transparent', selectedRingClass: 'ring-cyan-400/65', accentTextClass: 'text-cyan-200', fallbackBgClass: 'bg-gradient-to-br from-[#111e26] via-[#0d1418] to-[#080b0d]' };
    } else if (titleHas('darkness', 'moonbeam', 'shadow', 'maddening', 'sickening') || has('moonlight')) {
      spec = { ...spec, plateKey: 'deityNocturne', washClass: 'bg-gradient-to-br from-violet-950/34 via-stone-950/20 to-transparent', selectedRingClass: 'ring-violet-400/65', accentTextClass: 'text-violet-200', fallbackBgClass: 'bg-gradient-to-br from-[#181523] via-[#100e16] to-[#09080c]' };
    } else if (has('force', 'eldritch', 'magic missile', 'gravity', 'pulse', 'telekinetic', 'otiluke', 'bigby', 'mordenkainen', 'leomund', 'sending')) {
      spec = { ...spec, plateKey: 'raGolvek', washClass: 'bg-gradient-to-br from-violet-950/28 via-cyan-950/18 to-transparent', selectedRingClass: 'ring-violet-400/65', accentTextClass: 'text-violet-200', fallbackBgClass: 'bg-gradient-to-br from-[#181624] via-[#111018] to-[#09090d]' };
    }
  } else if (school === 'conjuration') {
    if (titleHas('familiar', 'fey', 'spirit', 'flock') || has('familiar', 'pixie', 'sprite')) {
      spec = { ...spec, plateKey: 'bestiaryFamiliar', washClass: 'bg-gradient-to-br from-violet-950/28 via-amber-950/16 to-transparent', selectedRingClass: 'ring-violet-400/65', accentTextClass: 'text-violet-200' };
    } else if (has('fog', 'mist', 'sleet', 'water', 'tidal', 'tsunami', 'ice', 'cloud', 'storm', 'rain', 'hail', 'frost')) {
      spec = { ...spec, plateKey: 'deityTempest', washClass: 'bg-gradient-to-br from-cyan-950/30 via-stone-950/18 to-transparent', selectedRingClass: 'ring-cyan-400/65', accentTextClass: 'text-cyan-200' };
    } else if (has('vine', 'woodland', 'entangle', 'forest', 'animal', 'beast', 'berry', 'tree', 'thorn', 'web', 'insect', 'fungus')) {
      spec = { ...spec, plateKey: 'deitySylvan', washClass: 'bg-gradient-to-br from-amber-900/20 via-cyan-950/16 to-transparent', selectedRingClass: 'ring-amber-300/60', accentTextClass: 'text-amber-200' };
    } else if (has('flame', 'fire', 'bonfire', 'incendiary', 'magma', 'demon', 'devil', 'fiend', 'infernal', 'acid', 'grease', 'stinking')) {
      spec = { ...spec, plateKey: 'deityInfernal', washClass: 'bg-gradient-to-br from-rose-950/30 via-amber-950/18 to-transparent', selectedRingClass: 'ring-rose-400/65', accentTextClass: 'text-rose-200' };
    } else if (has('celestial', 'steed', 'hero', 'feast', 'healing', 'angel', 'sanctuary', 'guardian of faith')) {
      spec = { ...spec, plateKey: 'deityCelestial', washClass: 'bg-gradient-to-br from-amber-700/20 via-stone-950/16 to-transparent', selectedRingClass: 'ring-amber-300/65', accentTextClass: 'text-amber-200' };
    } else if (has('teleport', 'dimension', 'gate', 'plane', 'portal', 'blink', 'step', 'scatter', 'word of recall', 'maze', 'mansion')) {
      spec = { ...spec, plateKey: 'raGolvek', washClass: 'bg-gradient-to-br from-violet-950/28 via-cyan-950/18 to-transparent', selectedRingClass: 'ring-cyan-400/60', accentTextClass: 'text-cyan-200' };
    }
  } else if (school === 'transmutation') {
    if (has('polymorph', 'flesh', 'alter self', 'enlarge', 'reduce', 'regenerate', 'spider', 'shapechange', 'clone', 'blood', 'bone', 'claw', 'fang', 'gill', 'primal savagery', 'reincarnate')) {
      spec = { ...spec, plateKey: 'grimoireBiomancy', washClass: 'bg-gradient-to-br from-cyan-950/26 via-amber-950/18 to-transparent', selectedRingClass: 'ring-cyan-400/60', accentTextClass: 'text-cyan-200' };
    } else if (has('stone', 'earth', 'rock', 'mud', 'sand', 'mold earth', 'passwall', 'fissure', 'mountain', 'cavern', 'eruption')) {
      spec = { ...spec, plateKey: 'lineageCavern', washClass: 'bg-gradient-to-br from-amber-900/22 via-stone-950/20 to-transparent' };
    } else if (has('plant', 'bark', 'thorn', 'shillelagh', 'spike', 'druidcraft', 'awaken', 'goodberry', 'briar', 'moss', 'wood', 'leaf')) {
      spec = { ...spec, plateKey: 'deitySylvan', washClass: 'bg-gradient-to-br from-amber-800/20 via-stone-950/18 to-transparent' };
    } else if (has('wind', 'fly', 'feather', 'levitate', 'sky', 'gaseous', 'water', 'weather', 'zephyr', 'gust', 'control water')) {
      spec = { ...spec, plateKey: has('water', 'weather', 'storm') ? 'deityTempest' : 'raGolvek', washClass: 'bg-gradient-to-br from-cyan-950/26 via-stone-950/18 to-transparent', selectedRingClass: 'ring-cyan-400/60', accentTextClass: 'text-cyan-200' };
    } else if (has('time', 'haste', 'slow', 'temporal', 'sequester', 'blink', 'longstrider')) {
      spec = { ...spec, plateKey: 'grimoireReliquary', washClass: 'bg-gradient-to-br from-violet-950/28 via-amber-950/16 to-transparent', selectedRingClass: 'ring-violet-400/60', accentTextClass: 'text-violet-200' };
    } else if (has('weapon', 'metal', 'blade', 'arrow', 'steel', 'armor', 'forge', 'heat metal', 'magic weapon', 'cordon')) {
      spec = { ...spec, plateKey: has('heat', 'flame', 'fire') ? 'deityInfernal' : 'classArmory' };
    }
  } else if (school === 'abjuration') {
    if (has('frost', 'agathys', 'cold', 'ice', 'water')) {
      spec = { ...spec, plateKey: 'deityTempest', washClass: 'bg-gradient-to-br from-cyan-950/28 via-stone-950/18 to-transparent', selectedRingClass: 'ring-cyan-400/60', accentTextClass: 'text-cyan-200' };
    } else if (has('death', 'banish', 'nondetection', 'curse', 'evil', 'grave', 'mind blank', 'imprison', 'circle', 'forbiddance') || isRitual) {
      spec = { ...spec, plateKey: 'grimoireReliquary', washClass: 'bg-gradient-to-br from-amber-900/20 via-violet-950/22 to-transparent' };
    } else if (has('nature', 'grove', 'snare', 'trace', 'poison', 'beast', 'tree')) {
      spec = { ...spec, plateKey: 'deitySylvan' };
    } else if (titleHas('shield', 'armor', 'mage armor', 'blade ward', 'counterspell', 'dispel', 'glyph', 'warding')) {
      spec = { ...spec, plateKey: 'grimoireLectern', washClass: 'bg-gradient-to-br from-amber-800/20 via-cyan-950/14 to-transparent' };
    }
  } else if (school === 'divination') {
    if (has('scry', 'mirror', 'thought', 'mind', 'clairvoyance', 'arcane eye', 'true seeing', 'see invisibility', 'telepathy', 'detect')) {
      spec = { ...spec, plateKey: 'grimoireMirror', washClass: 'bg-gradient-to-br from-cyan-950/26 via-violet-950/22 to-transparent' };
    } else if (has('legend', 'identify', 'comprehend', 'language', 'commune', 'augury', 'divination', 'contact', 'borrow') || isRitual) {
      spec = { ...spec, plateKey: 'grimoireLectern', washClass: 'bg-gradient-to-br from-amber-800/18 via-cyan-950/18 to-transparent' };
    } else if (has('beast', 'animal', 'plant', 'nature', 'hunter', 'locate')) {
      spec = { ...spec, plateKey: 'vyrun', washClass: 'bg-gradient-to-br from-cyan-950/22 via-amber-950/16 to-transparent' };
    }
  } else if (school === 'enchantment') {
    if (titleHas('bless', 'heroism', 'command', 'compelled', 'crusader', 'zone of truth', 'calm')) {
      spec = { ...spec, plateKey: 'deityCelestial', washClass: 'bg-gradient-to-br from-amber-700/20 via-violet-950/14 to-transparent', selectedRingClass: 'ring-amber-300/65', accentTextClass: 'text-amber-200' };
    } else if (titleHas('hex', 'bane', 'dissonant', 'crown of madness', 'vicious', 'enemies', 'feeblemind', 'synaptic', 'power word', 'geas', 'antipathy')) {
      spec = { ...spec, plateKey: 'grimoireReliquary', washClass: 'bg-gradient-to-br from-rose-950/28 via-violet-950/24 to-transparent', selectedRingClass: 'ring-rose-400/60', accentTextClass: 'text-rose-200' };
    } else if (has('animal', 'beast', 'fey', 'silvery')) {
      spec = { ...spec, plateKey: 'deitySylvan', washClass: 'bg-gradient-to-br from-violet-950/24 via-amber-950/16 to-transparent' };
    }
  } else if (school === 'illusion') {
    if (has('shadow', 'fear', 'nightmare', 'killer', 'weird', 'dread', 'terror', 'phantom', 'dark')) {
      spec = { ...spec, plateKey: 'deityNocturne', washClass: 'bg-gradient-to-br from-rose-950/24 via-violet-950/28 to-transparent', selectedRingClass: 'ring-rose-400/60', accentTextClass: 'text-rose-200' };
    } else if (has('terrain', 'mirage', 'forest', 'mountain', 'hallucinatory')) {
      spec = { ...spec, plateKey: 'vyrun', washClass: 'bg-gradient-to-br from-violet-950/28 via-cyan-950/18 to-transparent' };
    } else if (has('script', 'seal', 'page', 'book', 'writing')) {
      spec = { ...spec, plateKey: 'grimoireLectern', washClass: 'bg-gradient-to-br from-violet-950/28 via-amber-950/16 to-transparent' };
    }
  } else if (school === 'necromancy') {
    if (titleHas('revivify', 'raise', 'resurrection', 'spare', 'gentle', 'life transference', 'astral', 'false life')) {
      spec = { ...spec, plateKey: 'pantheonSanctuary', washClass: 'bg-gradient-to-br from-amber-700/20 via-violet-950/18 to-transparent', selectedRingClass: 'ring-amber-300/60', accentTextClass: 'text-amber-200' };
    } else if (titleHas('chill', 'toll', 'shadow', 'spirit', 'speak with dead', 'eyebite', 'feast', 'soul', 'clone')) {
      spec = { ...spec, plateKey: 'deityNocturne', washClass: 'bg-gradient-to-br from-violet-950/32 via-rose-950/16 to-transparent', selectedRingClass: 'ring-violet-400/65', accentTextClass: 'text-violet-200' };
    }
  } else if (school === 'biomancy') {
    if (has('blood', 'crimson', 'sanguine', 'heart', 'marrow', 'hemorrhage', 'wound', 'flesh', 'carapace', 'predator')) {
      spec = { ...spec, washClass: 'bg-gradient-to-br from-rose-950/32 via-amber-950/18 to-transparent', selectedRingClass: 'ring-rose-400/65', accentTextClass: 'text-rose-200' };
    } else if (has('spore', 'vine', 'bloom', 'sap', 'moss', 'seed')) {
      spec = { ...spec, plateKey: 'deitySylvan', washClass: 'bg-gradient-to-br from-cyan-950/24 via-amber-950/18 to-transparent', selectedRingClass: 'ring-amber-300/60', accentTextClass: 'text-amber-200' };
    }
  }

  const crops = SPELL_CROP_VARIANTS[spec.plateKey];
  const objectPos = crops ? crops[hash % crops.length] : spec.objectPos;
  const naturalFlippable =
    spec.plateKey === 'deityInfernal' ||
    spec.plateKey === 'deityTempest' ||
    spec.plateKey === 'deityCelestial' ||
    spec.plateKey === 'deityNocturne' ||
    spec.plateKey === 'deityAbyssal' ||
    spec.plateKey === 'deitySylvan';

  return hydrate({
    ...spec,
    objectPos,
    heroPos: spec.heroPos || objectPos,
    flipped: naturalFlippable && (hash >> 3) % 2 === 1
  });
}

export function resolveEntryAtmosphere(entry?: ArchiveEntry | null): CardAtmosphere {
  if (!entry) return DEFAULT_ATMOSPHERE;
  if (
    entry.category === 'monsters' ||
    entry.creature_role === 'monster' ||
    entry.creature_role === 'familiar' ||
    entry.creature_role === 'companion' ||
    entry.creature_role === 'summon'
  ) {
    return resolveCreatureAtmosphere(entry);
  }
  if (entry.category === 'classes' || /^character-options\/classes\/[^/]+$/.test(entry.id)) {
    return resolveClassAtmosphere(entry);
  }
  if (entry.category === 'races') {
    return resolveRaceAtmosphere(entry);
  }
  if (entry.category === 'backgrounds') {
    return resolveBackgroundAtmosphere(entry);
  }
  if (entry.category === 'subclasses') {
    const parentName = entry.parentClass || entry.frontmatter?.class || '';
    return resolveSubclassAtmosphere(entry, parentName ? { title: String(parentName) } : null);
  }
  if (entry.category === 'fighting-styles') {
    return hydrate({
      plateKey: 'classArmory',
      objectPos: 'object-[64%_46%]',
      heroPos: 'object-[64%_46%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-amber-800/20 via-stone-950/18 to-transparent',
      selectedRingClass: 'ring-amber-400/70',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#221a14] via-[#14100d] to-[#0c0a08]',
      disciplineLabel: 'Combat Stance'
    });
  }
  if (entry.category === 'spells' || entry.entity_type === 'spell') {
    if (entry.id.endsWith('/index')) {
      return resolveSchoolAtmosphere();
    }
    return resolveSpellAtmosphere(entry);
  }
  if (entry.category === 'feats' || entry.category === 'class-options') {
    return hydrate({
      plateKey: 'heroCodex',
      objectPos: 'object-[68%_48%]',
      heroPos: 'object-[68%_48%]',
      flipped: entry.category === 'class-options',
      washClass: 'bg-gradient-to-br from-amber-800/18 via-cyan-950/14 to-transparent',
      selectedRingClass: 'ring-amber-400/65',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#201913] via-[#13100d] to-[#0b0a09]',
      disciplineLabel: entry.category === 'feats' ? 'Origin Talent' : 'Class Option'
    });
  }
  if (entry.category === 'items') {
    return hydrate({
      plateKey: 'builderDossier',
      objectPos: 'object-[70%_50%]',
      heroPos: 'object-[70%_50%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-amber-700/20 via-violet-950/14 to-transparent',
      selectedRingClass: 'ring-amber-300/70',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#231a12] via-[#14100c] to-[#0c0a08]',
      disciplineLabel: 'Armory Relic'
    });
  }
  if (entry.category === 'campaigns') {
    const cid = `${entry.campaign_id || ''} ${entry.id}`.toLowerCase();
    if (cid.includes('strahd') || cid.includes('barovia')) {
      return hydrate({
        plateKey: 'barovia',
        objectPos: 'object-[64%_38%]',
        heroPos: 'object-[64%_38%]',
        flipped: false,
        washClass: 'bg-gradient-to-br from-rose-950/32 via-stone-950/20 to-transparent',
        selectedRingClass: 'ring-rose-400/65',
        accentTextClass: 'text-rose-200',
        fallbackBgClass: 'bg-gradient-to-br from-[#221216] via-[#130d0f] to-[#0b0909]',
        disciplineLabel: 'Barovian Dossier'
      });
    }
    if (cid.includes('ra-golvek') || cid.includes('golvek')) {
      return hydrate({
        plateKey: 'raGolvek',
        objectPos: 'object-[64%_42%]',
        heroPos: 'object-[64%_42%]',
        flipped: false,
        washClass: 'bg-gradient-to-br from-amber-900/24 via-violet-950/18 to-transparent',
        selectedRingClass: 'ring-amber-400/65',
        accentTextClass: 'text-amber-200',
        fallbackBgClass: 'bg-gradient-to-br from-[#211a14] via-[#14110f] to-[#0b0908]',
        disciplineLabel: 'Ra Gol’vek Atlas'
      });
    }
    if (cid.includes('vyrun')) {
      return hydrate({
        plateKey: 'vyrun',
        objectPos: 'object-[62%_42%]',
        heroPos: 'object-[62%_42%]',
        flipped: false,
        washClass: 'bg-gradient-to-br from-cyan-950/24 via-amber-950/16 to-transparent',
        selectedRingClass: 'ring-cyan-400/60',
        accentTextClass: 'text-cyan-200',
        fallbackBgClass: 'bg-gradient-to-br from-[#161e1c] via-[#101413] to-[#0a0c0b]',
        disciplineLabel: 'Vyrun Frontier'
      });
    }
    return hydrate({
      plateKey: 'graphAtlas',
      objectPos: 'object-[76%_50%]',
      heroPos: 'object-[76%_50%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-rose-950/24 via-amber-950/16 to-transparent',
      selectedRingClass: 'ring-rose-400/60',
      accentTextClass: 'text-rose-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#1e1513] via-[#120e0c] to-[#0a0807]',
      disciplineLabel: 'Campaign Chronicle'
    });
  }
  if (entry.category === 'pantheons') {
    return hydrate({
      plateKey: 'pantheonSanctuary',
      objectPos: 'object-[72%_44%]',
      heroPos: 'object-[72%_44%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-amber-800/22 via-stone-950/20 to-transparent',
      selectedRingClass: 'ring-amber-300/70',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#221b12] via-[#14100b] to-[#0b0907]',
      disciplineLabel: 'Pantheon Index'
    });
  }
  if (entry.category === 'rules' || entry.category === 'guide' || entry.category === 'templates' || entry.category === 'builder') {
    return hydrate({
      plateKey: entry.category === 'rules' ? 'graphAtlas' : entry.category === 'builder' ? 'builderDossier' : 'heroCodex',
      objectPos: entry.category === 'rules' ? 'object-[78%_52%]' : 'object-[66%_46%]',
      heroPos: entry.category === 'rules' ? 'object-[78%_52%]' : 'object-[66%_46%]',
      flipped: false,
      washClass: 'bg-gradient-to-br from-cyan-950/20 via-amber-950/16 to-transparent',
      selectedRingClass: 'ring-cyan-400/60',
      accentTextClass: 'text-amber-200',
      fallbackBgClass: 'bg-gradient-to-br from-[#1b1815] via-[#110f0d] to-[#0a0908]',
      disciplineLabel: entry.category === 'rules' ? 'Codex Rule' : 'Archival Reference'
    });
  }
  return DEFAULT_ATMOSPHERE;
}

export interface HeroFrontispiece {
  src: string;
  alt: string;
  caption: string;
  objectPos: string;
  washClass: string;
  fallbackBgClass: string;
  sourceLabel: string;
}

export function resolveHeroFrontispiece(params: {
  selectedDeity?: ArchiveEntry | null;
  selectedClass?: ArchiveEntry | null;
  selectedRace?: ArchiveEntry | null;
  selectedBackground?: ArchiveEntry | null;
  campaignId?: string | null;
}): HeroFrontispiece {
  const { selectedDeity, selectedClass, selectedRace, selectedBackground, campaignId } = params;

  if (selectedDeity) {
    const atm = resolveDeityAtmosphere(selectedDeity);
    return {
      src: atm.plate.src,
      alt: atm.plate.alt,
      caption: `${atm.plate.caption} · ${selectedDeity.title}`,
      objectPos: atm.objectPosClass,
      washClass: atm.palette.washClass,
      fallbackBgClass: atm.palette.fallbackBgClass,
      sourceLabel: atm.atmosphereLabel
    };
  }

  if (selectedClass) {
    const cls = resolveClassAtmosphere(selectedClass);
    return {
      src: cls.plate.src,
      alt: cls.plate.alt,
      caption: `${cls.plate.caption} · ${selectedClass.title}`,
      objectPos: cls.heroPos,
      washClass: cls.washClass,
      fallbackBgClass: cls.fallbackBgClass,
      sourceLabel: cls.disciplineLabel
    };
  }

  if (selectedRace) {
    const race = resolveRaceAtmosphere(selectedRace);
    return {
      src: race.plate.src,
      alt: race.plate.alt,
      caption: `${race.plate.caption} · ${selectedRace.title}`,
      objectPos: race.heroPos,
      washClass: race.washClass,
      fallbackBgClass: race.fallbackBgClass,
      sourceLabel: race.disciplineLabel
    };
  }

  if (selectedBackground) {
    const bg = resolveBackgroundAtmosphere(selectedBackground);
    return {
      src: bg.plate.src,
      alt: bg.plate.alt,
      caption: `${bg.plate.caption} · ${selectedBackground.title}`,
      objectPos: bg.heroPos,
      washClass: bg.washClass,
      fallbackBgClass: bg.fallbackBgClass,
      sourceLabel: bg.disciplineLabel
    };
  }

  if (campaignId === 'curse-of-strahd') {
    return {
      src: ARCHIVAL_PLATES.barovia.src,
      alt: ARCHIVAL_PLATES.barovia.alt,
      caption: ARCHIVAL_PLATES.barovia.caption,
      objectPos: 'object-[68%_40%]',
      washClass: 'bg-gradient-to-br from-rose-950/24 via-stone-950/15 to-transparent',
      fallbackBgClass: 'bg-gradient-to-br from-[#211316] via-[#130e10] to-[#0b090a]',
      sourceLabel: 'Curse of Strahd'
    };
  }

  if (campaignId === 'ra-golvek') {
    return {
      src: ARCHIVAL_PLATES.raGolvek.src,
      alt: ARCHIVAL_PLATES.raGolvek.alt,
      caption: ARCHIVAL_PLATES.raGolvek.caption,
      objectPos: 'object-[70%_38%]',
      washClass: 'bg-gradient-to-br from-cyan-950/24 via-stone-950/15 to-transparent',
      fallbackBgClass: 'bg-gradient-to-br from-[#131d24] via-[#0f1317] to-[#0a0c0e]',
      sourceLabel: "Ra Gol'vek"
    };
  }

  if (campaignId === 'vyrun') {
    return {
      src: ARCHIVAL_PLATES.vyrun.src,
      alt: ARCHIVAL_PLATES.vyrun.alt,
      caption: ARCHIVAL_PLATES.vyrun.caption,
      objectPos: 'object-[68%_46%]',
      washClass: 'bg-gradient-to-br from-amber-950/20 via-stone-950/15 to-transparent',
      fallbackBgClass: 'bg-gradient-to-br from-[#1d1c14] via-[#13120e] to-[#0b0a09]',
      sourceLabel: 'Vyrun'
    };
  }

  return {
    src: ARCHIVAL_PLATES.builderDossier.src,
    alt: ARCHIVAL_PLATES.builderDossier.alt,
    caption: ARCHIVAL_PLATES.builderDossier.caption,
    objectPos: 'object-[76%_50%]',
    washClass: 'bg-gradient-to-br from-amber-900/14 via-stone-950/10 to-transparent',
    fallbackBgClass: 'bg-gradient-to-br from-[#1f1811] via-[#120f0c] to-[#0b0908]',
    sourceLabel: 'Chronicler Atelier'
  };
}
