import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { archiveDb, getRarityColor, getSourceBadgeInfo } from '../utils/archiveUtils';
import { readViewState, writeViewState, scrollActiveListItemIntoView } from '../utils/viewStateUtils';
import { ArchiveEntry } from '../types/archive';
import { MarkdownView } from './MarkdownView';
import {
  Search,
  ChevronRight,
  ChevronLeft,
  LayoutList,
  Table2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  BookOpen,
  X
} from 'lucide-react';
import { DragonShield, ArcaneSigil, TaperedRule } from './GothicIcons';
import { PinToggleButton } from './PinToggleButton';

interface ItemCatalogueProps {
  onSelectItem: (id: string) => void;
  onEquipInBuilder?: (id: string) => void;
}

type ViewMode = 'directory' | 'table';
type SortKey = 'title' | 'rarity_asc' | 'rarity_desc' | 'category';
type TableSortColumn = 'title' | 'category' | 'rarity' | 'attunement' | 'source';
type SortDirection = 'asc' | 'desc';

const DIRECTORY_PAGE_SIZE = 24;
const TABLE_PAGE_SIZE = 30;

const RARITY_RANK: Record<string, number> = {
  varies: 0,
  common: 1,
  uncommon: 2,
  rare: 3,
  'very rare': 4,
  legendary: 5,
  artifact: 6
};

const RARITY_ORDER = ['Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary', 'Artifact', 'Varies'] as const;

function getRarityRank(rarity?: string | null): number {
  if (!rarity) return 0;
  const r = rarity.toLowerCase().trim();
  if (RARITY_RANK[r] !== undefined) return RARITY_RANK[r];
  if (r.includes('very rare')) return 4;
  if (r.includes('uncommon')) return 2;
  if (r.includes('common')) return 1;
  if (r.includes('rare')) return 3;
  if (r.includes('legendary')) return 5;
  if (r.includes('artifact')) return 6;
  return 0;
}

interface ItemInspectorProps {
  item: ArchiveEntry;
  onSelectItem: (id: string) => void;
  onEquipInBuilder?: (id: string) => void;
  onClose?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  positionLabel?: string;
  isModal?: boolean;
}

