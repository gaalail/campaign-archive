import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  archiveDb,
  getSourceBadgeInfo,
  getSpellLevelLabel,
  getAllMonsters,
  getAllFamiliarsAndCompanions,
  isCompanionEntry,
  getRecentEntryIds,
  clearRecentEntries,
  getEntryById,
  getCampaignDisplayName
} from '../utils/archiveUtils';
import { ArchiveEntry } from '../types/archive';
import {
  Search,
  X,
  BookOpen,
  Shield,
  Flame,
  ArrowRight,
  Clock
} from 'lucide-react';
import { GothicBat, DragonShield, CrossedSwords, SpellTome, PantheonCrest, D20GothicIcon } from './GothicIcons';
import { DeitySymbolCrest } from './DeitySymbolCrest';
import { useOptionalDice } from './DiceRoller';

export interface ParsedDiceCommand {
  formula: string;
  label?: string;
}

const DICE_COMMAND_REGEX =
  /^(?:(?:\/?r(?:oll)?)\s+)?((?:\d*d\d+(?:(?:kh|kl)\d+)?)(?:\s*[+-]\s*(?:\d*d\d+(?:(?:kh|kl)\d+)?|\d+))*)(?:\s+([A-Za-z][A-Za-z0-9\s'’\-:()]*))?$/i;

export function parseDiceCommandInput(raw: string): ParsedDiceCommand | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = trimmed.match(DICE_COMMAND_REGEX);
  if (!match) return null;
  const formula = match[1].replace(/\s+/g, '');
  if (!/\d*d\d+/i.test(formula)) return null;
  const label = match[2]?.trim() || undefined;
  return { formula, label };
}

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (id: string) => void;
}

type FilterCategory =
  | 'all'
  | 'spells'
  | 'monsters'
  | 'companions'
  | 'items'
  | 'rules'
  | 'classes'
  | 'subclasses'
  | 'races'
  | 'backgrounds'
  | 'feats'
  | 'fighting-styles'
  | 'class-options'
  | 'campaigns'
  | 'pantheons';

function buildEntrySearchMeta(e: ArchiveEntry): string {
  const parts: string[] = [];
  if (e.subcategory) parts.push(e.subcategory);
  if (e.parentClass) parts.push(e.parentClass);
  if (e.source) parts.push(e.source);
  if (e.prerequisite) parts.push(e.prerequisite);
  if (e.degree) parts.push(e.degree);
  if (typeof e.min_level === 'number') parts.push(`level ${e.min_level} lv ${e.min_level}`);
  if (Array.isArray(e.tags) && e.tags.length > 0) parts.push(e.tags.join(' '));
  if (e.campaign_id) parts.push(e.campaign_id, getCampaignDisplayName(e.campaign_id));

  if (e.category === 'spells') {
    parts.push(getSpellLevelLabel(e.level));
    if (e.school) parts.push(e.school);
    if (Array.isArray(e.classes) && e.classes.length > 0) parts.push(e.classes.join(' '));
    if (Array.isArray(e.subclass_spell_lists) && e.subclass_spell_lists.length > 0) {
      parts.push(e.subclass_spell_lists.join(' '));
    }
    if (e.casting_time) parts.push(e.casting_time);
    if (e.ritual) parts.push('ritual');
    if (e.concentration) parts.push('concentration');
  } else if (e.category === 'pantheons') {
    if (e.pantheon) parts.push(e.pantheon);
    if (e.divine_rank) parts.push(e.divine_rank);
    if (e.alignment) parts.push(e.alignment);
    if (e.favored_weapon) parts.push(e.favored_weapon);
    if (e.symbol) parts.push(e.symbol);
    if (e.sin) parts.push(e.sin);
    if (e.virtue) parts.push(e.virtue);
    if (e.harbinger) parts.push(e.harbinger);
    if (e.element) parts.push(e.element);
    if (Array.isArray(e.domains) && e.domains.length > 0) parts.push(e.domains.join(' '));
    if (Array.isArray(e.portfolios) && e.portfolios.length > 0) parts.push(e.portfolios.join(' '));
  } else if (e.category === 'monsters' || isCompanionEntry(e)) {
    if (e.cr !== undefined && e.cr !== null) parts.push(`cr ${e.cr}`);
    if (e.monster_type) parts.push(e.monster_type);
    if (e.creature_role) parts.push(e.creature_role);
    if (e.size) parts.push(e.size);
    if (e.alignment) parts.push(e.alignment);
  } else if (e.category === 'items') {
    if (e.rarity) parts.push(e.rarity);
    if (e.item_type) parts.push(e.item_type);
    if (e.attunement) parts.push('attunement');
  }

  return parts.join(' ').toLowerCase();
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  onNavigate
}) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FilterCategory>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const dice = useOptionalDice();
  const parsedDiceCommand = useMemo(() => parseDiceCommandInput(query), [query]);
  const hasDiceAction = Boolean(parsedDiceCommand && dice);

  // Auto focus & refresh recent trail on open
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setRecentIds(getRecentEntryIds());
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  // Global Ctrl+K / Cmd+K & Escape handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) {
          onClose();
        }
      }
      if (isOpen && e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Category counts
  const counts = useMemo(() => {
    const total = archiveDb.entries.filter(e => !e.id.endsWith('/index')).length;
    const spells = archiveDb.entries.filter(e => e.category === 'spells' && !e.id.endsWith('/index')).length;
    const monsters = getAllMonsters().length;
    const companions = getAllFamiliarsAndCompanions().length;
    const items = archiveDb.entries.filter(e => e.category === 'items' && !e.id.endsWith('/index')).length;
    const rules = archiveDb.entries.filter(e => e.category === 'rules' && !e.id.endsWith('/index')).length;
    const classes = archiveDb.entries.filter(e => e.category === 'classes' && !e.id.endsWith('/index')).length;
    const subclasses = archiveDb.entries.filter(e => e.category === 'subclasses' && !e.id.endsWith('/index')).length;
    const races = archiveDb.entries.filter(e => e.category === 'races' && !e.id.endsWith('/index')).length;
    const backgrounds = archiveDb.entries.filter(e => e.category === 'backgrounds' && !e.id.endsWith('/index')).length;
    const feats = archiveDb.entries.filter(e => e.category === 'feats' && !e.id.endsWith('/index')).length;
    const fightingStyles = archiveDb.entries.filter(e => e.category === 'fighting-styles' && !e.id.endsWith('/index')).length;
    const classOptions = archiveDb.entries.filter(e => e.category === 'class-options' && !e.id.endsWith('/index') && !isCompanionEntry(e)).length;
    const campaigns = archiveDb.entries.filter(e => e.category === 'campaigns' && !e.id.endsWith('/index')).length;
    const pantheons = archiveDb.entries.filter(e => e.category === 'pantheons' && !e.id.endsWith('/index')).length;
    return {
      total,
      spells,
      monsters,
      companions,
      items,
      rules,
      classes,
      subclasses,
      races,
      backgrounds,
      feats,
      fightingStyles,
      classOptions,
      campaigns,
      pantheons
    };
  }, []);

  // Primary interactive tools pool
  const toolShortcuts: ArchiveEntry[] = useMemo(() => [
    {
      id: 'builder',
      title: 'Character Builder & Armory',
      path: 'character-builder',
      category: 'classes',
      subcategory: 'Creation Tool',
      parentClass: null,
      summary: 'Interactive 6-step hero creator with live-calc HUD, 27-pt buy, click-to-roll sheet, and exports.',
      source: 'Codex Tool',
      source_type: 'SRD',
      entity_type: 'tool',
      tags: ['character', 'builder', 'creator', 'sheet', 'hero', 'statblock', 'rolls'],
      aliases: ['character builder', 'hero creator', 'sheet builder'],
      content_status: 'complete',
      frontmatter: {},
      body: '',
      wikilinks: []
    },
    {
      id: 'graph',
      title: 'Knowledge Graph (Interactive Network)',
      path: 'knowledge-graph',
      category: 'rules',
      subcategory: 'Cosmic Network',
      parentClass: null,
      summary: 'Force-directed visual network mapping connections between classes, subclasses, spells, monsters, and campaigns.',
      source: 'Codex Tool',
      source_type: 'SRD',
      entity_type: 'tool',
      tags: ['graph', 'network', 'map', 'relationships', 'visual', 'nodes'],
      aliases: ['knowledge graph', 'codex graph', 'network map'],
      content_status: 'complete',
      frontmatter: {},
      body: '',
      wikilinks: []
    },
    {
      id: 'spells',
      title: 'Grimoire (Spellbook Catalogue)',
      path: 'spells',
      category: 'spells',
      subcategory: 'All Circles',
      parentClass: null,
      summary: 'Search, filter, and cast spells from cantrips to 9th-level across all spellcasting classes.',
      source: 'Codex Grimoire',
      source_type: 'SRD',
      entity_type: 'catalogue',
      tags: ['spells', 'grimoire', 'magic', 'casting', 'slots', 'cantrip'],
      aliases: ['spellbook', 'grimoire', 'spells catalogue'],
      content_status: 'complete',
      frontmatter: {},
      body: '',
      wikilinks: []
    },
    {
      id: 'monsters',
      title: 'Bestiary (Creatures & NPC Statblocks)',
      path: 'monsters',
      category: 'monsters',
      subcategory: 'All CRs',
      parentClass: null,
      summary: 'Filtered compendium of undead, fiends, dragons, and beasts with interactive dice-rollable statblocks.',
      source: 'Codex Bestiary',
      source_type: 'SRD',
      entity_type: 'catalogue',
      tags: ['monsters', 'bestiary', 'creatures', 'statblock', 'cr'],
      aliases: ['bestiary', 'monster manual', 'creatures'],
      content_status: 'complete',
      frontmatter: {},
      body: '',
      wikilinks: []
    },
    {
      id: 'companions',
      title: 'Familiars & Companions',
      path: 'companions',
      category: 'class-options',
      subcategory: 'Summons & Familiars',
      parentClass: null,
      creature_role: 'companion',
      summary: 'Player-accessible familiars, pact companions, and summoned forms linked directly to the spells and features that grant them.',
      source: 'Codex Bestiary',
      source_type: 'SRD',
      entity_type: 'catalogue',
      tags: ['familiars', 'companions', 'summons', 'witch', 'warlock', 'statblock'],
      aliases: ['familiars', 'companions', 'familiars and companions'],
      content_status: 'complete',
      frontmatter: {},
      body: '',
      wikilinks: []
    },
    {
      id: 'items',
      title: 'Armory & Magic Items Catalogue',
      path: 'items',
      category: 'items',
      subcategory: 'Magic Relics',
      parentClass: null,
      summary: 'Browse enchanted weapons, armor, rings, potions, scrolls, and wondrous artifacts sorted by rarity.',
      source: 'Codex Armory',
      source_type: 'SRD',
      entity_type: 'catalogue',
      tags: ['items', 'weapons', 'armor', 'magic items', 'relics', 'artifacts', 'loot'],
      aliases: ['magic items', 'armory', 'items catalogue'],
      content_status: 'complete',
      frontmatter: {},
      body: '',
      wikilinks: []
    },
    {
      id: 'campaigns',
      title: 'Campaign Worlds & Gothic Chronicles',
      path: 'campaigns',
      category: 'campaigns',
      subcategory: 'Setting Hub',
      parentClass: null,
      summary: 'Explore Barovia, Curse of Strahd alterations to magic, Ra Golvek, and Vyrun campaign archives.',
      source: 'Campaigns Hub',
      source_type: 'campaign-original',
      entity_type: 'catalogue',
      tags: ['campaigns', 'barovia', 'strahd', 'ra golvek', 'vyrun', 'worlds'],
      aliases: ['campaigns', 'campaign hub', 'settings'],
      content_status: 'complete',
      frontmatter: {},
      body: '',
      wikilinks: []
    },
    {
      id: 'pantheons',
      title: 'Pantheons & Deities',
      path: 'pantheons',
      category: 'pantheons',
      subcategory: 'Cosmology & Worship',
      parentClass: null,
      summary: 'Browse campaign-specific deities, divine domains, holy symbols, and recommended oaths across all realms.',
      source: 'Codex Cosmology',
      source_type: 'campaign-original',
      entity_type: 'catalogue',
      tags: ['pantheons', 'deities', 'gods', 'religion', 'domains', 'cleric', 'paladin'],
      aliases: ['pantheons', 'deities', 'gods'],
      content_status: 'complete',
      frontmatter: {},
      body: '',
      wikilinks: []
    }
  ], []);

  const searchIndex = useMemo(() => {
    const basePool = [...toolShortcuts, ...archiveDb.entries.filter(e => !e.id.endsWith('/index'))];
    return basePool.map(entry => ({
      entry,
      titleLower: entry.title.toLowerCase(),
      aliasesLower: (entry.aliases || []).map(a => String(a).toLowerCase()),
      metaLower: buildEntrySearchMeta(entry),
      summaryLower: (entry.summary || '').toLowerCase(),
      bodyLower: (entry.body || '').toLowerCase()
    }));
  }, [toolShortcuts]);

  const recentEntries = useMemo(() => {
    const resolved: ArchiveEntry[] = [];
    const seen = new Set<string>();
    for (const id of recentIds) {
      const found = toolShortcuts.find(t => t.id === id) || getEntryById(id);
      if (found && !seen.has(found.id) && found.id !== 'index') {
        seen.add(found.id);
        resolved.push(found);
      }
      if (resolved.length >= 6) break;
    }
    return resolved;
  }, [recentIds, toolShortcuts]);

  const { results, recentSectionCount } = useMemo(() => {
    const cleanQ = query.trim().toLowerCase();
    let pool = searchIndex;

    if (categoryFilter === 'monsters') {
      pool = pool.filter(item => item.entry.category === 'monsters' && !isCompanionEntry(item.entry));
    } else if (categoryFilter === 'companions') {
      pool = pool.filter(item => item.entry.id === 'companions' || isCompanionEntry(item.entry));
    } else if (categoryFilter === 'class-options') {
      pool = pool.filter(item => item.entry.category === 'class-options' && !isCompanionEntry(item.entry));
    } else if (categoryFilter !== 'all') {
      pool = pool.filter(item => item.entry.category === categoryFilter);
    }

    if (!cleanQ) {
      if (categoryFilter === 'all' && recentEntries.length > 0) {
        const recentSet = new Set(recentEntries.map(e => e.id));
        const remainingTools = toolShortcuts.filter(t => !recentSet.has(t.id));
        return {
          results: [...recentEntries, ...remainingTools].slice(0, 14),
          recentSectionCount: recentEntries.length
        };
      }
      return {
        results: pool.slice(0, 15).map(item => item.entry),
        recentSectionCount: 0
      };
    }

    const tokens = cleanQ.split(/\s+/).filter(Boolean);
    const scored: { entry: ArchiveEntry; score: number }[] = [];

    for (const item of pool) {
      const { entry, titleLower, aliasesLower, metaLower, summaryLower, bodyLower } = item;
      let score = 0;

      if (titleLower === cleanQ) {
        score = 1000;
      } else if (titleLower.startsWith(cleanQ)) {
        score = 620;
      } else if (titleLower.includes(cleanQ)) {
        score = 360;
      } else if (aliasesLower.some(a => a === cleanQ)) {
        score = 320;
      } else if (aliasesLower.some(a => a.includes(cleanQ))) {
        score = 220;
      }

      // Multi-token structured & body matching
      let tokenScore = 0;
      let allTokensMatched = true;
      for (const tok of tokens) {
        if (titleLower.includes(tok)) {
          tokenScore += 140;
        } else if (aliasesLower.some(a => a.includes(tok))) {
          tokenScore += 95;
        } else if (metaLower.includes(tok)) {
          tokenScore += 75;
        } else if (summaryLower.includes(tok)) {
          tokenScore += 45;
        } else if (bodyLower.includes(tok)) {
          tokenScore += 18;
        } else {
          allTokensMatched = false;
          break;
        }
      }

      if (allTokensMatched) {
        score = Math.max(score, tokenScore);
      }

      if (score > 0) {
        scored.push({ entry, score });
      }
    }

    scored.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title));
    return {
      results: scored.slice(0, 40).map(s => s.entry),
      recentSectionCount: 0
    };
  }, [query, categoryFilter, searchIndex, recentEntries, toolShortcuts]);

  const totalNavItems = (hasDiceAction ? 1 : 0) + results.length;

  // Keep selected index in bounds
  useEffect(() => {
    setSelectedIndex(0);
  }, [query, categoryFilter]);

  const executeDiceRoll = () => {
    if (!hasDiceAction || !parsedDiceCommand || !dice) return;
    dice.roll(parsedDiceCommand.formula, parsedDiceCommand.label || 'Quick Roll');
    onClose();
  };

  // Keyboard navigation inside modal
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => {
        const next = (prev + 1) % Math.max(1, totalNavItems);
        scrollToIndex(next);
        return next;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => {
        const next = (prev - 1 + Math.max(1, totalNavItems)) % Math.max(1, totalNavItems);
        scrollToIndex(next);
        return next;
      });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (hasDiceAction && (selectedIndex === 0 || results.length === 0)) {
        executeDiceRoll();
        return;
      }
      const entryIdx = hasDiceAction ? selectedIndex - 1 : selectedIndex;
      if (results[entryIdx]) {
        const picked = results[entryIdx];
        onNavigate(
          picked.id === 'character-builder' && picked.entity_type !== 'tool'
            ? 'guide/character-builder'
            : picked.id
        );
        onClose();
      }
    }
  };

  const scrollToIndex = (index: number) => {
    if (!listRef.current) return;
    const items = listRef.current.querySelectorAll('[data-result-item]');
    if (items[index]) {
      items[index].scrollIntoView({ block: 'nearest' });
    }
  };

  if (!isOpen) return null;

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'spells':
        return <SpellTome className="w-4 h-4 text-violet-400 shrink-0" />;
      case 'monsters':
        return <GothicBat className="w-4 h-4 text-rose-400 shrink-0" />;
      case 'items':
        return <DragonShield className="w-4 h-4 text-amber-400 shrink-0" />;
      case 'classes':
      case 'subclasses':
      case 'fighting-styles':
        return <CrossedSwords className="w-4 h-4 text-rose-400 shrink-0" />;
      case 'races':
      case 'backgrounds':
      case 'feats':
      case 'class-options':
        return <Shield className="w-4 h-4 text-amber-300 shrink-0" />;
      case 'rules':
        return <BookOpen className="w-4 h-4 text-cyan-300 shrink-0" />;
      case 'campaigns':
        return <Flame className="w-4 h-4 text-amber-500 shrink-0" />;
      case 'pantheons':
        return <PantheonCrest className="w-4 h-4 text-amber-300 shrink-0" />;
      default:
        return <Shield className="w-4 h-4 text-stone-400 shrink-0" />;
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center pt-10 sm:pt-20 px-3 bg-stone-950/80 backdrop-blur-md animate-in fade-in duration-150"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search Campaign Archive"
        onClick={e => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#0f0d0b] border border-stone-800 rounded-sm shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
      >
        {/* Search Input Bar */}
        <div className="p-3.5 bg-[#0b0908] border-b border-stone-800 flex items-center gap-3">
          <Search className="w-5 h-5 text-amber-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search titles, spell schools, CR, rules — or roll 2d6+4 (Ctrl+K)..."
            aria-label="Search Campaign Archive or Roll Dice"
            className="flex-1 bg-transparent text-stone-100 placeholder:text-stone-500 text-sm md:text-base font-sans focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="p-1 text-stone-400 hover:text-stone-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <span className="text-[10px] text-stone-400 font-mono px-1.5 py-0.5 rounded border border-stone-800 bg-stone-900">
            ESC
          </span>
        </div>

        {/* Category Filters Row */}
        <div className="px-3.5 py-2 bg-stone-950/70 border-b border-stone-800 flex items-center gap-1.5 overflow-x-auto text-[11px] font-sans">
          {[
            { id: 'all', label: `All (${counts.total})` },
            { id: 'spells', label: `Spells (${counts.spells})` },
            { id: 'monsters', label: `Monsters (${counts.monsters})` },
            { id: 'companions', label: `Familiars (${counts.companions})` },
            { id: 'items', label: `Items (${counts.items})` },
            { id: 'classes', label: `Classes (${counts.classes})` },
            { id: 'subclasses', label: `Subclasses (${counts.subclasses})` },
            { id: 'races', label: `Races (${counts.races})` },
            { id: 'feats', label: `Feats (${counts.feats})` },
            { id: 'backgrounds', label: `Backgrounds (${counts.backgrounds})` },
            { id: 'fighting-styles', label: `Styles (${counts.fightingStyles})` },
            { id: 'class-options', label: `Options (${counts.classOptions})` },
            { id: 'rules', label: `Rules (${counts.rules})` },
            { id: 'pantheons', label: `Pantheons (${counts.pantheons})` },
            { id: 'campaigns', label: `Campaigns (${counts.campaigns})` }
          ].map(cat => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id as FilterCategory)}
              className={`px-2.5 py-1 rounded-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer font-mono tabular-nums ${
                categoryFilter === cat.id
                  ? 'bg-amber-600 text-stone-950 font-bold'
                  : 'bg-stone-800/70 text-stone-300 hover:bg-stone-800 hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Quick Launch Suggestions when query is empty */}
        {!query && (
          <div className="px-3.5 py-2.5 bg-stone-950/40 border-b border-stone-800/80">
            <div className="text-[10px] uppercase tracking-wider font-sans font-bold text-stone-400 mb-1.5">
              Quick Portals
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {[
                { id: 'spells', label: 'Grimoire (Spells)', icon: <SpellTome className="w-3.5 h-3.5 text-violet-400" /> },
                { id: 'monsters', label: 'Bestiary (Monsters)', icon: <GothicBat className="w-3.5 h-3.5 text-rose-400" /> },
                { id: 'items', label: 'Armory & Relics', icon: <DragonShield className="w-3.5 h-3.5 text-amber-400" /> },
                { id: 'builder', label: 'Character Builder', icon: <CrossedSwords className="w-3.5 h-3.5 text-amber-400" /> }
              ].map(portal => (
                <button
                  key={portal.id}
                  type="button"
                  onClick={() => {
                    onNavigate(portal.id);
                    onClose();
                  }}
                  className="p-2 rounded-xs bg-stone-900 border border-stone-800 hover:border-amber-700/60 hover:bg-stone-800/80 text-left flex items-center gap-2 text-xs font-sans text-stone-300 hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {portal.icon}
                  <span className="truncate">{portal.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Results List */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-2 space-y-1 font-sans">
          {hasDiceAction && parsedDiceCommand && (
            <div
              data-result-item
              onClick={executeDiceRoll}
              onMouseEnter={() => setSelectedIndex(0)}
              className={`p-3 rounded-sm cursor-pointer transition-colors flex items-center justify-between gap-3 ${
                selectedIndex === 0
                  ? 'bg-amber-600/20 border border-amber-500/60 text-white'
                  : 'bg-stone-950/70 hover:bg-stone-800/70 text-stone-200 border border-stone-800'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-xs bg-amber-950/60 border border-amber-700/60 shrink-0">
                  <D20GothicIcon className="w-4 h-4 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <div className="font-sans font-semibold text-stone-100 text-sm flex items-center gap-2 flex-wrap">
                    <span>Roll</span>
                    <code className="px-1.5 py-0.5 rounded bg-stone-950 border border-amber-800/60 font-mono tabular-nums text-amber-300 text-xs font-bold">
                      {parsedDiceCommand.formula}
                    </code>
                    {parsedDiceCommand.label && (
                      <span className="text-xs font-sans font-medium text-stone-300 truncate">
                        · {parsedDiceCommand.label}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-stone-400 font-sans mt-0.5">
                    Instant dice tray roll ({dice?.advMode && dice.advMode !== 'normal' ? `${dice.advMode} active` : 'normal roll'})
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[10px] px-2 py-0.5 rounded border border-amber-700/60 bg-amber-950/50 text-amber-200 font-mono font-bold whitespace-nowrap shrink-0">
                  Roll ↵
                </span>
              </div>
            </div>
          )}

          {results.length === 0 && !hasDiceAction ? (
            <div className="text-center py-12 text-stone-400 text-sm font-sans">
              <p>No archives matched &ldquo;{query}&rdquo;.</p>
              <p className="text-xs text-stone-400 mt-1">Try a title, spell school, CR, or a dice roll like <code className="font-mono text-amber-300">2d6+4</code>.</p>
            </div>
          ) : (
            results.map((entry, idx) => {
              const navIdx = hasDiceAction ? idx + 1 : idx;
              const isSelected = navIdx === selectedIndex;
              const badge = getSourceBadgeInfo(entry.source_type, entry.source);

              const showRecentHeader = recentSectionCount > 0 && idx === 0;
              const showExploreHeader = recentSectionCount > 0 && idx === recentSectionCount;

              // Secondary detail
              let metaHint = '';
              if (entry.category === 'spells') {
                metaHint = `${getSpellLevelLabel(entry.level)} • ${entry.school || 'Magic'}`;
              } else if (isCompanionEntry(entry)) {
                metaHint = `${entry.creature_role || 'Familiar'} • AC ${entry.ac ?? '—'}`;
              } else if (entry.category === 'monsters') {
                metaHint = `CR ${entry.cr ?? '—'} • ${entry.monster_type || entry.frontmatter?.type || 'Creature'}`;
              } else if (entry.category === 'items') {
                metaHint = `${entry.rarity || 'Common'} • ${entry.item_type || 'Item'}`;
              } else if (entry.category === 'classes') {
                metaHint = `Hit Die: ${entry.hit_die || 'd8'}`;
              } else if (entry.category === 'pantheons') {
                const doms = entry.domains?.slice(0, 2).join(', ');
                metaHint = [entry.alignment, doms].filter(Boolean).join(' • ');
              } else if (entry.subcategory) {
                metaHint = entry.parentClass ? `${entry.parentClass} • ${entry.subcategory}` : entry.subcategory;
              }

              return (
                <React.Fragment key={`${idx < recentSectionCount ? 'recent-' : ''}${entry.id}`}>
                  {showRecentHeader && (
                    <div className="px-2.5 pt-1 pb-1 flex items-center justify-between text-[10px] uppercase tracking-wider font-sans font-bold text-stone-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3 h-3 text-amber-400" />
                        <span>Recently Viewed</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          clearRecentEntries();
                          setRecentIds([]);
                        }}
                        className="text-[10px] font-sans font-medium normal-case text-stone-400 hover:text-amber-300 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Clear
                      </button>
                    </div>
                  )}

                  {showExploreHeader && (
                    <div className="px-2.5 pt-2.5 pb-1 text-[10px] uppercase tracking-wider font-sans font-bold text-stone-400 border-t border-stone-800/70 mt-1">
                      <span>Tools &amp; Compendium Views</span>
                    </div>
                  )}

                  <div
                    data-result-item
                    onClick={() => {
                      onNavigate(
                        entry.id === 'character-builder' && entry.entity_type !== 'tool'
                          ? 'guide/character-builder'
                          : entry.id
                      );
                      onClose();
                    }}
                    onMouseEnter={() => setSelectedIndex(navIdx)}
                    className={`p-2.5 rounded-xs cursor-pointer transition-colors flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#1d1711] border border-amber-500/45 text-white'
                        : 'hover:bg-stone-900/70 text-stone-300 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {entry.category === 'pantheons' &&
                      !entry.id.endsWith('/index') &&
                      entry.entity_type !== 'catalogue' ? (
                        <DeitySymbolCrest deity={entry} size="xs" decorative />
                      ) : (
                        <div className="p-1.5 rounded-xs bg-stone-950 border border-stone-800 shrink-0">
                          {getCategoryIcon(entry.category)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-sans font-semibold text-stone-100 text-sm truncate flex items-center gap-2">
                          <span>{entry.title}</span>
                          {metaHint && (
                            <span className="text-[11px] font-sans font-normal text-stone-400 truncate hidden sm:inline">
                              ({metaHint})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-stone-400 truncate font-sans">
                          <span className="capitalize text-amber-400/90 font-semibold mr-1.5">{entry.category}</span>
                          {entry.summary ? (
                            <span className="text-stone-400">{entry.summary}</span>
                          ) : (
                            <span className="font-mono text-[10px] text-stone-400">{entry.path}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border font-sans font-medium ${badge.bg} ${badge.text} ${badge.border}`}>
                        {badge.label}
                      </span>
                      {isSelected && (
                        <ArrowRight className="w-4 h-4 text-amber-400" />
                      )}
                    </div>
                  </div>
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* Footer Shortcut Bar */}
        <div className="p-2.5 bg-stone-950 border-t border-stone-800 flex items-center justify-between text-[11px] text-stone-400 font-mono tabular-nums">
          <div className="flex items-center gap-3">
            <span>↑↓ to navigate</span>
            <span>↵ to open</span>
            <span>ESC to close</span>
          </div>
          <span className="text-amber-400/90 font-mono tabular-nums">{results.length} results</span>
        </div>
      </div>
    </div>
  );
};
