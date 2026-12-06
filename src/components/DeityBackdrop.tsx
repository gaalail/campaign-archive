import React, { useState } from 'react';
import { ArchiveEntry } from '../types/archive';
import { ARCHIVAL_PLATES, ArchivalPlateKey } from '../utils/archivalPlates';

export type GeometryMotif =
  | 'sunburst'
  | 'eclipse'
  | 'octagram'
  | 'lunar'
  | 'botanical'
  | 'compass'
  | 'armillary'
  | 'stepped';

export type AtmosphereToneKey =
  | 'empyrean-gold'
  | 'desert-ochre'
  | 'forge-copper'
  | 'brimstone-oxblood'
  | 'cataclysm-crimson'
  | 'nocturne-plum'
  | 'grave-silver'
  | 'sylvan-verdigris'
  | 'pelagic-teal'
  | 'glacial-slate'
  | 'storm-bronze'
  | 'lapis-twilight'
  | 'cinnabar-gold'
  | 'jade-obsidian'
  | 'sacred-amber'
  | 'frontier-moss';

interface TonePalette {
  accentHex: string;
  secondaryHex: string;
  washClass: string;
  crosshairClass: string;
  collarRingClass: string;
  hoverRingClass: string;
  activeRowClass: string;
  fallbackBgClass: string;
  labelClass: string;
}

