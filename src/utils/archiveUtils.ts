import archiveDataRaw from '../data/archiveData.json';
import { ArchiveDatabase, ArchiveEntry, SourceType } from '../types/archive';

export const archiveDb = archiveDataRaw as unknown as ArchiveDatabase;

// Indexed lookups
const entriesById = new Map<string, ArchiveEntry>();
const entriesByNormalizedTitle = new Map<string, ArchiveEntry>();
const entriesByNormalizedAlias = new Map<string, ArchiveEntry>();
const entriesBySlug = new Map<string, ArchiveEntry>();

// 1. Authoritative: Register exact IDs
for (const entry of archiveDb.entries) {
  entriesById.set(entry.id, entry);
  entriesById.set(entry.id.toLowerCase().trim(), entry);

  // If this is a folder index (e.g. spells/index, character-options/classes/index),
  // also register the folder path alias so [[spells]] or [[character-options/classes]] work seamlessly
  if (entry.id.endsWith('/index')) {
    const folderPath = entry.id.replace(/\/index$/, '');
    if (folderPath && !entriesById.has(folderPath)) {
      entriesById.set(folderPath, entry);
      entriesById.set(folderPath.toLowerCase().trim(), entry);
    }
  }
}

// 2. Titles, Aliases, and Stems
for (const entry of archiveDb.entries) {
  const normTitle = entry.title.toLowerCase().trim();
  if (!entriesByNormalizedTitle.has(normTitle)) {
    entriesByNormalizedTitle.set(normTitle, entry);
  }

  const titleSlug = normTitle.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (titleSlug && !entriesBySlug.has(titleSlug)) {
    entriesBySlug.set(titleSlug, entry);
  }

  // File stem (e.g. 'fireball' from 'spells/3rd-level/fireball.md')
  // CRITICAL: NEVER register 'index' from a subfolder as a stem!
  const baseFileName = entry.path.split('/').pop()?.replace(/\.md$/, '').toLowerCase().trim();
  if (baseFileName && baseFileName !== 'index') {
    if (!entriesById.has(baseFileName)) {
      entriesById.set(baseFileName, entry);
    }
    if (!entriesByNormalizedTitle.has(baseFileName)) {
      entriesByNormalizedTitle.set(baseFileName, entry);
    }
  }

  if (entry.aliases) {
    for (const alias of entry.aliases) {
      const normAlias = String(alias).toLowerCase().trim();
      if (!entriesByNormalizedAlias.has(normAlias)) {
        entriesByNormalizedAlias.set(normAlias, entry);
      }
      const aliasSlug = normAlias.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (aliasSlug && !entriesBySlug.has(aliasSlug)) {
        entriesBySlug.set(aliasSlug, entry);
      }
    }
  }
}

// 3. Absolute Lock: The root Home Hub must always resolve to content/index.md
const rootIndexEntry = archiveDb.entries.find(e => e.id === 'index' || e.path === 'index.md');
if (rootIndexEntry) {
  entriesById.set('index', rootIndexEntry);
  entriesById.set('home', rootIndexEntry);
  entriesByNormalizedTitle.set('index', rootIndexEntry);
  entriesByNormalizedTitle.set('campaign archive', rootIndexEntry);
  entriesByNormalizedTitle.set('home hub', rootIndexEntry);
}

export function cleanFlavorText(text?: string | null): string {
  if (!text) return '';
  let str = text.trim();
  // If the text is actually an unparsed raw stat table or mechanical block, do not treat as flavor quote
  if (
    str.includes('| STR |') ||
    str.includes('Armor Class:') ||
    str.includes('Hit Points:') ||
    str.toLowerCase().startsWith('**ability score increase') ||
    str.toLowerCase().startsWith('ability score increase') ||
    str.toLowerCase().includes('**ability score increase:**')
  ) {
    return '';
  }
  // Strip surrounding quotes or formatting marks
  while (
    (str.startsWith('"') && str.endsWith('"')) ||
    (str.startsWith("'") && str.endsWith("'")) ||
    (str.startsWith('_') && str.endsWith('_')) ||
    (str.startsWith('*') && str.endsWith('*'))
  ) {
    str = str.slice(1, -1).trim();
  }
  return str;
}

function safeDecode(str: string): string {
  try {
    return decodeURIComponent(str);
  } catch {
    return str;
  }
}

