import React, { useState, useMemo, useEffect } from 'react';
import { resolveWikilink, getSourceBadgeInfo, resolveVirtualRouteTarget } from '../utils/archiveUtils';
import { AlertTriangle, Info, Lightbulb, ShieldAlert, ChevronDown, ChevronRight, ExternalLink, Hash, Check } from 'lucide-react';
import { SpellCatalogue } from './SpellCatalogue';
import { CompendiumEmbed } from './CompendiumEmbed';
import { DndFleuronDivider, D20GothicIcon, CrossedSwords, TaperedRule } from './GothicIcons';
import { WikilinkHoverCard } from './WikilinkHoverCard';
import { useOptionalDice } from './DiceRoller';

export interface MarkdownHeading {
  level: 2 | 3;
  text: string;
  slug: string;
}

export function cleanHeadingLabel(raw: string): string {
  return String(raw || '')
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*\*|\*\*|___|\*|_/g, '')
    .trim();
}

export function extractMarkdownHeadings(content: string, suppressLeadingH1 = false): MarkdownHeading[] {
  if (!content) return [];
  const blocks = parseMarkdownBlocks(content);
  const renderedBlocks =
    suppressLeadingH1 && blocks.length > 0 && blocks[0].type === 'header' && blocks[0].level === 1
      ? blocks.slice(1)
      : blocks;

  const headings: MarkdownHeading[] = [];
  for (const b of renderedBlocks) {
    if (b.type === 'header' && (b.level === 2 || b.level === 3) && b.rawText && b.slug) {
      const label = cleanHeadingLabel(b.rawText);
      if (label) {
        headings.push({
          level: b.level,
          text: label,
          slug: b.slug
        });
      }
    }
  }
  return headings;
}

const MarkdownEntryContext = React.createContext<string | undefined>(undefined);

interface MarkdownViewProps {
  content: string;
  currentEntryId?: string;
  onNavigate: (entryId: string) => void;
  suppressLeadingH1?: boolean;
  dropCap?: boolean;
  textScale?: 'compact' | 'standard' | 'large';
}

export const MarkdownView: React.FC<MarkdownViewProps> = ({
  content,
  currentEntryId,
  onNavigate,
  suppressLeadingH1 = false,
  dropCap = false,
  textScale = 'standard',
}) => {
  const elements = parseMarkdownBlocks(content);
  const renderedElements =
    suppressLeadingH1 && elements.length > 0 && elements[0].type === 'header' && elements[0].level === 1
      ? elements.slice(1)
      : elements;

  const firstNarrativeIdx = dropCap
    ? renderedElements.findIndex(
        el =>
          el.type === 'paragraph' &&
          typeof el.rawText === 'string' &&
          !el.rawText.includes('\n') &&
          el.rawText.trim().length >= 90 &&
          /^[A-Z]/.test(el.rawText.trim())
      )
    : -1;

  const scaleClasses =
    textScale === 'compact'
      ? 'text-[13px] md:text-[14.5px] leading-[1.6] space-y-3'
      : textScale === 'large'
        ? 'text-[16px] md:text-[18px] leading-[1.82] space-y-5'
        : 'text-sm md:text-base leading-relaxed space-y-4';

  return (
    <MarkdownEntryContext.Provider value={currentEntryId}>
      <div className={`prose prose-invert max-w-none text-stone-300 ${scaleClasses}`}>
        {renderedElements.map((el, idx) => (
          <BlockRenderer
            key={`${currentEntryId || 'doc'}-${idx}-${el.type}`}
            block={el}
            currentEntryId={currentEntryId}
            onNavigate={onNavigate}
            applyDropCap={idx === firstNarrativeIdx}
          />
        ))}
      </div>
    </MarkdownEntryContext.Provider>
  );
};

interface Block {
  type: 'header' | 'callout' | 'blockquote' | 'table' | 'list' | 'ordered-list' | 'paragraph' | 'divider' | 'code' | 'embed';
  target?: string;
  level?: number;
  slug?: string;
  title?: string;
  calloutType?: string;
  isFolded?: boolean;
  rows?: string[][];
  headers?: string[];
  items?: string[];
  listItems?: { text: string; depth: number }[];
  rawText?: string;
  lang?: string;
}

