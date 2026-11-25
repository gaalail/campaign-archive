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
      bg: 'bg-blue-950/70',
      text: 'text-blue-300',
      border: 'border-blue-500/40'
    };
  }

  if (normalized.includes('homebrew') || normalized.includes('campaign-original')) {
    return {
      label: name || 'Homebrew',
      bg: 'bg-amber-950/70',
      text: 'text-amber-300',
      border: 'border-amber-500/40'
    };
  }

  if (normalized.includes('third-party') || name.toLowerCase().includes('angelus')) {
    return {
      label: name || 'Third-Party',
      bg: 'bg-purple-950/70',
      text: 'text-purple-300',
      border: 'border-purple-500/40'
    };
  }

  return {
    label: name || 'Official Supplement',
    bg: 'bg-emerald-950/70',
    text: 'text-emerald-300',
    border: 'border-emerald-500/40'
  };
}

export function getRarityColor(rarity?: string | null): { bg: string; text: string; border: string } {
  const r = (rarity || '').toLowerCase();
  if (r.includes('common') && !r.includes('uncommon')) {
    return { bg: 'bg-slate-800', text: 'text-slate-300', border: 'border-slate-600' };
  }
  if (r.includes('uncommon')) {
    return { bg: 'bg-emerald-950/60', text: 'text-emerald-400', border: 'border-emerald-500/50' };
  }
  if (r.includes('rare') && !r.includes('very')) {
    return { bg: 'bg-blue-950/60', text: 'text-blue-400', border: 'border-blue-500/50' };
  }
  if (r.includes('very rare')) {
    return { bg: 'bg-purple-950/60', text: 'text-purple-400', border: 'border-purple-500/50' };
  }
  if (r.includes('legendary') || r.includes('artifact')) {
    return { bg: 'bg-amber-950/60', text: 'text-amber-400', border: 'border-amber-500/50' };
  }
  return { bg: 'bg-slate-800', text: 'text-slate-400', border: 'border-slate-700' };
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
  'archfey': ['archfey patron', 'archfey'],
  'fiend': ['fiend patron', 'fiend'],
  'life domain': ['life', 'life domain'],
  'life': ['life domain', 'life'],
};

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