export function getEntryById(id: string): ArchiveEntry | undefined {
  if (!id) return undefined;
  const decoded = safeDecode(id);
  const rawClean = decoded.trim().split('#')[0].split('?')[0].replace(/\\+$/, '').trim();
  const trimmed = rawClean.replace(/^\.\//, '').replace(/^\/+|\/+$/g, '').replace(/\.md$/, '');
  const lower = trimmed.toLowerCase();

  // Root home page guard
  if (lower === 'index' || lower === 'home' || lower === '' || lower === '/') {
    return rootIndexEntry || entriesById.get('index');
  }

  return (
    entriesById.get(trimmed) ||
    entriesById.get(lower) ||
    entriesById.get(`${lower}/index`) ||
    entriesByNormalizedTitle.get(lower) ||
    entriesByNormalizedAlias.get(lower) ||
    entriesBySlug.get(lower) ||
    entriesBySlug.get(lower.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) ||
    entriesByNormalizedTitle.get(lower.replace(/-/g, ' '))
  );
}

export function resolveWikilink(linkText: string): ArchiveEntry | undefined {
  if (!linkText) return undefined;
  const decoded = safeDecode(linkText);
  const rawTarget = decoded.split('|')[0].replace(/\\+$/, '').split('#')[0].split('?')[0].trim();
  const clean = rawTarget.replace(/^\.\//, '').replace(/^\/+|\/+$/g, '').replace(/\.md$/, '');
  const lower = clean.toLowerCase();

  if (lower === 'index' || lower === 'home') {
    return rootIndexEntry || entriesById.get('index');
  }

  return (
    entriesById.get(clean) ||
    entriesById.get(lower) ||
    entriesById.get(`${lower}/index`) ||
    entriesByNormalizedTitle.get(lower) ||
    entriesByNormalizedAlias.get(lower) ||
    entriesBySlug.get(lower) ||
    entriesBySlug.get(lower.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) ||
    entriesByNormalizedTitle.get(lower.replace(/-/g, ' '))
  );
}

export function getEntriesByCategory(category: string, subcategory?: string | null): ArchiveEntry[] {
  return archiveDb.entries.filter(e => {
    if (e.id.endsWith('/index')) return false;
    if (e.category !== category) return false;
    if (subcategory && e.subcategory !== subcategory) return false;
    return true;
  });
}

export function getSubclassesForClass(className: string): ArchiveEntry[] {
  return archiveDb.entries.filter(e => 
    e.category === 'subclasses' && 
    !e.id.endsWith('/index') &&
    (e.parentClass?.toLowerCase() === className.toLowerCase() ||
     e.path.toLowerCase().includes(`/subclasses/${className.toLowerCase()}/`))
  );
}

export function getSubclassIndexForClass(className: string): ArchiveEntry | undefined {
  const normalized = className.toLowerCase();
  return archiveDb.entries.find(e =>
    e.category === 'subclasses' &&
    e.id.endsWith('/index') &&
    e.id !== 'character-options/subclasses/index' &&
    (e.parentClass?.toLowerCase() === normalized ||
     e.path.toLowerCase().includes(`/subclasses/${normalized}/index.md`))
  );
}

export interface SubclassTerminology {
  singular: string;
  plural: string;
  catalogueLabel: string;
  filterPlaceholder: string;
  unlockHint?: string;
}

const DEFAULT_SUBCLASS_TERMINOLOGY: SubclassTerminology = {
  singular: 'Archetype',
  plural: 'Subclasses',
  catalogueLabel: 'Subclasses Catalogue',
  filterPlaceholder: 'Filter archetypes...',
};

const SUBCLASS_TERMINOLOGY_MAP: Record<string, SubclassTerminology> = {
  artificer: {
    singular: 'Artificer Specialist',
    plural: 'Artificer Specialists',
    catalogueLabel: 'Specialists Catalogue',
    filterPlaceholder: 'Filter specialists...',
    unlockHint: 'Artificer Specialists are chosen at 3rd level.',
  },
  barbarian: {
    singular: 'Primal Path',
    plural: 'Primal Paths',
    catalogueLabel: 'Primal Paths Catalogue',
    filterPlaceholder: 'Filter paths...',
    unlockHint: 'Primal Paths are chosen at 3rd level.',
  },
  bard: {
    singular: 'Bard College',
    plural: 'Bard Colleges',
    catalogueLabel: 'Colleges Catalogue',
    filterPlaceholder: 'Filter colleges...',
    unlockHint: 'Bard Colleges are chosen at 3rd level.',
  },
  cleric: {
    singular: 'Divine Domain',
    plural: 'Divine Domains',
    catalogueLabel: 'Domains Catalogue',
    filterPlaceholder: 'Filter domains...',
    unlockHint: 'Alternate Clerics choose a Divine Domain at 2nd level (with Domain Spells and Channel Divinity options); supplemental archive domains use classic 1st/2nd/6th/8th/17th progression.',
  },
  druid: {
    singular: 'Druid Circle',
    plural: 'Druid Circles',
    catalogueLabel: 'Circles Catalogue',
    filterPlaceholder: 'Filter circles...',
    unlockHint: 'Druid Circles are chosen at 2nd level.',
  },
  fighter: {
    singular: 'Martial Archetype',
    plural: 'Martial Archetypes',
    catalogueLabel: 'Archetypes Catalogue',
    filterPlaceholder: 'Filter archetypes...',
    unlockHint: 'Martial Archetypes are chosen at 3rd level.',
  },
  monk: {
    singular: 'Monastic Tradition',
    plural: 'Monastic Traditions',
    catalogueLabel: 'Traditions Catalogue',
    filterPlaceholder: 'Filter traditions...',
    unlockHint: 'Monastic Traditions are chosen at 3rd level (plus Signature Techniques).',
  },
  paladin: {
    singular: 'Sacred Oath',
    plural: 'Sacred Oaths',
    catalogueLabel: 'Sacred Oaths Catalogue',
    filterPlaceholder: 'Filter oaths...',
    unlockHint: 'Sacred Oaths are sworn at 3rd level, granting Oath Spells and Tenets.',
  },
  paragon: {
    singular: 'Paragon Order',
    plural: 'Paragon Orders',
    catalogueLabel: 'Orders Catalogue',
    filterPlaceholder: 'Filter orders...',
    unlockHint: 'Paragon Orders are chosen at 3rd level.',
  },
  primal: {
    singular: 'Primal Bond',
    plural: 'Primal Bonds',
    catalogueLabel: 'Primal Bonds Catalogue',
    filterPlaceholder: 'Filter bonds...',
    unlockHint: 'Primal Bonds are forged at 1st level.',
  },
  ranger: {
    singular: 'Ranger Conclave',
    plural: 'Ranger Conclaves',
    catalogueLabel: 'Conclaves Catalogue',
    filterPlaceholder: 'Filter conclaves...',
    unlockHint: 'Ranger Conclaves are chosen at 3rd level.',
  },
  rogue: {
    singular: 'Roguish Archetype',
    plural: 'Roguish Archetypes',
    catalogueLabel: 'Archetypes Catalogue',
    filterPlaceholder: 'Filter archetypes...',
    unlockHint: 'Roguish Archetypes are chosen at 3rd level.',
  },
  sorcerer: {
    singular: 'Sorcerous Origin',
    plural: 'Sorcerous Origins',
    catalogueLabel: 'Origins Catalogue',
    filterPlaceholder: 'Filter origins...',
    unlockHint: 'Sorcerous Origins manifest at 1st level.',
  },
  tamer: {
    singular: 'Tamer Archetype',
    plural: 'Tamer Archetypes',
    catalogueLabel: 'Tamer Archetypes Catalogue',
    filterPlaceholder: 'Filter archetypes...',
    unlockHint: 'Tamer Archetypes are chosen at 3rd level.',
  },
  thanatomancer: {
    singular: 'Thanatology Path',
    plural: 'Thanatology Paths',
    catalogueLabel: 'Thanatology Paths Catalogue',
    filterPlaceholder: 'Filter paths...',
    unlockHint: 'Thanatology Paths are chosen at 3rd level.',
  },
  warden: {
    singular: "Champion's Call",
    plural: "Champion's Calls",
    catalogueLabel: 'Warden Calls Catalogue',
    filterPlaceholder: 'Filter calls...',
    unlockHint: "Champion's Calls are answered at 3rd level.",
  },
  warlock: {
    singular: 'Otherworldly Patron',
    plural: 'Otherworldly Patrons',
    catalogueLabel: 'Patrons Catalogue',
    filterPlaceholder: 'Filter patrons...',
    unlockHint: 'Every Warlock subclass is an Otherworldly Patron chosen at 2nd level (with an optional second Patron at 20th level).',
  },
  wizard: {
    singular: 'Arcane Tradition',
    plural: 'Arcane Traditions',
    catalogueLabel: 'Traditions Catalogue',
    filterPlaceholder: 'Filter traditions...',
    unlockHint: 'Arcane Traditions are chosen at 2nd level.',
  },
};

export function getSubclassTerminology(className?: string | null): SubclassTerminology {
  if (!className) return DEFAULT_SUBCLASS_TERMINOLOGY;
  return SUBCLASS_TERMINOLOGY_MAP[className.trim().toLowerCase()] || {
    singular: `${className} Archetype`,
    plural: 'Subclasses',
    catalogueLabel: 'Subclasses Catalogue',
    filterPlaceholder: 'Filter archetypes...',
  };
}

export interface ClassOptionPoolMeta {
  label: string;
  order: number;
}

export const CLASS_OPTION_POOL_META: Record<string, ClassOptionPoolMeta> = {
  'eldritch-invocations': { label: 'Eldritch Invocations', order: 1 },
  'pact-foci': { label: 'Pact Foci', order: 2 },
  'familiars': { label: 'Eldritch Familiars', order: 3 },
  'elder-arcana': { label: 'Elder Arcana', order: 4 },
  'sacred-callings': { label: 'Sacred Callings', order: 5 },
  'smite-paths': { label: 'Smite Paths', order: 6 },
  'martial-exploits': { label: 'Martial Exploits', order: 7 },
  'savage-exploits': { label: 'Savage Exploits', order: 8 },
  'monk-techniques': { label: 'Mystic Techniques', order: 9 },
  'metamagic': { label: 'Metamagic', order: 10 },
  'avatar-features': { label: 'Avatar Features', order: 11 },
  'primal-manifestations': { label: 'Primal Manifestations', order: 12 },
  'veil-techniques': { label: 'Veil Techniques', order: 13 },
  'warden-alternate-features': { label: 'Warden Alternate Features', order: 14 },
};

export function getClassOptionsForClass(className: string): ArchiveEntry[] {
  const normalized = className.toLowerCase();
  return archiveDb.entries.filter(e =>
    e.category === 'class-options' &&
    !e.id.endsWith('/index') &&
    e.parentClass?.toLowerCase() === normalized
  );
}

const POOL_ORDER: Record<string, number> = Object.fromEntries(
  Object.entries(CLASS_OPTION_POOL_META).map(([k, v]) => [k, v.order])
);

export function getClassOptionPoolsForClass(className: string): ArchiveEntry[] {
  const normalized = className.toLowerCase();
  return archiveDb.entries
    .filter(
      e =>
        e.category === 'class-options' &&
        e.id.endsWith('/index') &&
        e.id !== 'character-options/class-options/index' &&
        e.parentClass?.toLowerCase() === normalized
    )
    .sort((a, b) => {
      const orderA = a.subcategory ? (POOL_ORDER[a.subcategory] ?? 99) : 99;
      const orderB = b.subcategory ? (POOL_ORDER[b.subcategory] ?? 99) : 99;
      if (orderA !== orderB) return orderA - orderB;
      return a.title.localeCompare(b.title);
    });
}

export function getSourceBadgeInfo(sourceType?: SourceType, sourceName?: string): {
  label: string;
  bg: string;
  text: string;
  border: string;
} {
  const normalized = (sourceType || '').toLowerCase();
  const name = sourceName || sourceType || 'SRD';

  if (normalized.includes('srd')) {
    return {
      label: name || 'SRD 5.1',
      bg: 'bg-stone-900/85',
      text: 'text-stone-300',
      border: 'border-stone-700/75'
    };
  }

  if (normalized.includes('homebrew') || normalized.includes('campaign-original')) {
    return {
      label: name || 'Homebrew',
      bg: 'bg-amber-950/65',
      text: 'text-amber-300',
      border: 'border-amber-600/45'
    };
  }

  if (normalized.includes('third-party') || name.toLowerCase().includes('angelus')) {
    return {
      label: name || 'Third-Party',
      bg: 'bg-violet-950/65',
      text: 'text-violet-300',
      border: 'border-violet-500/45'
    };
  }

  return {
    label: name || 'Official Supplement',
    bg: 'bg-cyan-950/60',
    text: 'text-cyan-300',
    border: 'border-cyan-600/40'
  };
}

export function getRarityColor(rarity?: string | null): { bg: string; text: string; border: string } {
  const r = (rarity || '').toLowerCase();
  if (r.includes('common') && !r.includes('uncommon')) {
    return { bg: 'bg-stone-900/80', text: 'text-stone-300', border: 'border-stone-700/80' };
  }
  if (r.includes('uncommon')) {
    return { bg: 'bg-stone-900/80', text: 'text-cyan-200', border: 'border-cyan-700/50' };
  }
  if (r.includes('rare') && !r.includes('very')) {
    return { bg: 'bg-cyan-950/55', text: 'text-cyan-300', border: 'border-cyan-500/45' };
  }
  if (r.includes('very rare')) {
    return { bg: 'bg-violet-950/60', text: 'text-violet-300', border: 'border-violet-500/45' };
  }
  if (r.includes('artifact')) {
    return { bg: 'bg-rose-950/60', text: 'text-rose-300', border: 'border-rose-500/50' };
  }
  if (r.includes('legendary')) {
    return { bg: 'bg-amber-950/60', text: 'text-amber-300', border: 'border-amber-500/50' };
  }
  if (r.includes('varies')) {
    return { bg: 'bg-stone-900/80', text: 'text-amber-200', border: 'border-stone-600/70' };
  }
  return { bg: 'bg-stone-900/80', text: 'text-stone-400', border: 'border-stone-700/80' };
}

export function calculateModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function formatModifier(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export function calculateProficiencyBonus(level: number): number {
  return Math.floor((Math.max(1, Math.min(20, level)) - 1) / 4) + 2;
}

const SUBCLASS_SPELL_LIST_ALIASES: Record<string, string[]> = {
  'way of the wu jen': ['wu jen', 'way of the wu jen'],
  'wu jen': ['wu jen', 'way of the wu jen'],
  'oath of the ancients': ['ancient oath', 'oath of the ancients'],
  'oath of devotion': ['devotion oath', 'oath of devotion'],
  'oath of vengeance': ['vengeance oath', 'oath of vengeance'],
  'oath of the exorcist': ['exorcist', 'oath of the exorcist'],
  'exorcist': ['exorcist', 'oath of the exorcist'],
  'archfey': ['archfey patron', 'archfey'],
  'fiend': ['fiend patron', 'fiend'],
  'life domain': ['life', 'life domain'],
  'life': ['life domain', 'life'],
  'circle of the land': ['coast land', 'land', 'circle of the land'],
  'coast land': ['coast land', 'land', 'circle of the land'],
  'land': ['coast land', 'land', 'circle of the land'],
  'mysticism domain': ['mystic', 'mysticism domain'],
  'mystic': ['mystic', 'mysticism domain'],
  'necromancer': ['necromancer', 'school of necromancy'],
  'school of necromancy': ['necromancer', 'school of necromancy'],
  'path of the warden': ['path of the warden', 'warden'],
};

const VIRTUAL_ROUTE_ALIASES: Record<string, string> = {
  'character-builder': 'builder',
  'character builder': 'builder',
  'hero builder': 'builder',
  'builder': 'builder',
  'spells': 'spells',
  'grimoire': 'spells',
  'items': 'items',
  'armory': 'items',
  'campaigns': 'campaigns',
  'rules': 'rules',
  'monsters': 'monsters',
  'bestiary': 'monsters',
  'companions': 'companions',
  'familiars': 'companions',
  'familiars and companions': 'companions',
  'familiars-and-companions': 'companions',
  'pantheons': 'pantheons',
  'deities': 'pantheons',
  'graph': 'graph',
  'knowledge graph': 'graph',
  'knowledge-graph': 'graph',
  'index': 'index',
  'home': 'index'
};

export function resolveVirtualRouteTarget(target: string): string | null {
  if (!target) return null;
  const cleaned = target
    .split('#')[0]
    .split('?')[0]
    .replace(/\\+$/, '')
    .trim()
    .toLowerCase();
  if (VIRTUAL_ROUTE_ALIASES[cleaned]) return VIRTUAL_ROUTE_ALIASES[cleaned];
  const spaceNorm = cleaned.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ');
  return VIRTUAL_ROUTE_ALIASES[spaceNorm] || null;
}

export function resolveSubclassFromSpellListLabel(label: string): ArchiveEntry | undefined {
  const raw = label.trim();
  if (!raw) return undefined;
  const lower = raw.toLowerCase();

  const candidates = new Set<string>([lower]);
  if (SUBCLASS_SPELL_LIST_ALIASES[lower]) {
    SUBCLASS_SPELL_LIST_ALIASES[lower].forEach(c => candidates.add(c));
  }
  for (const [key, vals] of Object.entries(SUBCLASS_SPELL_LIST_ALIASES)) {
    if (vals.includes(lower)) {
      candidates.add(key);
      vals.forEach(v => candidates.add(v));
    }
  }
  if (lower.endsWith(' oath')) {
    const base = lower.replace(/\s+oath$/, '').trim();
    candidates.add(`oath of ${base}`);
    candidates.add(`oath of the ${base}`);
    candidates.add(`oath of ${base}s`);
  }
  if (lower.endsWith(' patron')) {
    candidates.add(lower.replace(/\s+patron$/, '').trim());
    candidates.add(`the ${lower.replace(/\s+patron$/, '').trim()}`);
  }
  if (lower.endsWith(' land')) {
    candidates.add('circle of the land');
  }

  for (const cand of candidates) {
    const direct = entriesByNormalizedTitle.get(cand);
    if (direct && direct.category === 'subclasses') return direct;
  }

  const allSubclasses = archiveDb.entries.filter(
    e => e.category === 'subclasses' && !e.id.endsWith('/index')
  );
  for (const cand of candidates) {
    const found = allSubclasses.find(s => {
      const st = s.title.toLowerCase();
      return (
        st === cand ||
        st === `${cand} domain` ||
        st === `domain of ${cand}` ||
        st === `oath of ${cand}` ||
        st === `oath of the ${cand}` ||
        st === `way of the ${cand}` ||
        st === `path of the ${cand}` ||
        st === `the ${cand}` ||
        (cand.endsWith(' oath') && st === `oath of the ${cand.replace(/\s+oath$/, '').trim()}`)
      );
    });
    if (found) return found;
  }

  return resolveDeityOathEntry(raw);
}

export function matchesSpellClassFilter(spell: ArchiveEntry, className: string): boolean {
  const normalized = className.trim().toLowerCase();
  if (!normalized || normalized === 'all spells') return true;

  const classes = spell.classes || (Array.isArray(spell.frontmatter?.classes) ? spell.frontmatter.classes : []);
  if (classes.some((c: string) => c.toLowerCase() === normalized)) return true;

  const sublists = spell.subclass_spell_lists || (Array.isArray(spell.frontmatter?.subclass_spell_lists) ? spell.frontmatter.subclass_spell_lists : []);
  const aliasMatches = SUBCLASS_SPELL_LIST_ALIASES[normalized];
  if (sublists.some((s: string) => {
    const sl = s.toLowerCase();
    return sl === normalized || (aliasMatches ? aliasMatches.includes(sl) : false);
  })) return true;

  return false;
}

export function getSpellsForClass(className: string): ArchiveEntry[] {
  return archiveDb.entries.filter(e => {
    if (e.category !== 'spells' || e.id.endsWith('/index')) return false;
    return matchesSpellClassFilter(e, className);
  });
}

export function getSpellLevelLabel(level: number | null | undefined): string {
  if (level === 0) return 'Cantrip';
  if (level === 1) return '1st-Level';
  if (level === 2) return '2nd-Level';
  if (level === 3) return '3rd-Level';
  if (level !== null && level !== undefined) return `${level}th-Level`;
  return 'Cantrip';
}

export function isCompanionEntry(entry: ArchiveEntry): boolean {
  if (entry.id.endsWith('/index')) return false;
  const role = (entry.creature_role || entry.frontmatter?.creature_role || '').toString().toLowerCase();
  if (['familiar', 'companion', 'summon'].includes(role)) return true;
  if (entry.category === 'class-options' && entry.subcategory === 'familiars') return true;
  return false;
}

export function hasCreatureStatblock(entry: ArchiveEntry): boolean {
  if (entry.id.endsWith('/index')) return false;
  return entry.category === 'monsters' || isCompanionEntry(entry);
}

export function getAllMonsters(): ArchiveEntry[] {
  return archiveDb.entries.filter(e => e.category === 'monsters' && !e.id.endsWith('/index') && !isCompanionEntry(e));
}

export function getAllFamiliarsAndCompanions(): ArchiveEntry[] {
  return archiveDb.entries
    .filter(e => isCompanionEntry(e))
    .sort((a, b) => a.title.localeCompare(b.title));
}

export function getAllDeities(): ArchiveEntry[] {
  return archiveDb.entries
    .filter(e => (e.category === 'pantheons' || e.entity_type === 'deity') && !e.id.endsWith('/index'))
    .sort((a, b) => a.title.localeCompare(b.title));
}

export function getDeitiesForCampaign(campaignId?: string | null): ArchiveEntry[] {
  const deities = getAllDeities();
  if (!campaignId || campaignId === 'all') return deities;
  return deities.filter(d => d.campaign_id === campaignId || d.subcategory === campaignId);
}

export function getPantheonOverviewForCampaign(campaignId: string): ArchiveEntry | undefined {
  return archiveDb.entries.find(
    e => (e.category === 'pantheons' || e.id.includes('/pantheon/')) && e.id.endsWith('/index') && e.campaign_id === campaignId
  );
}

export function getDeityDomains(): string[] {
  const domains = new Set<string>();
  for (const d of getAllDeities()) {
    const list = d.domains || (Array.isArray(d.frontmatter?.domains) ? d.frontmatter.domains : []);
    for (const dom of list) {
      if (dom) domains.add(String(dom));
    }
  }
  return Array.from(domains).sort((a, b) => a.localeCompare(b));
}

export function getCampaignDisplayName(campaignId?: string | null): string {
  switch (campaignId) {
    case 'curse-of-strahd':
      return 'Curse of Strahd';
    case 'ra-golvek':
      return "Ra Gol'vek";
    case 'vyrun':
      return 'Vyrun';
    default:
      return campaignId ? campaignId.replace(/-/g, ' ') : 'All Realms';
  }
}

export type DivineTier =
  | 'Pantheon Deity'
  | 'Archangel'
  | 'Archdevil'
  | 'Primaeval & Faeble'
  | 'Sovereign & Herald'
  | 'Cataclysm & Dread';

export const DIVINE_TIER_ORDER: DivineTier[] = [
  'Pantheon Deity',
  'Archangel',
  'Archdevil',
  'Primaeval & Faeble',
  'Sovereign & Herald',
  'Cataclysm & Dread'
];

export function getDivineTierCategory(deity: ArchiveEntry): DivineTier {
  if (deity.worship_forbidden) return 'Cataclysm & Dread';
  const r = (deity.divine_rank || '').toLowerCase();
  if (r.includes('cataclysm') || r.includes('overbeing') || r.includes('vestige') || r.includes('dread')) {
    return 'Cataclysm & Dread';
  }
  if (r.includes('archangel')) return 'Archangel';
  if (r.includes('archdevil')) return 'Archdevil';
  if (r.includes('primaeval') || r.includes('faeble')) return 'Primaeval & Faeble';
  if (
    r.includes('herald') ||
    r.includes('sovereign') ||
    r.includes('divine power') ||
    r.includes('numinous')
  ) {
    return 'Sovereign & Herald';
  }
  return 'Pantheon Deity';
}

const PANTHEON_DESCRIPTIONS: Record<string, string> = {
  'Daevayim': 'Prime-bound Archangels of Virtue guiding the Church of the Archangels',
  'Avehrneol': 'Infernal Archdevils of Sin & Dominion forged after the Fall of Sumar',
  'Exoría': 'Exiled divines sealed within the lost war-continent of Exoria',
  'Iusiurand': 'Six-deity Covenant enforcing the Entente of Divine Concordance',
  'Heralds of the End': 'Primordial Death, War, Ruin & Plague heralding the cycle’s close',
  'Powers Primaeval': 'Elemental primordials of Air, Fire, Earth, and Water',
  'Faewylds': 'Fey Faebles ruling the shifting seasonal Courts beyond the Veil',
  'Plia Dral': 'Forgotten gods sheltering in the dragon-haunted refuge of Plia Dral',
  'Kingdoms of Night': 'Shadow-bridged powers governing the Shadowlands and vampire lines',
  'Omneris': 'Ascended mortal sovereigns ruling through soul-magic and iron decree',
  'Cataclysms': 'Forbidden world-breaking entities outlawed across mortal realms',
  'Graikorioi': 'Hellenic & Olympian Deitric Pantheon of storm, craft, and sky',
  'Metu Neter': 'Deitric Pantheon of sun-discs, river-cycles, and underworld weighing',
  'Norse': 'Deitric Pantheon of fate, runes, storm-thunder, and twilight oaths',
  'Shaivi': 'Deitric Pantheon of cosmic preservation, destruction, and dharma',
  'Mayincatec': 'Deitric Pantheon of solar blood-rites, storm serpents, and hearth-earth',
  'Kaheawahu': 'Islander Deitric Pantheon of ocean currents, volcanoes, and sky',
  'Daidōis': 'Eastern Deitric Pantheon of martial oath-keeping and trickster legend',
  'Faiths of Barovia': 'Dim sun-prayers, dusk-warnings, and Amber Temple whispers in Ravenloft',
  'The Reawakened Old Gods': 'Frontier spirits, forge-embers, and megalith resonance awakening in Vyrun'
};

export function getPantheonDescription(pantheonName: string): string {
  return PANTHEON_DESCRIPTIONS[pantheonName] || 'Setting faith & divine tradition';
}

export function resolveDeityOathEntry(oath: string, preferredClass?: string | null): ArchiveEntry | undefined {
  const clean = oath.trim();
  if (!clean) return undefined;
  const lower = clean.toLowerCase();

  const candidatePaths: string[] = [];
  if (preferredClass) {
    candidatePaths.push(
      `character-options/subclasses/${preferredClass}/${clean}`,
      `character-options/subclasses/${preferredClass}/Oath of ${clean}`,
      `character-options/subclasses/${preferredClass}/Oath of the ${clean}`,
      `character-options/subclasses/${preferredClass}/${clean} Domain`,
      `character-options/subclasses/${preferredClass}/Domain of ${clean}`
    );
  } else {
    candidatePaths.push(
      `character-options/subclasses/Paladin/${clean}`,
      `character-options/subclasses/Paladin/Oath of ${clean}`,
      `character-options/subclasses/Paladin/Oath of the ${clean}`,
      `character-options/subclasses/Cleric/${clean}`,
      `character-options/subclasses/Cleric/${clean} Domain`,
      `character-options/subclasses/Cleric/Domain of ${clean}`,
      `character-options/subclasses/Warlock/${clean}`,
      `character-options/subclasses/Paragon/${clean}`
    );
  }

  for (const pathCandidate of candidatePaths) {
    const exact = entriesById.get(pathCandidate) || entriesById.get(pathCandidate.toLowerCase());
    if (exact && exact.category === 'subclasses') return exact;
  }

  const titleCandidates = [
    lower,
    `oath of ${lower}`,
    `oath of the ${lower}`,
    `${lower} domain`,
    `domain of ${lower}`
  ];
  for (const tc of titleCandidates) {
    const byTitle = entriesByNormalizedTitle.get(tc);
    if (byTitle && byTitle.category === 'subclasses') {
      if (!preferredClass || byTitle.parentClass?.toLowerCase() === preferredClass.toLowerCase()) {
        return byTitle;
      }
    }
  }

  const direct = getEntryById(clean);
  if (direct && direct.category === 'subclasses') return direct;
  return direct;
}

export function isSubclassAlignedWithDeity(
  subclass: ArchiveEntry,
  deity: ArchiveEntry | null | undefined
): boolean {
  if (!deity || subclass.category !== 'subclasses') return false;
  const subTitleLower = subclass.title.toLowerCase().trim();
  const subParentLower = (subclass.parentClass || '').toLowerCase();

  for (const oath of deity.recommended_oaths || []) {
    const oLower = oath.toLowerCase().trim();
    if (oLower === subTitleLower) return true;
    const resolved = resolveDeityOathEntry(oath, subclass.parentClass);
    if (resolved && resolved.id === subclass.id) return true;
    if (
      subTitleLower === `oath of ${oLower}` ||
      subTitleLower === `oath of the ${oLower}` ||
      subTitleLower === `${oLower} domain` ||
      subTitleLower === `domain of ${oLower}`
    ) {
      return true;
    }
  }

  if (subParentLower === 'cleric' && Array.isArray(deity.domains)) {
    for (const dom of deity.domains) {
      const dLower = String(dom).toLowerCase().trim();
      if (
        subTitleLower === dLower ||
        subTitleLower === `${dLower} domain` ||
        subTitleLower === `domain of ${dLower}` ||
        subTitleLower === `alternate ${dLower} domain`
      ) {
        return true;
      }
    }
  }

  return false;
}

const RECENT_ENTRIES_KEY = 'codex_recent_entries';
const MAX_RECENT_ENTRIES = 10;

export function getRecentEntryIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_ENTRIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed
          .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
          .slice(0, MAX_RECENT_ENTRIES)
      : [];
  } catch {
    return [];
  }
}

export function recordRecentEntryId(id: string): void {
  if (typeof window === 'undefined' || !id) return;
  const trimmed = id.trim();
  if (!trimmed || trimmed === 'index' || trimmed === 'home') return;
  try {
    const existing = getRecentEntryIds().filter(prev => prev !== trimmed);
    const next = [trimmed, ...existing].slice(0, MAX_RECENT_ENTRIES);
    window.localStorage.setItem(RECENT_ENTRIES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function clearRecentEntries(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(RECENT_ENTRIES_KEY);
  } catch {
    // Ignore storage errors
  }
}