// Smart table row splitter that does not break on pipes inside [[link|alias]] or `code`
function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);

  const cells: string[] = [];
  let current = '';
  let inWikilink = 0;
  let inCode = false;

  for (let i = 0; i < trimmed.length; i++) {
    const char = trimmed[i];
    const nextChar = trimmed[i + 1];

    if (char === '`') {
      inCode = !inCode;
      current += char;
    } else if (!inCode && char === '[' && nextChar === '[') {
      inWikilink++;
      current += '[[';
      i++;
    } else if (!inCode && char === ']' && nextChar === ']') {
      if (inWikilink > 0) inWikilink--;
      current += ']]';
      i++;
    } else if (char === '|' && inWikilink === 0 && !inCode) {
      cells.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseMarkdownBlocks(text: string): Block[] {
  const lines = text.split(/\r?\n/);
  const blocks: Block[] = [];
  const seenSlugs = new Map<string, number>();
  let i = 0;

  const makeUniqueSlug = (rawHeading: string) => {
    const plain = cleanHeadingLabel(rawHeading);
    const base = plain.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';
    const prev = seenSlugs.get(base) || 0;
    seenSlugs.set(base, prev + 1);
    return prev === 0 ? base : `${base}-${prev + 1}`;
  };

  while (i < lines.length) {
    const line = lines[i];

    // Horizontal rule
    if (/^(\*\*\*|---|___)$/.test(line.trim())) {
      blocks.push({ type: 'divider' });
      i++;
      continue;
    }

    // Header: # Heading
    const headerMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (headerMatch) {
      const rawText = headerMatch[2].trim();
      blocks.push({
        type: 'header',
        level: headerMatch[1].length,
        rawText,
        slug: makeUniqueSlug(rawText)
      });
      i++;
      continue;
    }

    // Callout: > [!type]- Title or > [!type] Title
    const calloutMatch = line.match(/^>\s*\[!([a-zA-Z0-9_-]+)\]([+-]?)\s*(.*)$/);
    if (calloutMatch) {
      const calloutType = calloutMatch[1].toLowerCase();
      const isFolded = calloutMatch[2] === '-';
      const title = calloutMatch[3].trim() || calloutType.toUpperCase();
      const bodyLines: string[] = [];
      i++;

      while (
        i < lines.length &&
        lines[i].startsWith('>') &&
        !lines[i].match(/^>\s*\[![a-zA-Z0-9_-]+\]/)
      ) {
        const cleaned = lines[i].replace(/^>\s?/, '');
        bodyLines.push(cleaned);
        i++;
      }

      blocks.push({
        type: 'callout',
        calloutType,
        isFolded,
        title,
        rawText: bodyLines.join('\n')
      });
      continue;
    }

    // Standard Blockquote: > text (without [!type])
    if (line.trim().startsWith('>') && !line.match(/^>\s*\[!/)) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>') && !lines[i].match(/^>\s*\[!/)) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({
        type: 'blockquote',
        rawText: quoteLines.join('\n')
      });
      continue;
    }

    // Table: starts with | and ends with |
    if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }

      if (tableLines.length >= 2) {
        const headerRow = splitTableRow(tableLines[0]);
        // line 1 is usually separator |---|---|
        const contentRows = tableLines.slice(2).map(r => splitTableRow(r));
        blocks.push({
          type: 'table',
          headers: headerRow,
          rows: contentRows
        });
        continue;
      }
    }

    // Code block: ```lang ... ```
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      blocks.push({
        type: 'code',
        lang,
        rawText: codeLines.join('\n')
      });
      continue;
    }

    // Ordered List: 1. Item
    if (/^\s*\d+\.\s+/.test(line)) {
      const listItems: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        listItems.push(lines[i].replace(/^\s*\d+\.\s+/, '').trim());
        i++;
      }
      blocks.push({
        type: 'ordered-list',
        items: listItems
      });
      continue;
    }

    // Unordered List: - Item or * Item (preserves nested indentation)
    if (/^\s*[-*+]\s+/.test(line)) {
      const listItems: { text: string; depth: number }[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        const rawLine = lines[i];
        const leadingSpaces = rawLine.match(/^(\s*)/)?.[1]?.length || 0;
        const depth = Math.min(2, Math.floor(leadingSpaces / 2));
        listItems.push({
          text: rawLine.replace(/^\s*[-*+]\s+/, '').trim(),
          depth
        });
        i++;
      }
      blocks.push({
        type: 'list',
        listItems
      });
      continue;
    }

    // Embed: ![[target]]
    const embedMatch = line.trim().match(/^!\[\[(.*?)\]\]$/);
    if (embedMatch) {
      blocks.push({
        type: 'embed',
        target: embedMatch[1].trim()
      });
      i++;
      continue;
    }

    // Regular paragraph
    if (line.trim() !== '') {
      const paraLines: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !lines[i].match(/^(#{1,6})\s+/) &&
        !lines[i].match(/^>\s*/) &&
        !lines[i].trim().startsWith('|') &&
        !lines[i].trim().startsWith('```') &&
        !/^\s*[-*+]\s+/.test(lines[i]) &&
        !/^\s*\d+\.\s+/.test(lines[i]) &&
        !/^!\[\[.*?\]\]$/.test(lines[i].trim()) &&
        !/^(\*\*\*|---|___)$/.test(lines[i].trim())
      ) {
        paraLines.push(lines[i]);
        i++;
      }

      // Check if lines should preserve breaks (e.g. key-value pairs or lines ending in spaces)
      const hasExplicitBreaks = paraLines.some(l => l.endsWith('  ') || /^\*\*[^*\n]+:\*\*|^\*\*[^*\n]+\*\*:/.test(l.trim()));
      blocks.push({
        type: 'paragraph',
        rawText: hasExplicitBreaks ? paraLines.join('\n') : paraLines.join(' ')
      });
      continue;
    }

    i++;
  }

  return blocks;
}