const TONE_PALETTES: Record<AtmosphereToneKey, TonePalette> = {
  'empyrean-gold': {
    accentHex: '#ebd08c',
    secondaryHex: '#b8d4e3',
    washClass: 'bg-gradient-to-b from-amber-500/18 via-amber-950/15 to-transparent',
    crosshairClass: 'via-amber-300/45',
    collarRingClass: 'ring-amber-400/35',
    hoverRingClass: 'group-hover:via-amber-300/50',
    activeRowClass: 'bg-gradient-to-r from-amber-500/12 via-[#1c1813] to-[#171410] ring-amber-400/35',
    fallbackBgClass: 'bg-gradient-to-br from-[#241c10] via-[#15110c] to-[#0e0c0a]',
    labelClass: 'text-amber-200/85'
  },
  'desert-ochre': {
    accentHex: '#e3b868',
    secondaryHex: '#6ea8a6',
    washClass: 'bg-gradient-to-b from-amber-600/20 via-orange-950/20 to-transparent',
    crosshairClass: 'via-amber-400/45',
    collarRingClass: 'ring-amber-500/35',
    hoverRingClass: 'group-hover:via-amber-400/45',
    activeRowClass: 'bg-gradient-to-r from-amber-600/12 via-[#1c1711] to-[#16130f] ring-amber-500/35',
    fallbackBgClass: 'bg-gradient-to-br from-[#271b0e] via-[#17120c] to-[#0e0c0a]',
    labelClass: 'text-amber-200/85'
  },
  'forge-copper': {
    accentHex: '#e09a5c',
    secondaryHex: '#d47459',
    washClass: 'bg-gradient-to-b from-orange-700/22 via-amber-950/20 to-transparent',
    crosshairClass: 'via-orange-400/45',
    collarRingClass: 'ring-orange-500/35',
    hoverRingClass: 'group-hover:via-orange-400/45',
    activeRowClass: 'bg-gradient-to-r from-orange-600/12 via-[#1c1410] to-[#15110e] ring-orange-500/35',
    fallbackBgClass: 'bg-gradient-to-br from-[#28150c] via-[#170f0b] to-[#0e0b09]',
    labelClass: 'text-orange-200/85'
  },
  'brimstone-oxblood': {
    accentHex: '#d97882',
    secondaryHex: '#d69956',
    washClass: 'bg-gradient-to-b from-rose-900/30 via-red-950/20 to-transparent',
    crosshairClass: 'via-rose-400/40',
    collarRingClass: 'ring-rose-500/35',
    hoverRingClass: 'group-hover:via-rose-400/45',
    activeRowClass: 'bg-gradient-to-r from-rose-700/14 via-[#1c1213] to-[#150f10] ring-rose-500/35',
    fallbackBgClass: 'bg-gradient-to-br from-[#281013] via-[#170d0e] to-[#0e0a0b]',
    labelClass: 'text-rose-200/85'
  },
  'cataclysm-crimson': {
    accentHex: '#dc6b7a',
    secondaryHex: '#e3b8be',
    washClass: 'bg-gradient-to-b from-rose-950/40 via-red-950/25 to-transparent',
    crosshairClass: 'via-rose-400/50',
    collarRingClass: 'ring-rose-500/45',
    hoverRingClass: 'group-hover:via-rose-400/55',
    activeRowClass: 'bg-gradient-to-r from-rose-800/18 via-[#1b1012] to-[#140c0e] ring-rose-500/45',
    fallbackBgClass: 'bg-gradient-to-br from-[#270d12] via-[#160a0d] to-[#0c0809]',
    labelClass: 'text-rose-300/90'
  },
  'nocturne-plum': {
    accentHex: '#c2b4e0',
    secondaryHex: '#d2a8b6',
    washClass: 'bg-gradient-to-b from-violet-950/32 via-indigo-950/22 to-transparent',
    crosshairClass: 'via-violet-300/40',
    collarRingClass: 'ring-violet-400/35',
    hoverRingClass: 'group-hover:via-violet-300/45',
    activeRowClass: 'bg-gradient-to-r from-violet-600/13 via-[#18151d] to-[#131116] ring-violet-400/35',
    fallbackBgClass: 'bg-gradient-to-br from-[#1d1629] via-[#131019] to-[#0c0a0f]',
    labelClass: 'text-violet-200/85'
  },
  'grave-silver': {
    accentHex: '#b8c4cf',
    secondaryHex: '#a9a2b8',
    washClass: 'bg-gradient-to-b from-slate-700/24 via-slate-950/24 to-transparent',
    crosshairClass: 'via-slate-300/38',
    collarRingClass: 'ring-slate-400/35',
    hoverRingClass: 'group-hover:via-slate-300/45',
    activeRowClass: 'bg-gradient-to-r from-slate-400/12 via-[#171719] to-[#121213] ring-slate-400/30',
    fallbackBgClass: 'bg-gradient-to-br from-[#1b1e23] via-[#121417] to-[#0b0c0e]',
    labelClass: 'text-slate-200/85'
  },
  'sylvan-verdigris': {
    accentHex: '#94c4b0',
    secondaryHex: '#dec17c',
    washClass: 'bg-gradient-to-b from-emerald-900/28 via-teal-950/18 to-transparent',
    crosshairClass: 'via-emerald-300/40',
    collarRingClass: 'ring-emerald-400/35',
    hoverRingClass: 'group-hover:via-emerald-300/45',
    activeRowClass: 'bg-gradient-to-r from-emerald-600/12 via-[#131a16] to-[#101412] ring-emerald-400/30',
    fallbackBgClass: 'bg-gradient-to-br from-[#12231b] via-[#0e1612] to-[#0a0e0c]',
    labelClass: 'text-emerald-200/85'
  },
  'pelagic-teal': {
    accentHex: '#7fc2cf',
    secondaryHex: '#c8d9dc',
    washClass: 'bg-gradient-to-b from-cyan-900/28 via-teal-950/22 to-transparent',
    crosshairClass: 'via-cyan-300/42',
    collarRingClass: 'ring-cyan-400/35',
    hoverRingClass: 'group-hover:via-cyan-300/48',
    activeRowClass: 'bg-gradient-to-r from-cyan-600/13 via-[#12191c] to-[#0f1315] ring-cyan-400/35',
    fallbackBgClass: 'bg-gradient-to-br from-[#0f2229] via-[#0d1519] to-[#090d0f]',
    labelClass: 'text-cyan-200/85'
  },
  'glacial-slate': {
    accentHex: '#b4d5e8',
    secondaryHex: '#dcebf2',
    washClass: 'bg-gradient-to-b from-sky-800/24 via-slate-900/22 to-transparent',
    crosshairClass: 'via-sky-200/42',
    collarRingClass: 'ring-sky-300/35',
    hoverRingClass: 'group-hover:via-sky-200/48',
    activeRowClass: 'bg-gradient-to-r from-sky-500/12 via-[#13181e] to-[#0f1216] ring-sky-300/35',
    fallbackBgClass: 'bg-gradient-to-br from-[#14222e] via-[#0f151b] to-[#090c10]',
    labelClass: 'text-sky-200/85'
  },
  'storm-bronze': {
    accentHex: '#94b8c7',
    secondaryHex: '#dfbc76',
    washClass: 'bg-gradient-to-b from-slate-800/26 via-cyan-950/22 to-transparent',
    crosshairClass: 'via-cyan-200/38',
    collarRingClass: 'ring-amber-300/30',
    hoverRingClass: 'group-hover:via-amber-200/42',
    activeRowClass: 'bg-gradient-to-r from-cyan-500/10 via-[#16191b] to-[#111214] ring-cyan-300/30',
    fallbackBgClass: 'bg-gradient-to-br from-[#162026] via-[#111518] to-[#0b0d0f]',
    labelClass: 'text-cyan-100/80'
  },
  'lapis-twilight': {
    accentHex: '#9fb8df',
    secondaryHex: '#e2c27e',
    washClass: 'bg-gradient-to-b from-indigo-900/28 via-slate-950/20 to-transparent',
    crosshairClass: 'via-indigo-300/40',
    collarRingClass: 'ring-indigo-400/35',
    hoverRingClass: 'group-hover:via-indigo-300/45',
    activeRowClass: 'bg-gradient-to-r from-indigo-500/12 via-[#14161e] to-[#101116] ring-indigo-400/32',
    fallbackBgClass: 'bg-gradient-to-br from-[#151c2e] via-[#10131d] to-[#0a0c11]',
    labelClass: 'text-indigo-200/85'
  },
  'cinnabar-gold': {
    accentHex: '#e4b774',
    secondaryHex: '#cf7468',
    washClass: 'bg-gradient-to-b from-red-900/24 via-amber-950/18 to-transparent',
    crosshairClass: 'via-amber-300/42',
    collarRingClass: 'ring-amber-400/35',
    hoverRingClass: 'group-hover:via-amber-300/48',
    activeRowClass: 'bg-gradient-to-r from-amber-500/12 via-[#1d1512] to-[#15110f] ring-amber-400/32',
    fallbackBgClass: 'bg-gradient-to-br from-[#271512] via-[#16100d] to-[#0e0b0a]',
    labelClass: 'text-amber-200/85'
  },
  'jade-obsidian': {
    accentHex: '#7ebfa9',
    secondaryHex: '#e0ba6c',
    washClass: 'bg-gradient-to-b from-teal-900/28 via-emerald-950/20 to-transparent',
    crosshairClass: 'via-teal-300/42',
    collarRingClass: 'ring-teal-400/35',
    hoverRingClass: 'group-hover:via-teal-300/48',
    activeRowClass: 'bg-gradient-to-r from-teal-600/12 via-[#121a18] to-[#0f1312] ring-teal-400/32',
    fallbackBgClass: 'bg-gradient-to-br from-[#10241f] via-[#0d1614] to-[#090e0c]',
    labelClass: 'text-teal-200/85'
  },
  'frontier-moss': {
    accentHex: '#ccb87e',
    secondaryHex: '#89a892',
    washClass: 'bg-gradient-to-b from-stone-700/20 via-amber-950/18 to-transparent',
    crosshairClass: 'via-amber-200/38',
    collarRingClass: 'ring-amber-300/30',
    hoverRingClass: 'group-hover:via-amber-200/42',
    activeRowClass: 'bg-gradient-to-r from-amber-600/10 via-[#191813] to-[#13120f] ring-amber-400/30',
    fallbackBgClass: 'bg-gradient-to-br from-[#1e1d15] via-[#14130f] to-[#0c0b09]',
    labelClass: 'text-stone-200/85'
  },
  'sacred-amber': {
    accentHex: '#e0b970',
    secondaryHex: '#e2cfa9',
    washClass: 'bg-gradient-to-b from-amber-800/20 via-stone-900/18 to-transparent',
    crosshairClass: 'via-amber-300/38',
    collarRingClass: 'ring-amber-400/30',
    hoverRingClass: 'group-hover:via-amber-300/45',
    activeRowClass: 'bg-gradient-to-r from-amber-500/10 via-[#1b1813] to-[#14120f] ring-amber-400/30',
    fallbackBgClass: 'bg-gradient-to-br from-[#211a11] via-[#14110d] to-[#0d0b09]',
    labelClass: 'text-amber-200/85'
  }
};

