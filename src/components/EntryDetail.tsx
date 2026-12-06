import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ArchiveEntry } from '../types/archive';
import { readViewState, writeViewState } from '../utils/viewStateUtils';
import {
  getSourceBadgeInfo,
  getRarityColor,
  getSubclassesForClass,
  getSubclassIndexForClass,
  getClassOptionsForClass,
  getClassOptionPoolsForClass,
  getSpellsForClass,
  getSpellLevelLabel,
  getEntryById,
  cleanFlavorText,
  getCampaignDisplayName,
  hasCreatureStatblock,
  isCompanionEntry,
  getSubclassTerminology,
  CLASS_OPTION_POOL_META,
  resolveDeityOathEntry,
  resolveSubclassFromSpellListLabel,
  getOptionOrderScope,
  getSiblingFolios,
  extractBacklinkSnippet,
  archiveDb
} from '../utils/archiveUtils';
import { MarkdownView, InlineContent, extractMarkdownHeadings } from './MarkdownView';
import { getRaceRuleProfile } from './character-builder/rulesEngine';
import { SpellCatalogue } from './SpellCatalogue';
import { MonsterStatblock } from './MonsterStatblock';
import { BestiaryCatalogue } from './BestiaryCatalogue';
import { PantheonCatalogue } from './PantheonCatalogue';
import {
  DeityBackdropLayer,
  EngravedMotifSvg,
  resolveDeityAtmosphere
} from './DeityBackdrop';
import { WarlockOverview } from './WarlockOverview';
import { ClericOverview } from './ClericOverview';
import { ClassOverview } from './ClassOverview';
import {
  ArrowLeft,
  BookOpen,
  Shield,
  Heart,
  Dna,
  Link2,
  ChevronRight,
  ExternalLink,
  Compass,
  AlertTriangle,
  Search,
  ChevronDown,
  ChevronUp,
  Sword,
  Wand2,
  Package,
  Network,
  User,
  ArrowUpDown,
  Plus,
  Minus,
  Users,
  ChevronLeft,
  Copy,
  Check,
  Printer,
  Braces,
  ArrowUpRight,
  X
} from 'lucide-react';
import {
  GothicRaven,
  GothicBat,
  GothicChalice,
  CrossedSwords,
  SpellTome,
  DragonShield,
  RavenloftCrest,
  WaxSeal,
  ArcaneSigil,
  QuillScroll,
  LanternIcon,
  HeraldicBanner,
  PantheonCrest,
  ForbiddenSigil,
  TaperedRule
} from './GothicIcons';
import { DeitySymbolCrest } from './DeitySymbolCrest';
import { SpellUpcastBar } from './SpellUpcastBar';
import { SpellSchoolSigil, getSchoolStyle, parseSpellComponents } from './SpellSchoolSigil';
import { resolveSpellAtmosphere, resolveEntryAtmosphere } from './character-builder/builderAtmosphere';
import { PinToggleButton } from './PinToggleButton';
import { useEncounterBuilder, getCreatureDefaultHp } from '../utils/encounterUtils';
import { ARCHIVAL_PLATES } from '../utils/archivalPlates';
import { PageGuideDesktop, PageGuideMobile, type PageGuideQuickLink } from './PageGuideToc';