const HeadingAnchorButton: React.FC<{ slug: string; entryId?: string; label: string }> = ({
  slug,
  entryId,
  label
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    const hashValue = entryId ? `#${entryId}#${slug}` : `#${slug}`;
    if (typeof window !== 'undefined') {
      const nextUrl = `${window.location.origin}${window.location.pathname}${hashValue}`;
      try {
        window.history.replaceState(null, '', hashValue);
      } catch {
        // ignore
      }
      navigator.clipboard?.writeText(nextUrl).catch(() => {});
      document.getElementById(slug)?.scrollIntoView({ behavior: 'smooth' });
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Copy link to "${label}"`}
      aria-label={`Copy direct link to section ${label}`}
      className="opacity-40 sm:opacity-0 group-hover/heading:opacity-100 focus-visible:opacity-100 p-1 rounded text-stone-400 hover:text-amber-300 hover:bg-stone-800/80 transition-opacity cursor-pointer shrink-0"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-amber-300" /> : <Hash className="w-3.5 h-3.5" />}
    </button>
  );
};

const BlockRenderer: React.FC<{
  block: Block;
  currentEntryId?: string;
  onNavigate: (id: string) => void;
  applyDropCap?: boolean;
}> = ({ block, currentEntryId, onNavigate, applyDropCap = false }) => {
  const [isOpen, setIsOpen] = useState(!block.isFolded);

  useEffect(() => {
    setIsOpen(!block.isFolded);
  }, [currentEntryId, block.isFolded, block.title]);

  if (block.type === 'divider') {
    const isStrahd = currentEntryId?.includes('curse-of-strahd');
    return <DndFleuronDivider variant={isStrahd ? 'crimson' : 'amber'} className="my-6" />;
  }

  if (block.type === 'embed' && block.target) {
    const target = block.target;

    // Check if it is a spell list
    if (target.endsWith('-spells.base') || target.startsWith('spells.base')) {
      let initialClass = 'All Spells';
      let initialLevel: number | 'all' = 'all';
      let hideClassSelector = false;

      if (target === 'wizard-spells.base') { initialClass = 'Wizard'; hideClassSelector = true; }
      else if (target === 'cleric-spells.base') { initialClass = 'Cleric'; hideClassSelector = true; }
      else if (target === 'druid-spells.base') { initialClass = 'Druid'; hideClassSelector = true; }
      else if (target === 'bard-spells.base') { initialClass = 'Bard'; hideClassSelector = true; }
      else if (target === 'paladin-spells.base') { initialClass = 'Paladin'; hideClassSelector = true; }
      else if (target === 'ranger-spells.base') { initialClass = 'Ranger'; hideClassSelector = true; }
      else if (target === 'sorcerer-spells.base') { initialClass = 'Sorcerer'; hideClassSelector = true; }
      else if (target === 'warlock-spells.base') { initialClass = 'Warlock'; hideClassSelector = true; }
      else if (target === 'artificer-spells.base') { initialClass = 'Artificer'; hideClassSelector = true; }
      else if (target === 'thanatomancer-spells.base') { initialClass = 'Thanatomancer'; hideClassSelector = true; }
      else if (target === 'tamer-spells.base') { initialClass = 'Tamer'; hideClassSelector = true; }
      else if (target === 'arcane-knight-spells.base') { initialClass = 'Arcane Knight'; hideClassSelector = true; }
      else if (target === 'mystic-spells.base') { initialClass = 'Mystic'; hideClassSelector = true; }
      else if (target === 'witchblade-spells.base') { initialClass = 'Witchblade'; hideClassSelector = true; }
      else if (target === 'wu-jen-spells.base') { initialClass = 'Way of the Wu Jen'; hideClassSelector = true; }
      else if (target.includes('#Cantrip')) { initialLevel = 0; }
      else if (target.includes('#1st-Level')) { initialLevel = 1; }
      else if (target.includes('#2nd-Level')) { initialLevel = 2; }
      else if (target.includes('#3rd-Level')) { initialLevel = 3; }
      else if (target.includes('#4th-Level')) { initialLevel = 4; }
      else if (target.includes('#5th-Level')) { initialLevel = 5; }
      else if (target.includes('#6th-Level')) { initialLevel = 6; }
      else if (target.includes('#7th-Level')) { initialLevel = 7; }
      else if (target.includes('#8th-Level')) { initialLevel = 8; }
      else if (target.includes('#9th-Level')) { initialLevel = 9; }

      return (
        <div className="my-6 not-prose">
          <SpellCatalogue
            initialClass={initialClass}
            initialLevel={initialLevel}
            hideClassSelector={hideClassSelector}
            onSelectSpell={onNavigate}
          />
        </div>
      );
    }

    // All other .base queries (backgrounds.base, items.base, subclasses-of.base, etc.)
    if (target.endsWith('.base') || target.includes('.base#')) {
      return (
        <CompendiumEmbed
          target={target}
          currentEntryId={currentEntryId}
          onNavigate={onNavigate}
        />
      );
    }

    return null;
  }

  if (block.type === 'header') {
    const text = block.rawText || '';
    const slug = block.slug || cleanHeadingLabel(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';
    const plainLabel = cleanHeadingLabel(text);
    const isStrahd = currentEntryId?.includes('curse-of-strahd');
    if (block.level === 1) {
      return (
        <div className="mt-7 mb-4">
          <h1 id={slug} className={`font-fantasy text-2xl md:text-3xl font-bold tracking-wide scroll-mt-20 ${isStrahd ? 'text-rose-200' : 'text-amber-200'}`}>
            <InlineContent text={text} onNavigate={onNavigate} />
          </h1>
          <TaperedRule variant={isStrahd ? 'crimson' : 'amber'} className="mt-2" />
        </div>
      );
    }
    if (block.level === 2) {
      return (
        <div className="mt-6 mb-3 group/heading">
          <h2 id={slug} className={`font-fantasy text-xl md:text-2xl font-bold tracking-wide scroll-mt-20 flex items-center gap-2 ${isStrahd ? 'text-rose-100' : 'text-stone-100'}`}>
            <span><InlineContent text={text} onNavigate={onNavigate} /></span>
            <HeadingAnchorButton slug={slug} entryId={currentEntryId} label={plainLabel} />
          </h2>
          <TaperedRule variant={isStrahd ? 'crimson' : 'stone'} className="mt-1.5 opacity-80" />
        </div>
      );
    }
    if (block.level === 3) {
      return (
        <h3 id={slug} className={`group/heading font-serif text-lg md:text-xl font-bold scroll-mt-20 flex items-center gap-2 ${isStrahd ? 'text-rose-300' : 'text-amber-300'} mt-5 mb-2`}>
          <span><InlineContent text={text} onNavigate={onNavigate} /></span>
          <HeadingAnchorButton slug={slug} entryId={currentEntryId} label={plainLabel} />
        </h3>
      );
    }
    return (
      <h4 id={slug} className={`font-serif text-base font-bold scroll-mt-20 ${isStrahd ? 'text-rose-400' : 'text-amber-400/90'} mt-4 mb-1`}>
        <InlineContent text={text} onNavigate={onNavigate} />
      </h4>
    );
  }

  if (block.type === 'blockquote') {
    const isStrahd = currentEntryId?.includes('curse-of-strahd');
    return (
      <blockquote className={`my-4 rounded-sm border py-3.5 px-4 font-serif italic space-y-2 ${
        isStrahd
          ? 'border-rose-800/50 bg-rose-950/20 text-rose-100'
          : 'border-amber-800/40 bg-[#100d0b] text-amber-100/90'
      }`}>
        <TaperedRule variant={isStrahd ? 'crimson' : 'amber'} className="opacity-70" />
        <MarkdownView content={block.rawText || ''} currentEntryId={currentEntryId} onNavigate={onNavigate} />
        <TaperedRule variant={isStrahd ? 'crimson' : 'amber'} className="opacity-70" />
      </blockquote>
    );
  }

  if (block.type === 'callout') {
    const type = block.calloutType || 'info';
    let icon = <Info className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />;
    let border = 'border-cyan-700/45 bg-cyan-950/20';
    let headerText = 'text-cyan-200';

    if (type === 'tenets' || type === 'vow' || type === 'oath') {
      icon = <CrossedSwords className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />;
      border = 'border-amber-600/55 bg-[#100d0b]';
      headerText = 'text-amber-200 font-fantasy text-sm md:text-base font-medium tracking-wide';
    } else if (type === 'warning' || type === 'caution') {
      icon = <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />;
      border = 'border-amber-600/45 bg-amber-950/20';
      headerText = 'text-amber-200';
    } else if (type === 'danger' || type === 'error') {
      icon = <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />;
      border = 'border-rose-700/45 bg-rose-950/20';
      headerText = 'text-rose-200';
    } else if (type === 'tip' || type === 'success') {
      icon = <Lightbulb className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />;
      border = 'border-amber-700/40 bg-[#14110c]';
      headerText = 'text-amber-200';
    }

    return (
      <div className={`rounded-sm border ${border} p-3.5 my-3 transition-colors`}>
        <div
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center justify-between cursor-pointer select-none"
        >
          <div className="flex items-center gap-2 font-medium">
            {icon}
            <span className={headerText}>{block.title}</span>
            {(type === 'tenets' || type === 'vow' || type === 'oath') && (
              <span className="text-[10px] font-serif italic text-amber-300 px-1.5 py-0.5 rounded-xs border border-amber-700/40 bg-amber-950/50 ml-1.5">
                Sacred Vows
              </span>
            )}
          </div>

          <button
            type="button"
            aria-label={isOpen ? 'Collapse section' : 'Expand section'}
            className="text-stone-400 hover:text-stone-200 p-1 cursor-pointer"
          >
            {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
        {isOpen && (
          <div className="mt-2.5 pt-2 border-t border-stone-800/80 text-stone-300 text-sm leading-relaxed space-y-2">
            <MarkdownView content={block.rawText || ''} currentEntryId={currentEntryId} onNavigate={onNavigate} />
          </div>
        )}
      </div>
    );
  }

  if (block.type === 'table' && block.headers) {
    return (
      <div className="my-4 overflow-x-auto rounded-sm border border-stone-800/90 bg-[#100e0c]">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#161310] text-amber-200 border-b border-stone-800 font-sans font-medium text-xs tracking-wide">
            <tr>
              {block.headers.map((h, i) => (
                <th key={i} className="px-3.5 py-2.5 whitespace-nowrap">
                  <InlineContent text={h} onNavigate={onNavigate} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-800/60">
            {block.rows?.map((row, rIdx) => (
              <tr key={rIdx} className="hover:bg-stone-800/40 transition-colors">
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="px-3.5 py-2 text-stone-300">
                    <InlineContent text={cell} onNavigate={onNavigate} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (block.type === 'ordered-list' && block.items) {
    return (
      <ol className="list-decimal list-outside space-y-1.5 my-2.5 pl-6 text-stone-300">
        {block.items.map((item, idx) => (
          <li key={idx} className="leading-relaxed">
            <InlineContent text={item} onNavigate={onNavigate} />
          </li>
        ))}
      </ol>
    );
  }

  if (block.type === 'list' && (block.listItems || block.items)) {
    const normalized = block.listItems || (block.items || []).map(text => ({ text, depth: 0 }));
    return (
      <ul className="list-disc list-outside space-y-1 my-2 pl-5 text-stone-300">
        {normalized.map((item, idx) => (
          <li
            key={idx}
            className={item.depth === 1 ? 'ml-5 list-[circle]' : item.depth >= 2 ? 'ml-10 list-[square]' : undefined}
          >
            <InlineContent text={item.text} onNavigate={onNavigate} />
          </li>
        ))}
      </ul>
    );
  }

  if (block.type === 'code') {
    if (block.lang === 'statblock' || block.lang === 'monster') {
      return <StatblockRenderer rawYaml={block.rawText || ''} />;
    }
    return (
      <pre className="p-3.5 my-3 rounded-sm bg-[#100e0c] border border-stone-800 font-mono text-xs md:text-sm text-amber-200 overflow-x-auto">
        <code>{block.rawText}</code>
      </pre>
    );
  }

  // Paragraph with potential line breaks
  const raw = block.rawText || '';
  if (raw.includes('\n')) {
    const lines = raw.split('\n');
    return (
      <div className="my-2 space-y-1 text-stone-300 leading-relaxed">
        {lines.map((ln, idx) => (
          <div key={idx}>
            <InlineContent text={ln} onNavigate={onNavigate} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <p className={`my-2 text-stone-300 leading-relaxed ${applyDropCap ? 'folio-dropcap font-serif text-[1.06em]' : ''}`}>
      <InlineContent text={raw} onNavigate={onNavigate} />
    </p>
  );
};

export const InlineContent: React.FC<{
  text: string;
  onNavigate: (id: string) => void;
  rollContext?: string;
  contextEntryId?: string;
}> = ({ text, onNavigate, rollContext, contextEntryId }) => {
  const inheritedEntryId = React.useContext(MarkdownEntryContext);
  if (!text) return null;

  // Split by markdown elements: wikilinks [[...]], markdown links [text](url), bold/italic
  return <>{renderRichText(text, onNavigate, rollContext, contextEntryId ?? inheritedEntryId)}</>;
};

function expandSentinelsAndDice(
  plainText: string,
  codeTokens: string[],
  linkNodes: React.ReactNode[],
  keyPrefix: string | number,
  rollContext?: string
): React.ReactNode {
  const parts = plainText.split(/(\uE000(?:CODE|LINK)_\d+\uE001)/g);
  return (
    <React.Fragment key={keyPrefix}>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (part.startsWith('\uE000CODE_') && part.endsWith('\uE001')) {
          const tokenIdx = Number(part.slice(6, -1));
          return (
            <code
              key={`${keyPrefix}-code-${idx}`}
              className="px-1.5 py-0.5 rounded bg-stone-800 text-amber-300 font-mono text-xs border border-stone-700"
            >
              {codeTokens[tokenIdx]}
            </code>
          );
        }
        if (part.startsWith('\uE000LINK_') && part.endsWith('\uE001')) {
          const linkIdx = Number(part.slice(6, -1));
          return <React.Fragment key={`${keyPrefix}-link-${idx}`}>{linkNodes[linkIdx]}</React.Fragment>;
        }
        return renderDiceAndText(part, `${keyPrefix}-txt-${idx}`, rollContext);
      })}
    </React.Fragment>
  );
}

function renderFormattingWithSentinels(
  text: string,
  codeTokens: string[],
  linkNodes: React.ReactNode[],
  keyPrefix: string | number,
  rollContext?: string
): React.ReactNode[] {
  const tokens = text.split(
    /(\*\*\*.*?\*\*\*|___.*?___|\*\*.*?\*\*|(?<=^|[\s([{"'<-])__[^_\n]+__(?=$|[\s.,:;!?)\]}"'>-])|~~.*?~~|\*[^*\n]+?\*|(?<=^|[\s([{"'<-])_[^_\n]+_(?=$|[\s.,:;!?)\]}"'>-]))/g
  );

  return tokens.map((token, i) => {
    if (!token) return null;
    if ((token.startsWith('***') && token.endsWith('***')) || (token.startsWith('___') && token.endsWith('___'))) {
      return (
        <strong key={`${keyPrefix}-bi-${i}`} className="font-semibold text-stone-100">
          <em className="italic">{expandSentinelsAndDice(token.slice(3, -3), codeTokens, linkNodes, `${keyPrefix}-bi-${i}`, rollContext)}</em>
        </strong>
      );
    }
    if ((token.startsWith('**') && token.endsWith('**')) || (token.startsWith('__') && token.endsWith('__'))) {
      return (
        <strong key={`${keyPrefix}-b-${i}`} className="font-semibold text-stone-100">
          {expandSentinelsAndDice(token.slice(2, -2), codeTokens, linkNodes, `${keyPrefix}-b-${i}`, rollContext)}
        </strong>
      );
    }
    if (token.startsWith('~~') && token.endsWith('~~')) {
      return (
        <del key={`${keyPrefix}-del-${i}`} className="line-through text-stone-500">
          {expandSentinelsAndDice(token.slice(2, -2), codeTokens, linkNodes, `${keyPrefix}-del-${i}`, rollContext)}
        </del>
      );
    }
    if ((token.startsWith('*') && token.endsWith('*')) || (token.startsWith('_') && token.endsWith('_'))) {
      return (
        <em key={`${keyPrefix}-i-${i}`} className="italic text-stone-200">
          {expandSentinelsAndDice(token.slice(1, -1), codeTokens, linkNodes, `${keyPrefix}-i-${i}`, rollContext)}
        </em>
      );
    }
    return expandSentinelsAndDice(token, codeTokens, linkNodes, `${keyPrefix}-p-${i}`, rollContext);
  });
}

function renderRichText(
  text: string,
  onNavigate: (id: string) => void,
  rollContext?: string,
  contextEntryId?: string
): React.ReactNode[] {
  const codeTokens: string[] = [];
  const linkNodes: React.ReactNode[] = [];

  // Protect inline code spans first so literal syntax like `[[example]]` or `**raw**` is preserved verbatim
  let protectedText = text.replace(/`[^`\n]+`/g, (codeMatch) => {
    const idx = codeTokens.length;
    codeTokens.push(codeMatch.slice(1, -1));
    return `\uE000CODE_${idx}\uE001`;
  });

  // Protect wikilinks [[...]] and markdown links [label](url) so wrapping emphasis (**[[Link]]**, *[[Link]]*)
  // applies cleanly around the rendered anchor rather than leaving stray asterisks/underscores.
  const linkRegex = /\[\[(.*?)\]\]|\[([^\]]+)\]\(([^)]+)\)/g;
  protectedText = protectedText.replace(linkRegex, (_full, wikiInner, mdLabel, mdUrl, offset) => {
    const key = `l-${offset}-${linkNodes.length}`;
    let node: React.ReactNode;

    if (wikiInner !== undefined) {
      const linkParts = wikiInner.split('|');
      const target = linkParts[0].replace(/\\+$/, '').trim();
      const label = linkParts[1]?.trim() || target.split('/').pop()?.replace(/\.md$/, '') || target;

      if (target.endsWith('.base') || target.includes('.base#')) {
        node = <React.Fragment key={key} />;
      } else if (target.startsWith('#')) {
        const rawAnchor = target.slice(1).trim();
        const anchorSlug = rawAnchor.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const displayLabel = linkParts[1]?.trim() || rawAnchor;
        node = (
          <a
            key={key}
            href={`#${anchorSlug}`}
            onClick={(e) => {
              e.preventDefault();
              if (anchorSlug) {
                document.getElementById(anchorSlug)?.scrollIntoView({ behavior: 'smooth' });
              }
            }}
            className="font-semibold text-amber-400 hover:text-amber-200 underline decoration-amber-500/50 hover:decoration-amber-300 transition-colors cursor-pointer inline"
          >
            {renderFormattingWithSentinels(displayLabel, codeTokens, linkNodes, `wl-${key}`)}
          </a>
        );
      } else {
        const resolved = resolveWikilink(target, contextEntryId);
        if (resolved) {
          const badge = getSourceBadgeInfo(resolved.source_type, resolved.source);
          const hashAnchor = target.includes('#') ? '#' + target.split('#')[1].trim() : '';
          const fullTargetId = resolved.id + hashAnchor;
          node = (
            <WikilinkHoverCard key={key} entry={resolved} onNavigate={onNavigate}>
              <a
                href={`#${fullTargetId}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(fullTargetId);
                }}
                title={`${resolved.title} (${badge.label})`}
                className="font-semibold text-amber-400 hover:text-amber-200 underline decoration-amber-500/50 hover:decoration-amber-300 transition-colors cursor-pointer inline"
              >
                {renderFormattingWithSentinels(label, codeTokens, linkNodes, `wl-${key}`)}
              </a>
            </WikilinkHoverCard>
          );
        } else {
          const virtualRoute = resolveVirtualRouteTarget(target);
          if (virtualRoute) {
            node = (
              <a
                key={key}
                href={`#${virtualRoute}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(virtualRoute);
                }}
                className="font-semibold text-amber-400 hover:text-amber-200 underline decoration-amber-500/50 hover:decoration-amber-300 transition-colors cursor-pointer inline"
              >
                {renderFormattingWithSentinels(label, codeTokens, linkNodes, `wl-${key}`)}
              </a>
            );
          } else {
            node = (
              <span key={key} className="text-amber-300/80 font-medium inline">
                {renderFormattingWithSentinels(label, codeTokens, linkNodes, `wl-${key}`)}
              </span>
            );
          }
        }
      }
    } else {
      const label = mdLabel;
      const url = mdUrl;

      if (url.startsWith('http://') || url.startsWith('https://')) {
        node = (
          <a
            key={key}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-amber-400 hover:text-amber-200 underline decoration-amber-500/50 hover:decoration-amber-300 transition-colors mx-0.5"
          >
            <span>{renderFormattingWithSentinels(label, codeTokens, linkNodes, `ml-${key}`)}</span>
            <ExternalLink className="w-3 h-3 opacity-60 inline shrink-0" />
          </a>
        );
      } else {
        const cleanTarget = url.replace(/^\.\//, '').replace(/\.md$/, '');
        const resolved = resolveWikilink(cleanTarget, contextEntryId);
        if (resolved) {
          node = (
            <a
              key={key}
              href={`#${resolved.id}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(resolved.id);
              }}
              className="font-semibold text-amber-400 hover:text-amber-200 underline decoration-amber-500/50 hover:decoration-amber-300 transition-colors cursor-pointer inline"
            >
              {renderFormattingWithSentinels(label, codeTokens, linkNodes, `ml-${key}`)}
            </a>
          );
        } else {
          const virtualRoute = resolveVirtualRouteTarget(cleanTarget);
          if (virtualRoute) {
            node = (
              <a
                key={key}
                href={`#${virtualRoute}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(virtualRoute);
                }}
                className="font-semibold text-amber-400 hover:text-amber-200 underline decoration-amber-500/50 hover:decoration-amber-300 transition-colors cursor-pointer inline"
              >
                {renderFormattingWithSentinels(label, codeTokens, linkNodes, `ml-${key}`)}
              </a>
            );
          } else {
            node = (
              <span key={key} className="text-amber-300 font-medium inline">
                {renderFormattingWithSentinels(label, codeTokens, linkNodes, `ml-${key}`)}
              </span>
            );
          }
        }
      }
    }

    const idx = linkNodes.length;
    linkNodes.push(node);
    return `\uE000LINK_${idx}\uE001`;
  });

  return renderFormattingWithSentinels(protectedText, codeTokens, linkNodes, 'root', rollContext);
}