const PLATE_CROPS: Record<ArchivalPlateKey, string[]> = {
  deityCelestial: [
    'object-[62%_26%]',
    'object-[52%_36%]',
    'object-[70%_22%]',
    'object-[46%_44%]'
  ],
  deityInfernal: [
    'object-[36%_56%]',
    'object-[50%_62%]',
    'object-[28%_48%]',
    'object-[58%_54%]'
  ],
  deityAbyssal: [
    'object-[50%_34%]',
    'object-[44%_40%]',
    'object-[56%_36%]',
    'object-[50%_28%]'
  ],
  deityNocturne: [
    'object-[58%_30%]',
    'object-[50%_38%]',
    'object-[64%_46%]',
    'object-[42%_34%]'
  ],
  deitySylvan: [
    'object-[42%_36%]',
    'object-[56%_44%]',
    'object-[48%_28%]',
    'object-[62%_52%]'
  ],
  deityTempest: [
    'object-[62%_48%]',
    'object-[54%_56%]',
    'object-[44%_62%]',
    'object-[68%_42%]'
  ],
  pantheonSanctuary: [
    'object-[74%_42%]',
    'object-[64%_50%]',
    'object-[54%_38%]',
    'object-[78%_54%]'
  ],
  barovia: [
    'object-[62%_38%]',
    'object-[50%_42%]',
    'object-[68%_32%]',
    'object-[44%_46%]'
  ],
  raGolvek: [
    'object-[64%_36%]',
    'object-[52%_44%]',
    'object-[72%_32%]',
    'object-[46%_38%]'
  ],
  vyrun: [
    'object-[62%_42%]',
    'object-[48%_48%]',
    'object-[56%_36%]',
    'object-[70%_50%]'
  ],
  heroCodex: ['object-center'],
  builderDossier: ['object-[62%_42%]', 'object-[50%_46%]'],
  classArmory: ['object-[56%_38%]', 'object-[44%_48%]'],
  classArcane: ['object-[58%_36%]', 'object-[46%_44%]'],
  classShadow: ['object-[54%_40%]', 'object-[44%_46%]'],
  lineageCavern: ['object-[66%_52%]', 'object-[50%_46%]'],
  backgroundHearth: ['object-[68%_56%]', 'object-[56%_48%]'],
  graphAtlas: ['object-[76%_50%]', 'object-[64%_46%]'],
  bestiaryMenagerie: ['object-[78%_44%]', 'object-[66%_52%]'],
  bestiaryFamiliar: ['object-[76%_48%]', 'object-[64%_44%]'],
  grimoireLectern: ['object-[78%_52%]', 'object-[68%_46%]'],
  grimoireMirror: ['object-[80%_46%]', 'object-[70%_52%]'],
  grimoireBiomancy: ['object-[78%_50%]', 'object-[68%_46%]'],
  grimoireReliquary: ['object-[78%_52%]', 'object-[68%_44%]']
};

export interface DeityAtmosphere {
  plateKey: ArchivalPlateKey;
  plate: (typeof ARCHIVAL_PLATES)[ArchivalPlateKey];
  toneKey: AtmosphereToneKey;
  palette: TonePalette;
  motif: GeometryMotif;
  objectPosClass: string;
  flipped: boolean;
  atmosphereLabel: string;
}

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

type DeityLike = Pick<
  ArchiveEntry,
  | 'title'
  | 'pantheon'
  | 'divine_rank'
  | 'domains'
  | 'portfolios'
  | 'worship_forbidden'
  | 'campaign_id'
  | 'element'
  | 'sin'
  | 'virtue'
  | 'harbinger'
> & { id?: string };