function stripDuplicateDivineProfile(body: string): string {
  return body
    .replace(/\r?\n##\s+Divine Profile\s*\r?\n[\s\S]*?(?=\r?\n##\s+|\r?\n---\s*(?:\r?\n|$)|$)/i, '')
    .trim();
}

interface EntryDetailProps {
  entry: ArchiveEntry;
  onNavigate: (entryId: string) => void;
  onBack?: () => void;
  sidebarCollapsed?: boolean;
}

function formatFeatureLevel(level?: string): string {
  if (!level) return '';
  const m = level.match(/\b(\d+)\b/);
  return m ? `Lv ${m[1]}` : level;
}

interface EntryDetailViewState {
  activeTab: 'content' | 'spells' | 'subclasses' | 'options' | 'backlinks';
  expandedSubclasses: string[];
  subclassSearch: string;
  patronSourceFilter: string;
  optionSort: 'level' | 'alpha';
  optionMaxLevel: string;
  optionPoolFilter: string;
  optionSearch: string;
}

const DEFAULT_ENTRY_DETAIL_STATE: EntryDetailViewState = {
  activeTab: 'content',
  expandedSubclasses: [],
  subclassSearch: '',
  patronSourceFilter: 'all',
  optionSort: 'level',
  optionMaxLevel: 'all',
  optionPoolFilter: 'all',
  optionSearch: ''
};

export const EntryDetail: React.FC<EntryDetailProps> = ({ entry, onNavigate, onBack, sidebarCollapsed = false }) => {
  const initialSaved = readViewState<EntryDetailViewState | null>(`entry_detail:${entry.id}`, null);
  const [activeTab, setActiveTab] = useState<'content' | 'spells' | 'subclasses' | 'options' | 'backlinks'>(
    initialSaved?.activeTab || DEFAULT_ENTRY_DETAIL_STATE.activeTab
  );
  const [expandedSubclasses, setExpandedSubclasses] = useState<Set<string>>(
    () => new Set(initialSaved?.expandedSubclasses || [])
  );
  const [subclassSearch, setSubclassSearch] = useState(initialSaved?.subclassSearch || '');
  const [patronSourceFilter, setPatronSourceFilter] = useState<string>(initialSaved?.patronSourceFilter || 'all');
  const [optionSort, setOptionSort] = useState<'level' | 'alpha'>(initialSaved?.optionSort || 'level');
  const [optionMaxLevel, setOptionMaxLevel] = useState<string>(initialSaved?.optionMaxLevel || 'all');
  const [optionPoolFilter, setOptionPoolFilter] = useState<string>(initialSaved?.optionPoolFilter || 'all');
  const [optionSearch, setOptionSearch] = useState<string>(initialSaved?.optionSearch || '');
  const [activeHeadingSlug, setActiveHeadingSlug] = useState<string>('');
  const [readProgressPct, setReadProgressPct] = useState<number>(0);
  const [mobileOutlineOpen, setMobileOutlineOpen] = useState<boolean>(false);
  const [backlinkSearch, setBacklinkSearch] = useState<string>('');
  const [backlinkCategory, setBacklinkCategory] = useState<string>('all');
  const [copiedAction, setCopiedAction] = useState<'link' | 'wiki' | null>(null);
  const [readerScale, setReaderScale] = useState<'compact' | 'standard' | 'large'>(() => {
    if (typeof window === 'undefined') return 'standard';
    try {
      const saved = window.localStorage.getItem('codex_reader_text_scale');
      return saved === 'compact' || saved === 'large' ? saved : 'standard';
    } catch {
      return 'standard';
    }
  });
  const progressBarRef = useRef<HTMLDivElement>(null);

  const cycleReaderScale = (next: 'compact' | 'standard' | 'large') => {
    setReaderScale(next);
    try {
      window.localStorage.setItem('codex_reader_text_scale', next);
    } catch {
      // Ignore storage errors
    }
  };

  const handleCopyPermalink = async () => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}${window.location.pathname}#${encodeURIComponent(entry.id).replace(/%2F/g, '/')}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedAction('link');
      window.setTimeout(() => setCopiedAction(prev => (prev === 'link' ? null : prev)), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleCopyWikilink = async () => {
    const token = `[[${entry.id}|${entry.title}]]`;
    try {
      await navigator.clipboard.writeText(token);
      setCopiedAction('wiki');
      window.setTimeout(() => setCopiedAction(prev => (prev === 'wiki' ? null : prev)), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const siblingFolios = useMemo(() => getSiblingFolios(entry), [entry]);
  const optionOrderScope = useMemo(() => getOptionOrderScope(entry), [entry]);
  const entryAtmosphere = useMemo(() => resolveEntryAtmosphere(entry), [entry]);

  const enrichedBacklinks = useMemo(() => {
    const rawIds = entry.incomingLinks || [];
    if (rawIds.length === 0) return [];
    return rawIds.map(linkId => {
      const linked = getEntryById(linkId);
      const title = linked?.title || linkId.split('/').pop()?.replace(/-/g, ' ') || linkId;
      const category = linked?.category || 'entry';
      const isStrahdLink = linkId.includes('strahd') || linked?.campaign_id === 'curse-of-strahd';
      const snippet = extractBacklinkSnippet(linked, entry);
      return { linkId, linked, title, category, isStrahdLink, snippet };
    });
  }, [entry]);

  const backlinkCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of enrichedBacklinks) {
      counts.set(item.category, (counts.get(item.category) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [enrichedBacklinks]);

  useEffect(() => {
    let rafId = 0;
    const update = () => {
      rafId = 0;
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      const ratio = scrollable > 160 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      const bar = progressBarRef.current;
      if (bar) {
        bar.style.transform = `scaleX(${ratio})`;
        bar.style.opacity = ratio > 0.01 ? '1' : '0';
      }
      const nextPct = scrollable <= 160 ? 100 : Math.round(ratio * 100);
      setReadProgressPct(prev => (prev === nextPct ? prev : nextPct));
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [entry.id, activeTab]);
  const encounter = useEncounterBuilder();
  const hydratedEntryIdRef = useRef<string>(entry.id);

  // Whenever entry changes, restore any saved tab/filter state for that entry and handle anchor jump
  useEffect(() => {
    const saved = readViewState<EntryDetailViewState | null>(`entry_detail:${entry.id}`, null);
    hydratedEntryIdRef.current = entry.id;
    setActiveTab(saved?.activeTab || DEFAULT_ENTRY_DETAIL_STATE.activeTab);
    setExpandedSubclasses(new Set(saved?.expandedSubclasses || []));
    setSubclassSearch(saved?.subclassSearch || '');
    setPatronSourceFilter(saved?.patronSourceFilter || 'all');
    setOptionSort(saved?.optionSort || 'level');
    setOptionMaxLevel(saved?.optionMaxLevel || 'all');
    setOptionPoolFilter(saved?.optionPoolFilter || 'all');
    setOptionSearch(saved?.optionSearch || '');
    setActiveHeadingSlug('');
    setReadProgressPct(0);
    setMobileOutlineOpen(false);

    // Check for anchor hash scroll (only match a secondary #anchor fragment)
    const hash = window.location.hash;
    const anchorMatch = hash.match(/^#[^#?]+#([^#?]+)/);
    if (anchorMatch) {
      let decodedAnchor = anchorMatch[1];
      try {
        decodedAnchor = decodeURIComponent(anchorMatch[1]);
      } catch {
        // ignore
      }
      const anchorId = decodedAnchor.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      setTimeout(() => {
        const el = document.getElementById(anchorId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 120);
    }
  }, [entry.id]);

  // Persist tab & filter context per entry so returning from child pages preserves the active tab
  useEffect(() => {
    if (hydratedEntryIdRef.current !== entry.id) return;
    writeViewState<EntryDetailViewState>(`entry_detail:${entry.id}`, {
      activeTab,
      expandedSubclasses: Array.from(expandedSubclasses),
      subclassSearch,
      patronSourceFilter,
      optionSort,
      optionMaxLevel,
      optionPoolFilter,
      optionSearch
    });
  }, [
    entry.id,
    activeTab,
    expandedSubclasses,
    subclassSearch,
    patronSourceFilter,
    optionSort,
    optionMaxLevel,
    optionPoolFilter,
    optionSearch
  ]);

  const toggleSubclassExpand = (id: string) => {
    setExpandedSubclasses(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const sourceBadge = getSourceBadgeInfo(entry.source_type, entry.source);
  const rarityBadge = entry.rarity ? getRarityColor(entry.rarity) : null;

  // Breadcrumbs & Navigation state
  const breadcrumbParts = useMemo(() => entry.path.split('/').filter(Boolean), [entry.path]);
  const isHome = entry.id === 'index' || entry.id === 'home' || entry.category === 'home';
  const isClass = entry.category === 'classes' || entry.entity_type === 'class';
  const isSubclass = entry.category === 'subclasses' || entry.entity_type === 'subclass';
  const isSpell = entry.category === 'spells' || entry.entity_type === 'spell';

  // Spell attributes
  const spellLevel = entry.level ?? (entry.frontmatter?.level !== undefined ? Number(entry.frontmatter.level) : 0);
  const spellSchool = entry.school || entry.frontmatter?.school || 'Universal';
  const castingTime = entry.casting_time || entry.frontmatter?.casting_time || '';
  const range = entry.range || entry.frontmatter?.range || '';
  const components = entry.components || entry.frontmatter?.components || '';
  const duration = entry.duration || entry.frontmatter?.duration || '';
  const concentration = entry.concentration ?? entry.frontmatter?.concentration ?? false;
  const ritual = entry.ritual ?? entry.frontmatter?.ritual ?? false;
  const spellClasses: string[] = entry.classes || (Array.isArray(entry.frontmatter?.classes) ? entry.frontmatter.classes : []);
  const subclassSpellLists: string[] = entry.subclass_spell_lists || (Array.isArray(entry.frontmatter?.subclasses) ? entry.frontmatter.subclasses : []);

  // Class & Subclass related compendiums
  const subclasses = useMemo(() => isClass ? getSubclassesForClass(entry.title || entry.id) : [], [isClass, entry.title, entry.id]);
  const subclassIndex = useMemo(() => isClass ? getSubclassIndexForClass(entry.title || entry.id) : undefined, [isClass, entry.title, entry.id]);
  const isWarlockClass = isClass && entry.title.toLowerCase() === 'warlock';
  const isWarlockPatron = isSubclass && (entry.parentClass || '').toLowerCase() === 'warlock';
  const isClericClass = isClass && entry.title.toLowerCase() === 'cleric';
  const isClericDomain = isSubclass && (entry.parentClass || '').toLowerCase() === 'cleric';
  const classTerm = useMemo(
    () => getSubclassTerminology(isClass ? entry.title : isSubclass ? entry.parentClass : undefined),
    [isClass, isSubclass, entry.title, entry.parentClass]
  );
  const classOptions = useMemo(() => isClass ? getClassOptionsForClass(entry.title || entry.id) : [], [isClass, entry.title, entry.id]);
  const classSpells = useMemo(() => (isClass || isSubclass) ? getSpellsForClass(entry.title || entry.id) : [], [isClass, isSubclass, entry.title, entry.id]);

  const effectiveTab = useMemo(() => {
    const validTabs: string[] = ['content'];
    if (classSpells.length > 0) validTabs.push('spells');
    if (subclasses.length > 0) validTabs.push('subclasses');
    if (classOptions.length > 0) validTabs.push('options');
    if (entry.incomingLinks && entry.incomingLinks.length > 0) validTabs.push('backlinks');
    return validTabs.includes(activeTab) ? activeTab : 'content';
  }, [activeTab, classSpells.length, subclasses.length, classOptions.length, entry.incomingLinks]);

  // Campaign ambiance detection
  const isStrahd = entry.campaign_id === 'curse-of-strahd' || entry.path.includes('curse-of-strahd') || entry.id.includes('curse-of-strahd');
  const isStrahdIndex = isStrahd && (entry.id.endsWith('/index') || entry.id === 'campaigns/curse-of-strahd');

  const isMonster = hasCreatureStatblock(entry);
  const isCompanion = isCompanionEntry(entry);
  const stagedEncounterCount = isMonster && !isCompanion
    ? (encounter.items.find(i => i.id === entry.id)?.count || 0)
    : 0;
  const totalEncounterMonsters = encounter.items.reduce((sum, item) => sum + item.count, 0);
  const isMonsterIndex = entry.id === 'monsters/index' || entry.id === 'monsters' || (entry.category === 'monsters' && entry.id.endsWith('/index'));
  const isRace = entry.category === 'races' && !entry.id.endsWith('/index');
  const isBackground = entry.category === 'backgrounds' && !entry.id.endsWith('/index');
  const isFeat = (entry.category === 'feats' || entry.id.startsWith('character-options/feats/')) && !entry.id.endsWith('/index');
  const isFightingStyle = entry.category === 'fighting-styles' && !entry.id.endsWith('/index');
  const isClassOption = entry.category === 'class-options' && !entry.id.endsWith('/index');
  const isItem = entry.category === 'items' && !entry.id.endsWith('/index');
  const showFlavorBanner = ['classes', 'subclasses', 'races', 'backgrounds', 'campaigns', 'pantheons'].includes(entry.category);
  const isDeity = (entry.category === 'pantheons' || entry.entity_type === 'deity') && !entry.id.endsWith('/index');
  const isPantheonIndex = (entry.category === 'pantheons' || entry.entity_type === 'pantheon_overview') && entry.id.endsWith('/index');

  const markdownContentForBody = useMemo(
    () => (isDeity ? stripDuplicateDivineProfile(entry.body) : entry.body),
    [isDeity, entry.body]
  );

  const documentHeadings = useMemo(
    () =>
      isHome || isMonster || effectiveTab !== 'content'
        ? []
        : extractMarkdownHeadings(markdownContentForBody, !isHome),
    [isHome, isMonster, effectiveTab, markdownContentForBody]
  );
  const hasOutline = documentHeadings.length >= 2;

  const readingMinutes = useMemo(() => {
    if (!markdownContentForBody) return 1;
    const plain = markdownContentForBody
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
      .replace(/[#*_`>|[\]()-]/g, ' ');
    const words = plain.trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 220));
  }, [markdownContentForBody]);

  const pageGuideQuickLinks = useMemo<PageGuideQuickLink[]>(() => {
    if (!(isClass || (isSubclass && classSpells.length > 0))) return [];
    const links: PageGuideQuickLink[] = [];
    const switchTab = (tab: 'spells' | 'subclasses' | 'options' | 'backlinks') => {
      setActiveTab(tab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    if (subclasses.length > 0) {
      links.push({
        id: 'subclasses',
        label: classTerm.plural,
        count: subclasses.length,
        onClick: () => switchTab('subclasses')
      });
    }
    if (classSpells.length > 0) {
      links.push({
        id: 'spells',
        label: 'Spells',
        count: classSpells.length,
        onClick: () => switchTab('spells')
      });
    }
    if (classOptions.length > 0) {
      links.push({
        id: 'options',
        label: isWarlockClass
          ? 'Pact Options'
          : isClericClass
            ? 'Sacred Callings'
            : 'Options & Exploits',
        count: classOptions.length,
        onClick: () => switchTab('options')
      });
    }
    if (entry.incomingLinks && entry.incomingLinks.length > 0) {
      links.push({
        id: 'backlinks',
        label: 'Backlinks',
        count: entry.incomingLinks.length,
        onClick: () => switchTab('backlinks')
      });
    }
    return links;
  }, [
    isClass,
    isSubclass,
    isWarlockClass,
    isClericClass,
    subclasses.length,
    classSpells.length,
    classOptions.length,
    classTerm.plural,
    entry.incomingLinks
  ]);

  useEffect(() => {
    if (!hasOutline) {
      setActiveHeadingSlug('');
      return;
    }

    let rafId = 0;
    const syncActiveHeading = () => {
      rafId = 0;
      const elements = documentHeadings
        .map(h => document.getElementById(h.slug))
        .filter((el): el is HTMLElement => Boolean(el));
      if (elements.length === 0) {
        setActiveHeadingSlug(documentHeadings[0]?.slug || '');
        return;
      }

      const doc = document.documentElement;
      const atBottom =
        doc.scrollHeight - (window.scrollY + window.innerHeight) <= 48 &&
        window.scrollY > 40;
      if (atBottom) {
        const lastId = elements[elements.length - 1].id;
        setActiveHeadingSlug(prev => (prev === lastId ? prev : lastId));
        return;
      }

      const threshold = 132;
      let currentId = elements[0].id;
      for (const el of elements) {
        if (el.getBoundingClientRect().top <= threshold) {
          currentId = el.id;
        } else {
          break;
        }
      }
      setActiveHeadingSlug(prev => (prev === currentId ? prev : currentId));
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncActiveHeading);
    };

    syncActiveHeading();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [hasOutline, documentHeadings]);

  const jumpToSection = (slug: string) => {
    setActiveHeadingSlug(slug);
    setMobileOutlineOpen(false);
    const el = document.getElementById(slug);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    try {
      window.history.replaceState(null, '', `#${entry.id}#${slug}`);
    } catch {
      // ignore
    }
  };

  // If this is the Bestiary index, render the dedicated Bestiary Catalogue
  if (isMonsterIndex) {
    return (
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Breadcrumb */}
        <div className="flex items-center justify-between p-3.5 rounded-sm border border-stone-800 bg-stone-900/80 text-stone-400 text-xs font-serif">
          <div className="flex items-center gap-2">
            {onBack && (
              <button
                onClick={onBack}
                className="text-amber-400 hover:text-amber-200 flex items-center gap-1 font-semibold mr-1 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
            <button
              onClick={() => onNavigate('index')}
              className="hover:text-stone-200 uppercase tracking-wider font-semibold transition-colors"
            >
              Archive
            </button>
            <span className="text-stone-400 font-sans" aria-hidden="true">❖</span>
            <span className="text-amber-300 font-bold capitalize">Bestiary Codex</span>
          </div>

          <div className="flex items-center gap-2">
            <WaxSeal label="5e" className="w-5 h-5 text-[9px]" />
            <span className="font-sans tracking-wider text-[10px] uppercase font-bold text-amber-300 px-2 py-0.5 rounded border border-amber-900/60 bg-amber-950/40">
              Monster Manual
            </span>
          </div>
        </div>

        <BestiaryCatalogue onSelectMonster={onNavigate} sidebarCollapsed={sidebarCollapsed} />
      </div>
    );
  }

  const realmIndexPlate =
    entry.id === 'campaigns/curse-of-strahd/index'
      ? ARCHIVAL_PLATES.barovia
      : entry.id === 'campaigns/ra-golvek/index'
        ? ARCHIVAL_PLATES.raGolvek
        : entry.id === 'campaigns/vyrun/index'
          ? ARCHIVAL_PLATES.vyrun
          : null;

  return (
    <div className={`${hasOutline ? 'max-w-[80rem] mx-auto xl:flex xl:items-start xl:gap-10' : 'max-w-5xl mx-auto'} folio-enter`}>
      {/* Compositor-only reading depth hairline */}
      <div
        ref={progressBarRef}
        aria-hidden="true"
        className={`fixed top-0 left-0 ${sidebarCollapsed ? 'md:left-0' : 'md:left-72'} right-0 h-[2px] origin-left scale-x-0 opacity-0 z-30 pointer-events-none transition-[left,opacity] duration-200 print:hidden ${
          isStrahd ? 'bg-rose-400/80' : 'bg-amber-400/75'
        }`}
      />

      <div className="flex-1 min-w-0 max-w-5xl mx-auto space-y-5">
      {/* Quiet Unboxed Editorial Running-Head Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className={`flex flex-wrap items-center justify-between gap-3 pb-3 border-b transition-colors ${
          isStrahd
            ? 'border-rose-950/80 text-stone-400'
            : 'border-stone-800/80 text-stone-400'
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-sans overflow-x-auto py-0.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className={`flex items-center gap-1 font-sans transition-colors mr-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                isStrahd ? 'text-rose-300 hover:text-rose-100' : 'text-amber-300/90 hover:text-amber-100'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('index')}
            className="text-stone-400 hover:text-stone-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Archive
          </button>

          {breadcrumbParts.map((part, idx) => {
            const isLast = idx === breadcrumbParts.length - 1;
            const prefixPath = breadcrumbParts.slice(0, idx + 1).join('/');
            const resolvedNavTarget = !isLast
              ? (getEntryById(prefixPath)?.id ||
                (idx === 0 && ['campaigns', 'spells', 'items', 'monsters', 'pantheons'].includes(part.toLowerCase())
                  ? part.toLowerCase()
                  : null))
              : null;

            return (
              <React.Fragment key={idx}>
                <span className="text-stone-600 select-none" aria-hidden="true">/</span>
                {resolvedNavTarget ? (
                  <button
                    type="button"
                    onClick={() => onNavigate(resolvedNavTarget)}
                    className={`capitalize hover:underline underline-offset-4 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      isStrahd ? 'text-stone-300 hover:text-rose-200' : 'text-stone-300 hover:text-amber-200'
                    }`}
                  >
                    {part.replace(/-/g, ' ')}
                  </button>
                ) : (
                  <span
                    className={`capitalize whitespace-nowrap shrink-0 ${
                      isLast
                        ? (isStrahd ? 'text-rose-200 font-medium' : 'text-stone-100 font-medium')
                        : 'text-stone-400'
                    }`}
                  >
                    {part.replace(/-/g, ' ')}
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Clean Unboxed Source Attribution & Reader Utility Strip */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-sans shrink-0 print:hidden">
          {isStrahd ? (
            <span className="text-rose-300/90 font-serif italic">Ravenloft Saga</span>
          ) : (
            <span className="text-stone-400">{sourceBadge.label}</span>
          )}

          {entry.content_status === 'incomplete' && (
            <>
              <span aria-hidden="true" className="text-stone-600">·</span>
              <span className="text-amber-300 flex items-center gap-1 font-medium">
                <AlertTriangle className="w-3 h-3" />
                <span>Incomplete</span>
              </span>
            </>
          )}

          <span aria-hidden="true" className="hidden sm:inline text-stone-700">|</span>

          {/* Reader Typography Scale */}
          <div
            className="hidden sm:inline-flex items-center border border-stone-800/90 rounded-xs bg-[#0d0b09] overflow-hidden"
            role="group"
            aria-label="Reading text size"
          >
            {([
              { id: 'compact', label: 'A−', title: 'Compact reading type' },
              { id: 'standard', label: 'A', title: 'Standard reading type' },
              { id: 'large', label: 'A+', title: 'Comfortable reading type' },
            ] as const).map((opt, idx) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => cycleReaderScale(opt.id)}
                title={opt.title}
                aria-pressed={readerScale === opt.id}
                className={`px-1.5 py-0.5 text-[10px] font-mono transition-colors cursor-pointer ${
                  idx > 0 ? 'border-l border-stone-800/90' : ''
                } ${
                  readerScale === opt.id
                    ? 'bg-[#1a1510] text-amber-200 font-semibold'
                    : 'text-stone-500 hover:text-stone-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopyPermalink}
            title="Copy direct link to this folio"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs border border-stone-800/90 bg-[#0d0b09] hover:border-amber-500/45 text-[10px] text-stone-400 hover:text-amber-200 transition-colors cursor-pointer"
          >
            {copiedAction === 'link' ? (
              <>
                <Check className="w-3 h-3 text-amber-300" />
                <span className="text-amber-200">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span className="hidden md:inline">Link</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyWikilink}
            title={`Copy Obsidian wikilink [[${entry.id}|${entry.title}]]`}
            className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs border border-stone-800/90 bg-[#0d0b09] hover:border-amber-500/45 text-[10px] text-stone-400 hover:text-amber-200 transition-colors cursor-pointer"
          >
            {copiedAction === 'wiki' ? (
              <>
                <Check className="w-3 h-3 text-amber-300" />
                <span className="text-amber-200">Wiki</span>
              </>
            ) : (
              <>
                <Braces className="w-3 h-3" />
                <span className="hidden lg:inline">Wiki</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            title="Print this folio"
            aria-label="Print this folio"
            className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs border border-stone-800/90 bg-[#0d0b09] hover:border-amber-500/45 text-[10px] text-stone-400 hover:text-amber-200 transition-colors cursor-pointer"
          >
            <Printer className="w-3 h-3" />
          </button>
        </div>
      </nav>

      {/* Main Entry Folio Reading Sheet */}
      <div className={`relative folio-sheet rounded-md overflow-hidden p-6 md:p-10 space-y-6 transition-colors ${
        isStrahd
          ? 'border border-rose-950/90'
          : 'border border-stone-800/85'
      }`}>
        {/* Campaign Realm Index Frontispiece Plate */}
        {realmIndexPlate ? (
          <figure className="-mx-6 -mt-6 md:-mx-10 md:-mt-10 mb-6 relative h-52 sm:h-64 overflow-hidden bg-stone-950 border-b border-stone-800/80 print:hidden">
            <img
              src={realmIndexPlate.src}
              alt={realmIndexPlate.alt}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center opacity-90"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#12100e] via-[#12100e]/25 to-black/30"
            />
            <figcaption className="absolute bottom-3 right-5 font-serif italic text-xs text-stone-300/90">
              {realmIndexPlate.caption}
            </figcaption>
          </figure>
        ) : !isDeity && !isSpell && !isItem && !isMonster && !isHome && (
          <figure
            className={`-mx-6 -mt-6 md:-mx-10 md:-mt-10 mb-5 relative h-28 sm:h-36 overflow-hidden border-b border-stone-800/80 print:hidden ${entryAtmosphere.fallbackBgClass}`}
          >
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 ${entryAtmosphere.flipped ? '-scale-x-100' : ''}`}
            >
              <img
                key={entryAtmosphere.plate.src}
                src={entryAtmosphere.plate.src}
                alt=""
                referrerPolicy="no-referrer"
                onError={e => e.currentTarget.classList.add('hidden')}
                className={`w-full h-full object-cover ${entryAtmosphere.heroPos} opacity-[0.62]`}
              />
            </div>
            <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${entryAtmosphere.washClass}`} />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0e0c0a]/85 via-[#0e0c0a]/30 to-[#0e0c0a]/75"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100e] via-[#12100e]/20 to-[#090807]/45"
            />
            <figcaption className="absolute bottom-2.5 inset-x-6 md:inset-x-10 flex items-baseline justify-between gap-4 text-[11px]">
              <span className={`font-mono uppercase tracking-[0.16em] text-[10px] ${entryAtmosphere.accentTextClass}`}>
                {entryAtmosphere.disciplineLabel}
              </span>
              <span className="font-serif italic text-stone-300/80 truncate hidden sm:inline">
                {entryAtmosphere.plate.caption}
              </span>
            </figcaption>
          </figure>
        )}

        {/* Strahd Gothic Epigraph Strip */}
        {isStrahd && (
          <div className="px-4 py-3 rounded-sm border border-rose-950/90 bg-[#150e0f] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <RavenloftCrest className="w-6 h-6 text-rose-400/85 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2 text-xs">
                  <span className="font-fantasy font-medium tracking-wide text-rose-200">
                    Domain of Dread · Barovia
                  </span>
                  <span className="font-serif text-rose-300/80 italic">Land of the Vampire Lord</span>
                </div>
                <p className="text-xs text-stone-300 font-serif italic leading-relaxed">
                  &ldquo;The mists hem in the valley. The dead walk unquiet, and Count Strahd watches from his perch upon the pillarstone of Ravenloft.&rdquo;
                </p>
              </div>
            </div>

            {!entry.id.endsWith('alterations-to-magic') && (
              <button
                type="button"
                onClick={() => onNavigate('campaigns/curse-of-strahd/rules/alterations-to-magic')}
                className="px-3 py-1.5 rounded-sm bg-rose-950/70 hover:bg-rose-900/75 border border-rose-900/80 text-xs font-sans text-rose-200 transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <GothicBat className="w-3.5 h-3.5 text-rose-300" />
                <span>Alterations to Magic →</span>
              </button>
            )}
          </div>
        )}

        {/* Strahd Index Portal Cards */}
        {isStrahdIndex && (
          <div className="my-5 space-y-3.5">
            <div className="text-xs font-sans font-bold uppercase tracking-wider text-rose-400 flex items-center gap-2">
              <GothicRaven className="w-4 h-4 text-rose-400" />
              <span>Barovian Sagas & Gothic Records</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <button
                onClick={() => onNavigate('campaigns/curse-of-strahd/rules/alterations-to-magic')}
                className="p-3.5 rounded-sm border border-rose-900/60 bg-rose-950/30 hover:bg-rose-950/60 hover:border-rose-700 transition-colors text-left space-y-1.5 group cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <GothicChalice className="w-5 h-5 text-rose-400" />
                  <span className="text-[10px] font-sans uppercase tracking-wider text-rose-400 font-bold">Rules</span>
                </div>
                <h4 className="font-fantasy font-bold text-sm text-rose-100 group-hover:text-rose-200">
                  Alterations to Magic
                </h4>
                <p className="text-[11px] text-stone-400 leading-snug">
                  Cosmetic horrors, planar entrapment, and corrupted divine magic.
                </p>
              </button>

              <button
                onClick={() => onNavigate('campaigns/curse-of-strahd/rules/index')}
                className="p-3.5 rounded-sm border border-rose-900/60 bg-rose-950/30 hover:bg-rose-950/60 hover:border-rose-700 transition-colors text-left space-y-1.5 group cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <SpellTome className="w-5 h-5 text-rose-400" />
                  <span className="text-[10px] font-sans uppercase tracking-wider text-rose-400 font-bold">Codex</span>
                </div>
                <h4 className="font-fantasy font-bold text-sm text-rose-100 group-hover:text-rose-200">
                  Barovian Calendar & Lore
                </h4>
                <p className="text-[11px] text-stone-400 leading-snug">
                  Day cycle, the Mists, the Dark Powers, and geography.
                </p>
              </button>

              <button
                onClick={() => onNavigate('builder?campaign=curse-of-strahd')}
                className="p-3.5 rounded-sm border border-rose-900/60 bg-rose-950/30 hover:bg-rose-950/60 hover:border-rose-700 transition-colors text-left space-y-1.5 group cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <CrossedSwords className="w-5 h-5 text-rose-400" />
                  <span className="text-[10px] font-sans uppercase tracking-wider text-rose-400 font-bold">Builder</span>
                </div>
                <h4 className="font-fantasy font-bold text-sm text-rose-100 group-hover:text-rose-200">
                  Create Barovian Hero
                </h4>
                <p className="text-[11px] text-stone-400 leading-snug">
                  Haunted One background, grim subclasses, and gothic lineage.
                </p>
              </button>

              <button
                onClick={() => onNavigate('spells')}
                className="p-3.5 rounded-sm border border-rose-900/60 bg-rose-950/30 hover:bg-rose-950/60 hover:border-rose-700 transition-colors text-left space-y-1.5 group cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <GothicBat className="w-5 h-5 text-rose-400" />
                  <span className="text-[10px] font-sans uppercase tracking-wider text-rose-400 font-bold">Spells</span>
                </div>
                <h4 className="font-fantasy font-bold text-sm text-rose-100 group-hover:text-rose-200">
                  Spells in the Shadows
                </h4>
                <p className="text-[11px] text-stone-400 leading-snug">
                  Necromancy, radiant wards, and abjurations to survive the night.
                </p>
              </button>
            </div>
          </div>
        )}

        {/* Entry Title & Metadata Header */}
        <div className={`border-b pb-5 ${isStrahd ? 'border-rose-900/60' : 'border-stone-800'}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className={`text-xs font-sans tracking-[0.1em] block mb-1.5 capitalize ${
                isStrahd ? 'text-rose-300/90' : isCompanion ? 'text-violet-300/90' : 'text-amber-300/80'
              }`}>
                {isStrahd
                  ? 'Curse of Strahd · Gothic Campaign Chronicle'
                  : isCompanion
                    ? `Familiars & Companions · ${entry.creature_role || 'Familiar'}`
                    : isSubclass && entry.parentClass
                      ? `${entry.parentClass} · ${classTerm.singular}`
                      : isHome
                        ? 'Fifth Edition Reference'
                        : (entry.category.replace('-', ' ') + (entry.subcategory ? ` · ${entry.subcategory.replace('-', ' ')}` : ''))}
              </span>
              <h1 className={`font-fantasy text-3xl md:text-[2.75rem] leading-[1.1] font-medium tracking-tight text-balance ${
                isStrahd ? 'text-rose-100' : 'text-stone-100'
              }`}>
                {entry.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {/* Subclass parent link */}
              {entry.parentClass && (
                <button
                  onClick={() => onNavigate(`character-options/classes/${entry.parentClass}`)}
                  className="px-3 py-1.5 rounded-xs bg-stone-950 border border-stone-800 text-xs font-sans tracking-wider uppercase text-amber-400 hover:text-amber-200 hover:border-amber-500/40 flex items-center gap-1.5 transition-colors font-medium cursor-pointer"
                >
                  <span>Class: {entry.parentClass}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Synergistic Connector: Quick Character Build Buttons */}
              {isClass && (
                <button
                  onClick={() => onNavigate(`builder?class=${encodeURIComponent(entry.id)}`)}
                  className="px-3.5 py-1.5 rounded-sm bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 text-xs font-sans font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <CrossedSwords className="w-3.5 h-3.5 text-amber-400" />
                  <span>Build a {entry.title}</span>
                </button>
              )}

              {isSubclass && (
                <button
                  onClick={() => onNavigate(`builder?subclass=${encodeURIComponent(entry.id)}`)}
                  className="px-3.5 py-1.5 rounded-sm bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 text-xs font-sans font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <CrossedSwords className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isWarlockPatron ? 'Adopt Patron in Builder' : isClericDomain ? 'Adopt Domain in Builder' : `Adopt ${classTerm.singular} in Builder`}</span>
                </button>
              )}

              {isRace && (
                <button
                  onClick={() => onNavigate(`builder?race=${encodeURIComponent(entry.id)}`)}
                  className="px-3.5 py-1.5 rounded-sm bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 text-xs font-sans font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <User className="w-3.5 h-3.5 text-amber-400" />
                  <span>Create {entry.title} Hero</span>
                </button>
              )}

              {isBackground && (
                <button
                  onClick={() => onNavigate(`builder?background=${encodeURIComponent(entry.id)}`)}
                  className="px-3.5 py-1.5 rounded-sm bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 text-xs font-sans font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                  <span>Use in Character Builder</span>
                </button>
              )}

              {isFeat && (
                <button
                  onClick={() => onNavigate(`builder?feat=${encodeURIComponent(entry.id)}`)}
                  className="px-3.5 py-1.5 rounded-sm bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 text-xs font-sans font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArcaneSigil className="w-3.5 h-3.5 text-amber-400" />
                  <span>Select Feat in Builder</span>
                </button>
              )}

              {isFightingStyle && (
                <button
                  onClick={() => onNavigate(`builder?fightingStyle=${encodeURIComponent(entry.id)}`)}
                  className="px-3.5 py-1.5 rounded-sm bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 text-xs font-sans font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sword className="w-3.5 h-3.5 text-amber-400" />
                  <span>Select Fighting Style</span>
                </button>
              )}

              {isClassOption && !isCompanion && (
                <button
                  onClick={() => onNavigate(`builder?classOption=${encodeURIComponent(entry.id)}`)}
                  className="px-3.5 py-1.5 rounded-sm bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 text-xs font-sans font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArcaneSigil className="w-3.5 h-3.5 text-amber-400" />
                  <span>Add Option in Builder</span>
                </button>
              )}

              {isItem && (
                <button
                  onClick={() => onNavigate(`builder?item=${encodeURIComponent(entry.id)}`)}
                  className="px-3.5 py-1.5 rounded-sm bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 text-xs font-sans font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Shield className="w-3.5 h-3.5 text-amber-400" />
                  <span>Equip in Builder</span>
                </button>
              )}

              {isSpell && !entry.id.endsWith('/index') && (
                <button
                  onClick={() => onNavigate(`builder?spell=${encodeURIComponent(entry.id)}`)}
                  className="px-3.5 py-1.5 rounded-sm bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 text-xs font-sans font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                >
                  <SpellTome className="w-3.5 h-3.5 text-amber-400" />
                  <span>Add Spell in Builder</span>
                </button>
              )}

              {isDeity && !entry.worship_forbidden && (
                <button
                  onClick={() =>
                    onNavigate(
                      `builder?campaign=${encodeURIComponent(entry.campaign_id || '')}&deity=${encodeURIComponent(entry.id)}`
                    )
                  }
                  className="px-3.5 py-1.5 rounded-sm bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 text-xs font-sans font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                >
                  <PantheonCrest className="w-3.5 h-3.5 text-amber-400" />
                  <span>Adopt Patron Deity in Builder</span>
                </button>
              )}

              {/* Synergistic Connector: Encounter Workbench, Knowledge Graph Focus & Session Prep Pin */}
              {!isHome && (
                <>
                  {isMonster && !isCompanion && (
                    <>
                      {stagedEncounterCount > 0 ? (
                        <div className="inline-flex items-center gap-1 rounded-xs bg-amber-950/40 border border-amber-700/60 px-2 py-1 text-xs font-sans">
                          <button
                            type="button"
                            onClick={() => encounter.setMonsterCount(entry.id, stagedEncounterCount - 1, getCreatureDefaultHp(entry))}
                            aria-label={`Remove one ${entry.title} from encounter`}
                            className="p-0.5 rounded hover:bg-stone-800 text-amber-200 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-mono tabular-nums font-bold text-amber-300 px-1 whitespace-nowrap">
                            {stagedEncounterCount} in Encounter
                          </span>
                          <button
                            type="button"
                            onClick={() => encounter.addMonster(entry.id, getCreatureDefaultHp(entry))}
                            aria-label={`Add one more ${entry.title} to encounter`}
                            className="p-0.5 rounded hover:bg-stone-800 text-amber-200 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => encounter.addMonster(entry.id, getCreatureDefaultHp(entry))}
                          className="px-3 py-1.5 rounded-xs bg-stone-950 hover:bg-amber-500/20 border border-stone-800 hover:border-amber-500/60 text-xs font-sans font-semibold text-amber-300 hover:text-amber-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add to Encounter</span>
                        </button>
                      )}
                      {totalEncounterMonsters > 0 && (
                        <button
                          type="button"
                          onClick={() => onNavigate('monsters?workbench=1')}
                          className="px-3 py-1.5 rounded-xs bg-stone-950 hover:bg-stone-800 border border-amber-900/50 hover:border-amber-500/60 text-xs font-sans font-medium text-amber-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Users className="w-3.5 h-3.5 text-amber-400" />
                          <span>Workbench ({totalEncounterMonsters})</span>
                        </button>
                      )}
                    </>
                  )}
                  <PinToggleButton entryId={entry.id} entryTitle={entry.title} />
                  <button
                    type="button"
                    onClick={() => onNavigate(`graph?focus=${encodeURIComponent(entry.id)}`)}
                    className="px-3 py-1.5 rounded-xs bg-[#14110e] hover:bg-stone-800/80 border border-stone-800 hover:border-cyan-500/50 text-xs font-sans text-stone-300 hover:text-cyan-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    title="Explore relationships in the Knowledge Graph"
                  >
                    <Network className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Graph Node</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Home Hub Quick-Access Portals */}
          {isHome && (
            <div className="mt-5 space-y-3.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <LanternIcon className="w-3.5 h-3.5 text-amber-400" />
                <span>Quick-Access Compendium Portals</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <button
                  onClick={() => onNavigate('builder')}
                  className="p-3.5 rounded-sm border border-amber-500/30 bg-amber-950/20 hover:bg-amber-950/40 hover:border-amber-500/60 transition-all text-left group flex items-start gap-3 cursor-pointer"
                >
                  <div className="p-2 rounded-xs bg-amber-500/20 text-amber-400 shrink-0">
                    <QuillScroll className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-stone-100 group-hover:text-amber-300 text-sm transition-colors">
                      Character Builder
                    </h4>
                    <p className="text-[11px] text-stone-400 mt-0.5 leading-snug">
                      Step-by-step visual character creation & sheet export.
                    </p>
                  </div>
                </button>

                <button
                  onClick={() => onNavigate('spells')}
                  className="p-3.5 rounded-sm border border-violet-500/30 bg-violet-950/20 hover:bg-violet-950/40 hover:border-violet-500/60 transition-colors text-left group flex items-start gap-3 cursor-pointer"
                >
                  <div className="p-2 rounded-xs bg-violet-500/20 text-violet-400 shrink-0">
                    <Wand2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-stone-100 group-hover:text-violet-300 text-sm transition-colors">
                      Spell Catalogue
                    </h4>
                    <p className="text-[11px] text-stone-400 mt-0.5 leading-snug">
                      Search <span className="font-mono tabular-nums text-stone-300">{archiveDb.stats.spells.toLocaleString()}</span> spells by level, school, and class.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('items')}
                  className="p-3.5 rounded-sm border border-amber-500/30 bg-amber-950/15 hover:bg-amber-950/35 hover:border-amber-500/60 transition-colors text-left group flex items-start gap-3 cursor-pointer"
                >
                  <div className="p-2 rounded-xs bg-amber-500/15 text-amber-300 shrink-0">
                    <Package className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-medium text-stone-100 group-hover:text-amber-200 text-sm transition-colors">
                      Armory &amp; Relics
                    </h4>
                    <p className="text-[11px] text-stone-400 mt-0.5 leading-snug">
                      Browse weapons, armor, potions, and wondrous artifacts.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('campaigns')}
                  className="p-3.5 rounded-sm border border-rose-500/30 bg-rose-950/20 hover:bg-rose-950/40 hover:border-rose-500/60 transition-colors text-left group flex items-start gap-3 cursor-pointer"
                >
                  <div className="p-2 rounded-xs bg-rose-500/15 text-rose-300 shrink-0">
                    <Compass className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-medium text-stone-100 group-hover:text-rose-200 text-sm transition-colors">
                      Campaign Worlds
                    </h4>
                    <p className="text-[11px] text-stone-400 mt-0.5 leading-snug">
                      Barovia, Ra Gol&apos;vek, Vyrun: lore, sessions, and NPCs.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('graph')}
                  className="p-3.5 rounded-sm border border-cyan-500/30 bg-cyan-950/20 hover:bg-cyan-950/40 hover:border-cyan-500/60 transition-colors text-left group flex items-start gap-3 cursor-pointer"
                >
                  <div className="p-2 rounded-xs bg-cyan-500/15 text-cyan-300 shrink-0">
                    <Network className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-medium text-stone-100 group-hover:text-cyan-200 text-sm transition-colors">
                      Knowledge Graph
                    </h4>
                    <p className="text-[11px] text-stone-400 mt-0.5 leading-snug">
                      Interactive network simulation connecting <span className="font-mono tabular-nums text-stone-300">{archiveDb.stats.totalEntries.toLocaleString()}</span> entries.
                    </p>
                  </div>
                </button>

                <button
                  onClick={() => onNavigate('character-options/classes/index')}
                  className="p-3.5 rounded-sm border border-amber-500/30 bg-stone-950/60 hover:bg-stone-900 hover:border-amber-500/60 transition-colors text-left group flex items-start gap-3 cursor-pointer"
                >
                  <div className="p-2 rounded-xs bg-amber-500/10 text-amber-300 shrink-0">
                    <Sword className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-stone-100 group-hover:text-amber-300 text-sm transition-colors">
                      Classes & Archetypes
                    </h4>
                    <p className="text-[11px] text-stone-400 mt-0.5 leading-snug">
                      Core and homebrew classes with all mechanics & features.
                    </p>
                  </div>
                </button>

                <button
                  onClick={() => onNavigate('pantheons')}
                  className="p-3.5 rounded-sm border border-amber-500/30 bg-amber-950/15 hover:bg-amber-950/35 hover:border-amber-500/60 transition-colors text-left group flex items-start gap-3 cursor-pointer"
                >
                  <div className="p-2 rounded-xs bg-amber-500/20 text-amber-300 shrink-0">
                    <PantheonCrest className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-stone-100 group-hover:text-amber-300 text-sm transition-colors">
                      Pantheons & Deities
                    </h4>
                    <p className="text-[11px] text-stone-400 mt-0.5 leading-snug">
                      Setting-specific gods, divine domains, and sacred oaths.
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Class Option Planning Metadata Strip */}
          {isClassOption && (
            <div className="mt-3.5 px-3.5 py-2.5 rounded-sm bg-[#0d0b09] border border-stone-800 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-stone-300">
              {entry.subcategory && (
                <button
                  onClick={() => onNavigate(`character-options/class-options/${entry.subcategory}/index`)}
                  className="text-amber-300 hover:text-amber-200 font-medium capitalize transition-colors cursor-pointer"
                >
                  {entry.subcategory.replace(/-/g, ' ')}
                </button>
              )}
              {optionOrderScope && (
                <>
                  <span className="text-stone-600" aria-hidden="true">·</span>
                  {(() => {
                    const orderEntry = entry.parentClass
                      ? getEntryById(`character-options/subclasses/${entry.parentClass}/${optionOrderScope}`)
                      : undefined;
                    return orderEntry ? (
                      <button
                        type="button"
                        onClick={() => onNavigate(orderEntry.id)}
                        className="text-cyan-300 hover:text-cyan-200 underline decoration-cyan-400/35 underline-offset-3 transition-colors cursor-pointer"
                      >
                        {optionOrderScope} Exclusive
                      </button>
                    ) : (
                      <span className="text-cyan-300">{optionOrderScope} Exclusive</span>
                    );
                  })()}
                </>
              )}
              {typeof entry.min_level === 'number' && (
                <>
                  {(entry.subcategory || optionOrderScope) && <span className="text-stone-600" aria-hidden="true">·</span>}
                  <span className="font-mono tabular-nums font-medium text-amber-300">
                    Minimum Level {entry.min_level}
                  </span>
                </>
              )}
              {entry.degree && (
                <>
                  <span className="text-stone-600" aria-hidden="true">·</span>
                  <span className="text-stone-200 font-medium">{entry.degree}</span>
                </>
              )}
              <span className="text-stone-600" aria-hidden="true">·</span>
              <span className="text-stone-400">
                Prerequisite: <span className="text-stone-200">{entry.prerequisite || 'None'}</span>
              </span>
            </div>
          )}

          {/* Summary / Explicit Frontmatter Flavor Quote (never duplicate or flatten Markdown body prose) */}
          {isMonster ? (
            entry.summary ? (
              <div className="mt-3.5 p-4 rounded-sm bg-stone-950/70 border border-stone-800 text-stone-300 text-sm md:text-base italic leading-relaxed shadow-sm font-serif">
                <InlineContent text={cleanFlavorText(entry.summary)} onNavigate={onNavigate} />
              </div>
            ) : null
          ) : entry.frontmatter?.flavor ? (
            <div className="mt-3.5 p-4 rounded-sm bg-stone-950/75 border border-amber-800/35 text-stone-200 text-sm md:text-base font-serif italic leading-relaxed shadow-sm">
              <InlineContent text={cleanFlavorText(String(entry.frontmatter.flavor))} onNavigate={onNavigate} />
            </div>
          ) : showFlavorBanner && entry.summary && !['classes', 'subclasses', 'races', 'backgrounds'].includes(entry.category) ? (
            <p className="text-stone-400 text-sm mt-2.5 leading-relaxed">
              {entry.summary}
            </p>
          ) : null}

          {/* Subclass quick feature progression banner */}
          {isSubclass && entry.features && entry.features.length > 0 && (
            <div className="mt-3.5 p-3.5 rounded-sm bg-stone-950/90 border border-amber-500/20 space-y-2.5">
              <div className="text-[11px] uppercase font-semibold tracking-wider text-amber-400 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <ArcaneSigil className="w-3.5 h-3.5 text-amber-400" />
                  <span>
                    {isWarlockPatron ? 'Patron Features' : isClericDomain ? 'Domain Features' : `${classTerm.singular} Features`} (<span className="font-mono tabular-nums">{entry.features.length}</span>)
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                {entry.features.map((feat, fIdx) => {
                  const lvlLabel = formatFeatureLevel(feat.level);
                  return (
                    <div
                      key={fIdx}
                      className="px-2.5 py-1.5 rounded-xs bg-stone-900/70 border border-stone-800/90 text-xs flex items-baseline justify-between gap-2"
                    >
                      <span className="font-semibold text-stone-200 truncate">{feat.name}</span>
                      {lvlLabel && (
                        <span className="text-[11px] font-mono tabular-nums text-amber-300 shrink-0 whitespace-nowrap">
                          {lvlLabel}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick Stat Chips (omitted for home hub, Warlock, and Cleric which render dedicated architecture hubs) */}
          {!isHome && !isWarlockClass && !isClericClass && Boolean(entry.hit_die || (entry.saving_throws && entry.saving_throws.length > 0) || rarityBadge || entry.attunement || entry.campaign_id) && (
            <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-stone-800/60">
              {entry.hit_die && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xs bg-[#14110e] border border-stone-800 text-xs text-stone-300 font-mono tabular-nums">
                  <Heart className="w-3.5 h-3.5 text-rose-400" />
                  <span>Hit Die: {entry.hit_die}</span>
                </div>
              )}

              {entry.saving_throws && entry.saving_throws.length > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xs bg-[#14110e] border border-stone-800 text-xs text-stone-300">
                  <Shield className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Saves: {entry.saving_throws.join(', ')}</span>
                </div>
              )}

              {rarityBadge && (
                <div
                  className={`px-2.5 py-1 rounded-xs border text-xs font-medium ${rarityBadge.bg} ${rarityBadge.text} ${rarityBadge.border}`}
                >
                  {entry.rarity} {entry.item_type || ''}
                </div>
              )}

              {entry.attunement && (
                <div className="px-2.5 py-1 rounded-xs bg-violet-950/45 border border-violet-500/35 text-xs text-violet-300 font-medium">
                  Requires Attunement
                </div>
              )}

              {entry.campaign_id && (
                <button
                  type="button"
                  onClick={() => onNavigate(`campaigns/${entry.campaign_id}/index`)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-xs bg-amber-950/30 border border-amber-600/35 text-xs text-amber-200 hover:border-amber-400/60 transition-colors cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5 text-amber-400" />
                  <span>{getCampaignDisplayName(entry.campaign_id)}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Dedicated Archival Spell Folio Plate */}
        {isSpell && !entry.id.endsWith('/index') && (() => {
          const spellAtm = resolveSpellAtmosphere(entry);
          const spellStyle = getSchoolStyle(spellSchool);
          const parsedComp = parseSpellComponents(components || 'V, S');
          const circleRomans = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
          const roman = circleRomans[Number(spellLevel) || 0] ?? String(spellLevel);

          return (
            <div className="rounded-md border border-stone-800/90 bg-[#110f0d] overflow-hidden">
              {/* Chiaroscuro Painted Header Stage */}
              <div className={`relative overflow-hidden border-b border-stone-800/80 ${spellAtm.fallbackBgClass}`}>
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 ${spellAtm.flipped ? '-scale-x-100' : ''}`}
                >
                  <img
                    key={spellAtm.plate.src}
                    src={spellAtm.plate.src}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={e => e.currentTarget.classList.add('hidden')}
                    className={`w-full h-full object-cover ${spellAtm.heroPos} opacity-[0.58]`}
                  />
                </div>
                <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${spellAtm.washClass}`} />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0e0c0a]/95 via-[#0e0c0a]/78 to-[#0e0c0a]/25"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#110f0d] via-transparent to-[#0b0908]/45"
                />

                <div className="relative z-10 px-5 sm:px-6 py-4 sm:py-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-full border bg-[#0b0908]/80 flex items-center justify-center shrink-0 ${spellStyle.collarClass}`}
                    >
                      <SpellSchoolSigil school={spellSchool} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className={`font-fantasy text-lg sm:text-xl font-medium leading-tight ${spellAtm.accentTextClass}`}>
                        {spellLevel === 0
                          ? `${spellSchool} Cantrip`
                          : `${getSpellLevelLabel(spellLevel)} ${spellSchool}`}
                      </div>
                      <div className="text-xs font-sans text-stone-300/90 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                        <span className="font-serif italic text-[13px] text-stone-300">
                          {spellLevel === 0 ? 'Circle 0' : `Circle ${roman}`} · {spellAtm.disciplineLabel}
                        </span>
                        {concentration && (
                          <>
                            <span aria-hidden="true" className="text-stone-600">·</span>
                            <span className="text-cyan-300 font-medium">Concentration</span>
                          </>
                        )}
                        {ritual && (
                          <>
                            <span aria-hidden="true" className="text-stone-600">·</span>
                            <span className="text-amber-200 font-medium">Ritual</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <span className="hidden sm:inline font-serif italic text-[11px] text-stone-300/80 shrink-0">
                    {spellAtm.plate.caption}
                  </span>
                </div>
              </div>

              <div className="p-5 sm:p-6 space-y-4">
                {/* Unified 4-Column Hairline Parameters Ledger */}
                <div className="border border-stone-800/85 rounded-sm overflow-hidden bg-stone-800/60">
                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px text-xs font-sans">
                    <div className="bg-[#141210] px-3.5 py-2.5 space-y-0.5">
                      <dt className="font-serif italic text-[12px] text-stone-400">Casting time</dt>
                      <dd className="text-stone-100 font-medium leading-snug">{castingTime || '1 action'}</dd>
                    </div>
                    <div className="bg-[#141210] px-3.5 py-2.5 space-y-0.5">
                      <dt className="font-serif italic text-[12px] text-stone-400">Range</dt>
                      <dd className="text-stone-100 font-medium leading-snug">{range || 'Self'}</dd>
                    </div>
                    <div className="bg-[#141210] px-3.5 py-2.5 space-y-0.5">
                      <dt className="font-serif italic text-[12px] text-stone-400">Components</dt>
                      <dd className="text-amber-200/95 font-mono text-[12px] leading-snug">{parsedComp.codes}</dd>
                    </div>
                    <div className="bg-[#141210] px-3.5 py-2.5 space-y-0.5">
                      <dt className="font-serif italic text-[12px] text-stone-400">Duration</dt>
                      <dd className="text-stone-100 font-medium leading-snug">{duration || 'Instantaneous'}</dd>
                    </div>
                  </dl>

                  {parsedComp.material && (
                    <div className="mt-px bg-[#0e0c0a] px-3.5 py-2 flex flex-wrap items-baseline justify-between gap-2 text-xs">
                      <div className="font-serif text-[13px] text-stone-300 leading-snug">
                        <span className="italic text-stone-400 mr-1.5">Material:</span>
                        <span>{parsedComp.material}</span>
                      </div>
                      {(parsedComp.hasCost || parsedComp.isConsumed) && (
                        <div className="flex items-center gap-1.5 text-[10px] font-sans shrink-0">
                          {parsedComp.hasCost && <span className="text-amber-200">Costly</span>}
                          {parsedComp.hasCost && parsedComp.isConsumed && (
                            <span aria-hidden="true" className="text-stone-600">·</span>
                          )}
                          {parsedComp.isConsumed && <span className="text-rose-300">Consumed</span>}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Unboxed Hairline Traditions / Expanded Spell Lists */}
                {(spellClasses.length > 0 || subclassSpellLists.length > 0) && (
                  <dl className="divide-y divide-stone-800/65 border-y border-stone-800/70 text-xs font-sans">
                    {spellClasses.length > 0 && (
                      <div className="py-2 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4">
                        <dt className="font-serif italic text-[13px] text-stone-400 shrink-0">Traditions</dt>
                        <dd className="sm:text-right flex flex-wrap sm:justify-end items-baseline gap-x-1.5 gap-y-0.5 leading-relaxed">
                          {spellClasses.map((cls, idx) => {
                            const resolvedClass = getEntryById(`character-options/classes/${cls}`);
                            return (
                              <React.Fragment key={cls}>
                                {idx > 0 && <span aria-hidden="true" className="text-stone-600">·</span>}
                                {resolvedClass ? (
                                  <button
                                    type="button"
                                    onClick={() => onNavigate(resolvedClass.id)}
                                    className="text-amber-200/90 hover:text-amber-100 underline decoration-amber-400/35 hover:decoration-amber-300 underline-offset-3 transition-colors cursor-pointer"
                                    title={`Open ${resolvedClass.title} class entry`}
                                  >
                                    {cls}
                                  </button>
                                ) : (
                                  <span className="text-stone-300">{cls}</span>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </dd>
                      </div>
                    )}

                    {subclassSpellLists.length > 0 && (
                      <div className="py-2 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4">
                        <dt className="font-serif italic text-[13px] text-stone-400 shrink-0">Expanded lists</dt>
                        <dd className="sm:text-right flex flex-wrap sm:justify-end items-baseline gap-x-1.5 gap-y-0.5 leading-relaxed">
                          {subclassSpellLists.map((sc, idx) => {
                            const resolvedSubclass = resolveSubclassFromSpellListLabel(sc);
                            return (
                              <React.Fragment key={sc}>
                                {idx > 0 && <span aria-hidden="true" className="text-stone-600">·</span>}
                                {resolvedSubclass ? (
                                  <button
                                    type="button"
                                    onClick={() => onNavigate(resolvedSubclass.id)}
                                    className="text-violet-300 hover:text-violet-100 underline decoration-violet-400/35 hover:decoration-violet-300 underline-offset-3 transition-colors cursor-pointer"
                                    title={`Open ${resolvedSubclass.title} (${resolvedSubclass.parentClass || 'Subclass'})`}
                                  >
                                    {sc}
                                  </button>
                                ) : (
                                  <span className="text-violet-300/80">{sc}</span>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </dd>
                      </div>
                    )}
                  </dl>
                )}

                <SpellUpcastBar spell={entry} />
              </div>
            </div>
          );
        })()}

        {/* Dedicated Archival Relic Dossier Plate */}
        {isItem && (() => {
          const itemCategoryLabel = entry.item_type || entry.subcategory || 'Wondrous Relic';
          const isReliquaryTier =
            entry.attunement ||
            ['artifact', 'legendary', 'very rare'].includes((entry.rarity || '').toLowerCase());
          const plate = isReliquaryTier ? ARCHIVAL_PLATES.grimoireReliquary : entryAtmosphere.plate;

          return (
            <div className="rounded-sm border border-stone-800/90 bg-[#100e0c] overflow-hidden">
              <div className={`relative overflow-hidden border-b border-stone-800/80 ${entryAtmosphere.fallbackBgClass}`}>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                  <img
                    src={plate.src}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={e => e.currentTarget.classList.add('hidden')}
                    className={`w-full h-full object-cover ${entryAtmosphere.heroPos} opacity-[0.55]`}
                  />
                </div>
                <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${entryAtmosphere.washClass}`} />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0e0c0a]/95 via-[#0e0c0a]/75 to-[#0e0c0a]/30"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#100e0c] via-transparent to-[#0b0908]/45"
                />

                <div className="relative z-10 px-5 sm:px-6 py-4 sm:py-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xs border border-amber-500/40 bg-[#0b0908]/85 flex items-center justify-center shrink-0">
                      <DragonShield className="w-5 h-5 text-amber-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-fantasy text-lg sm:text-xl font-medium text-stone-100 leading-tight">
                        {itemCategoryLabel}
                      </div>
                      <div className="text-xs font-serif italic text-stone-300/85 mt-0.5 flex flex-wrap items-center gap-x-2">
                        <span>{plate.caption}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {rarityBadge && entry.rarity && (
                      <span
                        className={`font-sans tracking-wider text-[10px] uppercase font-semibold px-2.5 py-1 rounded-xs border ${rarityBadge.bg} ${rarityBadge.text} ${rarityBadge.border}`}
                      >
                        {entry.rarity}
                      </span>
                    )}
                    {entry.attunement && (
                      <span className="font-sans tracking-wider text-[10px] uppercase font-medium px-2.5 py-1 rounded-xs border border-violet-700/60 bg-violet-950/55 text-violet-200">
                        Attunement
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <dl className={`grid grid-cols-2 ${entry.frontmatter?.weight ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-px bg-stone-800/75 text-xs font-sans`}>
                <div className="bg-[#120f0c] px-4 py-2.5 space-y-0.5">
                  <dt className="font-serif italic text-[12px] text-stone-400">Classification</dt>
                  <dd className="text-stone-100 font-medium">{entry.subcategory || entry.item_type || 'Relic'}</dd>
                </div>
                <div className="bg-[#120f0c] px-4 py-2.5 space-y-0.5">
                  <dt className="font-serif italic text-[12px] text-stone-400">Attunement</dt>
                  <dd className={entry.attunement ? 'text-violet-200 font-medium' : 'text-stone-300'}>
                    {entry.attunement ? 'Required' : 'None'}
                  </dd>
                </div>
                <div className="bg-[#120f0c] px-4 py-2.5 space-y-0.5">
                  <dt className="font-serif italic text-[12px] text-stone-400">Provenance</dt>
                  <dd className="text-stone-200 truncate">{entry.source || sourceBadge.label}</dd>
                </div>
                {entry.frontmatter?.weight && (
                  <div className="bg-[#120f0c] px-4 py-2.5 space-y-0.5">
                    <dt className="font-serif italic text-[12px] text-stone-400">Weight</dt>
                    <dd className="text-stone-200 font-mono tabular-nums">{entry.frontmatter.weight}</dd>
                  </div>
                )}
              </dl>

              <div className="px-4 py-2 bg-[#0c0a08] border-t border-stone-800/75 flex flex-wrap items-center justify-between gap-2 text-[11px] font-sans print:hidden">
                <button
                  type="button"
                  onClick={() => onNavigate('items')}
                  className="inline-flex items-center gap-1 text-amber-300/85 hover:text-amber-200 transition-colors cursor-pointer"
                >
                  <span>Browse full Armory &amp; Relics</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
                {entry.subcategory && (
                  <button
                    type="button"
                    onClick={() => onNavigate(`items/${entry.subcategory}/index`)}
                    className="text-stone-400 hover:text-stone-200 transition-colors cursor-pointer"
                  >
                    All {entry.subcategory} →
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        {/* Dedicated Race Heritage Card */}
        {isRace && (() => {
          const raceRuleProfile = getRaceRuleProfile(entry, null, 1);
          const subraceDefs = raceRuleProfile.subraces;
          return (
          <div className="bg-stone-950/90 border border-amber-900/50 rounded-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-900/30 pb-3">
              <div className="flex items-center gap-2.5">
                <Dna className="w-5 h-5 text-amber-400" />
                <div className="font-fantasy text-lg font-bold text-amber-200 tracking-wide">
                  {entry.title} Heritage &amp; Racial Traits
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs font-sans text-stone-300">
                <span className="font-semibold text-amber-300">{raceRuleProfile.creatureType}</span>
                {subraceDefs.length > 0 && (
                  <>
                    <span aria-hidden="true" className="text-stone-500">·</span>
                    <span className="font-medium text-cyan-200 font-mono tabular-nums">
                      {subraceDefs.length} Subrace{subraceDefs.length > 1 ? 's' : ''}
                    </span>
                  </>
                )}
              </div>
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-stone-800/70 border border-stone-800/85 rounded-xs overflow-hidden text-xs font-sans">
              <div className="bg-[#120f0c] p-3 space-y-1">
                <dt className="text-stone-400 font-serif italic text-[11px]">Ability Increase</dt>
                <dd className="text-amber-200 font-sans font-medium text-xs leading-snug">
                  {entry.asi || '+2 primary attribute'}
                </dd>
              </div>
              <div className="bg-[#120f0c] p-3 space-y-1">
                <dt className="text-stone-400 font-serif italic text-[11px]">Size</dt>
                <dd className="text-stone-200 font-sans font-medium text-xs">
                  {entry.size || raceRuleProfile.size || 'Medium'}
                </dd>
              </div>
              <div className="bg-[#120f0c] p-3 space-y-1">
                <dt className="text-stone-400 font-serif italic text-[11px]">Base Speed</dt>
                <dd className="text-cyan-200 font-mono tabular-nums font-medium text-xs">
                  {entry.speed || `${raceRuleProfile.speeds.walk} ft.`}
                </dd>
              </div>
              <div className="bg-[#120f0c] p-3 space-y-1">
                <dt className="text-stone-400 font-serif italic text-[11px]">Source</dt>
                <dd className="text-stone-200 font-sans font-medium text-xs">
                  {entry.source || 'SRD 5.1'}
                </dd>
              </div>
            </dl>

            {/* Racial Traits Quick Roster */}
            {entry.traits && entry.traits.length > 0 && (
              <div className="pt-2 border-t border-stone-800/80 space-y-2">
                <div className="text-[12px] font-serif italic text-stone-300 flex items-center gap-1.5">
                  <ArcaneSigil className="w-3.5 h-3.5 text-amber-400" />
                  <span>Racial Traits &amp; Talents (<span className="font-mono tabular-nums not-italic text-[11px]">{entry.traits.length}</span>)</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {entry.traits.map(trait => (
                    <span
                      key={trait}
                      className="px-2.5 py-1 rounded-xs bg-[#14110e] border border-stone-800 text-stone-200 font-sans text-xs hover:border-amber-500/40 transition-colors"
                    >
                      {trait}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Subrace Lineages (from Rules Engine) */}
            {subraceDefs.length > 0 && (
              <div className="pt-2 border-t border-stone-800/80 space-y-2">
                <div className="text-[12px] font-serif italic text-amber-200 flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-amber-400" />
                  <span>Subrace Lineages (<span className="font-mono tabular-nums not-italic text-[11px]">{subraceDefs.length}</span>)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-stone-800/70 border border-stone-800/85 rounded-xs overflow-hidden">
                  {subraceDefs.map(sub => {
                    const asiParts: string[] = Object.entries(sub.fixedAsi)
                      .filter(([, val]) => (val || 0) > 0)
                      .map(([k, val]) => `+${val} ${k.toUpperCase()}`);
                    if (sub.asiChoice) {
                      asiParts.push(`+${sub.asiChoice.amount} ${sub.asiChoice.allowed.map(a => a.toUpperCase()).join('/')}`);
                    }
                    return (
                      <div
                        key={sub.name}
                        className="p-3 bg-[#120f0c] space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-fantasy font-medium text-amber-100 text-xs">{sub.name}</span>
                          {asiParts.length > 0 && (
                            <span className="font-mono text-[10px] text-amber-300 tabular-nums shrink-0">
                              {asiParts.join(', ')}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-serif text-stone-300 leading-snug">{sub.summary}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          );
        })()}

        {/* Dedicated Feat Ledger Card */}
        {isFeat && (() => {
          const rawPrereq = entry.prerequisite || entry.frontmatter?.prerequisite;
          const prereqText = rawPrereq && String(rawPrereq).trim().toLowerCase() !== 'none'
            ? String(rawPrereq)
            : 'None';
          const featSummary = entry.summary || entry.frontmatter?.summary || '';
          const featAliases = Array.isArray(entry.aliases) ? entry.aliases.filter(Boolean) : [];

          return (
            <div className="bg-stone-950/90 border border-amber-900/50 rounded-sm p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-900/30 pb-3">
                <div className="flex items-center gap-2.5">
                  <ArcaneSigil className="w-5 h-5 text-amber-400" />
                  <div className="font-fantasy text-lg font-bold text-amber-200 tracking-wide">
                    Feat Ledger
                  </div>
                </div>
                <span className={`font-sans tracking-wider text-[10px] uppercase font-bold px-2.5 py-0.5 rounded border ${sourceBadge.bg} ${sourceBadge.text} ${sourceBadge.border}`}>
                  {sourceBadge.label}
                </span>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-sans">
                <div className="bg-stone-900/70 p-3 rounded-xs border border-stone-800 space-y-1">
                  <dt className="text-amber-400 uppercase tracking-wider font-bold text-[10px]">Prerequisite</dt>
                  <dd className={prereqText === 'None' ? 'text-stone-300 font-medium' : 'text-amber-200 font-semibold'}>
                    {prereqText}
                  </dd>
                </div>
                <div className="bg-stone-900/70 p-3 rounded-xs border border-stone-800 space-y-1">
                  <dt className="text-amber-400 uppercase tracking-wider font-bold text-[10px]">Source</dt>
                  <dd className="text-stone-200 font-medium">{entry.source || 'Campaign Vault'}</dd>
                </div>
                <div className="bg-stone-900/70 p-3 rounded-xs border border-stone-800 space-y-1">
                  <dt className="text-amber-400 uppercase tracking-wider font-bold text-[10px]">Classification</dt>
                  <dd className="text-stone-200 font-medium capitalize">
                    {entry.subcategory ? entry.subcategory.replace(/-/g, ' ') : 'Character Feat'}
                  </dd>
                </div>
              </dl>

              {featSummary && (
                <div className="rounded-xs bg-stone-900/50 border border-stone-800/80 px-3.5 py-2.5 text-xs font-serif text-stone-300 leading-relaxed">
                  {featSummary}
                </div>
              )}

              {featAliases.length > 0 && (
                <div className="pt-2 border-t border-amber-900/30 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-stone-400 font-sans font-bold uppercase tracking-wider text-[10px]">Aliases:</span>
                  {featAliases.map(alias => (
                    <span
                      key={alias}
                      className="px-2 py-0.5 rounded bg-stone-900 border border-stone-800 text-stone-300 font-sans text-[11px]"
                    >
                      {alias}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* Dedicated Background Ledger Card */}
        {isBackground && (() => {
          const rawSummary = String(entry.summary || entry.frontmatter?.summary || '').trim();
          const clauses = rawSummary
            .split(';')
            .map(s => s.trim())
            .filter(Boolean);
          const skillsClause = clauses.find(c => /^skills\s*:/i.test(c));
          const skillProficiencies = skillsClause
            ? skillsClause.replace(/^skills\s*:/i, '').split(',').map(s => s.trim()).filter(Boolean)
            : [];
          const extraNotes = clauses.filter(c => c !== skillsClause);
          const bgAliases = Array.isArray(entry.aliases) ? entry.aliases.filter(Boolean) : [];

          return (
            <div className="bg-stone-950/90 border border-amber-900/50 rounded-sm p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-900/30 pb-3">
                <div className="flex items-center gap-2.5">
                  <QuillScroll className="w-5 h-5 text-amber-400" />
                  <div className="font-fantasy text-lg font-bold text-amber-200 tracking-wide">
                    Background Ledger
                  </div>
                </div>
                <span className={`font-sans tracking-wider text-[10px] uppercase font-bold px-2.5 py-0.5 rounded border ${sourceBadge.bg} ${sourceBadge.text} ${sourceBadge.border}`}>
                  {sourceBadge.label}
                </span>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-sans">
                <div className="bg-stone-900/70 p-3 rounded-xs border border-stone-800 space-y-1.5 sm:col-span-2">
                  <dt className="text-amber-400 uppercase tracking-wider font-bold text-[10px]">Skill Proficiencies</dt>
                  <dd className="flex flex-wrap gap-1.5">
                    {skillProficiencies.length > 0 ? (
                      skillProficiencies.map(skill => (
                        <span
                          key={skill}
                          className="px-2 py-0.5 rounded bg-amber-950/50 border border-amber-800/50 text-amber-200 font-semibold text-xs"
                        >
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="text-stone-300 font-medium">See background description below</span>
                    )}
                  </dd>
                </div>
                <div className="bg-stone-900/70 p-3 rounded-xs border border-stone-800 space-y-1">
                  <dt className="text-amber-400 uppercase tracking-wider font-bold text-[10px]">Source</dt>
                  <dd className="text-stone-200 font-medium">{entry.source || 'SRD 5.1'}</dd>
                </div>
              </dl>

              {extraNotes.length > 0 && (
                <div className="rounded-xs bg-stone-900/50 border border-stone-800/80 px-3.5 py-2.5 text-xs font-serif text-stone-300 leading-relaxed">
                  <span className="font-sans font-bold uppercase tracking-wider text-[10px] text-amber-400 mr-2">
                    Equipment &amp; Feature:
                  </span>
                  {extraNotes.join(' · ')}
                </div>
              )}

              {bgAliases.length > 0 && (
                <div className="pt-2 border-t border-amber-900/30 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-stone-400 font-sans font-bold uppercase tracking-wider text-[10px]">Aliases:</span>
                  {bgAliases.map(alias => (
                    <span
                      key={alias}
                      className="px-2 py-0.5 rounded bg-stone-900 border border-stone-800 text-stone-300 font-sans text-[11px]"
                    >
                      {alias}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })()}


        {/* Dedicated Deity & Cosmology Infocard */}
        {isDeity && (() => {
          const infoCells: { label: string; value: string; highlight?: boolean }[] = [];
          if (entry.divine_rank) infoCells.push({ label: 'Classification', value: entry.divine_rank, highlight: true });
          if (entry.primary_title) infoCells.push({ label: 'Primary Title', value: entry.primary_title });
          if (entry.sin) infoCells.push({ label: 'Sin', value: entry.sin, highlight: true });
          if (entry.virtue) infoCells.push({ label: 'Virtue', value: entry.virtue, highlight: true });
          if (entry.harbinger) infoCells.push({ label: 'Harbinger', value: entry.harbinger, highlight: true });
          if (entry.element) infoCells.push({ label: 'Element', value: entry.element, highlight: true });
          if (entry.dominion) infoCells.push({ label: 'Dominion', value: entry.dominion });
          if (entry.binding_condition) infoCells.push({ label: 'Binding Condition', value: entry.binding_condition });
          if (entry.portfolios && entry.portfolios.length > 0) {
            infoCells.push({ label: 'Portfolios', value: entry.portfolios.join(', '), highlight: true });
          }
          if (entry.domains && entry.domains.length > 0) {
            infoCells.push({ label: 'Divine Domains', value: entry.domains.join(', '), highlight: true });
          }
          if (entry.favored_weapon) infoCells.push({ label: 'Favored Weapon', value: entry.favored_weapon });
          if (entry.worshippers) infoCells.push({ label: 'Worshippers', value: entry.worshippers });

          const deityAtmosphere = resolveDeityAtmosphere(entry);

          return (
            <div className={`rounded-md border overflow-hidden bg-[#0e0c0a] ${entry.worship_forbidden ? 'border-rose-900/70' : 'border-stone-800/90'}`}>
              <div className="relative overflow-hidden p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-6">
                <DeityBackdropLayer atmosphere={deityAtmosphere} variant="profile" />

                <div className="relative z-10 flex items-center justify-center shrink-0">
                  <EngravedMotifSvg
                    motif={deityAtmosphere.motif}
                    accent={deityAtmosphere.palette.accentHex}
                    secondary={deityAtmosphere.palette.secondaryHex}
                    className="pointer-events-none absolute w-36 h-36 sm:w-40 sm:h-40 opacity-65"
                  />
                  <div className={`relative z-10 p-1.5 rounded-full bg-[#0d0b09]/92 ring-1 ${deityAtmosphere.palette.collarRingClass} shadow-[0_10px_28px_rgba(0,0,0,0.8)]`}>
                    <DeitySymbolCrest deity={entry} size="lg" />
                  </div>
                </div>

                <div className="relative z-10 min-w-0 space-y-1.5 drop-shadow-[0_1px_6px_rgba(0,0,0,0.92)]">
                  <div className="font-fantasy text-lg sm:text-xl font-medium text-stone-50 tracking-wide truncate">
                    {entry.pantheon || getCampaignDisplayName(entry.campaign_id)}
                  </div>
                  {entry.symbol && (
                    <p className="text-sm font-serif italic text-stone-200 leading-snug max-w-2xl">
                      <span className="not-italic font-sans text-xs text-stone-300/90 mr-1.5">
                        Holy Symbol:
                      </span>
                      {entry.symbol}
                    </p>
                  )}
                  <div className="text-xs font-sans text-stone-300 flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5">
                    <span className="text-stone-100">{entry.alignment || 'Unaligned'}</span>
                    <span aria-hidden="true" className="text-stone-500">·</span>
                    <span className={`font-serif italic ${deityAtmosphere.palette.labelClass}`}>
                      {deityAtmosphere.atmosphereLabel}
                    </span>
                    {entry.campaign_id === 'ra-golvek' && (
                      <>
                        <span aria-hidden="true" className="text-stone-500">·</span>
                        <button
                          type="button"
                          onClick={() => onNavigate('campaigns/ra-golvek/rules/Divine Portfolios and Mythic Rank')}
                          className="text-cyan-200 hover:text-cyan-100 underline underline-offset-4 decoration-cyan-400/45 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Portfolios &amp; mythic rules
                        </button>
                      </>
                    )}
                    {entry.campaign_id && (
                      <>
                        <span aria-hidden="true" className="text-stone-500">·</span>
                        <button
                          type="button"
                          onClick={() => onNavigate(`campaigns/${entry.campaign_id}/pantheon/index`)}
                          className="text-amber-200 hover:text-amber-100 underline underline-offset-4 decoration-amber-400/45 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          All {getCampaignDisplayName(entry.campaign_id)} powers
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {entry.worship_forbidden && (
                <div className="border-t border-rose-900/70 bg-[#170d0f] px-6 py-3 flex items-center gap-2.5 text-xs font-sans text-rose-200">
                  <ForbiddenSigil className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>
                    <strong className="font-semibold text-rose-100">Forbidden Worship:</strong> Cataclysms belong to no Pantheon, and venerating them is outlawed across most mortal lands.
                  </span>
                </div>
              )}

              {infoCells.length > 0 && (
                <dl className="border-t border-stone-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-stone-800/55 text-xs font-sans">
                  {infoCells.map(cell => (
                    <div key={cell.label} className="bg-[#12100e] px-4 py-3.5 space-y-1">
                      <dt className="text-stone-400 text-[11px]">
                        {cell.label}
                      </dt>
                      <dd className={cell.highlight ? 'text-amber-200/95 font-medium leading-snug' : 'text-stone-200 leading-snug'}>
                        {cell.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              {entry.recommended_oaths && entry.recommended_oaths.length > 0 && (
                <div className="px-6 py-3.5 border-t border-stone-800/80 bg-[#0f0d0b] flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-xs font-sans">
                  <span className="text-stone-400 mr-1">
                    Aligned Domains &amp; Oaths:
                  </span>
                  {entry.recommended_oaths.map((oath, idx) => {
                    const target = resolveDeityOathEntry(oath);
                    return (
                      <React.Fragment key={oath}>
                        {idx > 0 && <span aria-hidden="true" className="text-stone-600">·</span>}
                        {target ? (
                          <button
                            type="button"
                            onClick={() => onNavigate(target.id)}
                            className="inline-flex items-baseline gap-1 text-amber-200/95 hover:text-amber-100 underline underline-offset-4 decoration-amber-500/35 hover:decoration-amber-400 transition-colors cursor-pointer"
                          >
                            <span>{target.title}</span>
                            {target.parentClass && (
                              <span className="text-[10px] text-stone-400 font-mono no-underline">
                                ({target.parentClass})
                              </span>
                            )}
                          </button>
                        ) : (
                          <span className="text-stone-300">{oath}</span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* Dedicated Warlock Pact Architecture Hub */}
        {isWarlockClass && (
          <WarlockOverview
            classOptions={classOptions}
            subclasses={subclasses}
            classSpells={classSpells}
            subclassIndex={subclassIndex}
            effectiveTab={effectiveTab}
            onSelectTab={(tab, poolSubcategory) => {
              setActiveTab(tab);
              if (tab === 'options' && poolSubcategory) {
                setOptionPoolFilter(poolSubcategory);
              }
            }}
            onNavigate={onNavigate}
          />
        )}

        {/* Dedicated Cleric Sacred Architecture Hub */}
        {isClericClass && (
          <ClericOverview
            classOptions={classOptions}
            subclasses={subclasses}
            classSpells={classSpells}
            subclassIndex={subclassIndex}
            effectiveTab={effectiveTab}
            onSelectTab={(tab, poolSubcategory) => {
              setActiveTab(tab);
              if (tab === 'options' && poolSubcategory) {
                setOptionPoolFilter(poolSubcategory);
              }
            }}
            onNavigate={onNavigate}
          />
        )}

        {/* Generalized Class Architecture Hub (all remaining classes) */}
        {isClass && !isWarlockClass && !isClericClass && (
          <ClassOverview
            entry={entry}
            classOptions={classOptions}
            subclasses={subclasses}
            classSpells={classSpells}
            subclassIndex={subclassIndex}
            effectiveTab={effectiveTab}
            onSelectTab={(tab, poolSubcategory) => {
              setActiveTab(tab);
              if (tab === 'options' && poolSubcategory) {
                setOptionPoolFilter(poolSubcategory);
              }
            }}
            onNavigate={onNavigate}
          />
        )}

        {/* Quick Launch Strip when reading the written Character Creation Guide */}
        {entry.id === 'character-builder' && (
          <div className="rounded-sm border border-amber-600/40 bg-[#14110d] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="font-fantasy text-sm font-medium text-amber-100">
                Ready to build your sheet?
              </div>
              <p className="font-serif italic text-xs text-stone-300">
                Launch the interactive six-step Character Builder with live point-buy, rules inspection, and printable export.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('builder')}
              className="px-3.5 py-2 rounded-xs bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-sans font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
            >
              <CrossedSwords className="w-3.5 h-3.5" />
              <span>Open Character Builder</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Navigation Tabs for Classes and Subclasses with Spells (hairline ledger tabs) */}
        {(isClass || (isSubclass && classSpells.length > 0)) && (
          <div
            role="tablist"
            aria-label="Folio sections"
            className="flex flex-wrap items-center gap-1 border-b border-stone-800/90 font-sans"
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'content'}
              onClick={() => setActiveTab('content')}
              className={`px-3.5 py-2.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 -mb-px ${
                effectiveTab === 'content'
                  ? 'border-amber-400 text-amber-100 font-medium'
                  : 'border-transparent text-stone-400 hover:text-stone-100 hover:border-stone-700'
              }`}
            >
              {isClass ? 'Features & Rules' : 'Subclass Features'}
            </button>

            {classSpells.length > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === 'spells'}
                onClick={() => setActiveTab('spells')}
                className={`px-3.5 py-2.5 text-xs transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border-b-2 -mb-px ${
                  effectiveTab === 'spells'
                    ? 'border-amber-400 text-amber-100 font-medium'
                    : 'border-transparent text-stone-400 hover:text-stone-100 hover:border-stone-700'
                }`}
              >
                <SpellTome className={`w-3.5 h-3.5 ${effectiveTab === 'spells' ? 'text-amber-300' : 'text-violet-400/80'}`} />
                <span>Spells</span>
                <span className="font-mono tabular-nums text-[10.5px] text-stone-400">{classSpells.length}</span>
              </button>
            )}

            {subclasses.length > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === 'subclasses'}
                onClick={() => setActiveTab('subclasses')}
                className={`px-3.5 py-2.5 text-xs transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border-b-2 -mb-px ${
                  effectiveTab === 'subclasses'
                    ? 'border-amber-400 text-amber-100 font-medium'
                    : 'border-transparent text-stone-400 hover:text-stone-100 hover:border-stone-700'
                }`}
              >
                <HeraldicBanner className={`w-3.5 h-3.5 ${effectiveTab === 'subclasses' ? 'text-amber-300' : 'text-stone-400'}`} />
                <span>{classTerm.plural}</span>
                <span className="font-mono tabular-nums text-[10.5px] text-stone-400">{subclasses.length}</span>
              </button>
            )}

            {classOptions.length > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === 'options'}
                onClick={() => setActiveTab('options')}
                className={`px-3.5 py-2.5 text-xs transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border-b-2 -mb-px ${
                  effectiveTab === 'options'
                    ? 'border-amber-400 text-amber-100 font-medium'
                    : 'border-transparent text-stone-400 hover:text-stone-100 hover:border-stone-700'
                }`}
              >
                <ArcaneSigil className={`w-3.5 h-3.5 ${effectiveTab === 'options' ? 'text-amber-300' : 'text-stone-400'}`} />
                <span>{isWarlockClass ? 'Pact Options' : isClericClass ? 'Sacred Callings' : 'Options & Exploits'}</span>
                <span className="font-mono tabular-nums text-[10.5px] text-stone-400">{classOptions.length}</span>
              </button>
            )}

            {entry.incomingLinks && entry.incomingLinks.length > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === 'backlinks'}
                onClick={() => setActiveTab('backlinks')}
                className={`px-3.5 py-2.5 text-xs transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border-b-2 -mb-px ${
                  effectiveTab === 'backlinks'
                    ? 'border-amber-400 text-amber-100 font-medium'
                    : 'border-transparent text-stone-400 hover:text-stone-100 hover:border-stone-700'
                }`}
              >
                <Link2 className={`w-3.5 h-3.5 ${effectiveTab === 'backlinks' ? 'text-amber-300' : 'text-stone-400'}`} />
                <span>Backlinks</span>
                <span className="font-mono tabular-nums text-[10.5px] text-stone-400">{entry.incomingLinks.length}</span>
              </button>
            )}
          </div>
        )}

        {/* Tab 1: Markdown Content */}
        {effectiveTab === 'content' && (
          <div className="space-y-6">
            {hasOutline && (
              <PageGuideMobile
                headings={documentHeadings}
                activeSlug={activeHeadingSlug}
                readProgressPct={readProgressPct}
                readingMinutes={readingMinutes}
                isStrahd={isStrahd}
                isOpen={mobileOutlineOpen}
                quickLinks={pageGuideQuickLinks}
                onToggle={() => setMobileOutlineOpen(prev => !prev)}
                onJumpToSection={jumpToSection}
              />
            )}

            {isMonster ? (
              <MonsterStatblock entry={entry} onNavigate={onNavigate} />
            ) : (
              <MarkdownView
                content={markdownContentForBody}
                currentEntryId={entry.id}
                onNavigate={onNavigate}
                suppressLeadingH1={!isHome}
                dropCap={
                  !entry.id.endsWith('/index') &&
                  (entry.category === 'campaigns' ||
                    entry.category === 'guide' ||
                    entry.category === 'rules' ||
                    isDeity)
                }
                textScale={readerScale}
              />
            )}

            {/* Fallback SpellCatalogue only when spell index markdown does not already embed spells.base */}
            {entry.category === 'spells' &&
              entry.id.endsWith('/index') &&
              entry.id !== 'index' &&
              !markdownContentForBody.includes('spells.base') && (
              <div className="mt-8 pt-6 border-t border-stone-800">
                <SpellCatalogue
                  initialClass="All Spells"
                  initialLevel={
                    entry.subcategory === 'cantrips' ? 0 :
                    entry.subcategory?.includes('1st') ? 1 :
                    entry.subcategory?.includes('2nd') ? 2 :
                    entry.subcategory?.includes('3rd') ? 3 :
                    entry.subcategory?.includes('4th') ? 4 :
                    entry.subcategory?.includes('5th') ? 5 :
                    entry.subcategory?.includes('6th') ? 6 :
                    entry.subcategory?.includes('7th') ? 7 :
                    entry.subcategory?.includes('8th') ? 8 :
                    entry.subcategory?.includes('9th') ? 9 : 'all'
                  }
                  onSelectSpell={onNavigate}
                />
              </div>
            )}

            {isPantheonIndex && (
              <div className="mt-8 pt-6 border-t border-stone-800">
                <PantheonCatalogue
                  initialCampaign={entry.campaign_id || 'all'}
                  hideCampaignSelector={true}
                  onSelectEntry={onNavigate}
                />
              </div>
            )}

            {entry.category === 'class-options' && entry.id.endsWith('/index') && !entry.body.includes('.base]]') && (
              <div className="mt-6 rounded-sm border border-stone-800 bg-stone-900/50 p-4">
                <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-violet-300">
                  Available {entry.title}
                </h2>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {archiveDb.entries
                    .filter(candidate => candidate.category === 'class-options' && candidate.subcategory === entry.subcategory && !candidate.id.endsWith('/index'))
                    .sort((a, b) => {
                      const lvlA = a.min_level ?? 99;
                      const lvlB = b.min_level ?? 99;
                      if (lvlA !== lvlB) return lvlA - lvlB;
                      return a.title.localeCompare(b.title);
                    })
                    .map(option => (
                      <button
                        key={option.id}
                        onClick={() => onNavigate(option.id)}
                        className="rounded-xs border border-stone-800 bg-stone-950/60 px-3 py-2 text-left transition-colors hover:border-violet-500/50 cursor-pointer"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-stone-200">{option.title}</span>
                          {typeof option.min_level === 'number' && (
                            <span className="text-[11px] font-mono tabular-nums text-amber-300 shrink-0">
                              Lv {option.min_level}
                            </span>
                          )}
                        </div>
                        {option.summary && <span className="mt-1 block text-xs text-stone-400 line-clamp-2">{option.summary}</span>}
                      </button>
                    ))}
                </div>
              </div>
            )}

            {/* Rich Codex Cross-References with Contextual Citation Excerpts */}
            {enrichedBacklinks.length > 0 && (() => {
              const MAX_INLINE_BACKLINKS = 12;
              const isCapped = enrichedBacklinks.length > 16;
              const displayedLinks = isCapped
                ? enrichedBacklinks.slice(0, MAX_INLINE_BACKLINKS)
                : enrichedBacklinks;

              return (
                <div className="mt-8 pt-6 border-t border-stone-800/80 space-y-3 font-sans print:hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] font-medium text-amber-300/90">
                      <Network className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        Referenced By (<span className="font-mono tabular-nums">{enrichedBacklinks.length}</span>)
                      </span>
                    </div>
                    {isCapped ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('backlinks');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="text-xs font-sans font-medium text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>Explore all {enrichedBacklinks.length} citations</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <span className="text-[11px] font-serif italic text-stone-500">
                        Contextual inbound citations
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-stone-800/75 border border-stone-800/90">
                    {displayedLinks.map(({ linkId, linked, title, category, isStrahdLink, snippet }) => (
                      <button
                        key={linkId}
                        type="button"
                        onClick={() => onNavigate(linkId)}
                        className={`p-3.5 text-left transition-colors flex flex-col justify-between gap-1.5 group cursor-pointer ${
                          isStrahdLink
                            ? 'bg-[#120c0d] hover:bg-[#1a1012]'
                            : 'bg-[#0f0d0b] hover:bg-[#171310]'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="font-medium text-[13px] text-stone-100 group-hover:text-amber-200 transition-colors truncate">
                            {title}
                          </div>
                          <span className="text-[10px] font-mono text-stone-500 capitalize shrink-0">
                            {linked?.parentClass ? `${linked.parentClass}` : category.replace(/-/g, ' ')}
                          </span>
                        </div>
                        {snippet && (
                          <p className="text-[11.5px] font-serif text-stone-400 leading-snug line-clamp-2">
                            {snippet.before}
                            {snippet.match && (
                              <mark className="bg-amber-500/15 text-amber-200 px-0.5 rounded-xs not-italic">
                                {snippet.match}
                              </mark>
                            )}
                            {snippet.after}
                          </p>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Tab: Dedicated Class/Subclass Spells */}
        {effectiveTab === 'spells' && classSpells.length > 0 && (
          <div className="space-y-4">
            <SpellCatalogue
              initialClass={entry.title}
              hideClassSelector={true}
              onSelectSpell={onNavigate}
            />
          </div>
        )}

        {/* Tab 2: Subclasses Grid with Flavor Text and Game Mechanics */}
        {effectiveTab === 'subclasses' && (() => {
          const sourceCounts = new Map<string, number>();
          for (const sub of subclasses) {
            const label = getSourceBadgeInfo(sub.source_type, sub.source).label;
            sourceCounts.set(label, (sourceCounts.get(label) || 0) + 1);
          }
          const distinctSources = Array.from(sourceCounts.entries()).sort((a, b) => b[1] - a[1]);

          const filteredSubclasses = subclasses.filter(sub => {
            if (patronSourceFilter !== 'all') {
              const label = getSourceBadgeInfo(sub.source_type, sub.source).label;
              if (label !== patronSourceFilter) return false;
            }
            if (!subclassSearch.trim()) return true;
            const q = subclassSearch.toLowerCase().trim();
            return (
              sub.title.toLowerCase().includes(q) ||
              (sub.flavor && sub.flavor.toLowerCase().includes(q)) ||
              (sub.summary && sub.summary.toLowerCase().includes(q)) ||
              (sub.features &&
                sub.features.some(
                  f => f.name.toLowerCase().includes(q) || f.description.toLowerCase().includes(q)
                ))
            );
          });

          return (
            <div className="space-y-5">
              {/* Header & Subclass Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-800 pb-3">
                <div>
                  <h3 className="font-fantasy text-lg font-bold text-stone-100 flex items-center gap-2">
                    <HeraldicBanner className="w-4 h-4 text-amber-400" />
                    <span>{`${entry.title} ${classTerm.plural} (Subclasses)`}</span>
                    <span className="text-xs font-mono tabular-nums font-normal text-stone-400">
                      ({filteredSubclasses.length})
                    </span>
                  </h3>
                  <p className="text-xs text-stone-400 mt-0.5">
                    {classTerm.unlockHint || 'Complete narrative flavor text, core game mechanics, and feature progressions.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {subclassIndex && (
                    <button
                      onClick={() => onNavigate(subclassIndex.id)}
                      className="text-xs text-amber-400 hover:text-amber-300 font-medium flex items-center gap-1 px-2.5 py-1.5 rounded-sm bg-stone-950 border border-stone-800 hover:border-amber-500/40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>{classTerm.catalogueLabel}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {subclasses.length > 3 && (
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        placeholder={classTerm.filterPlaceholder}
                        value={subclassSearch}
                        onChange={(e) => setSubclassSearch(e.target.value)}
                        className="bg-stone-950 border border-stone-800 rounded-sm pl-8 pr-3 py-1.5 text-xs text-stone-200 placeholder-stone-500 focus:border-amber-500 focus:outline-none w-48"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Source Filter Strip (when multiple sources exist) */}
              {distinctSources.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPatronSourceFilter('all')}
                    className={`px-3 py-1 rounded-xs text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                      patronSourceFilter === 'all'
                        ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                        : 'bg-stone-950 border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
                    }`}
                  >
                    All Sources (<span className="font-mono tabular-nums">{subclasses.length}</span>)
                  </button>
                  {distinctSources.map(([label, count]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setPatronSourceFilter(label)}
                      className={`px-3 py-1 rounded-xs text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                        patronSourceFilter === label
                          ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                          : 'bg-stone-950 border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
                      }`}
                    >
                      {label} (<span className="font-mono tabular-nums">{count}</span>)
                    </button>
                  ))}
                </div>
              )}

              {/* Subclass Cards Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredSubclasses.map(sub => {
                  const subBadge = getSourceBadgeInfo(sub.source_type, sub.source);
                  const isExpanded = expandedSubclasses.has(sub.id);
                  const features = sub.features || [];

                  return (
                    <div
                      key={sub.id}
                      className="rounded-sm border border-stone-800 bg-stone-950/80 p-5 space-y-4 hover:border-amber-500/40 transition-colors flex flex-col justify-between"
                    >
                      <div className="space-y-3.5">
                        {/* Subclass Header */}
                        <div className="flex items-start justify-between gap-3 border-b border-stone-800/80 pb-3">
                          <div>
                            <div className="text-[11px] text-stone-400 flex flex-wrap items-center gap-1.5 mb-0.5">
                              <span className="uppercase font-semibold tracking-wider text-amber-400">
                                {classTerm.singular}
                              </span>
                              <span className="text-stone-400" aria-hidden="true">·</span>
                              <span className={subBadge.text}>{subBadge.label}</span>
                            </div>
                            <h4 className="font-fantasy text-xl font-bold text-stone-100">
                              {sub.title}
                            </h4>
                          </div>
                          {features.length > 0 && (
                            <span className="text-[11px] font-mono tabular-nums text-stone-400 shrink-0">
                              {features.length} features
                            </span>
                          )}
                        </div>

                        {/* Narrative Flavor Text */}
                        {(sub.flavor || sub.summary) && (
                          <div className="border-b border-stone-800/60 pb-3 text-xs font-serif text-stone-300 italic leading-relaxed">
                            <InlineContent text={cleanFlavorText(sub.flavor || sub.summary)} onNavigate={onNavigate} />
                          </div>
                        )}

                        {/* Game Mechanics & Core Features */}
                        {features.length > 0 ? (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                              <span className="flex items-center gap-1.5">
                                <ArcaneSigil className="w-3.5 h-3.5 text-amber-400" />
                                <span>Progression Features</span>
                              </span>
                              {features.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() => toggleSubclassExpand(sub.id)}
                                  className="text-amber-400 hover:text-amber-300 flex items-center gap-1 font-medium capitalize text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  <span>{isExpanded ? 'Show fewer' : `All ${features.length} features`}</span>
                                  {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                </button>
                              )}
                            </div>

                            <div className="divide-y divide-stone-800/80 border border-stone-800/80 rounded-xs bg-stone-900/40">
                              {(isExpanded ? features : features.slice(0, 2)).map((feat, fIdx) => (
                                <div key={fIdx} className="p-3 space-y-1 text-xs">
                                  <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                                    <span className="font-semibold text-stone-200">{feat.name}</span>
                                    {feat.level && (
                                      <span className="text-[11px] font-mono tabular-nums text-amber-300">
                                        {formatFeatureLevel(feat.level)}
                                      </span>
                                    )}
                                  </div>
                                  {feat.description && (
                                    <div className="text-[11px] text-stone-400 leading-relaxed line-clamp-3 hover:line-clamp-none transition-all">
                                      <InlineContent text={feat.description} onNavigate={onNavigate} />
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="text-xs text-stone-400 italic py-1">
                            Complete progression tables and spells available in the full archetype entry.
                          </div>
                        )}
                      </div>

                      {/* Card Footer Navigation */}
                      <div className="pt-3 border-t border-stone-800/80 flex items-center gap-2">
                        <button
                          onClick={() => onNavigate(sub.id)}
                          className="flex-1 py-2 px-3 rounded-xs bg-stone-900 hover:bg-amber-500 hover:text-stone-950 text-amber-300 border border-stone-800 hover:border-amber-400 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all group cursor-pointer"
                        >
                          <span>Open {sub.title}</span>
                          <ExternalLink className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate(`builder?subclass=${encodeURIComponent(sub.id)}`)}
                          className="py-2 px-3 rounded-xs bg-stone-900 hover:bg-stone-800 text-stone-200 border border-stone-800 hover:border-amber-500/40 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {`Adopt ${classTerm.singular}`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Tab 3: Class Options Grid */}
        {effectiveTab === 'options' && (() => {
          const pools = getClassOptionPoolsForClass(entry.title);
          const poolBySubcat = new Map<string, ArchiveEntry>();
          for (const p of pools) {
            if (p.subcategory) poolBySubcat.set(p.subcategory, p);
          }

          const poolCounts = new Map<string, number>();
          for (const opt of classOptions) {
            const key = opt.subcategory || 'general';
            poolCounts.set(key, (poolCounts.get(key) || 0) + 1);
          }

          const allPoolKeys: string[] = [];
          for (const p of pools) {
            if (p.subcategory && poolCounts.has(p.subcategory)) {
              allPoolKeys.push(p.subcategory);
            }
          }
          for (const key of poolCounts.keys()) {
            if (!allPoolKeys.includes(key)) allPoolKeys.push(key);
          }

          const hasOptionLevels = classOptions.some(opt => typeof opt.min_level === 'number' && opt.min_level > 0);
          const availableOptionLevels = Array.from(
            new Set(
              classOptions
                .map(opt => opt.min_level)
                .filter((lvl): lvl is number => typeof lvl === 'number' && lvl > 0)
            )
          ).sort((a, b) => a - b);

          const query = optionSearch.trim().toLowerCase();
          const filteredOptions = classOptions.filter(opt => {
            if (optionPoolFilter !== 'all' && (opt.subcategory || 'general') !== optionPoolFilter) {
              return false;
            }
            if (optionMaxLevel !== 'all' && (opt.min_level ?? 1) > Number(optionMaxLevel)) {
              return false;
            }
            if (query) {
              return (
                opt.title.toLowerCase().includes(query) ||
                (opt.summary && opt.summary.toLowerCase().includes(query)) ||
                (opt.prerequisite && opt.prerequisite.toLowerCase().includes(query)) ||
                (opt.degree && opt.degree.toLowerCase().includes(query))
              );
            }
            return true;
          });

          const groupedMap = new Map<string, ArchiveEntry[]>();
          for (const opt of filteredOptions) {
            const key = opt.subcategory || 'general';
            const existing = groupedMap.get(key) || [];
            existing.push(opt);
            groupedMap.set(key, existing);
          }

          const orderedKeys = allPoolKeys.filter(key => groupedMap.has(key));

          const formatPoolTitle = (subcat: string): string => {
            if (CLASS_OPTION_POOL_META[subcat]) return CLASS_OPTION_POOL_META[subcat].label;
            const poolIndex = poolBySubcat.get(subcat);
            if (poolIndex?.title) return poolIndex.title;
            return subcat
              .split('-')
              .map(w => w.charAt(0).toUpperCase() + w.slice(1))
              .join(' ');
          };

          return (
            <div className="space-y-5">
              {/* Filter Bar: Pool Tabs + Search + Sort + Level Cap */}
              <div className="space-y-3 border-b border-stone-800 pb-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="text-xs text-stone-400">
                    {isWarlockClass
                      ? 'Browse Warlock Pact customization pools across Eldritch Invocations, Pact Foci, Eldritch Familiars, and Elder Arcana.'
                      : isClericClass
                      ? 'Sacred Callings are chosen by Alternate Clerics at 1st level and evolve automatically at 7th and 14th levels.'
                      : `Specialized option pools and selectable features for ${entry.title}.`}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        placeholder={isWarlockClass ? 'Filter pact options...' : isClericClass ? 'Filter callings...' : 'Filter options...'}
                        value={optionSearch}
                        onChange={(e) => setOptionSearch(e.target.value)}
                        aria-label="Filter class options"
                        className="bg-stone-950 border border-stone-800 rounded-xs pl-8 pr-3 py-1.5 text-xs text-stone-200 placeholder-stone-500 focus:border-amber-500 focus:outline-none w-44 sm:w-52"
                      />
                    </div>

                    {hasOptionLevels && (
                      <button
                        type="button"
                        onClick={() => setOptionSort(prev => (prev === 'level' ? 'alpha' : 'level'))}
                        className="inline-flex items-center gap-1.5 bg-stone-950 border border-stone-800 hover:border-amber-500/50 text-xs text-stone-200 hover:text-amber-300 rounded-xs px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        title="Toggle sort order between Minimum Level and Alphabetical"
                      >
                        <ArrowUpDown className="w-3.5 h-3.5 text-amber-400" />
                        <span>{optionSort === 'level' ? 'Sort: Level' : 'Sort: A–Z'}</span>
                      </button>
                    )}

                    {availableOptionLevels.length > 1 && (
                      <select
                        value={optionMaxLevel}
                        onChange={(e) => setOptionMaxLevel(e.target.value)}
                        aria-label="Filter class options by level"
                        className="bg-stone-950 border border-stone-800 text-xs text-stone-300 rounded-xs px-2.5 py-1.5 focus:border-amber-500 focus:outline-none cursor-pointer"
                      >
                        <option value="all">All Levels</option>
                        {availableOptionLevels.map(lvl => (
                          <option key={lvl} value={String(lvl)}>
                            Up to Lv {lvl}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                {/* Segmented Pool Filter Strip */}
                {allPoolKeys.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setOptionPoolFilter('all')}
                      className={`px-3 py-1.5 rounded-xs text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        optionPoolFilter === 'all'
                          ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                          : 'bg-stone-950 border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
                      }`}
                    >
                      All Pools (<span className="font-mono tabular-nums">{classOptions.length}</span>)
                    </button>
                    {allPoolKeys.map(subcat => (
                      <button
                        key={subcat}
                        type="button"
                        onClick={() => setOptionPoolFilter(subcat)}
                        className={`px-3 py-1.5 rounded-xs text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          optionPoolFilter === subcat
                            ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                            : 'bg-stone-950 border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
                        }`}
                      >
                        {formatPoolTitle(subcat)} (<span className="font-mono tabular-nums">{poolCounts.get(subcat) || 0}</span>)
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {orderedKeys.length === 0 ? (
                <div className="py-8 text-center text-xs text-stone-400 space-y-2">
                  <div>No options match the current pool, level, or search filters.</div>
                  {(optionPoolFilter !== 'all' || optionMaxLevel !== 'all' || optionSearch) && (
                    <button
                      type="button"
                      onClick={() => {
                        setOptionPoolFilter('all');
                        setOptionMaxLevel('all');
                        setOptionSearch('');
                      }}
                      className="text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  )}
                </div>
              ) : (
                orderedKeys.map(subcat => {
                  const items = (groupedMap.get(subcat) || []).slice().sort((a, b) => {
                    if (hasOptionLevels && optionSort === 'level') {
                      const lvlA = a.min_level ?? 99;
                      const lvlB = b.min_level ?? 99;
                      if (lvlA !== lvlB) return lvlA - lvlB;
                    }
                    return a.title.localeCompare(b.title);
                  });
                  const poolIndex = poolBySubcat.get(subcat);
                  const sectionLabel = formatPoolTitle(subcat);

                  return (
                    <div key={subcat} className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800/80 pb-2">
                        <div className="flex items-baseline gap-2">
                          <h3 className="font-fantasy font-bold text-stone-100 text-base">
                            {sectionLabel}
                          </h3>
                          <span className="text-xs text-stone-400 font-mono tabular-nums">
                            · {items.length}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          {subcat === 'familiars' && (
                            <button
                              type="button"
                              onClick={() => onNavigate('companions')}
                              className="text-xs text-violet-300 hover:text-violet-200 font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <span>Familiars &amp; Companions</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {poolIndex && (
                            <button
                              type="button"
                              onClick={() => onNavigate(poolIndex.id)}
                              className="text-xs text-amber-400 hover:text-amber-300 font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <span>View Catalogue</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[560px] overflow-y-auto pr-1">
                        {items.map(opt => {
                          const metaLine = [
                            opt.degree || null,
                            opt.prerequisite ? `Req: ${opt.prerequisite}` : null
                          ]
                            .filter(Boolean)
                            .join(' · ');

                          return (
                            <button
                              key={opt.id}
                              onClick={() => onNavigate(opt.id)}
                              className="p-3.5 rounded-sm border border-stone-800 bg-stone-950 hover:border-amber-500/40 hover:bg-stone-800/40 text-left transition-all space-y-1.5 flex flex-col justify-between cursor-pointer"
                            >
                              <div className="space-y-1 w-full">
                                <div className="flex items-baseline justify-between gap-2">
                                  <div className="font-fantasy font-bold text-stone-100 text-sm">
                                    {opt.title}
                                  </div>
                                  {typeof opt.min_level === 'number' && (
                                    <span className="text-[11px] font-mono tabular-nums font-semibold text-amber-300 shrink-0 whitespace-nowrap">
                                      Lv {opt.min_level}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-stone-400 line-clamp-2 leading-relaxed">
                                  {cleanFlavorText(opt.summary) || 'View mechanics and prerequisites.'}
                                </p>
                              </div>
                              {metaLine && (
                                <div className="text-[11px] text-amber-400/80 pt-1.5 border-t border-stone-800/60 truncate w-full">
                                  {metaLine}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          );
        })()}

        {/* Tab 4: Contextual Backlinks Explorer (reachable and reversible on ALL folios, fixing non-class dead-end) */}
        {effectiveTab === 'backlinks' && enrichedBacklinks.length > 0 && (() => {
          const filteredBacklinks = enrichedBacklinks.filter(item => {
            if (backlinkCategory !== 'all' && item.category !== backlinkCategory) return false;
            if (backlinkSearch.trim()) {
              const q = backlinkSearch.toLowerCase().trim();
              const snippetText = item.snippet
                ? `${item.snippet.before}${item.snippet.match}${item.snippet.after}`.toLowerCase()
                : '';
              return (
                item.title.toLowerCase().includes(q) ||
                item.category.toLowerCase().includes(q) ||
                (item.linked?.parentClass || '').toLowerCase().includes(q) ||
                snippetText.includes(q)
              );
            }
            return true;
          });

          const hasTabBar = isClass || (isSubclass && classSpells.length > 0);

          return (
            <div className="space-y-4 font-sans">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-800/85">
                <div className="flex items-center gap-3">
                  {!hasTabBar && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('content')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xs border border-amber-500/45 bg-[#1a1510] hover:border-amber-400 text-xs font-medium text-amber-200 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Return to Folio</span>
                    </button>
                  )}
                  <div className="text-xs text-stone-300">
                    <span className="font-mono tabular-nums text-amber-300">{filteredBacklinks.length}</span>
                    {filteredBacklinks.length !== enrichedBacklinks.length && (
                      <span className="text-stone-500"> / {enrichedBacklinks.length}</span>
                    )}{' '}
                    folios citing <span className="font-medium text-stone-100">{entry.title}</span>
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={backlinkSearch}
                    onChange={e => setBacklinkSearch(e.target.value)}
                    placeholder="Filter citations..."
                    className="bg-[#0b0908] border border-stone-800 focus:border-amber-500/60 rounded-xs pl-8 pr-6 py-1.5 text-xs text-stone-200 placeholder-stone-500 focus:outline-none w-48 sm:w-56"
                  />
                  {backlinkSearch && (
                    <button
                      type="button"
                      onClick={() => setBacklinkSearch('')}
                      aria-label="Clear citation search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-200 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {backlinkCategories.length > 1 && (
                <div className="flex flex-wrap gap-px bg-stone-800/80 border border-stone-800/90">
                  <button
                    type="button"
                    onClick={() => setBacklinkCategory('all')}
                    className={`px-2.5 py-1.5 text-[11px] transition-colors cursor-pointer flex items-center gap-1.5 ${
                      backlinkCategory === 'all'
                        ? 'bg-[#1a1510] text-amber-200 font-medium'
                        : 'bg-[#0b0908] text-stone-400 hover:text-stone-200 hover:bg-[#13100d]'
                    }`}
                  >
                    <span>All</span>
                    <span className="font-mono tabular-nums text-[10px] opacity-75">{enrichedBacklinks.length}</span>
                  </button>
                  {backlinkCategories.map(([cat, count]) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setBacklinkCategory(cat)}
                      className={`px-2.5 py-1.5 text-[11px] capitalize transition-colors cursor-pointer flex items-center gap-1.5 ${
                        backlinkCategory === cat
                          ? 'bg-[#1a1510] text-amber-200 font-medium'
                          : 'bg-[#0b0908] text-stone-400 hover:text-stone-200 hover:bg-[#13100d]'
                      }`}
                    >
                      <span>{cat.replace(/-/g, ' ')}</span>
                      <span className="font-mono tabular-nums text-[10px] opacity-75">{count}</span>
                    </button>
                  ))}
                </div>
              )}

              {filteredBacklinks.length === 0 ? (
                <div className="py-10 text-center text-xs font-serif italic text-stone-400 border border-stone-800/80 bg-[#0d0b09]">
                  No citing folios match that filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-stone-800/75 border border-stone-800/90">
                  {filteredBacklinks.map(({ linkId, linked, title, category, isStrahdLink, snippet }) => (
                    <button
                      key={linkId}
                      type="button"
                      onClick={() => onNavigate(linkId)}
                      className={`p-3.5 text-left transition-colors flex flex-col justify-between gap-1.5 group cursor-pointer ${
                        isStrahdLink
                          ? 'bg-[#120c0d] hover:bg-[#1a1012]'
                          : 'bg-[#0f0d0b] hover:bg-[#171310]'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-medium text-[13px] text-stone-100 group-hover:text-amber-200 transition-colors truncate">
                          {title}
                        </span>
                        <span className="text-[10px] font-mono text-stone-500 capitalize shrink-0">
                          {linked?.parentClass ? `${linked.parentClass} · ` : ''}
                          {category.replace(/-/g, ' ')}
                        </span>
                      </div>
                      {snippet && (
                        <p className="text-[11.5px] font-serif text-stone-400 leading-snug line-clamp-2">
                          {snippet.before}
                          {snippet.match && (
                            <mark className="bg-amber-500/15 text-amber-200 px-0.5 rounded-xs not-italic">
                              {snippet.match}
                            </mark>
                          )}
                          {snippet.after}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* Sequential Book-Style Chapter Pager ([ / ] keyboard shortcuts) */}
        {siblingFolios && effectiveTab === 'content' && (
          <nav
            aria-label="Chapter pagination"
            className="-mx-6 -mb-6 md:-mx-10 md:-mb-10 mt-8 border-t border-stone-800/90 grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-px bg-stone-800/80 font-sans print:hidden"
          >
            {siblingFolios.prev ? (
              <button
                type="button"
                onClick={() => onNavigate(siblingFolios.prev!.id)}
                className="bg-[#0e0c0a] hover:bg-[#161310] px-5 py-3.5 text-left transition-colors group cursor-pointer min-w-0"
              >
                <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-stone-500 group-hover:text-amber-300/85">
                  <ChevronLeft className="w-3 h-3" />
                  <span>Previous</span>
                  <kbd className="hidden lg:inline ml-1 px-1 py-px rounded-xs border border-stone-800 bg-[#090807] text-[9px] text-stone-500">
                    [
                  </kbd>
                </div>
                <div className="font-fantasy text-sm font-medium text-stone-200 group-hover:text-amber-200 truncate mt-0.5">
                  {siblingFolios.prev.title}
                </div>
              </button>
            ) : (
              <div className="bg-[#0b0908] px-5 py-3.5 hidden sm:flex items-center text-[11px] font-serif italic text-stone-600">
                Opening folio
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate(siblingFolios.indexRoute)}
              title={`Browse ${siblingFolios.chapterLabel}`}
              className="bg-[#0c0a08] hover:bg-[#15120f] px-4 py-2.5 sm:py-3.5 flex flex-col items-center justify-center text-center transition-colors cursor-pointer"
            >
              <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-amber-300/80 whitespace-nowrap">
                {siblingFolios.chapterLabel}
              </span>
              <span className="text-[10px] font-mono tabular-nums text-stone-500 mt-0.5">
                {siblingFolios.index} / {siblingFolios.total}
              </span>
            </button>

            {siblingFolios.next ? (
              <button
                type="button"
                onClick={() => onNavigate(siblingFolios.next!.id)}
                className="bg-[#0e0c0a] hover:bg-[#161310] px-5 py-3.5 text-right transition-colors group cursor-pointer min-w-0"
              >
                <div className="flex items-center justify-end gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-stone-500 group-hover:text-amber-300/85">
                  <kbd className="hidden lg:inline mr-1 px-1 py-px rounded-xs border border-stone-800 bg-[#090807] text-[9px] text-stone-500">
                    ]
                  </kbd>
                  <span>Next</span>
                  <ChevronRight className="w-3 h-3" />
                </div>
                <div className="font-fantasy text-sm font-medium text-stone-200 group-hover:text-amber-200 truncate mt-0.5">
                  {siblingFolios.next.title}
                </div>
              </button>
            ) : (
              <div className="bg-[#0b0908] px-5 py-3.5 hidden sm:flex items-center justify-end text-[11px] font-serif italic text-stone-600">
                Final folio
              </div>
            )}
          </nav>
        )}
      </div>
      </div>

      {hasOutline && (
        <PageGuideDesktop
          entryId={entry.id}
          headings={documentHeadings}
          activeSlug={activeHeadingSlug}
          readProgressPct={readProgressPct}
          readingMinutes={readingMinutes}
          isStrahd={isStrahd}
          quickLinks={pageGuideQuickLinks}
          onJumpToSection={jumpToSection}
        />
      )}
    </div>
  );
};
