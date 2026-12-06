import React, { useState, useMemo, useEffect } from 'react';
import {
  archiveDb,
  getRarityColor,
  getSourceBadgeInfo,
  getOptionOrderScope,
  cleanFlavorText,
  CLASS_OPTION_POOL_META,
  getSubclassTerminology,
} from '../utils/archiveUtils';
import { ArchiveEntry } from '../types/archive';
import { Search, ChevronRight, ArrowUpDown, LayoutGrid, List, ArrowUpRight, X } from 'lucide-react';
import { ArcaneSigil } from './GothicIcons';
import { InlineContent } from './MarkdownView';

interface CompendiumEmbedProps {
  target: string;
  currentEntryId?: string;
  onNavigate: (id: string) => void;
}

function formatSubtypeLabel(slug: string): string {
  if (CLASS_OPTION_POOL_META[slug]) return CLASS_OPTION_POOL_META[slug].label;
  return slug
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function formatFeatureLevel(level?: string): string {
  if (!level) return '';
  const m = level.match(/\b(\d+)\b/);
  return m ? `Lv ${m[1]}` : level;
}

export const CompendiumEmbed: React.FC<CompendiumEmbedProps> = ({ target, currentEntryId, onNavigate }) => {
  const [search, setSearch] = useState('');
  const [selectedSubtype, setSelectedSubtype] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<string>('all');
  const [selectedSource, setSelectedSource] = useState<string>('all');
  const [maxLevel, setMaxLevel] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'level' | 'alpha'>('level');
  const [viewMode, setViewMode] = useState<'grid' | 'ledger'>('grid');

  useEffect(() => {
    setSelectedSubtype('all');
    setSelectedOrder('all');
    setSelectedSource('all');
    setMaxLevel('all');
    setSortBy('level');
    setSearch('');
  }, [target, currentEntryId]);

  const { title, entries, isSubclassesOf, isClassOptionsOf, isAvatarFeatures, itemCategory } = useMemo(() => {
    let title = 'Compendium';
    let filtered: ArchiveEntry[] = [];
    let isSubclassesOf = false;
    let isClassOptionsOf = false;
    let isAvatarFeatures = false;
    let itemCategory: string | null = null;

    const currentEntry = currentEntryId ? archiveDb.entries.find(e => e.id === currentEntryId) : undefined;
    const currentScope = currentEntry?.id.endsWith('/index')
      ? (currentEntry.parentClass || currentEntry.title || '')
      : (currentEntry?.title || '');

    if (target === 'backgrounds.base') {
      title = 'Character Backgrounds';
      filtered = archiveDb.entries.filter(e => e.category === 'backgrounds' && !e.id.endsWith('/index'));
    } else if (target === 'races.base') {
      title = 'Races & Lineages';
      filtered = archiveDb.entries.filter(e => e.category === 'races' && !e.id.endsWith('/index'));
    } else if (target === 'classes.base') {
      title = 'Character Classes';
      filtered = archiveDb.entries.filter(e => e.category === 'classes' && !e.id.endsWith('/index'));
    } else if (target === 'subclasses-of.base') {
      isSubclassesOf = true;
      title = currentScope
        ? `${currentScope} ${getSubclassTerminology(currentScope).plural}`
        : 'Subclasses';
      filtered = archiveDb.entries.filter(e =>
        e.category === 'subclasses' &&
        !e.id.endsWith('/index') &&
        (currentScope
          ? (e.parentClass?.toLowerCase() === currentScope.toLowerCase() ||
             e.path.toLowerCase().includes(`/subclasses/${currentScope.toLowerCase()}/`))
          : true)
      );
    } else if (target === 'class-options-of.base') {
      isClassOptionsOf = true;
      const scopeLower = currentScope.toLowerCase();
      title = currentScope ? `${currentScope} Options` : 'Class Options';

      // Match either flattened parentClass OR subclass/order-specific frontmatter.parent_class
      // (fixes the 53 Paragon order-exclusive Avatar Features on Order of Reason, Valor, and the Voice)
      filtered = archiveDb.entries.filter(e => {
        if (e.category !== 'class-options' || e.id.endsWith('/index')) return false;
        if (!scopeLower) return true;
        const fmParent = typeof e.frontmatter?.parent_class === 'string'
          ? e.frontmatter.parent_class.trim().toLowerCase()
          : '';
        if (currentEntry?.category === 'subclasses') {
          return fmParent === scopeLower;
        }
        return e.parentClass?.toLowerCase() === scopeLower || fmParent === scopeLower;
      });
    } else if (target === 'feats.base') {
      title = 'Feats';
      filtered = archiveDb.entries.filter(e => e.category === 'feats' && !e.id.endsWith('/index'));
    } else if (target === 'fighting-styles.base') {
      title = 'Fighting Styles';
      filtered = archiveDb.entries.filter(e => e.category === 'fighting-styles' && !e.id.endsWith('/index'));
    } else if (target === 'templates.base') {
      title = 'Character Templates';
      filtered = archiveDb.entries.filter(e => e.category === 'templates' && !e.id.endsWith('/index'));
    } else if (target.startsWith('items.base')) {
      const hashPart = target.split('#')[1];
      itemCategory = hashPart || null;
      title = itemCategory ? `${itemCategory} Relics` : 'Armory & Relics Compendium';
      filtered = archiveDb.entries.filter(e => {
        if (e.category !== 'items' || e.id.endsWith('/index')) return false;
        if (itemCategory) {
          return (
            e.subcategory?.toLowerCase() === itemCategory.toLowerCase() ||
            e.item_type?.toLowerCase() === itemCategory.toLowerCase() ||
            e.path.toLowerCase().includes(`/items/${itemCategory.toLowerCase()}/`)
          );
        }
        return true;
      });
    } else if (
      target in {
        'martial-exploits.base': true,
        'savage-exploits.base': true,
        'eldritch-invocations.base': true,
        'avatar-features.base': true,
        'metamagic.base': true,
        'monk-techniques.base': true,
        'smite-paths.base': true,
        'primal-manifestations.base': true,
        'veil-techniques.base': true,
        'warden-alternate-features.base': true,
        'warlock-elder-arcana.base': true,
        'warlock-pact-foci.base': true,
        'warlock-familiars.base': true,
        'sacred-callings.base': true,
      }
    ) {
      const CLASS_OPTION_BASE_MAP: Record<string, { subcategory: string; title: string }> = {
        'martial-exploits.base': { subcategory: 'martial-exploits', title: 'Martial Exploits' },
        'savage-exploits.base': { subcategory: 'savage-exploits', title: 'Savage Exploits' },
        'eldritch-invocations.base': { subcategory: 'eldritch-invocations', title: 'Eldritch Invocations' },
        'avatar-features.base': { subcategory: 'avatar-features', title: 'Avatar Features' },
        'metamagic.base': { subcategory: 'metamagic', title: 'Metamagic Options' },
        'monk-techniques.base': { subcategory: 'monk-techniques', title: 'Mystic Techniques' },
        'smite-paths.base': { subcategory: 'smite-paths', title: 'Smite Paths' },
        'primal-manifestations.base': { subcategory: 'primal-manifestations', title: 'Primal Manifestations' },
        'veil-techniques.base': { subcategory: 'veil-techniques', title: 'Veil Techniques' },
        'warden-alternate-features.base': { subcategory: 'warden-alternate-features', title: 'Warden Alternate Class Features' },
        'warlock-elder-arcana.base': { subcategory: 'elder-arcana', title: 'Elder Arcana' },
        'warlock-pact-foci.base': { subcategory: 'pact-foci', title: 'Pact Foci' },
        'warlock-familiars.base': { subcategory: 'familiars', title: 'Eldritch Familiars' },
        'sacred-callings.base': { subcategory: 'sacred-callings', title: 'Sacred Callings' },
      };
      const pool = CLASS_OPTION_BASE_MAP[target];
      isAvatarFeatures = target === 'avatar-features.base';
      title = pool.title;
      filtered = archiveDb.entries.filter(
        e => e.category === 'class-options' && e.subcategory === pool.subcategory && !e.id.endsWith('/index')
      );
    } else if (target === 'class-options.base') {
      isClassOptionsOf = true;
      title = 'Class Options & Powers Directory';
      filtered = archiveDb.entries.filter(e => e.category === 'class-options' && !e.id.endsWith('/index'));
    } else if (target === 'curse-of-strahd.base') {
      title = 'Curse of Strahd Directory';
      filtered = archiveDb.entries.filter(e => e.campaign_id === 'curse-of-strahd' && !e.id.endsWith('/index'));
    } else if (target === 'ra-golvek.base') {
      title = "Ra Gol'vek Directory";
      filtered = archiveDb.entries.filter(e => e.campaign_id === 'ra-golvek' && !e.id.endsWith('/index'));
    } else if (target === 'vyrun.base') {
      title = 'Vyrun Directory';
      filtered = archiveDb.entries.filter(e => e.campaign_id === 'vyrun' && !e.id.endsWith('/index'));
    } else if (target === 'character-options.base') {
      title = 'Character Options Directory';
      filtered = archiveDb.entries.filter(
        e =>
          ['classes', 'subclasses', 'races', 'backgrounds', 'feats', 'fighting-styles', 'class-options'].includes(
            e.category
          ) && !e.id.endsWith('/index')
      );
    } else {
      title = target.replace('.base', '').replace(/-/g, ' ');
      filtered = [];
    }

    filtered.sort((a, b) => a.title.localeCompare(b.title));

    return { title, entries: filtered, isSubclassesOf, isClassOptionsOf, isAvatarFeatures, itemCategory };
  }, [target, currentEntryId]);

  const hasLevels = useMemo(
    () => entries.some(e => typeof e.min_level === 'number' && e.min_level > 0),
    [entries]
  );

  const availableLevels = useMemo(() => {
    const levels = new Set<number>();
    for (const e of entries) {
      if (typeof e.min_level === 'number' && e.min_level > 0) {
        levels.add(e.min_level);
      }
    }
    return Array.from(levels).sort((a, b) => a - b);
  }, [entries]);

  // Order scopes (e.g. Paragon's General vs Order of Reason / Valor / Voice on Avatar Features)
  const orderScopes = useMemo(() => {
    const counts = new Map<string, number>();
    let hasSpecific = false;
    for (const e of entries) {
      const scope = getOptionOrderScope(e);
      if (scope) {
        hasSpecific = true;
        counts.set(scope, (counts.get(scope) || 0) + 1);
      } else {
        counts.set('__general__', (counts.get('__general__') || 0) + 1);
      }
    }
    if (!hasSpecific) return [];
    const list: Array<{ key: string; label: string; count: number }> = [];
    const genCount = counts.get('__general__') || 0;
    if (genCount > 0) list.push({ key: '__general__', label: 'General Paragon', count: genCount });
    Array.from(counts.entries())
      .filter(([k]) => k !== '__general__')
      .sort((a, b) => a[0].localeCompare(b[0]))
      .forEach(([k, count]) => list.push({ key: k, label: k, count }));
    return list;
  }, [entries]);

  const subcategories = useMemo(() => {
    const set = new Set<string>();
    for (const e of entries) {
      if (e.subcategory) set.add(e.subcategory);
      if (e.rarity) set.add(e.rarity);
    }
    return Array.from(set).sort((a, b) => {
      const orderA = CLASS_OPTION_POOL_META[a]?.order ?? 99;
      const orderB = CLASS_OPTION_POOL_META[b]?.order ?? 99;
      if (orderA !== orderB) return orderA - orderB;
      return a.localeCompare(b);
    });
  }, [entries]);

  const subtypeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of entries) {
      const key = e.subcategory || e.rarity;
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [entries]);

  const availableSources = useMemo(() => {
    if (entries.length < 8) return [];
    const counts = new Map<string, number>();
    for (const e of entries) {
      const label = getSourceBadgeInfo(e.source_type, e.source).label;
      counts.set(label, (counts.get(label) || 0) + 1);
    }
    if (counts.size < 2) return [];
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [entries]);

  const displayedEntries = useMemo(() => {
    let list = entries;
    if (selectedSubtype !== 'all') {
      list = list.filter(e => e.subcategory === selectedSubtype || e.rarity === selectedSubtype);
    }
    if (selectedOrder !== 'all') {
      list = list.filter(e => {
        const scope = getOptionOrderScope(e);
        return selectedOrder === '__general__' ? !scope : scope === selectedOrder;
      });
    }
    if (selectedSource !== 'all') {
      list = list.filter(e => getSourceBadgeInfo(e.source_type, e.source).label === selectedSource);
    }
    if (maxLevel !== 'all') {
      const cap = Number(maxLevel);
      list = list.filter(e => (e.min_level ?? 1) <= cap);
    }
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(e => {
        const orderScope = getOptionOrderScope(e);
        return (
          e.title.toLowerCase().includes(q) ||
          e.summary.toLowerCase().includes(q) ||
          (e.prerequisite && e.prerequisite.toLowerCase().includes(q)) ||
          (e.degree && e.degree.toLowerCase().includes(q)) ||
          (e.parentClass && e.parentClass.toLowerCase().includes(q)) ||
          (orderScope && orderScope.toLowerCase().includes(q))
        );
      });
    }
    if (hasLevels && sortBy === 'level') {
      return [...list].sort((a, b) => {
        const lvlA = a.min_level ?? 99;
        const lvlB = b.min_level ?? 99;
        if (lvlA !== lvlB) return lvlA - lvlB;
        return a.title.localeCompare(b.title);
      });
    }
    return [...list].sort((a, b) => a.title.localeCompare(b.title));
  }, [entries, search, selectedSubtype, selectedOrder, selectedSource, maxLevel, hasLevels, sortBy]);

  const hasActiveFilters =
    selectedSubtype !== 'all' ||
    selectedOrder !== 'all' ||
    selectedSource !== 'all' ||
    maxLevel !== 'all' ||
    search.trim().length > 0;

  const resetFilters = () => {
    setSelectedSubtype('all');
    setSelectedOrder('all');
    setSelectedSource('all');
    setMaxLevel('all');
    setSearch('');
  };

  if (entries.length === 0) {
    return (
      <div className="my-6 not-prose rounded-sm border border-stone-800/90 bg-[#0e0c0a] p-6 text-center space-y-1.5">
        <h3 className="font-fantasy text-base font-medium text-stone-200">{title}</h3>
        <p className="text-xs font-serif italic text-stone-400">
          No entries are catalogued in this archive section yet.
        </p>
      </div>
    );
  }

  return (
    <div className="my-6 not-prose rounded-sm border border-stone-800/90 bg-[#0e0c0a] overflow-hidden font-sans">
      {/* Header & Filter Toolbar */}
      <div className="px-4 py-3.5 md:px-5 border-b border-stone-800/85 bg-[#120f0c] space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h3 className="font-fantasy text-lg font-medium text-stone-100 tracking-wide">
              {title}
            </h3>
            <span className="text-[11px] font-mono tabular-nums text-amber-300/85">
              {displayedEntries.length}
              {displayedEntries.length !== entries.length ? ` / ${entries.length}` : ''}
            </span>
            {itemCategory !== null && (
              <button
                type="button"
                onClick={() => onNavigate('items')}
                className="inline-flex items-center gap-1 text-[11px] font-sans text-amber-300/85 hover:text-amber-200 underline decoration-amber-400/40 underline-offset-3 cursor-pointer"
              >
                <span>Open Armory &amp; Relics</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {hasLevels && (
              <button
                type="button"
                onClick={() => setSortBy(prev => (prev === 'level' ? 'alpha' : 'level'))}
                className="inline-flex items-center gap-1.5 bg-[#0b0908] border border-stone-800 hover:border-amber-500/50 text-[11px] text-stone-200 hover:text-amber-200 rounded-xs px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Toggle sort order between Minimum Level and Alphabetical"
              >
                <ArrowUpDown className="w-3 h-3 text-amber-400" />
                <span>{sortBy === 'level' ? 'By Level' : 'A–Z'}</span>
              </button>
            )}

            {availableLevels.length > 1 && (
              <select
                value={maxLevel}
                onChange={e => setMaxLevel(e.target.value)}
                aria-label="Filter by character level"
                className="bg-[#0b0908] border border-stone-800 text-[11px] text-stone-300 rounded-xs px-2 py-1.5 focus:border-amber-500 focus:outline-none cursor-pointer"
              >
                <option value="all">All Levels</option>
                {availableLevels.map(lvl => (
                  <option key={lvl} value={String(lvl)}>
                    Up to Lv {lvl}
                  </option>
                ))}
              </select>
            )}

            {subcategories.length > 1 && !isClassOptionsOf && (
              <select
                value={selectedSubtype}
                onChange={e => setSelectedSubtype(e.target.value)}
                aria-label="Filter by type"
                className="bg-[#0b0908] border border-stone-800 text-[11px] text-stone-300 rounded-xs px-2 py-1.5 focus:border-amber-500 focus:outline-none cursor-pointer"
              >
                <option value="all">All Types</option>
                {subcategories.map(s => (
                  <option key={s} value={s}>
                    {formatSubtypeLabel(s)}
                  </option>
                ))}
              </select>
            )}

            {availableSources.length > 1 && (
              <select
                value={selectedSource}
                onChange={e => setSelectedSource(e.target.value)}
                aria-label="Filter by source"
                className="bg-[#0b0908] border border-stone-800 text-[11px] text-stone-300 rounded-xs px-2 py-1.5 focus:border-amber-500 focus:outline-none cursor-pointer"
              >
                <option value="all">All Sources</option>
                {availableSources.map(([label, count]) => (
                  <option key={label} value={label}>
                    {label} ({count})
                  </option>
                ))}
              </select>
            )}

            {!isSubclassesOf && (
              <div className="inline-flex border border-stone-800 rounded-xs overflow-hidden bg-[#0b0908]">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Card grid view"
                  title="Card grid"
                  className={`p-1.5 transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-[#1a1510] text-amber-200'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('ledger')}
                  aria-label="Compact ledger view"
                  title="Compact ledger"
                  className={`p-1.5 border-l border-stone-800 transition-colors cursor-pointer ${
                    viewMode === 'ledger'
                      ? 'bg-[#1a1510] text-amber-200'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Filter entries..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="bg-[#0b0908] border border-stone-800 rounded-xs pl-8 pr-6 py-1.5 text-[11px] text-stone-200 placeholder-stone-500 focus:border-amber-500/70 focus:outline-none w-36 sm:w-44"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-200 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Hairline Order Thumb-Index Ribbon (Paragon Avatar Features) */}
        {(isAvatarFeatures || orderScopes.length > 1) && orderScopes.length > 0 && (
          <div className="grid grid-flow-col auto-cols-fr gap-px bg-stone-800/80 border border-stone-800/90 overflow-x-auto">
            <button
              type="button"
              onClick={() => setSelectedOrder('all')}
              className={`px-3 py-1.5 text-[11px] transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                selectedOrder === 'all'
                  ? 'bg-[#1a1510] text-amber-200 font-medium'
                  : 'bg-[#0c0a08] text-stone-400 hover:text-stone-200 hover:bg-[#13100d]'
              }`}
            >
              <span>All Orders</span>
              <span className="font-mono tabular-nums text-[10px] opacity-75">{entries.length}</span>
            </button>
            {orderScopes.map(scope => (
              <button
                key={scope.key}
                type="button"
                onClick={() => setSelectedOrder(scope.key)}
                className={`px-3 py-1.5 text-[11px] transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                  selectedOrder === scope.key
                    ? 'bg-[#1a1510] text-amber-200 font-medium'
                    : 'bg-[#0c0a08] text-stone-400 hover:text-stone-200 hover:bg-[#13100d]'
                }`}
              >
                <span>{scope.label}</span>
                <span className="font-mono tabular-nums text-[10px] opacity-75">{scope.count}</span>
              </button>
            ))}
          </div>
        )}

        {/* Hairline Pool Filter Ribbon for Multi-Pool Class Options */}
        {isClassOptionsOf && subcategories.length > 1 && (
          <div className="flex flex-wrap gap-px bg-stone-800/80 border border-stone-800/90">
            <button
              type="button"
              onClick={() => setSelectedSubtype('all')}
              className={`px-2.5 py-1.5 text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                selectedSubtype === 'all'
                  ? 'bg-[#1a1510] text-amber-200 font-medium'
                  : 'bg-[#0c0a08] text-stone-400 hover:text-stone-200 hover:bg-[#13100d]'
              }`}
            >
              <span>All</span>
              <span className="font-mono tabular-nums text-[10px] opacity-75">{entries.length}</span>
            </button>
            {subcategories.map(s => (
              <button
                key={s}
                type="button"
                onClick={() => setSelectedSubtype(s)}
                className={`px-2.5 py-1.5 text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  selectedSubtype === s
                    ? 'bg-[#1a1510] text-amber-200 font-medium'
                    : 'bg-[#0c0a08] text-stone-400 hover:text-stone-200 hover:bg-[#13100d]'
                }`}
              >
                <span>{formatSubtypeLabel(s)}</span>
                <span className="font-mono tabular-nums text-[10px] opacity-75">{subtypeCounts.get(s) || 0}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results Surface */}
      {displayedEntries.length === 0 ? (
        <div className="py-10 px-4 text-center space-y-2.5 bg-[#0e0c0a]">
          <p className="text-xs font-serif italic text-stone-400">
            No entries match the active filters.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-3 py-1 rounded-xs border border-stone-700 hover:border-amber-500/50 text-[11px] text-amber-200 bg-[#14110e] cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : isSubclassesOf ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-stone-800/75 max-h-[600px] overflow-y-auto">
          {displayedEntries.map(entry => {
            const features = entry.features || [];
            return (
              <div
                key={entry.id}
                className="bg-[#100e0c] hover:bg-[#15120f] p-4 text-left transition-colors flex flex-col justify-between group space-y-3"
              >
                <div className="space-y-2.5">
                  <div className="border-b border-stone-800/75 pb-2">
                    <h4 className="font-fantasy font-medium text-stone-100 group-hover:text-amber-200 text-base transition-colors">
                      {entry.title}
                    </h4>
                    <div className="text-[11px] text-stone-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5">
                      {entry.parentClass && (
                        <span className="text-amber-300/90">
                          {getSubclassTerminology(entry.parentClass).singular}
                        </span>
                      )}
                      {entry.parentClass && entry.source && <span aria-hidden="true" className="text-stone-600">·</span>}
                      {entry.source && <span>{entry.source}</span>}
                    </div>
                  </div>

                  {(entry.flavor || entry.summary) && (
                    <div className="text-xs font-serif text-stone-300 italic line-clamp-2 leading-relaxed">
                      <InlineContent text={cleanFlavorText(entry.flavor || entry.summary)} onNavigate={onNavigate} />
                    </div>
                  )}

                  {features.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[10px] uppercase tracking-wider font-medium text-amber-300/85 flex items-center gap-1.5">
                        <ArcaneSigil className="w-3 h-3 text-amber-400/80" />
                        <span>
                          Core Features (<span className="font-mono tabular-nums">{features.length}</span>)
                        </span>
                      </div>
                      <div className="divide-y divide-stone-800/65 border border-stone-800/75 bg-[#0c0a08]">
                        {features.slice(0, 2).map((feat, fIdx) => (
                          <div key={fIdx} className="px-2.5 py-1.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-stone-200 text-[11px] truncate">{feat.name}</span>
                              {feat.level && (
                                <span className="text-[10px] font-mono tabular-nums text-amber-300 shrink-0">
                                  {formatFeatureLevel(feat.level)}
                                </span>
                              )}
                            </div>
                            {feat.description && (
                              <div className="text-[10px] text-stone-400 line-clamp-2 mt-0.5 leading-snug">
                                <InlineContent text={feat.description} onNavigate={onNavigate} />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-stone-800/70 flex items-center justify-between">
                  <span className="text-[10px] font-mono tabular-nums text-stone-500">
                    {features.length > 2 ? `+${features.length - 2} more features` : 'Complete folio'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate(entry.id)}
                    className="text-xs text-amber-300 hover:text-amber-200 font-medium flex items-center gap-1 group/btn cursor-pointer"
                  >
                    <span>
                      {entry.parentClass?.toLowerCase() === 'warlock'
                        ? 'View Patron'
                        : entry.parentClass?.toLowerCase() === 'cleric'
                          ? 'View Domain'
                          : 'View Archetype'}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover/btn:translate-x-0.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : viewMode === 'ledger' ? (
        <div className="max-h-[560px] overflow-y-auto divide-y divide-stone-800/70 bg-[#0e0c0a]">
          {displayedEntries.map(entry => {
            const rarity = entry.rarity ? getRarityColor(entry.rarity) : null;
            const orderScope = getOptionOrderScope(entry);
            const rightTag =
              typeof entry.min_level === 'number'
                ? `Lv ${entry.min_level}`
                : entry.rarity || entry.hit_die || '';
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onNavigate(entry.id)}
                className="w-full px-4 py-2.5 text-left hover:bg-[#161310] transition-colors flex items-center justify-between gap-3 group cursor-pointer"
              >
                <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-baseline gap-x-3 gap-y-0.5">
                  <span className="font-medium text-xs sm:text-[13px] text-stone-200 group-hover:text-amber-200 transition-colors shrink-0">
                    {entry.title}
                  </span>
                  {orderScope && (
                    <span className="text-[10px] text-cyan-300/85 shrink-0">{orderScope}</span>
                  )}
                  {entry.prerequisite && (
                    <span className="text-[10px] text-amber-300/80 shrink-0">
                      Req: {entry.prerequisite}
                    </span>
                  )}
                  {(entry.flavor || entry.summary) && (
                    <span className="text-[11px] text-stone-400 truncate">
                      {cleanFlavorText(entry.flavor || entry.summary)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  {rightTag && (
                    <span
                      className={`text-[10px] font-mono tabular-nums whitespace-nowrap ${
                        rarity ? rarity.text : 'text-amber-300/85'
                      }`}
                    >
                      {rightTag}
                    </span>
                  )}
                  <ChevronRight className="w-3.5 h-3.5 text-stone-600 group-hover:text-amber-300 transition-colors" />
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-stone-800/75 max-h-[560px] overflow-y-auto">
          {displayedEntries.map(entry => {
            const rarity = entry.rarity ? getRarityColor(entry.rarity) : null;
            const orderScope = getOptionOrderScope(entry);
            const metaLine = [
              orderScope,
              entry.degree || null,
              entry.prerequisite ? `Req: ${entry.prerequisite}` : null,
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onNavigate(entry.id)}
                className="bg-[#100e0c] hover:bg-[#171310] p-3.5 text-left transition-colors flex flex-col justify-between group space-y-2 cursor-pointer"
              >
                <div className="w-full space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="font-medium text-stone-100 group-hover:text-amber-200 text-[13px] leading-snug transition-colors">
                      {entry.title}
                    </h4>
                    {typeof entry.min_level === 'number' ? (
                      <span className="text-[10px] font-mono tabular-nums text-amber-300/90 shrink-0 whitespace-nowrap">
                        Lv {entry.min_level}
                      </span>
                    ) : rarity && entry.rarity ? (
                      <span className={`text-[10px] font-medium ${rarity.text} shrink-0 whitespace-nowrap`}>
                        {entry.rarity}
                      </span>
                    ) : entry.hit_die ? (
                      <span className="text-[10px] font-mono tabular-nums text-stone-400 shrink-0 whitespace-nowrap">
                        {entry.hit_die}
                      </span>
                    ) : null}
                  </div>

                  {metaLine && (
                    <div className="text-[10px] text-amber-300/80 truncate">
                      {metaLine}
                    </div>
                  )}

                  {(entry.flavor || entry.summary) && (
                    <div className="text-[11.5px] font-serif text-stone-400 line-clamp-2 leading-relaxed">
                      <InlineContent text={cleanFlavorText(entry.flavor || entry.summary)} onNavigate={onNavigate} />
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between text-[10px] text-stone-500 pt-2 border-t border-stone-800/60 w-full gap-2">
                  <span className="truncate capitalize">
                    {entry.subcategory ? formatSubtypeLabel(entry.subcategory) : entry.category.replace(/-/g, ' ')}
                  </span>
                  <span className="text-amber-300/75 group-hover:text-amber-200 flex items-center gap-0.5 shrink-0 whitespace-nowrap">
                    Open <ChevronRight className="w-3 h-3" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