export function resolveDeityAtmosphere(deity: DeityLike): DeityAtmosphere {
  const title = deity.title.toLowerCase().replace(/’/g, "'").trim();
  const pantheon = (deity.pantheon || '').toLowerCase();
  const rank = (deity.divine_rank || '').toLowerCase();
  const element = (deity.element || '').toLowerCase();
  const domains = (deity.domains || []).map(d => String(d).toLowerCase());
  const portfolios = (deity.portfolios || []).map(p => String(p).toLowerCase()).join(' ');
  const hasDom = (...keys: string[]) => keys.some(k => domains.includes(k));
  const hasPort = (...keys: string[]) => keys.some(k => portfolios.includes(k));

  let plateKey: ArchivalPlateKey = 'pantheonSanctuary';
  let toneKey: AtmosphereToneKey = 'sacred-amber';
  let motif: GeometryMotif = 'armillary';
  let atmosphereLabel = 'Sacred Vault';

  // 1. Exact iconic / elemental powers first
  if (title === 'the morninglord') {
    plateKey = 'deityCelestial';
    toneKey = 'empyrean-gold';
    motif = 'sunburst';
    atmosphereLabel = 'Mist-Broken Dawn';
  } else if (title === 'mother night') {
    plateKey = 'deityNocturne';
    toneKey = 'nocturne-plum';
    motif = 'lunar';
    atmosphereLabel = 'Moonlit Crossroads';
  } else if (title === 'the dark powers') {
    plateKey = 'deityAbyssal';
    toneKey = 'cataclysm-crimson';
    motif = 'eclipse';
    atmosphereLabel = 'Amber Sarcophagi';
  } else if (title === "raz'a gni" || element === 'fire' || title === 'pele' || title === 'surtr') {
    plateKey = 'deityInfernal';
    toneKey = 'forge-copper';
    motif = 'octagram';
    atmosphereLabel = 'Volcanic Crucible';
  } else if (title === "raz'a und" || element === 'water' || title === 'poseidon' || title === 'kanaloa' || title === 'kamohoaliʻi' || title === 'njord') {
    plateKey = 'deityTempest';
    toneKey = 'pelagic-teal';
    motif = 'compass';
    atmosphereLabel = 'Storm-Torn Deep';
  } else if (title === "raz'a eur" || element === 'air' || title === 'quetzalcoatl') {
    plateKey = 'raGolvek';
    toneKey = 'storm-bronze';
    motif = 'compass';
    atmosphereLabel = 'High Cloudbridge';
  } else if (title === "raz'a llus" || element === 'earth' || title === 'pachamama' || title === 'cottus') {
    plateKey = 'vyrun';
    toneKey = 'frontier-moss';
    motif = 'stepped';
    atmosphereLabel = 'Bedrock & Monolith';
  } else if (title === "raz'a nur" || title === 'amun-ra' || title === 'inti' || title === 'surya' || title === 'apollo' || title === 'mithras') {
    plateKey = 'deityCelestial';
    toneKey = pantheon.includes('metu neter') || title === 'inti' ? 'desert-ochre' : 'empyrean-gold';
    motif = pantheon.includes('metu neter') || title === 'inti' ? 'stepped' : 'sunburst';
    atmosphereLabel = 'Solar Zenith';
  } else if (title === "raz'a noct" || title === 'father midnight' || title === 'ixchel' || title === 'achlys') {
    plateKey = 'deityNocturne';
    toneKey = 'nocturne-plum';
    motif = 'lunar';
    atmosphereLabel = 'Astral Midnight';
  } else if (title === 'skadi' || title === 'poliʻahu' || title === 'pythael' || title === 'mephistopheles') {
    plateKey = 'deityTempest';
    toneKey = 'glacial-slate';
    motif = 'octagram';
    atmosphereLabel = 'Hoarfrost Expanse';
  } else if (title === 'hephaestus' || title === 'ptah' || title === 'solarys the first ember') {
    plateKey = 'deityInfernal';
    toneKey = 'forge-copper';
    motif = 'octagram';
    atmosphereLabel = 'Hearth & Anvil';
  } else if (title === 'guan yu' || title === 'sun wukong' || pantheon.includes('daidōis')) {
    plateKey = 'raGolvek';
    toneKey = 'cinnabar-gold';
    motif = 'stepped';
    atmosphereLabel = 'Clouded Peaks';
  }
  // 2. Forbidden / Cataclysms / Heralds of the End
  else if (
    deity.worship_forbidden ||
    pantheon.includes('cataclysm') ||
    pantheon.includes('heralds of the end') ||
    rank.includes('cataclysm') ||
    rank.includes('end-herald') ||
    Boolean(deity.harbinger)
  ) {
    plateKey = title === 'jörmungandr' || title === 'typhon' ? 'deityTempest' : title === 'fenrir' ? 'deityNocturne' : 'deityAbyssal';
    toneKey = 'cataclysm-crimson';
    motif = 'eclipse';
    atmosphereLabel = deity.worship_forbidden ? 'Riven Eclipse' : 'Omen of the End';
  }
  // 3. Avehrneol Archdevils
  else if (pantheon.includes('avehrneol') || rank.includes('archdevil') || Boolean(deity.sin)) {
    plateKey = title === 'whiro' || title === 'algaemoni' ? 'deityAbyssal' : 'deityInfernal';
    toneKey = 'brimstone-oxblood';
    motif = 'octagram';
    atmosphereLabel = 'Obsidian Sanctum';
  }
  // 4. Daevayim Archangels
  else if (pantheon.includes('daevayim') || rank.includes('archangel') || Boolean(deity.virtue)) {
    plateKey = title === 'kokabiel' || title === 'metatron' ? 'pantheonSanctuary' : 'deityCelestial';
    toneKey = title === 'kokabiel' || title === 'metatron' ? 'lapis-twilight' : 'empyrean-gold';
    motif = title === 'kokabiel' || title === 'metatron' ? 'armillary' : 'sunburst';
    atmosphereLabel = title === 'kokabiel' || title === 'metatron' ? 'Star-Vault Scriptorium' : 'Empyrean Oculus';
  }
  // 5. Faewylds
  else if (pantheon.includes('faewyld') || rank.includes('faeble')) {
    plateKey = 'deitySylvan';
    toneKey = 'sylvan-verdigris';
    motif = 'botanical';
    atmosphereLabel = 'Elder Briargrove';
  }
  // 6. Kingdoms of Night & Barovia
  else if (pantheon.includes('kingdoms of night') || deity.campaign_id === 'curse-of-strahd') {
    plateKey = deity.campaign_id === 'curse-of-strahd' ? 'barovia' : 'deityNocturne';
    toneKey = 'nocturne-plum';
    motif = 'lunar';
    atmosphereLabel = deity.campaign_id === 'curse-of-strahd' ? 'Barovian Twilight' : 'Veil of Night';
  }
  // 7. Reawakened Old Gods (Vyrun)
  else if (pantheon.includes('reawakened old gods') || deity.campaign_id === 'vyrun') {
    plateKey = title.includes('ash-bough') ? 'deitySylvan' : title.includes('iron-tooth') ? 'deityNocturne' : 'vyrun';
    toneKey = title.includes('ash-bough') ? 'sylvan-verdigris' : title.includes('whispering') ? 'lapis-twilight' : 'frontier-moss';
    motif = title.includes('whispering') ? 'armillary' : 'botanical';
    atmosphereLabel = 'Old Frontier Stones';
  }
  // 8. Cultural pantheons paired with domain/portfolio cues
  else if (pantheon.includes('kaheawahu')) {
    if (hasDom('nature', 'life')) {
      plateKey = 'deitySylvan';
      toneKey = 'jade-obsidian';
      motif = 'botanical';
      atmosphereLabel = 'Spring & Canopy';
    } else if (hasDom('war')) {
      plateKey = 'deityInfernal';
      toneKey = 'cinnabar-gold';
      motif = 'stepped';
      atmosphereLabel = 'Basalt Altar';
    } else {
      plateKey = 'deityTempest';
      toneKey = 'pelagic-teal';
      motif = 'compass';
      atmosphereLabel = 'Pelagic Horizon';
    }
  } else if (pantheon.includes('norse')) {
    if (hasDom('death', 'grave') || title === 'hel') {
      plateKey = 'deityNocturne';
      toneKey = 'grave-silver';
      motif = 'lunar';
      atmosphereLabel = 'Ashen Underworld';
    } else if (title === 'loki') {
      plateKey = 'deityInfernal';
      toneKey = 'forge-copper';
      motif = 'octagram';
      atmosphereLabel = 'Hearth-Sparks & Ash';
    } else if (hasDom('tempest', 'war') || title === 'thor' || title === 'heimdall') {
      plateKey = 'deityTempest';
      toneKey = 'storm-bronze';
      motif = 'compass';
      atmosphereLabel = 'North-Sea Gale';
    } else if (hasDom('nature', 'life') || title === 'freyja') {
      plateKey = 'deitySylvan';
      toneKey = 'frontier-moss';
      motif = 'botanical';
      atmosphereLabel = 'Northern Wood';
    } else {
      plateKey = 'raGolvek';
      toneKey = 'lapis-twilight';
      motif = 'armillary';
      atmosphereLabel = 'High Bridge of Runes';
    }
  } else if (pantheon.includes('metu neter')) {
    if (hasDom('death', 'grave') || title === 'anubis' || title === 'osiris') {
      plateKey = 'deityNocturne';
      toneKey = 'grave-silver';
      motif = 'stepped';
      atmosphereLabel = 'Duat Necropolis';
    } else if (hasDom('war') || title === 'sekhmet') {
      plateKey = 'deityInfernal';
      toneKey = 'desert-ochre';
      motif = 'sunburst';
      atmosphereLabel = 'Scorched Sands';
    } else if (hasDom('knowledge', 'arcana') || title === 'thoth' || title === 'heka' || title === 'isis') {
      plateKey = 'pantheonSanctuary';
      toneKey = 'lapis-twilight';
      motif = 'stepped';
      atmosphereLabel = 'Lapis Hall of Scrolls';
    } else {
      plateKey = 'deityCelestial';
      toneKey = 'desert-ochre';
      motif = 'sunburst';
      atmosphereLabel = 'Gilded Sandstone';
    }
  } else if (pantheon.includes('mayincatec')) {
    if (hasDom('death', 'grave') || title === 'mictlantecuhtli' || title === 'tezcatlipoca') {
      plateKey = 'deityAbyssal';
      toneKey = 'grave-silver';
      motif = 'stepped';
      atmosphereLabel = 'Smoking Mirror';
    } else if (hasDom('tempest') || title === 'tlaloc') {
      plateKey = 'deityTempest';
      toneKey = 'jade-obsidian';
      motif = 'stepped';
      atmosphereLabel = 'Monsoon Cloudpeak';
    } else if (hasDom('war') || title === 'huitzilopochtli') {
      plateKey = 'deityInfernal';
      toneKey = 'cinnabar-gold';
      motif = 'sunburst';
      atmosphereLabel = 'Obsidian Sun-Altar';
    } else {
      plateKey = 'deitySylvan';
      toneKey = 'jade-obsidian';
      motif = 'stepped';
      atmosphereLabel = 'Jade Canopy';
    }
  } else if (pantheon.includes('shaivi')) {
    if (title === 'kali' || hasDom('death', 'grave') || title === 'yama') {
      plateKey = 'deityAbyssal';
      toneKey = 'brimstone-oxblood';
      motif = 'eclipse';
      atmosphereLabel = 'Cremation Grounds';
    } else if (title === 'indra' || hasDom('tempest')) {
      plateKey = 'deityTempest';
      toneKey = 'storm-bronze';
      motif = 'compass';
      atmosphereLabel = 'Monsoon Thunder';
    } else if (title === 'shiva' || title === 'durga') {
      plateKey = 'deityInfernal';
      toneKey = 'cinnabar-gold';
      motif = 'octagram';
      atmosphereLabel = 'Ring of Cosmic Flame';
    } else if (title === 'lakshmi' || title === 'saraswati') {
      plateKey = 'deitySylvan';
      toneKey = 'cinnabar-gold';
      motif = 'botanical';
      atmosphereLabel = 'Lotus Sanctum';
    } else {
      plateKey = 'pantheonSanctuary';
      toneKey = 'cinnabar-gold';
      motif = 'stepped';
      atmosphereLabel = 'Carved Mandate Vault';
    }
  } else if (pantheon.includes('exoría')) {
    if (title === 'melinoë' || hasDom('grave', 'death', 'twilight')) {
      plateKey = 'deityNocturne';
      toneKey = 'nocturne-plum';
      motif = 'lunar';
      atmosphereLabel = 'Chthonic Threshold';
    } else if (title === 'hedone') {
      plateKey = 'deitySylvan';
      toneKey = 'cinnabar-gold';
      motif = 'botanical';
      atmosphereLabel = 'Gilded Arbor';
    } else if (hasDom('tempest') || title === 'lyssa' || title === 'atë') {
      plateKey = 'deityTempest';
      toneKey = 'brimstone-oxblood';
      motif = 'eclipse';
      atmosphereLabel = 'Raging Squall';
    } else {
      plateKey = 'deityAbyssal';
      toneKey = 'brimstone-oxblood';
      motif = 'octagram';
      atmosphereLabel = 'Field of Strife';
    }
  }
  // 9. Domain-led resolution for Graikorioi, Iusiurand, Plia Dral, Omneris, and any remaining powers
  else if (hasDom('forge') || hasPort('fire', 'forge', 'ember', 'ash')) {
    plateKey = 'deityInfernal';
    toneKey = 'forge-copper';
    motif = 'octagram';
    atmosphereLabel = 'Tempered Forge';
  } else if (hasDom('tempest') || hasPort('sea', 'ocean', 'storm', 'tide', 'thunder')) {
    plateKey = 'deityTempest';
    toneKey = hasPort('sea', 'ocean', 'tide') ? 'pelagic-teal' : 'storm-bronze';
    motif = 'compass';
    atmosphereLabel = 'Gathering Storm';
  } else if (hasDom('nature') || hasPort('forest', 'harvest', 'hunt', 'wild', 'earth')) {
    plateKey = 'deitySylvan';
    toneKey = 'sylvan-verdigris';
    motif = 'botanical';
    atmosphereLabel = 'Sacred Grove';
  } else if (hasDom('death', 'grave', 'shadow', 'witchcraft') || hasPort('death', 'underworld', 'night', 'moon')) {
    plateKey = 'deityNocturne';
    toneKey = hasDom('death', 'grave') ? 'grave-silver' : 'nocturne-plum';
    motif = 'lunar';
    atmosphereLabel = hasDom('death', 'grave') ? 'Silent Necropolis' : 'Silver Twilight';
  } else if (hasDom('light', 'dawn', 'peace') || hasPort('sun', 'dawn', 'beauty', 'love')) {
    plateKey = 'deityCelestial';
    toneKey = 'empyrean-gold';
    motif = 'sunburst';
    atmosphereLabel = 'Sunlit Colonnade';
  } else if (hasDom('war')) {
    plateKey = 'deityInfernal';
    toneKey = 'cinnabar-gold';
    motif = 'octagram';
    atmosphereLabel = 'Smoldering Bastion';
  } else if (hasDom('arcana', 'knowledge')) {
    plateKey = 'pantheonSanctuary';
    toneKey = 'lapis-twilight';
    motif = 'armillary';
    atmosphereLabel = 'Hall of Spheres';
  } else if (hasDom('twilight')) {
    plateKey = 'raGolvek';
    toneKey = 'nocturne-plum';
    motif = 'lunar';
    atmosphereLabel = 'Dusk Causeway';
  } else {
    plateKey = pantheon.includes('graikorioi') || pantheon.includes('plia dral') ? 'raGolvek' : 'pantheonSanctuary';
    toneKey = 'sacred-amber';
    motif = 'armillary';
    atmosphereLabel = pantheon.includes('graikorioi') ? 'High Acropolis' : 'Vault of Heavens';
  }

  const hash = stableHash(deity.id || deity.title);
  const crops = PLATE_CROPS[plateKey] || ['object-center'];
  const objectPosClass = crops[hash % crops.length];
  // Mirror subtly on natural/cloud plates so adjacent specimens feel individually composed
  const canFlip =
    plateKey === 'deityTempest' ||
    plateKey === 'deitySylvan' ||
    plateKey === 'deityNocturne' ||
    plateKey === 'deityInfernal' ||
    plateKey === 'deityCelestial' ||
    plateKey === 'deityAbyssal';
  const flipped = canFlip && (hash >> 3) % 2 === 1;

  return {
    plateKey,
    plate: ARCHIVAL_PLATES[plateKey],
    toneKey,
    palette: TONE_PALETTES[toneKey],
    motif,
    objectPosClass,
    flipped,
    atmosphereLabel
  };
}