const ItemInspector: React.FC<ItemInspectorProps> = ({
  item,
  onSelectItem,
  onEquipInBuilder,
  onClose,
  onPrev,
  onNext,
  positionLabel,
  isModal = false
}) => {
  const rarity = item.rarity ? getRarityColor(item.rarity) : null;
  const badge = getSourceBadgeInfo(item.source_type, item.source);
  const categoryLabel = item.subcategory || item.item_type || 'Wondrous Item';
  const inboundCount = item.incomingLinks?.length || 0;

  return (
    <div
      className={`rounded-xl border border-stone-800 bg-stone-950/95 p-5 sm:p-6 space-y-4 ${
        isModal ? 'shadow-2xl max-h-[85vh] overflow-y-auto' : ''
      }`}
    >
      {/* Top Meta & Prev/Next */}
      <div className="flex items-start justify-between gap-3">
        <div className="text-xs font-sans text-stone-400 flex flex-wrap items-center gap-1.5 leading-relaxed">
          <DragonShield className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="text-amber-300 font-medium capitalize">{categoryLabel}</span>
          <span aria-hidden="true">·</span>
          <span className={rarity ? rarity.text : 'text-stone-300'}>
            {item.rarity || 'Standard'}
          </span>
          {item.attunement && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-purple-300 font-medium">Attunement</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {(onPrev || onNext) && (
            <div className="flex items-center gap-1 mr-1">
              <button
                type="button"
                onClick={onPrev}
                disabled={!onPrev}
                aria-label="Previous item"
                title="Previous item (Up Arrow)"
                className="p-1.5 rounded-md border border-stone-800 bg-stone-900 text-stone-300 hover:text-amber-200 hover:border-stone-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              {positionLabel && (
                <span className="px-1.5 text-[11px] font-mono tabular-nums text-stone-400">
                  {positionLabel}
                </span>
              )}
              <button
                type="button"
                onClick={onNext}
                disabled={!onNext}
                aria-label="Next item"
                title="Next item (Down Arrow)"
                className="p-1.5 rounded-md border border-stone-800 bg-stone-900 text-stone-300 hover:text-amber-200 hover:border-stone-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close item details"
              className="p-1.5 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Title & Summary */}
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-fantasy text-2xl font-bold text-amber-100 leading-tight text-balance">
            {item.title}
          </h2>
          {rarity ? (
            <span className={`text-[11px] font-sans px-2 py-0.5 rounded border font-semibold shrink-0 ${rarity.bg} ${rarity.text} ${rarity.border}`}>
              {item.rarity}
            </span>
          ) : (
            <span className="text-[11px] font-sans px-2 py-0.5 rounded border bg-stone-900 text-stone-300 border-stone-700 shrink-0">
              Standard
            </span>
          )}
        </div>
        {item.summary && (
          <p className="font-serif text-sm text-stone-300 leading-relaxed">
            {item.summary}
          </p>
        )}
      </div>

      <TaperedRule variant="amber" />

      {/* Key Properties Ledger */}
      <dl className="divide-y divide-stone-800/70 text-xs font-sans">
        <div className="py-2 flex items-baseline justify-between gap-4">
          <dt className="text-stone-400 font-medium">Category</dt>
          <dd className="text-stone-200 capitalize text-right">{categoryLabel}</dd>
        </div>
        <div className="py-2 flex items-baseline justify-between gap-4">
          <dt className="text-stone-400 font-medium">Rarity</dt>
          <dd className={`text-right font-medium ${rarity ? rarity.text : 'text-stone-200'}`}>
            {item.rarity || 'Standard'}
          </dd>
        </div>
        <div className="py-2 flex items-baseline justify-between gap-4">
          <dt className="text-stone-400 font-medium">Attunement</dt>
          <dd className={`text-right ${item.attunement ? 'text-purple-300 font-medium' : 'text-stone-300'}`}>
            {item.attunement ? 'Required' : 'Not required'}
          </dd>
        </div>
        <div className="py-2 flex items-baseline justify-between gap-4">
          <dt className="text-stone-400 font-medium">Source</dt>
          <dd className="text-right text-stone-200">{badge.label}</dd>
        </div>
      </dl>

      {/* Full Markdown Description Preview */}
      {item.body && item.body.trim().length > 0 && (
        <div className="pt-3 border-t border-stone-800/80 space-y-2">
          <div className="text-xs font-sans font-semibold text-stone-300">
            Properties & Lore
          </div>
          <div className="max-h-[38vh] overflow-y-auto pr-2 text-sm">
            <MarkdownView
              content={item.body}
              currentEntryId={item.id}
              onNavigate={onSelectItem}
              suppressLeadingH1
            />
          </div>
        </div>
      )}

      {inboundCount > 0 && (
        <div className="pt-1 text-xs font-sans text-stone-400">
          Referenced in{' '}
          <span className="font-mono tabular-nums text-stone-200">{inboundCount}</span> chronicle{' '}
          {inboundCount === 1 ? 'entry' : 'entries'}
        </div>
      )}

      {/* Primary Action */}
      <div className="pt-3 border-t border-stone-800/80 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectItem(item.id)}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-sans font-bold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Open Full Relic Entry</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          {onEquipInBuilder && (
            <button
              type="button"
              onClick={() => onEquipInBuilder(item.id)}
              className="px-3.5 py-2 rounded-lg bg-stone-900 hover:bg-amber-500/20 border border-stone-700 hover:border-amber-500/60 text-amber-300 hover:text-amber-200 text-xs font-sans font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArcaneSigil className="w-3.5 h-3.5 text-amber-400" />
              <span>Equip in Builder</span>
            </button>
          )}
        </div>
        <PinToggleButton entryId={item.id} entryTitle={item.title} />
      </div>
    </div>
  );
};

interface ItemCatalogueSavedState {
  search: string;
  selectedCategory: string;
  selectedRarity: string;
  selectedSource: string;
  attunementOnly: boolean;
  sortBy: SortKey;
  viewMode: ViewMode;
  page: number;
  selectedItemId: string | null;
  tableSortColumn: TableSortColumn;
  tableSortDirection: SortDirection;
}