const InlineDiceChip: React.FC<{
  formula: string;
  displayText?: string;
  rollLabel?: string;
}> = ({ formula, displayText, rollLabel }) => {
  const dice = useOptionalDice();

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (dice) {
          dice.roll(formula, rollLabel || `Roll ${formula}`);
        }
      }}
      title={`Click to roll ${formula}`}
      className="inline-flex items-center gap-1 px-1.5 py-0.5 my-0.5 mx-1 rounded bg-amber-950/70 hover:bg-amber-900 border border-amber-600/50 hover:border-amber-400 text-amber-300 hover:text-amber-100 font-mono text-xs font-semibold shadow-xs cursor-pointer transition-all active:scale-95 not-prose select-none align-baseline"
    >
      <D20GothicIcon className="w-3 h-3 text-amber-400 inline shrink-0" />
      <span>{displayText || formula}</span>
    </button>
  );
};

function renderDiceAndText(plainText: string, keyPrefix: string | number, rollContext?: string): React.ReactNode {
  // Match standard D&D dice notations (1d20+5, 2d6, 3d8-1) or "+X to hit" attack bonuses
  const diceAndHitRegex = /\b([1-9]\d*d(?:4|6|8|10|12|20|100)(?:\s*[+-]\s*\d+)?)\b|([+-−]\d+)\s+to\s+hit\b/gi;
  const parts: React.ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = diceAndHitRegex.exec(plainText)) !== null) {
    if (match.index > lastIdx) {
      parts.push(plainText.substring(lastIdx, match.index));
    }
    if (match[1]) {
      const formula = match[1];
      parts.push(
        <InlineDiceChip
          key={`${keyPrefix}-dice-${match.index}`}
          formula={formula}
          rollLabel={rollContext ? `${rollContext} (${formula})` : `Roll ${formula}`}
        />
      );
    } else if (match[2]) {
      const cleanMod = match[2].replace('−', '-');
      const formula = `1d20${cleanMod}`;
      parts.push(
        <InlineDiceChip
          key={`${keyPrefix}-hit-${match.index}`}
          formula={formula}
          displayText={`${match[2]} to hit`}
          rollLabel={rollContext ? `${rollContext} Attack (${cleanMod})` : `Attack Roll (${cleanMod})`}
        />
      );
    }
    lastIdx = diceAndHitRegex.lastIndex;
  }

  if (lastIdx < plainText.length) {
    parts.push(plainText.substring(lastIdx));
  }

  return <React.Fragment key={keyPrefix}>{parts}</React.Fragment>;
}