export function resolvePantheonFrontispiece(campaignId: string, pantheonName: string) {
  if (pantheonName && pantheonName !== 'all') {
    const p = pantheonName.toLowerCase();
    if (p.includes('avehrneol')) {
      return { ...ARCHIVAL_PLATES.deityInfernal, objectPos: 'object-[46%_54%]' };
    }
    if (p.includes('daevayim')) {
      return { ...ARCHIVAL_PLATES.deityCelestial, objectPos: 'object-[64%_32%]' };
    }
    if (p.includes('cataclysm') || p.includes('heralds of the end') || p.includes('exoría')) {
      return { ...ARCHIVAL_PLATES.deityAbyssal, objectPos: 'object-[62%_38%]' };
    }
    if (p.includes('faewyld')) {
      return { ...ARCHIVAL_PLATES.deitySylvan, objectPos: 'object-[56%_40%]' };
    }
    if (p.includes('kingdoms of night')) {
      return { ...ARCHIVAL_PLATES.deityNocturne, objectPos: 'object-[64%_36%]' };
    }
    if (p.includes('kaheawahu') || p.includes('norse')) {
      return { ...ARCHIVAL_PLATES.deityTempest, objectPos: 'object-[66%_50%]' };
    }
    if (p.includes('metu neter') || p.includes('mayincatec')) {
      return { ...ARCHIVAL_PLATES.deityCelestial, objectPos: 'object-[58%_38%]' };
    }
    if (p.includes('barovia')) {
      return { ...ARCHIVAL_PLATES.barovia, objectPos: 'object-[68%_42%]' };
    }
    if (p.includes('reawakened old gods')) {
      return { ...ARCHIVAL_PLATES.vyrun, objectPos: 'object-[68%_48%]' };
    }
    if (p.includes('graikorioi') || p.includes('plia dral') || p.includes('primaeval') || p.includes('daidōis')) {
      return { ...ARCHIVAL_PLATES.raGolvek, objectPos: 'object-[70%_38%]' };
    }
    if (p.includes('shaivi') || p.includes('iusiurand') || p.includes('omneris')) {
      return { ...ARCHIVAL_PLATES.pantheonSanctuary, objectPos: 'object-[78%_48%]' };
    }
  }

  switch (campaignId) {
    case 'curse-of-strahd':
      return { ...ARCHIVAL_PLATES.barovia, objectPos: 'object-[68%_42%]' };
    case 'ra-golvek':
      return { ...ARCHIVAL_PLATES.raGolvek, objectPos: 'object-[70%_38%]' };
    case 'vyrun':
      return { ...ARCHIVAL_PLATES.vyrun, objectPos: 'object-[68%_48%]' };
    default:
      return { ...ARCHIVAL_PLATES.pantheonSanctuary, objectPos: 'object-[78%_48%]' };
  }
}