const DEFAULT_ITEM_STATE: ItemCatalogueSavedState = {
  search: '',
  selectedCategory: 'all',
  selectedRarity: 'all',
  selectedSource: 'all',
  attunementOnly: false,
  sortBy: 'title',
  viewMode: 'directory',
  page: 1,
  selectedItemId: null,
  tableSortColumn: 'title',
  tableSortDirection: 'asc'
};

export const ItemCatalogue: React.FC<ItemCatalogueProps> = ({ onSelectItem, onEquipInBuilder }) => {
  const initialSnapshot = useMemo(
    () => readViewState<ItemCatalogueSavedState>('items_standalone', DEFAULT_ITEM_STATE),
    []
  );

  const [search, setSearch] = useState(initialSnapshot.search);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialSnapshot.selectedCategory);
  const [selectedRarity, setSelectedRarity] = useState<string>(initialSnapshot.selectedRarity);
  const [selectedSource, setSelectedSource] = useState<string>(initialSnapshot.selectedSource);
  const [attunementOnly, setAttunementOnly] = useState<boolean>(initialSnapshot.attunementOnly);
  const [sortBy, setSortBy] = useState<SortKey>(initialSnapshot.sortBy);
  const [viewMode, setViewMode] = useState<ViewMode>(initialSnapshot.viewMode);
  const [page, setPage] = useState<number>(initialSnapshot.page);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(initialSnapshot.selectedItemId);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState<boolean>(false);
  const [tableSortColumn, setTableSortColumn] = useState<TableSortColumn>(initialSnapshot.tableSortColumn);
  const [tableSortDirection, setTableSortDirection] = useState<SortDirection>(initialSnapshot.tableSortDirection);

  const rosterContainerRef = useRef<HTMLDivElement>(null);
  const hasMountedFilterResetRef = useRef(false);

  useEffect(() => {
    writeViewState<ItemCatalogueSavedState>('items_standalone', {
      search,
      selectedCategory,
      selectedRarity,
      selectedSource,
      attunementOnly,
      sortBy,
      viewMode,
      page,
      selectedItemId,
      tableSortColumn,
      tableSortDirection
    });
  }, [
    search,
    selectedCategory,
    selectedRarity,
    selectedSource,
    attunementOnly,
    sortBy,
    viewMode,
    page,
    selectedItemId,
    tableSortColumn,
    tableSortDirection
  ]);

  const allItems = useMemo(() => {
    return archiveDb.entries
      .filter(e => e.category === 'items' && !e.id.endsWith('/index'))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, []);

  const categories = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of allItems) {
      if (item.subcategory) {
        map.set(item.subcategory, (map.get(item.subcategory) || 0) + 1);
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }, [allItems]);

  const rarityCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of RARITY_ORDER) counts[r] = 0;
    for (const item of allItems) {
      const r = (item.rarity || '').toLowerCase();
      if (r.includes('very rare')) counts['Very Rare']++;
      else if (r.includes('uncommon')) counts['Uncommon']++;
      else if (r.includes('common')) counts['Common']++;
      else if (r.includes('rare')) counts['Rare']++;
      else if (r.includes('artifact')) counts['Artifact']++;
      else if (r.includes('legendary')) counts['Legendary']++;
      else if (r.includes('varies')) counts['Varies']++;
    }
    return counts;
  }, [allItems]);

  const filteredItems = useMemo(() => {
    const q = search.toLowerCase().trim();
    const list = allItems.filter(item => {
      if (selectedCategory !== 'all' && item.subcategory?.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (selectedRarity !== 'all') {
        const itemRarity = (item.rarity || '').toLowerCase().trim();
        const target = selectedRarity.toLowerCase();
        if (target === 'legendary') {
          if (!itemRarity.includes('legendary')) return false;
        } else if (target === 'artifact') {
          if (!itemRarity.includes('artifact')) return false;
        } else if (target === 'varies') {
          if (!itemRarity.includes('varies')) return false;
        } else if (target === 'very rare') {
          if (!itemRarity.includes('very rare')) return false;
        } else if (target === 'uncommon') {
          if (!itemRarity.includes('uncommon')) return false;
        } else if (target === 'common') {
          if (!itemRarity.includes('common') || itemRarity.includes('uncommon')) return false;
        } else if (target === 'rare') {
          if (!itemRarity.includes('rare') || itemRarity.includes('very rare')) return false;
        } else if (itemRarity !== target) {
          return false;
        }
      }
      if (selectedSource !== 'all') {
        const st = (item.source_type || '').toLowerCase();
        if (selectedSource === 'srd' && !st.includes('srd')) return false;
        if (selectedSource === 'campaign' && !st.includes('campaign') && !item.campaign_id) return false;
        if (selectedSource === 'homebrew' && !st.includes('homebrew') && !st.includes('third-party')) return false;
      }
      if (attunementOnly && !item.attunement) {
        return false;
      }
      if (q) {
        const matchesTitle = item.title.toLowerCase().includes(q);
        const matchesSummary = (item.summary || '').toLowerCase().includes(q);
        const matchesCategory = (item.subcategory || item.item_type || '').toLowerCase().includes(q);
        const matchesBody = (item.body || '').toLowerCase().includes(q);
        if (!matchesTitle && !matchesSummary && !matchesCategory && !matchesBody) return false;
      }
      return true;
    });

    if (viewMode === 'table') {
      const dir = tableSortDirection === 'asc' ? 1 : -1;
      return [...list].sort((a, b) => {
        switch (tableSortColumn) {
          case 'category':
            return dir * (a.subcategory || a.item_type || '').localeCompare(b.subcategory || b.item_type || '') || a.title.localeCompare(b.title);
          case 'rarity':
            return dir * (getRarityRank(a.rarity) - getRarityRank(b.rarity)) || a.title.localeCompare(b.title);
          case 'attunement':
            return dir * ((a.attunement ? 1 : 0) - (b.attunement ? 1 : 0)) || a.title.localeCompare(b.title);
          case 'source':
            return dir * (a.source || '').localeCompare(b.source || '') || a.title.localeCompare(b.title);
          case 'title':
          default:
            return dir * a.title.localeCompare(b.title);
        }
      });
    }

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'rarity_asc':
          return getRarityRank(a.rarity) - getRarityRank(b.rarity) || a.title.localeCompare(b.title);
        case 'rarity_desc':
          return getRarityRank(b.rarity) - getRarityRank(a.rarity) || a.title.localeCompare(b.title);
        case 'category':
          return (a.subcategory || a.item_type || '').localeCompare(b.subcategory || b.item_type || '') || a.title.localeCompare(b.title);
        case 'title':
        default:
          return a.title.localeCompare(b.title);
      }
    });
  }, [
    allItems,
    selectedCategory,
    selectedRarity,
    selectedSource,
    attunementOnly,
    search,
    sortBy,
    viewMode,
    tableSortColumn,
    tableSortDirection
  ]);

  // Reset pagination when filters change (skip initial mount to preserve restored page)
  useEffect(() => {
    if (!hasMountedFilterResetRef.current) {
      hasMountedFilterResetRef.current = true;
      return;
    }
    setPage(1);
  }, [search, selectedCategory, selectedRarity, selectedSource, attunementOnly, sortBy, viewMode, tableSortColumn, tableSortDirection]);

  const pageSize = viewMode === 'table' ? TABLE_PAGE_SIZE : DIRECTORY_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, safePage, pageSize]);

  // Keep an active item selected in Directory view
  useEffect(() => {
    if (filteredItems.length === 0) {
      setSelectedItemId(null);
      return;
    }
    if (!selectedItemId || !filteredItems.some(i => i.id === selectedItemId)) {
      setSelectedItemId(filteredItems[0].id);
    }
  }, [filteredItems, selectedItemId]);

  const activeItem = useMemo(() => {
    if (!filteredItems.length) return null;
    return filteredItems.find(i => i.id === selectedItemId) || filteredItems[0];
  }, [filteredItems, selectedItemId]);

  const activeIndex = useMemo(() => {
    if (!activeItem) return -1;
    return filteredItems.findIndex(i => i.id === activeItem.id);
  }, [filteredItems, activeItem]);

  const canGoPrev = activeIndex > 0;
  const canGoNext = activeIndex >= 0 && activeIndex < filteredItems.length - 1;

  const selectByIndex = useCallback(
    (idx: number) => {
      const target = filteredItems[idx];
      if (!target) return;
      setSelectedItemId(target.id);
      const targetPage = Math.floor(idx / pageSize) + 1;
      setPage(targetPage);
      window.setTimeout(() => {
        scrollActiveListItemIntoView(rosterContainerRef.current, target.id);
      }, 20);
    },
    [filteredItems, pageSize]
  );

  const goPrevItem = useCallback(() => {
    if (canGoPrev) selectByIndex(activeIndex - 1);
  }, [canGoPrev, activeIndex, selectByIndex]);

  const goNextItem = useCallback(() => {
    if (canGoNext) selectByIndex(activeIndex + 1);
  }, [canGoNext, activeIndex, selectByIndex]);

  // Keyboard ArrowUp / ArrowDown navigation in Directory view
  useEffect(() => {
    if (viewMode !== 'directory') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        goNextItem();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        goPrevItem();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, goNextItem, goPrevItem]);

  const handleSelectRow = (item: ArchiveEntry, openModal = false) => {
    setSelectedItemId(item.id);
    if (openModal || (typeof window !== 'undefined' && window.innerWidth < 1024)) {
      setMobileInspectorOpen(true);
    }
  };

  const handleTableSort = (col: TableSortColumn) => {
    if (tableSortColumn === col) {
      setTableSortDirection(d => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setTableSortColumn(col);
      setTableSortDirection('asc');
    }
  };

  const renderSortIcon = (col: TableSortColumn) => {
    if (tableSortColumn !== col) return <ArrowUpDown className="w-3 h-3 text-stone-400" />;
    return tableSortDirection === 'asc'
      ? <ArrowUp className="w-3 h-3 text-amber-400" />
      : <ArrowDown className="w-3 h-3 text-amber-400" />;
  };

  const hasActiveFilters = Boolean(
    search.trim() ||
    selectedCategory !== 'all' ||
    selectedRarity !== 'all' ||
    selectedSource !== 'all' ||
    attunementOnly
  );

  const resetFilters = () => {
    setSearch('');
    setSelectedCategory('all');
    setSelectedRarity('all');
    setSelectedSource('all');
    setAttunementOnly(false);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Header & Operational Filter Strip */}
      <section className="rounded-xl border border-stone-800 bg-stone-900/85 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-xs font-sans tracking-wide text-amber-400 flex items-center gap-2">
              <DragonShield className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="font-mono tabular-nums">
                5e Armory & Vault · {filteredItems.length} of {allItems.length} Relics
              </span>
            </div>
            <h1 className="font-fantasy text-3xl sm:text-4xl font-bold tracking-tight text-amber-100 text-balance">
              Magic Items Compendium
            </h1>
            <p className="text-sm font-serif text-stone-300 leading-relaxed">
              Inspect enchanted weapons, armors, rings, scrolls, potions, and artifacts side by side—or open full lore entries.
            </p>
          </div>

          {/* View Mode Switch */}
          <div
            className="flex items-center gap-1 p-1 rounded-lg bg-stone-950 border border-stone-800 self-start lg:self-auto"
            role="group"
            aria-label="View layout"
          >
            <button
              type="button"
              onClick={() => {
                setViewMode('directory');
                setMobileInspectorOpen(false);
              }}
              className={`px-2.5 py-1.5 rounded-md text-xs font-sans flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                viewMode === 'directory'
                  ? 'bg-stone-800 text-amber-200 font-semibold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>Directory</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('table');
                setMobileInspectorOpen(false);
              }}
              className={`px-2.5 py-1.5 rounded-md text-xs font-sans flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                viewMode === 'table'
                  ? 'bg-stone-800 text-amber-200 font-semibold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>
        </div>

        <TaperedRule variant="amber" />

        {/* Rarity Quick-Distribution Strip */}
        <div className="flex flex-wrap items-center gap-1.5 font-sans">
          <button
            type="button"
            onClick={() => setSelectedRarity('all')}
            className={`px-2.5 py-1 rounded-md text-xs border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedRarity === 'all'
                ? 'bg-amber-500 border-amber-500 text-stone-950 font-bold'
                : 'bg-stone-950 border-stone-800 text-stone-300 hover:text-stone-100'
            }`}
          >
            All Rarities <span className="font-mono tabular-nums ml-1 opacity-80">{allItems.length}</span>
          </button>
          {RARITY_ORDER.map(r => {
            const isSelected = selectedRarity === r;
            const rc = getRarityColor(r);
            return (
              <button
                key={r}
                type="button"
                onClick={() => setSelectedRarity(isSelected ? 'all' : r)}
                className={`px-2.5 py-1 rounded-md text-xs border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? `${rc.bg} ${rc.border} ${rc.text} font-semibold`
                    : 'bg-stone-950 border-stone-800 text-stone-300 hover:border-stone-700 hover:text-stone-100'
                }`}
              >
                <span>{r}</span>
                <span className="font-mono tabular-nums ml-1.5 text-stone-400">{rarityCounts[r] || 0}</span>
              </button>
            );
          })}
        </div>

        {/* Filter Controls Row */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center font-sans">
          <div className="sm:col-span-4 relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search items, properties, effects..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search magic items"
              className="w-full bg-stone-950 border border-stone-800 rounded-lg pl-9 pr-3 py-2 text-xs text-stone-100 placeholder-stone-500 focus:border-amber-500 focus:outline-none focus-visible:outline-2 focus-visible:outline-amber-400"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label="Filter by item category"
              className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-2 text-xs text-stone-200 focus:border-amber-500 focus:outline-none cursor-pointer"
            >
              <option value="all">All Categories ({allItems.length})</option>
              {categories.map(c => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.count})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <select
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value)}
              aria-label="Filter by source"
              className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-2 text-xs text-stone-200 focus:border-amber-500 focus:outline-none cursor-pointer"
            >
              <option value="all">All Sources</option>
              <option value="srd">SRD 5.1</option>
              <option value="campaign">Campaign Relics</option>
              <option value="homebrew">Homebrew / 3P</option>
            </select>
          </div>

          <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
            {viewMode === 'directory' && (
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label="Sort items"
                className="flex-1 min-w-[125px] bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-2 text-xs text-stone-200 focus:border-amber-500 focus:outline-none cursor-pointer"
              >
                <option value="title">Sort: Name (A–Z)</option>
                <option value="rarity_asc">Rarity: Low–High</option>
                <option value="rarity_desc">Rarity: High–Low</option>
                <option value="category">Sort: Category</option>
              </select>
            )}

            <button
              type="button"
              onClick={() => setAttunementOnly(!attunementOnly)}
              className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                attunementOnly
                  ? 'bg-purple-950/80 border-purple-500/60 text-purple-200'
                  : 'bg-stone-950 border-stone-800 text-stone-300 hover:text-stone-100'
              }`}
            >
              <ArcaneSigil className="w-3.5 h-3.5 text-purple-300" />
              <span>Attunement</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-amber-400 hover:text-amber-200 underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Empty State */}
      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-stone-800 bg-stone-900/60 p-12 text-center space-y-3">
          <DragonShield className="w-9 h-9 text-stone-400 mx-auto" />
          <h2 className="font-fantasy text-lg font-bold text-stone-200">No Matching Relics</h2>
          <p className="text-xs font-sans text-stone-400 max-w-md mx-auto">
            No magic items matched your current category, rarity, source, or search criteria.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 rounded-lg bg-amber-500 text-stone-950 text-xs font-sans font-bold hover:bg-amber-400 cursor-pointer whitespace-nowrap shrink-0"
          >
            Show All Relics
          </button>
        </div>
      ) : viewMode === 'directory' ? (
        /* DIRECTORY VIEW: Master-Detail Split */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Master Roster */}
          <div className="lg:col-span-7 rounded-xl border border-stone-800 bg-stone-950/80 overflow-hidden">
            <div className="px-4 py-3 border-b border-stone-800 flex items-center justify-between gap-2 text-xs font-sans">
              <span className="font-semibold text-stone-200">
                Armory Roster
              </span>
              <span className="font-mono tabular-nums text-stone-400">
                {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredItems.length)} of {filteredItems.length}
              </span>
            </div>

            <div ref={rosterContainerRef} className="divide-y divide-stone-800/70">
              {paginatedItems.map(item => {
                const isSelected = activeItem?.id === item.id;
                const rarity = item.rarity ? getRarityColor(item.rarity) : null;
                const badge = getSourceBadgeInfo(item.source_type, item.source);

                return (
                  <button
                    key={item.id}
                    data-entry-id={item.id}
                    type="button"
                    onClick={() => handleSelectRow(item, false)}
                    className={`w-full px-4 py-3 text-left transition-colors cursor-pointer block focus-visible:outline-2 focus-visible:outline-amber-400 ${
                      isSelected ? 'bg-stone-800/85' : 'hover:bg-stone-900/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className={`font-fantasy text-sm font-bold ${isSelected ? 'text-amber-200' : 'text-stone-100'}`}>
                            {item.title}
                          </span>
                          <span className="text-[11px] font-sans text-stone-400 capitalize">
                            {item.subcategory || item.item_type || 'Wondrous Item'}
                          </span>
                          {item.attunement && (
                            <span className="text-[11px] font-sans text-purple-300 font-medium">
                              · Attunement
                            </span>
                          )}
                        </div>
                        {item.summary && (
                          <p className="text-xs font-sans text-stone-300 line-clamp-1">
                            {item.summary}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        {rarity ? (
                          <span className={`text-[10px] font-sans px-2 py-0.5 rounded border font-semibold ${rarity.bg} ${rarity.text} ${rarity.border}`}>
                            {item.rarity}
                          </span>
                        ) : (
                          <span className="text-[10px] font-sans px-2 py-0.5 rounded border bg-stone-900 text-stone-300 border-stone-700">
                            Standard
                          </span>
                        )}
                        <span className="text-[10px] font-sans text-stone-400">{badge.label}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="px-4 py-3 border-t border-stone-800 flex items-center justify-between gap-3 text-xs font-sans text-stone-400">
                <span className="font-mono tabular-nums">
                  Page {safePage} / {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={safePage === 1}
                    className="px-2.5 py-1 rounded-md border border-stone-800 bg-stone-900 text-stone-200 disabled:opacity-40 hover:bg-stone-800 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={safePage === totalPages}
                    className="px-2.5 py-1 rounded-md border border-stone-800 bg-stone-900 text-stone-200 disabled:opacity-40 hover:bg-stone-800 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Sticky Inspector (Desktop) */}
          <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-6">
            {activeItem && (
              <ItemInspector
                item={activeItem}
                onSelectItem={onSelectItem}
                onEquipInBuilder={onEquipInBuilder}
                onPrev={canGoPrev ? goPrevItem : undefined}
                onNext={canGoNext ? goNextItem : undefined}
                positionLabel={activeIndex >= 0 ? `${activeIndex + 1} / ${filteredItems.length}` : undefined}
              />
            )}
          </div>
        </div>
      ) : (
        /* TABLE VIEW (Ledger) */
        <div className="rounded-xl border border-stone-800 bg-stone-950/85 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-sans">
              <thead>
                <tr className="border-b border-stone-800 bg-stone-900/70 text-stone-300">
                  <th className="py-2.5 px-4 font-semibold">
                    <button
                      type="button"
                      onClick={() => handleTableSort('title')}
                      className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap"
                    >
                      <span>Item</span>
                      {renderSortIcon('title')}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 font-semibold">
                    <button
                      type="button"
                      onClick={() => handleTableSort('category')}
                      className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap"
                    >
                      <span>Category</span>
                      {renderSortIcon('category')}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 font-semibold">
                    <button
                      type="button"
                      onClick={() => handleTableSort('rarity')}
                      className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap"
                    >
                      <span>Rarity</span>
                      {renderSortIcon('rarity')}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 font-semibold">
                    <button
                      type="button"
                      onClick={() => handleTableSort('attunement')}
                      className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap"
                    >
                      <span>Attunement</span>
                      {renderSortIcon('attunement')}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 font-semibold">
                    <button
                      type="button"
                      onClick={() => handleTableSort('source')}
                      className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap"
                    >
                      <span>Source</span>
                      {renderSortIcon('source')}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800/70">
                {paginatedItems.map(item => {
                  const rarity = item.rarity ? getRarityColor(item.rarity) : null;
                  const badge = getSourceBadgeInfo(item.source_type, item.source);
                  return (
                    <tr key={item.id} className="hover:bg-stone-900/60 transition-colors">
                      <td className="py-2.5 px-4 align-top">
                        <button
                          type="button"
                          onClick={() => handleSelectRow(item, true)}
                          className="font-fantasy font-bold text-sm text-stone-100 hover:text-amber-300 text-left cursor-pointer"
                        >
                          {item.title}
                        </button>
                        {item.summary && (
                          <div className="text-[11px] text-stone-400 mt-0.5 max-w-md line-clamp-1">
                            {item.summary}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 align-top text-stone-300 capitalize whitespace-nowrap">
                        {item.subcategory || item.item_type || 'Item'}
                      </td>
                      <td className="py-2.5 px-4 align-top whitespace-nowrap">
                        {rarity ? (
                          <span className={`text-[10px] px-2 py-0.5 rounded border font-semibold ${rarity.bg} ${rarity.text} ${rarity.border}`}>
                            {item.rarity}
                          </span>
                        ) : (
                          <span className="text-stone-400">Standard</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 align-top whitespace-nowrap">
                        {item.attunement ? (
                          <span className="text-purple-300 font-medium">Required</span>
                        ) : (
                          <span className="text-stone-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 align-top text-stone-300 whitespace-nowrap">
                        {badge.label}
                      </td>
                      <td className="py-2.5 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleSelectRow(item, true)}
                            className="text-xs text-stone-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer"
                          >
                            Quick View
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectItem(item.id)}
                            className="text-xs font-semibold text-amber-400 hover:text-amber-200 cursor-pointer"
                          >
                            Open →
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-stone-800 flex items-center justify-between gap-3 text-xs font-sans text-stone-400">
              <span className="font-mono tabular-nums">
                Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredItems.length)} of {filteredItems.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  className="px-2.5 py-1 rounded-md border border-stone-800 bg-stone-900 text-stone-200 disabled:opacity-40 hover:bg-stone-800 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <span className="font-mono tabular-nums px-1">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={safePage === totalPages}
                  className="px-2.5 py-1 rounded-md border border-stone-800 bg-stone-900 text-stone-200 disabled:opacity-40 hover:bg-stone-800 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Inspector Modal (Mobile in Directory view, or any screen in Table view) */}
      {mobileInspectorOpen && activeItem && (
        <div
          className={`fixed inset-0 z-50 bg-stone-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 ${
            viewMode === 'directory' ? 'lg:hidden' : ''
          }`}
          onClick={() => setMobileInspectorOpen(false)}
        >
          <div className="w-full max-w-xl" onClick={e => e.stopPropagation()}>
            <ItemInspector
              item={activeItem}
              onSelectItem={id => {
                setMobileInspectorOpen(false);
                onSelectItem(id);
              }}
              onEquipInBuilder={
                onEquipInBuilder
                  ? id => {
                      setMobileInspectorOpen(false);
                      onEquipInBuilder(id);
                    }
                  : undefined
              }
              onClose={() => setMobileInspectorOpen(false)}
              onPrev={canGoPrev ? goPrevItem : undefined}
              onNext={canGoNext ? goNextItem : undefined}
              positionLabel={activeIndex >= 0 ? `${activeIndex + 1} / ${filteredItems.length}` : undefined}
              isModal
            />
          </div>
        </div>
      )}
    </div>
  );
};