const StatblockRenderer: React.FC<{ rawYaml: string }> = ({ rawYaml }) => {
  const parsed = useMemo(() => {
    const lines = rawYaml.split(/\r?\n/);
    const data: Record<string, any> = { traits: [], actions: [] };
    let currentSection: 'root' | 'traits' | 'actions' = 'root';
    let currentItem: { name: string; desc: string } | null = null;

    for (let line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;

      if (trimmed === 'traits:') {
        currentSection = 'traits';
        if (currentItem) { data.traits.push(currentItem); currentItem = null; }
        continue;
      }
      if (trimmed === 'actions:') {
        currentSection = 'actions';
        if (currentItem) { data.traits.push(currentItem); currentItem = null; }
        continue;
      }

      if (currentSection === 'traits' || currentSection === 'actions') {
        const itemMatch = trimmed.match(/^-\s*name:\s*(.*)$/);
        if (itemMatch) {
          if (currentItem) {
            if (currentSection === 'traits') data.traits.push(currentItem);
            else data.actions.push(currentItem);
          }
          currentItem = { name: itemMatch[1].replace(/^["']|["']$/g, ''), desc: '' };
          continue;
        }
        const descMatch = trimmed.match(/^desc:\s*(.*)$/);
        if (descMatch && currentItem) {
          currentItem.desc = descMatch[1].replace(/^["']|["']$/g, '');
          continue;
        }
        if (currentItem && !trimmed.startsWith('-')) {
          currentItem.desc += ' ' + trimmed.replace(/^["']|["']$/g, '');
          continue;
        }
      }

      const kvMatch = trimmed.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
      if (kvMatch) {
        let key = kvMatch[1].toLowerCase();
        let val: any = kvMatch[2].trim();
        if (val.startsWith('[') && val.endsWith(']')) {
          val = val.slice(1, -1).split(',').map((s: string) => s.trim().replace(/^["']|["']$/g, ''));
        } else {
          val = val.replace(/^["']|["']$/g, '');
        }
        data[key] = val;
      }
    }

    if (currentItem) {
      if (currentSection === 'traits') data.traits.push(currentItem);
      else data.actions.push(currentItem);
    }

    return data;
  }, [rawYaml]);

  const name = parsed.monster || parsed.name || 'Creature';
  const sizeType = [parsed.size, parsed.type, parsed.alignment].filter(Boolean).join(' • ');
  const stats = Array.isArray(parsed.stats) && parsed.stats.length >= 6 ? parsed.stats.map(Number) : [10, 10, 10, 10, 10, 10];

  const calcMod = (val: number) => {
    const mod = Math.floor((val - 10) / 2);
    return mod >= 0 ? `+${mod}` : `${mod}`;
  };

  const statLabels = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];

  return (
    <div className="my-6 rounded-sm border border-stone-800/90 bg-[#100e0c] p-5 space-y-3.5 max-w-2xl not-prose font-sans">
      {/* Title & Type */}
      <div className="pb-1">
        <h3 className="font-fantasy text-2xl font-medium text-amber-200 tracking-wide">{name}</h3>
        {sizeType && <div className="text-xs text-stone-400 italic capitalize font-serif">{sizeType}</div>}
      </div>

      {/* 5e Tapered Divider */}
      <TaperedRule variant="amber" />

      {/* AC, HP, Speed Bar */}
      <div className="space-y-1 text-xs pb-1">
        {parsed.ac && (
          <div><strong className="text-amber-300 font-sans font-medium text-[11px]">Armor Class:</strong> <span className="text-stone-200 font-sans ml-1">{parsed.ac}</span></div>
        )}
        {parsed.hp && (
          <div><strong className="text-amber-300 font-sans font-medium text-[11px]">Hit Points:</strong> <span className="text-stone-200 font-sans ml-1">{parsed.hp}</span></div>
        )}
        {parsed.speed && (
          <div><strong className="text-amber-300 font-sans font-medium text-[11px]">Speed:</strong> <span className="text-stone-200 font-sans ml-1">{parsed.speed}</span></div>
        )}
      </div>

      <TaperedRule variant="amber" className="opacity-70" />

      {/* Ability Scores Table */}
      <div className="grid grid-cols-6 gap-2 text-center bg-[#15120f] p-2.5 rounded-xs border border-stone-800">
        {statLabels.map((lbl, idx) => {
          const val = stats[idx] || 10;
          return (
            <div key={lbl} className="space-y-0.5">
              <div className="text-[10px] font-sans font-bold text-amber-400 tracking-wider">{lbl}</div>
              <div className="text-xs font-semibold text-stone-100 font-mono tabular-nums">{val}</div>
              <div className="text-[10px] font-mono tabular-nums text-stone-400">({calcMod(val)})</div>
            </div>
          );
        })}
      </div>

      <TaperedRule variant="amber" className="opacity-70" />

      {/* Defenses, Senses, Languages */}
      <div className="space-y-1 text-xs pb-1 text-stone-300">
        {parsed.skills && <div><strong className="text-amber-400 font-sans uppercase tracking-wider text-[11px] font-bold">Skills:</strong> <span className="font-sans ml-1">{parsed.skills}</span></div>}
        {parsed.damage_vulnerabilities && <div><strong className="text-amber-400 font-sans uppercase tracking-wider text-[11px] font-bold">Damage Vulnerabilities:</strong> <span className="font-sans ml-1">{parsed.damage_vulnerabilities}</span></div>}
        {parsed.damage_resistances && <div><strong className="text-amber-400 font-sans uppercase tracking-wider text-[11px] font-bold">Damage Resistances:</strong> <span className="font-sans ml-1">{parsed.damage_resistances}</span></div>}
        {parsed.damage_immunities && <div><strong className="text-amber-400 font-sans uppercase tracking-wider text-[11px] font-bold">Damage Immunities:</strong> <span className="font-sans ml-1">{parsed.damage_immunities}</span></div>}
        {parsed.condition_immunities && <div><strong className="text-amber-400 font-sans uppercase tracking-wider text-[11px] font-bold">Condition Immunities:</strong> <span className="font-sans ml-1">{parsed.condition_immunities}</span></div>}
        {parsed.senses && <div><strong className="text-amber-400 font-sans uppercase tracking-wider text-[11px] font-bold">Senses:</strong> <span className="font-sans ml-1">{parsed.senses}</span></div>}
        {parsed.languages && <div><strong className="text-amber-400 font-sans uppercase tracking-wider text-[11px] font-bold">Languages:</strong> <span className="font-sans ml-1">{parsed.languages}</span></div>}
      </div>

      {/* Traits */}
      {parsed.traits && parsed.traits.length > 0 && (
        <div className="space-y-2 border-t border-stone-800 pt-3">
          {parsed.traits.map((t: any, idx: number) => (
            <div key={idx} className="text-xs leading-relaxed text-stone-300">
              <strong className="text-amber-300 italic mr-1 font-bold">{t.name}.</strong>
              <span className="font-sans">{t.desc}</span>
            </div>
          ))}
        </div>
      )}

      {/* Actions */}
      {parsed.actions && parsed.actions.length > 0 && (
        <div className="space-y-2.5 pt-1">
          <h4 className="font-fantasy text-sm font-bold text-amber-400 uppercase tracking-widest flex items-center gap-1.5">
            <span>Actions</span>
          </h4>
          <TaperedRule variant="amber" className="opacity-70" />
          {parsed.actions.map((a: any, idx: number) => (
            <div key={idx} className="text-xs leading-relaxed text-stone-300">
              <strong className="text-amber-300 italic mr-1 font-bold">{a.name}.</strong>
              <span className="font-sans">{a.desc}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