interface EngravedMotifSvgProps {
  motif: GeometryMotif;
  accent: string;
  secondary: string;
  className?: string;
}

export const EngravedMotifSvg: React.FC<EngravedMotifSvgProps> = ({
  motif,
  accent,
  secondary,
  className = ''
}) => {
  switch (motif) {
    case 'sunburst':
      return (
        <svg viewBox="0 0 240 240" className={className} aria-hidden="true">
          <circle cx="120" cy="120" r="76" fill="none" stroke={accent} strokeWidth="0.7" strokeOpacity="0.45" />
          <circle cx="120" cy="120" r="96" fill="none" stroke={secondary} strokeWidth="0.55" strokeDasharray="2 6" strokeOpacity="0.4" />
          <g stroke={accent} strokeWidth="0.65" strokeOpacity="0.42">
            <line x1="120" y1="8" x2="120" y2="54" />
            <line x1="120" y1="186" x2="120" y2="232" />
            <line x1="8" y1="120" x2="54" y2="120" />
            <line x1="186" y1="120" x2="232" y2="120" />
            <line x1="36" y1="36" x2="72" y2="72" />
            <line x1="168" y1="168" x2="204" y2="204" />
            <line x1="204" y1="36" x2="168" y2="72" />
            <line x1="72" y1="168" x2="36" y2="204" />
          </g>
          <g stroke={secondary} strokeWidth="0.45" strokeOpacity="0.3">
            <line x1="77" y1="16" x2="94" y2="58" />
            <line x1="163" y1="16" x2="146" y2="58" />
            <line x1="77" y1="224" x2="94" y2="182" />
            <line x1="163" y1="224" x2="146" y2="182" />
            <line x1="16" y1="77" x2="58" y2="94" />
            <line x1="224" y1="77" x2="182" y2="94" />
            <line x1="16" y1="163" x2="58" y2="146" />
            <line x1="224" y1="163" x2="182" y2="146" />
          </g>
        </svg>
      );

    case 'eclipse':
      return (
        <svg viewBox="0 0 240 240" className={className} aria-hidden="true">
          <circle cx="120" cy="120" r="78" fill="none" stroke={accent} strokeWidth="0.9" strokeDasharray="24 7 6 7" strokeOpacity="0.52" />
          <circle cx="120" cy="120" r="98" fill="none" stroke={secondary} strokeWidth="0.55" strokeDasharray="12 10" strokeOpacity="0.34" />
          <path d="M24 62L66 86M216 62L174 86M24 178L66 154M216 178L174 154" stroke={accent} strokeWidth="0.7" strokeOpacity="0.45" />
          <path d="M120 12L124 44L117 56M120 228L116 196L123 184" fill="none" stroke={accent} strokeWidth="0.75" strokeOpacity="0.4" />
        </svg>
      );

    case 'octagram':
      return (
        <svg viewBox="0 0 240 240" className={className} aria-hidden="true">
          <rect x="52" y="52" width="136" height="136" fill="none" stroke={accent} strokeWidth="0.65" strokeOpacity="0.36" />
          <rect x="52" y="52" width="136" height="136" fill="none" stroke={secondary} strokeWidth="0.65" strokeOpacity="0.34" transform="rotate(45 120 120)" />
          <circle cx="120" cy="120" r="96" fill="none" stroke={accent} strokeWidth="0.6" strokeDasharray="5 5" strokeOpacity="0.35" />
          <polygon points="120,16 125,24 120,32 115,24" fill={accent} fillOpacity="0.35" />
          <polygon points="120,208 125,216 120,224 115,216" fill={accent} fillOpacity="0.35" />
        </svg>
      );

    case 'lunar':
      return (
        <svg viewBox="0 0 240 240" className={className} aria-hidden="true">
          <circle cx="120" cy="120" r="82" fill="none" stroke={accent} strokeWidth="0.65" strokeOpacity="0.42" />
          <path d="M120 24 A96 96 0 0 1 216 120" fill="none" stroke={secondary} strokeWidth="0.6" strokeDasharray="3 6" strokeOpacity="0.42" />
          <path d="M120 216 A96 96 0 0 1 24 120" fill="none" stroke={secondary} strokeWidth="0.6" strokeDasharray="3 6" strokeOpacity="0.42" />
          <circle cx="42" cy="120" r="9" fill="none" stroke={accent} strokeWidth="0.65" strokeOpacity="0.45" />
          <circle cx="198" cy="120" r="9" fill="none" stroke={accent} strokeWidth="0.65" strokeOpacity="0.45" />
          <circle cx="120" cy="24" r="2.2" fill={accent} fillOpacity="0.55" />
          <circle cx="120" cy="216" r="2.2" fill={accent} fillOpacity="0.55" />
          <circle cx="60" cy="60" r="1.4" fill={secondary} fillOpacity="0.5" />
          <circle cx="180" cy="180" r="1.4" fill={secondary} fillOpacity="0.5" />
        </svg>
      );

    case 'botanical':
      return (
        <svg viewBox="0 0 240 240" className={className} aria-hidden="true">
          <path d="M120 18 C166 50 186 88 186 138 C186 178 158 208 120 222 C82 208 54 178 54 138 C54 88 74 50 120 18 Z" fill="none" stroke={accent} strokeWidth="0.7" strokeOpacity="0.42" />
          <path d="M120 34 C156 60 172 92 172 134 C172 168 150 194 120 206 C90 194 68 168 68 134 C68 92 84 60 120 34 Z" fill="none" stroke={secondary} strokeWidth="0.55" strokeDasharray="2 5" strokeOpacity="0.38" />
          <circle cx="120" cy="120" r="92" fill="none" stroke={accent} strokeWidth="0.5" strokeOpacity="0.26" />
        </svg>
      );

    case 'compass':
      return (
        <svg viewBox="0 0 240 240" className={className} aria-hidden="true">
          <circle cx="120" cy="120" r="88" fill="none" stroke={accent} strokeWidth="0.7" strokeOpacity="0.42" />
          <circle cx="120" cy="120" r="74" fill="none" stroke={secondary} strokeWidth="0.55" strokeDasharray="1 5" strokeOpacity="0.48" />
          <polygon points="120,12 126,56 120,48 114,56" fill={accent} fillOpacity="0.34" />
          <polygon points="120,228 126,184 120,192 114,184" fill={accent} fillOpacity="0.34" />
          <polygon points="12,120 56,114 48,120 56,126" fill={accent} fillOpacity="0.34" />
          <polygon points="228,120 184,114 192,120 184,126" fill={accent} fillOpacity="0.34" />
          <line x1="40" y1="40" x2="200" y2="200" stroke={secondary} strokeWidth="0.45" strokeOpacity="0.28" />
          <line x1="200" y1="40" x2="40" y2="200" stroke={secondary} strokeWidth="0.45" strokeOpacity="0.28" />
        </svg>
      );

    case 'stepped':
      return (
        <svg viewBox="0 0 240 240" className={className} aria-hidden="true">
          <polygon points="120,20 220,120 120,220 20,120" fill="none" stroke={accent} strokeWidth="0.7" strokeOpacity="0.4" />
          <polygon points="120,38 202,120 120,202 38,120" fill="none" stroke={secondary} strokeWidth="0.55" strokeOpacity="0.34" />
          <path d="M40 72H64V48M200 72H176V48M40 168H64V192M200 168H176V192" fill="none" stroke={accent} strokeWidth="0.75" strokeOpacity="0.38" />
        </svg>
      );

    case 'armillary':
    default:
      return (
        <svg viewBox="0 0 240 240" className={className} aria-hidden="true">
          <circle cx="120" cy="120" r="84" fill="none" stroke={accent} strokeWidth="0.65" strokeOpacity="0.4" />
          <ellipse cx="120" cy="120" rx="102" ry="44" fill="none" stroke={secondary} strokeWidth="0.6" strokeOpacity="0.36" transform="rotate(-24 120 120)" />
          <ellipse cx="120" cy="120" rx="102" ry="44" fill="none" stroke={accent} strokeWidth="0.55" strokeDasharray="3 5" strokeOpacity="0.32" transform="rotate(24 120 120)" />
        </svg>
      );
  }
};

interface DeityBackdropLayerProps {
  atmosphere: DeityAtmosphere;
  variant: 'inspector' | 'profile' | 'seal-card';
}

export const DeityBackdropLayer: React.FC<DeityBackdropLayerProps> = ({
  atmosphere,
  variant
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const { plate, palette, objectPosClass, flipped } = atmosphere;

  const flipClass = flipped ? '-scale-x-100' : '';

  if (variant === 'seal-card') {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 overflow-hidden ${palette.fallbackBgClass}`}
      >
        {!imgFailed && (
          <div className={`absolute inset-0 ${flipClass}`}>
            <img
              src={plate.src}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`w-full h-full object-cover ${objectPosClass} opacity-[0.38] group-hover:opacity-[0.58] transition-all duration-500 ease-out group-hover:scale-[1.06]`}
            />
          </div>
        )}
        <div className={`absolute inset-0 ${palette.washClass}`} />
        {/* Soft vignette keeping top metadata and bottom title crystal clear */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f0d0b] via-[#0f0d0b]/46 to-[#0f0d0b]/74" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0f0d0b]/55 via-transparent to-[#0f0d0b]/55" />
      </div>
    );
  }

  if (variant === 'profile') {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 overflow-hidden ${palette.fallbackBgClass}`}
      >
        {!imgFailed && (
          <img
            src={plate.src}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`absolute inset-0 w-full h-full object-cover ${objectPosClass} ${flipClass} opacity-[0.62]`}
          />
        )}
        <div className={`absolute inset-0 ${palette.washClass}`} />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0e0c0a]/92 via-[#0e0c0a]/72 to-[#0e0c0a]/24" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0e0c0a] via-transparent to-[#0e0c0a]/45" />
        <div className="hidden sm:block absolute inset-2 border border-amber-100/10 rounded-xs" />
      </div>
    );
  }

  // 'inspector': full-bleed upper theatrical stage melting seamlessly into #13110e
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${palette.fallbackBgClass}`}
    >
      {!imgFailed && (
        <img
          src={plate.src}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`absolute inset-0 w-full h-full object-cover ${objectPosClass} ${flipClass} opacity-[0.68] transition-opacity duration-300`}
        />
      )}
      <div className={`absolute inset-0 ${palette.washClass}`} />
      {/* Balanced radial & vertical chiaroscuro so painting glows behind the medallion while melting cleanly into the reading folio */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0e0c0a]/72 via-[#13110e]/42 to-[#13110e]" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#13110e]/75 via-transparent to-[#13110e]/75" />
      <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#13110e] via-[#13110e]/85 to-transparent" />
    </div>
  );
};
