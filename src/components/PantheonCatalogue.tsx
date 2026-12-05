import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  getAllDeities,
  getPantheonOverviewForCampaign,
  getCampaignDisplayName,
  cleanFlavorText,
  DIVINE_TIER_ORDER,
  getDivineTierCategory,
  getPantheonDescription,
  resolveDeityOathEntry
} from '../utils/archiveUtils';
import { readViewState, writeViewState, scrollActiveListItemIntoView } from '../utils/viewStateUtils';
import { ArchiveEntry } from '../types/archive';
import { InlineContent } from './MarkdownView';
import {
  Search,
  Compass,
  BookOpen,
  ChevronRight,
  ChevronLeft,
  ChevronUp,
  ChevronDown,
  ArrowUpDown,
  Flame,
  AlertTriangle,
  LayoutList,
  Table2,
  X
} from 'lucide-react';
import {
  GothicRaven,
  CrossedSwords,
  LanternIcon,
  ArcaneSigil,
  PantheonCrest,
  ForbiddenSigil,
  TaperedRule
} from './GothicIcons';
import { DeitySymbolCrest } from './DeitySymbolCrest';
import { PinToggleButton } from './PinToggleButton';

interface PantheonCatalogueProps {
  onSelectEntry: (id: string) => void;
  initialCampaign?: string;
  hideCampaignSelector?: boolean;
}

type ViewMode = 'directory' | 'ledger';
type SortColumn = 'title' | 'pantheon' | 'tier' | 'alignment';
type SortDirection = 'asc' | 'desc';

const CAMPAIGN_REALMS = [
  {
    id: 'ra-golvek',
    name: "Ra Gol'vek",
    subtitle: 'Deitric Realms, Archangels, Avehrneol, Heralds & Forbidden Cataclysms',
    accentText: 'text-cyan-300'
  },
  {
    id: 'curse-of-strahd',
    name: 'Curse of Strahd',
    subtitle: 'Faiths of Barovia · Eternal Twilight & Intercepted Prayers',
    accentText: 'text-rose-300'
  },
  {
    id: 'vyrun',
    name: 'Vyrun',
    subtitle: 'The Reawakened Old Gods · Frontier Hearths & Ley Resonance',
    accentText: 'text-emerald-300'
  }
];

const LEDGER_PAGE_SIZE = 30;

function getRealmIcon(campaignId?: string | null) {
  switch (campaignId) {
    case 'curse-of-strahd':
      return <GothicRaven className="w-4 h-4 text-rose-400 shrink-0" />;
    case 'ra-golvek':
      return <LanternIcon className="w-4 h-4 text-cyan-400 shrink-0" />;
    case 'vyrun':
      return <Flame className="w-4 h-4 text-emerald-400 shrink-0" />;
    default:
      return <PantheonCrest className="w-4 h-4 text-amber-400 shrink-0" />;
  }
}

function getDeitySignatureText(deity: ArchiveEntry): string {
  if (deity.primary_title) return deity.primary_title;
  if (deity.sin && deity.dominion) return `${deity.sin} · ${deity.dominion}`;
  if (deity.sin) return `Sin of ${deity.sin}`;
  if (deity.virtue) return `Virtue of ${deity.virtue}`;
  if (deity.harbinger) return `Harbinger of ${deity.harbinger}`;
  if (deity.element) return `Primaeval of ${deity.element}`;
  return deity.summary || '';
}

function getDeityAttributeLine(deity: ArchiveEntry): string {
  const portfolios = deity.portfolios || [];
  const domains = deity.domains || [];
  if (portfolios.length > 0) {
    const shown = portfolios.slice(0, 3).join(', ');
    return portfolios.length > 3 ? `${shown} +${portfolios.length - 3}` : shown;
  }
  if (domains.length > 0) {
    const shown = domains.slice(0, 3).join(', ');
    return domains.length > 3 ? `${shown} +${domains.length - 3}` : shown;
  }
  return deity.divine_rank || deity.alignment || '';
}

interface DeityPreviewData {
  paragraphs: string[];
  tenets: string[];
  hasMore: boolean;
}

const INLINE_TOKEN_REGEX =
  /(\[\[[^\]|]+(?:\|[^\]]+)?\]\]|\[[^\]]+\]\([^)]+\)|`[^`]+`|\*\*\*|\*\*|~~|\*)/g;

function getAtomicVisibleText(token: string): string {
  if (token.startsWith('[[') && token.endsWith(']]')) {
    const inner = token.slice(2, -2);
    const pipeIdx = inner.indexOf('|');
    if (pipeIdx !== -1) return inner.slice(pipeIdx + 1);
    return inner.split('/').pop() || inner;
  }
  if (token.startsWith('[')) {
    const closeIdx = token.indexOf('](');
    if (closeIdx !== -1) return token.slice(1, closeIdx);
  }
  if (token.startsWith('`') && token.endsWith('`')) {
    return token.slice(1, -1);
  }
  return token;
}

function isEmphasisDelimiter(token: string): boolean {
  return token === '***' || token === '**' || token === '*' || token === '~~';
}

export function truncateInlineMarkdown(
  raw: string,
  maxVisibleChars: number
): { text: string; truncated: boolean } {
  const tokens = raw.split(INLINE_TOKEN_REGEX).filter(Boolean);

  let totalVisible = 0;
  for (const tok of tokens) {
    if (isEmphasisDelimiter(tok)) continue;
    totalVisible +=
      tok.startsWith('[[') || tok.startsWith('[') || tok.startsWith('`')
        ? getAtomicVisibleText(tok).length
        : tok.length;
  }

  if (totalVisible <= maxVisibleChars) {
    return { text: raw, truncated: false };
  }

  const budget = Math.max(1, maxVisibleChars - 1);
  let visibleCount = 0;
  const out: Array<{ raw: string; kind: 'delim' | 'content' }> = [];
  const openMarkers: string[] = [];

  for (const tok of tokens) {
    if (isEmphasisDelimiter(tok)) {
      if (openMarkers.length > 0 && openMarkers[openMarkers.length - 1] === tok) {
        openMarkers.pop();
        out.push({ raw: tok, kind: 'delim' });
      } else {
        openMarkers.push(tok);
        out.push({ raw: tok, kind: 'delim' });
      }
      continue;
    }

    const isAtomic = tok.startsWith('[[') || tok.startsWith('[') || tok.startsWith('`');
    if (isAtomic) {
      const visLen = getAtomicVisibleText(tok).length;
      if (visibleCount + visLen <= budget) {
        out.push({ raw: tok, kind: 'content' });
        visibleCount += visLen;
        continue;
      }
      break;
    }

    if (visibleCount + tok.length <= budget) {
      out.push({ raw: tok, kind: 'content' });
      visibleCount += tok.length;
      continue;
    }

    const remaining = budget - visibleCount;
    if (remaining > 0) {
      let slice = tok.slice(0, remaining);
      const nextChar = tok[remaining] || '';
      if (/\S/.test(nextChar) && /\S/.test(slice[slice.length - 1] || '')) {
        const lastSpace = slice.search(/\s+\S*$/);
        if (lastSpace > 0) {
          slice = slice.slice(0, lastSpace);
        } else if (visibleCount > 0) {
          slice = '';
        }
      }
      if (slice) {
        out.push({ raw: slice, kind: 'content' });
      }
    }
    break;
  }

  // Drop dangling opening delimiters that ended up with no visible text after them
  while (out.length > 0 && out[out.length - 1].kind === 'delim') {
    const popped = out.pop()!;
    if (openMarkers.length > 0 && openMarkers[openMarkers.length - 1] === popped.raw) {
      openMarkers.pop();
    } else {
      // It was actually a closing delimiter; keep it
      out.push(popped);
      break;
    }
  }

  // Clean trailing whitespace / incomplete trailing punctuation on the last plain chunk
  while (out.length > 0) {
    const last = out[out.length - 1];
    if (last.kind === 'delim') {
      if (openMarkers.length > 0 && openMarkers[openMarkers.length - 1] === last.raw) {
        out.pop();
        openMarkers.pop();
        continue;
      }
      break;
    }
    const isAtomic =
      last.raw.startsWith('[[') || last.raw.startsWith('[') || last.raw.startsWith('`');
    if (isAtomic) break;
    const cleaned = last.raw.replace(/[\s,;:\-–—([/]+$/g, '');
    if (cleaned.length > 0) {
      last.raw = cleaned;
      break;
    }
    out.pop();
  }

  const closing = [...openMarkers].reverse().join('');
  return {
    text: `${out.map(p => p.raw).join('')}${closing}…`,
    truncated: true
  };
}

function extractDeityInspectorPreview(body?: string, hasFlavor?: boolean): DeityPreviewData {
  if (!body) return { paragraphs: [], tenets: [], hasMore: false };

  // Strip Divine Profile & Related Lore/Entries sections plus leading H1
  let cleaned = body
    .replace(/^\s*#\s+[^\r\n]+\r?\n?/, '')
    .replace(/\r?\n##\s+Divine Profile\s*\r?\n[\s\S]*?(?=\r?\n##\s+|\r?\n---\s*(?:\r?\n|$)|$)/i, '')
    .replace(/\r?\n##\s+Related\s+(?:Lore|Entries)\s*\r?\n[\s\S]*$/i, '')
    .trim();

  if (hasFlavor) {
    cleaned = cleaned.replace(/^(?:>\s*[^\r\n]*\r?\n?)+\r?\n?/, '').trim();
  }

  const lines = cleaned.split(/\r?\n/);
  const paragraphs: string[] = [];
  const tenets: string[] = [];
  let inTenets = false;
  let inCallout = false;
  let inTable = false;
  let totalCandidateBlocks = 0;
  let anyTruncated = false;

  let currentPara: string[] = [];
  const flushPara = () => {
    if (currentPara.length === 0) return;
    const text = currentPara.join(' ').trim();
    currentPara = [];
    if (!text) return;
    totalCandidateBlocks += 1;
    if (paragraphs.length < 2) {
      const result = truncateInlineMarkdown(text, 440);
      if (result.truncated) anyTruncated = true;
      paragraphs.push(result.text);
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushPara();
      inCallout = false;
      inTable = false;
      continue;
    }

    if (line === '---' || line === '***') {
      flushPara();
      continue;
    }

    if (/^#{1,4}\s+/.test(line)) {
      flushPara();
      const heading = line.replace(/^#{1,4}\s+/, '').toLowerCase();
      inTenets =
        heading.includes('tenet') ||
        heading.includes('dogma') ||
        heading.includes('commandment') ||
        heading.includes('edicts');
      inCallout = false;
      inTable = false;
      continue;
    }

    if (line.startsWith('>')) {
      flushPara();
      if (/^>\s*\[!/.test(line)) {
        inCallout = true;
      }
      if (!inCallout && !hasFlavor && paragraphs.length === 0) {
        const quoteText = line.replace(/^>\s?/, '').trim();
        if (quoteText && !quoteText.startsWith('[!')) {
          paragraphs.push(quoteText);
          totalCandidateBlocks += 1;
        }
      }
      continue;
    }

    if (line.startsWith('|')) {
      flushPara();
      inTable = true;
      continue;
    }
    if (inTable) {
      inTable = false;
    }

    if (/^[-*+]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      flushPara();
      const bullet = line.replace(/^[-*+]\s+/, '').replace(/^\d+\.\s+/, '').trim();
      if (!bullet) continue;
      totalCandidateBlocks += 1;
      if (inTenets && tenets.length < 4) {
        tenets.push(bullet);
      }
      continue;
    }

    currentPara.push(line);
  }
  flushPara();

  const hasMore = totalCandidateBlocks > paragraphs.length + tenets.length || anyTruncated;

  return { paragraphs, tenets, hasMore };
}

interface DeityInspectorProps {
  deity: ArchiveEntry;
  onSelectEntry: (id: string) => void;
  onClose?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  positionLabel?: string;
  selectedPortfolio?: string | null;
  onSelectPortfolio?: (portfolio: string) => void;
  isModal?: boolean;
}

const DeityInspector: React.FC<DeityInspectorProps> = ({
  deity,
  onSelectEntry,
  onClose,
  onPrev,
  onNext,
  positionLabel,
  selectedPortfolio,
  onSelectPortfolio,
  isModal = false
}) => {
  const domains = deity.domains || [];
  const portfolios = deity.portfolios || [];
  const oaths = deity.recommended_oaths || [];
  const realmMeta = CAMPAIGN_REALMS.find(r => r.id === deity.campaign_id);
  const divineTier = getDivineTierCategory(deity);
  const flavorQuote = useMemo(() => cleanFlavorText(deity.flavor), [deity.flavor]);
  const preview = useMemo(
    () => extractDeityInspectorPreview(deity.body, Boolean(flavorQuote)),
    [deity.body, flavorQuote]
  );

  const builderUrl = `builder?campaign=${encodeURIComponent(
    deity.campaign_id || ''
  )}&deity=${encodeURIComponent(deity.id)}`;

  const detailRows: { label: string; value: string; accent?: string }[] = [];
  if (deity.divine_rank) {
    detailRows.push({
      label: 'Rank & Tier',
      value:
        deity.divine_rank.toLowerCase() === divineTier.toLowerCase()
          ? deity.divine_rank
          : `${deity.divine_rank} · ${divineTier}`,
      accent: 'text-stone-100 font-medium'
    });
  } else {
    detailRows.push({ label: 'Divine Tier', value: divineTier });
  }
  if (deity.sin) {
    detailRows.push({ label: 'Sin', value: deity.sin, accent: 'text-rose-300 font-medium' });
  }
  if (deity.virtue) {
    detailRows.push({ label: 'Virtue', value: deity.virtue, accent: 'text-cyan-200 font-medium' });
  }
  if (deity.harbinger) {
    detailRows.push({ label: 'Harbinger', value: deity.harbinger, accent: 'text-rose-300 font-medium' });
  }
  if (deity.element) {
    detailRows.push({ label: 'Element', value: deity.element, accent: 'text-emerald-300 font-medium' });
  }
  if (deity.dominion) {
    detailRows.push({ label: 'Dominion', value: deity.dominion });
  }
  if (deity.binding_condition) {
    detailRows.push({ label: 'Binding Condition', value: deity.binding_condition, accent: 'text-rose-200' });
  }
  if (domains.length > 0) {
    detailRows.push({
      label: 'Cleric Domains',
      value: domains.join(' · '),
      accent: 'text-amber-200 font-medium'
    });
  }
  if (deity.symbol) {
    detailRows.push({ label: 'Holy Symbol', value: deity.symbol });
  }
  if (deity.favored_weapon) {
    detailRows.push({ label: 'Favored Weapon', value: deity.favored_weapon });
  }
  if (deity.worshippers) {
    detailRows.push({ label: 'Worshippers', value: deity.worshippers });
  }

  const inboundCount = deity.incomingLinks?.length || 0;

  return (
    <div
      className={`rounded-xl border p-6 space-y-5 ${
        deity.worship_forbidden
          ? 'border-rose-900/60 bg-stone-950/95'
          : 'border-stone-800 bg-stone-950/95'
      } ${isModal ? 'shadow-2xl max-h-[85vh] overflow-y-auto' : ''}`}
    >
      {/* Top Meta, Prev/Next & Optional Close */}
      <div className="flex items-start justify-between gap-3">
        <div className="text-xs font-sans text-stone-400 flex flex-wrap items-center gap-1.5 leading-relaxed">
          {deity.worship_forbidden ? (
            <ForbiddenSigil className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <PantheonCrest className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <span
            className={
              deity.worship_forbidden
                ? 'text-rose-300 font-medium'
                : realmMeta?.accentText || 'text-amber-300 font-medium'
            }
          >
            {deity.pantheon || getCampaignDisplayName(deity.campaign_id)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-stone-300">{deity.alignment || 'Unaligned'}</span>
          {deity.worship_forbidden && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-rose-400 font-semibold">Forbidden</span>
            </>
          )}
          {deity.content_status === 'draft' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-400">Draft Canon</span>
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
                aria-label="Previous power"
                title="Previous power (Up Arrow)"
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
                aria-label="Next power"
                title="Next power (Down Arrow)"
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
              aria-label="Close deity details"
              className="p-1.5 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Crest, Title, Primary Title & Summary */}
      <div className="space-y-3">
        <div className="flex items-center gap-4">
          <DeitySymbolCrest deity={deity} size="md" decorative />
          <div className="min-w-0 space-y-1">
            <h2 className="font-fantasy text-2xl sm:text-3xl font-bold text-amber-100 leading-tight text-balance">
              {deity.title}
            </h2>
            {deity.primary_title && (
              <p className="font-serif text-base text-amber-300/90 leading-snug">
                {deity.primary_title}
              </p>
            )}
          </div>
        </div>
        {deity.summary && (
          <p className="font-serif text-sm text-stone-300 leading-relaxed">
            {deity.summary}
          </p>
        )}
      </div>

      {/* Opening Flavor Epigraph */}
      {flavorQuote && (
        <blockquote className="rounded-lg border border-stone-800/90 bg-stone-900/55 px-4 py-3 font-serif italic text-sm text-amber-100/90 leading-relaxed">
          “{flavorQuote}”
        </blockquote>
      )}

      <TaperedRule variant={deity.worship_forbidden ? 'crimson' : 'amber'} />

      {/* Forbidden Notice */}
      {deity.worship_forbidden && (
        <div className="rounded-lg border border-rose-900/60 bg-rose-950/30 px-3.5 py-2.5 flex items-start gap-2.5 text-xs font-sans text-rose-200 leading-relaxed">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>
            <strong className="font-semibold text-rose-100">Worship Forbidden:</strong>{' '}
            Cataclysms belong to no Pantheon and are outlawed across most mortal lands.
          </span>
        </div>
      )}

      {/* Structured Key-Value Profile */}
      <dl className="divide-y divide-stone-800/70 text-xs font-sans">
        {detailRows.map(row => (
          <div
            key={row.label}
            className="py-2.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4"
          >
            <dt className="text-stone-400 font-medium shrink-0">{row.label}</dt>
            <dd className={`sm:text-right leading-relaxed ${row.accent || 'text-stone-200'}`}>
              {row.value}
            </dd>
          </div>
        ))}

        {portfolios.length > 0 && (
          <div className="py-2.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4">
            <dt className="text-stone-400 font-medium shrink-0">Portfolios</dt>
            <dd className="sm:text-right leading-relaxed flex flex-wrap sm:justify-end items-center gap-x-1.5 gap-y-1">
              {portfolios.map((port, idx) => {
                const isSelectedPort =
                  selectedPortfolio && selectedPortfolio.toLowerCase() === port.toLowerCase();
                return (
                  <React.Fragment key={port}>
                    {idx > 0 && (
                      <span className="text-stone-400 select-none" aria-hidden="true">
                        ·
                      </span>
                    )}
                    {onSelectPortfolio ? (
                      <button
                        type="button"
                        onClick={() => onSelectPortfolio(port)}
                        title={`Filter powers by ${port}`}
                        className={`transition-colors cursor-pointer underline-offset-4 focus-visible:outline-2 focus-visible:outline-amber-400 rounded-sm ${
                          isSelectedPort
                            ? 'text-cyan-300 font-semibold underline decoration-cyan-400'
                            : 'text-amber-200 hover:text-amber-100 hover:underline decoration-amber-400/70'
                        }`}
                      >
                        {port}
                      </button>
                    ) : (
                      <span className="text-amber-200 font-medium">{port}</span>
                    )}
                  </React.Fragment>
                );
              })}
            </dd>
          </div>
        )}
      </dl>

      {/* Inline Lore & Tenets Preview */}
      {(preview.paragraphs.length > 0 || preview.tenets.length > 0) && (
        <div className="pt-3 border-t border-stone-800/80 space-y-3">
          <div className="text-xs font-sans font-semibold text-stone-300">
            Lore & Tenets
          </div>

          {preview.paragraphs.map((para, i) => (
            <p key={i} className="font-serif text-sm text-stone-300 leading-relaxed">
              <InlineContent text={para} onNavigate={onSelectEntry} />
            </p>
          ))}

          {preview.tenets.length > 0 && (
            <ul className="space-y-1.5 text-sm font-serif text-stone-300 leading-relaxed list-disc pl-5 marker:text-amber-500/80">
              {preview.tenets.map((tenet, i) => (
                <li key={i}>
                  <InlineContent text={tenet} onNavigate={onSelectEntry} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Recommended Subclasses / Paths */}
      {oaths.length > 0 && (
        <div className="pt-3 border-t border-stone-800/80 space-y-2">
          <div className="text-xs font-sans font-semibold text-stone-300">
            Aligned Oaths, Domains & Patrons
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-sans">
            {oaths.map((oath, idx) => {
              const target = resolveDeityOathEntry(oath);
              return (
                <React.Fragment key={oath}>
                  {idx > 0 && (
                    <span className="text-stone-400 select-none" aria-hidden="true">
                      ·
                    </span>
                  )}
                  {target ? (
                    <button
                      type="button"
                      onClick={() => onSelectEntry(target.id)}
                      className="inline-flex items-baseline gap-1.5 text-amber-300 hover:text-amber-100 underline underline-offset-4 decoration-stone-700 hover:decoration-amber-400 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
                    >
                      <span>{target.title}</span>
                      {target.parentClass && (
                        <span className="font-mono text-[11px] text-stone-400 no-underline">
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
        </div>
      )}

      {/* Inbound Lore References */}
      {inboundCount > 0 && (
        <div className="pt-2 text-xs font-sans text-stone-400 flex items-center justify-between gap-2">
          <span>
            Referenced in{' '}
            <span className="font-mono tabular-nums text-stone-200">{inboundCount}</span> chronicle{' '}
            {inboundCount === 1 ? 'entry' : 'entries'}
          </span>
        </div>
      )}

      {/* Primary Actions */}
      <div className="pt-4 border-t border-stone-800/80 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectEntry(deity.id)}
            className="px-4 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700 text-xs font-sans font-semibold text-stone-100 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>{preview.hasMore ? 'Read Full Lore' : 'Open Lore Entry'}</span>
            <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
          </button>
          <PinToggleButton entryId={deity.id} entryTitle={deity.title} />
        </div>

        {!deity.worship_forbidden && (
          <button
            type="button"
            onClick={() => onSelectEntry(builderUrl)}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-sans font-bold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <ArcaneSigil className="w-3.5 h-3.5" />
            <span>Adopt Patron Deity</span>
          </button>
        )}
      </div>
    </div>
  );
};

interface PantheonSavedState {
  selectedCampaign: string;
  selectedPantheon: string;
  selectedDomain: string;
  selectedTier: string;
  selectedAlignment: string;
  selectedPortfolio: string | null;
  hideForbidden: boolean;
  searchQuery: string;
  viewMode: ViewMode;
  selectedDeityId: string | null;
  ledgerPage: number;
  sortColumn: SortColumn;
  sortDirection: SortDirection;
}

const DEFAULT_PANTHEON_STATE: PantheonSavedState = {
  selectedCampaign: 'all',
  selectedPantheon: 'all',
  selectedDomain: 'all',
  selectedTier: 'all',
  selectedAlignment: 'all',
  selectedPortfolio: null,
  hideForbidden: false,
  searchQuery: '',
  viewMode: 'directory',
  selectedDeityId: null,
  ledgerPage: 1,
  sortColumn: 'title',
  sortDirection: 'asc'
};

export const PantheonCatalogue: React.FC<PantheonCatalogueProps> = ({
  onSelectEntry,
  initialCampaign = 'all',
  hideCampaignSelector = false
}) => {
  const shouldPersistStandalone = !hideCampaignSelector;

  const initialSnapshot = useMemo(() => {
    if (!shouldPersistStandalone) {
      return {
        ...DEFAULT_PANTHEON_STATE,
        selectedCampaign: initialCampaign || 'all'
      };
    }
    const saved = readViewState<PantheonSavedState>('pantheons_standalone', DEFAULT_PANTHEON_STATE);
    const hasExplicitCampaign = Boolean(initialCampaign && initialCampaign !== 'all');
    return {
      ...saved,
      selectedCampaign: hasExplicitCampaign ? initialCampaign : saved.selectedCampaign
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [selectedCampaign, setSelectedCampaign] = useState<string>(initialSnapshot.selectedCampaign);
  const [selectedPantheon, setSelectedPantheon] = useState<string>(initialSnapshot.selectedPantheon);
  const [selectedDomain, setSelectedDomain] = useState<string>(initialSnapshot.selectedDomain);
  const [selectedTier, setSelectedTier] = useState<string>(initialSnapshot.selectedTier);
  const [selectedAlignment, setSelectedAlignment] = useState<string>(initialSnapshot.selectedAlignment);
  const [selectedPortfolio, setSelectedPortfolio] = useState<string | null>(initialSnapshot.selectedPortfolio);
  const [hideForbidden, setHideForbidden] = useState<boolean>(initialSnapshot.hideForbidden);
  const [searchQuery, setSearchQuery] = useState<string>(initialSnapshot.searchQuery);
  const [viewMode, setViewMode] = useState<ViewMode>(initialSnapshot.viewMode);
  const [selectedDeityId, setSelectedDeityId] = useState<string | null>(initialSnapshot.selectedDeityId);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState<boolean>(false);
  const [ledgerPage, setLedgerPage] = useState<number>(initialSnapshot.ledgerPage);
  const [sortColumn, setSortColumn] = useState<SortColumn>(initialSnapshot.sortColumn);
  const [sortDirection, setSortDirection] = useState<SortDirection>(initialSnapshot.sortDirection);

  const deityRosterRef = useRef<HTMLDivElement>(null);
  const prevInitialCampaignRef = useRef<string>(initialCampaign);
  const hasMountedLedgerResetRef = useRef(false);

  const switchViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    setMobileInspectorOpen(false);
  };

  useEffect(() => {
    if (!shouldPersistStandalone) return;
    writeViewState<PantheonSavedState>('pantheons_standalone', {
      selectedCampaign,
      selectedPantheon,
      selectedDomain,
      selectedTier,
      selectedAlignment,
      selectedPortfolio,
      hideForbidden,
      searchQuery,
      viewMode,
      selectedDeityId,
      ledgerPage,
      sortColumn,
      sortDirection
    });
  }, [
    shouldPersistStandalone,
    selectedCampaign,
    selectedPantheon,
    selectedDomain,
    selectedTier,
    selectedAlignment,
    selectedPortfolio,
    hideForbidden,
    searchQuery,
    viewMode,
    selectedDeityId,
    ledgerPage,
    sortColumn,
    sortDirection
  ]);

  useEffect(() => {
    if (prevInitialCampaignRef.current !== initialCampaign) {
      prevInitialCampaignRef.current = initialCampaign;
      setSelectedCampaign(initialCampaign || 'all');
      setSelectedPantheon('all');
      setSelectedPortfolio(null);
      setLedgerPage(1);
    }
  }, [initialCampaign]);

  const allDeities = useMemo(() => getAllDeities(), []);

  const campaignScopedDeities = useMemo(() => {
    if (selectedCampaign === 'all') return allDeities;
    return allDeities.filter(d => d.campaign_id === selectedCampaign);
  }, [allDeities, selectedCampaign]);

  const availablePantheons = useMemo(() => {
    const counts = new Map<string, { count: number; campaignId: string; hasForbidden: boolean }>();
    for (const d of campaignScopedDeities) {
      const p = d.pantheon || getCampaignDisplayName(d.campaign_id);
      const prev = counts.get(p);
      counts.set(p, {
        count: (prev?.count || 0) + 1,
        campaignId: d.campaign_id || prev?.campaignId || 'other',
        hasForbidden: Boolean(prev?.hasForbidden || d.worship_forbidden)
      });
    }
    return Array.from(counts.entries())
      .map(([name, meta]) => ({ name, ...meta }))
      .sort((a, b) => {
        if (a.name === 'Cataclysms') return 1;
        if (b.name === 'Cataclysms') return -1;
        if (selectedCampaign === 'all' && a.campaignId !== b.campaignId) {
          return a.campaignId.localeCompare(b.campaignId);
        }
        return a.name.localeCompare(b.name);
      });
  }, [campaignScopedDeities, selectedCampaign]);

  const railRealmGroups = useMemo(() => {
    const order = ['ra-golvek', 'curse-of-strahd', 'vyrun'];
    const map = new Map<string, typeof availablePantheons>();
    for (const p of availablePantheons) {
      if (!map.has(p.campaignId)) map.set(p.campaignId, []);
      map.get(p.campaignId)!.push(p);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => {
        const idxA = order.indexOf(a);
        const idxB = order.indexOf(b);
        return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
      })
      .map(([campaignId, items]) => ({
        campaignId,
        label: getCampaignDisplayName(campaignId),
        items
      }));
  }, [availablePantheons]);

  // Pure 5e Cleric Domains for clean domain filtering
  const availableClericDomains = useMemo(() => {
    const set = new Set<string>();
    for (const d of campaignScopedDeities) {
      for (const dom of d.domains || []) {
        if (dom) set.add(String(dom));
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [campaignScopedDeities]);

  const availableTiers = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of campaignScopedDeities) {
      const tier = getDivineTierCategory(d);
      counts.set(tier, (counts.get(tier) || 0) + 1);
    }
    return DIVINE_TIER_ORDER.filter(t => counts.has(t)).map(tier => ({
      tier,
      count: counts.get(tier) || 0
    }));
  }, [campaignScopedDeities]);

  const allAlignments = useMemo(() => {
    const set = new Set<string>();
    for (const d of campaignScopedDeities) {
      if (d.alignment) set.add(d.alignment);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [campaignScopedDeities]);

  const filteredDeities = useMemo(() => {
    return allDeities.filter(deity => {
      if (selectedCampaign !== 'all' && deity.campaign_id !== selectedCampaign) {
        return false;
      }

      if (hideForbidden && deity.worship_forbidden) {
        return false;
      }

      if (selectedPantheon !== 'all') {
        const p = deity.pantheon || getCampaignDisplayName(deity.campaign_id);
        if (p !== selectedPantheon) return false;
      }

      if (selectedDomain !== 'all') {
        const doms = (deity.domains || []).map(d => String(d).toLowerCase());
        if (!doms.includes(selectedDomain.toLowerCase())) return false;
      }

      if (selectedTier !== 'all') {
        if (getDivineTierCategory(deity) !== selectedTier) return false;
      }

      if (selectedAlignment !== 'all') {
        if ((deity.alignment || '').toLowerCase() !== selectedAlignment.toLowerCase()) {
          return false;
        }
      }

      if (selectedPortfolio) {
        const ports = (deity.portfolios || []).map(p => String(p).toLowerCase());
        if (!ports.includes(selectedPortfolio.toLowerCase())) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const haystacks = [
          deity.title,
          deity.pantheon || '',
          deity.divine_rank || '',
          deity.primary_title || '',
          deity.sin || '',
          deity.virtue || '',
          deity.harbinger || '',
          deity.element || '',
          deity.dominion || '',
          deity.binding_condition || '',
          deity.summary || '',
          deity.symbol || '',
          deity.favored_weapon || '',
          deity.worshippers || '',
          ...(deity.domains || []),
          ...(deity.portfolios || []),
          ...(deity.recommended_oaths || [])
        ];
        if (!haystacks.some(h => h.toLowerCase().includes(q))) {
          return false;
        }
      }

      return true;
    });
  }, [
    allDeities,
    selectedCampaign,
    hideForbidden,
    selectedPantheon,
    selectedDomain,
    selectedTier,
    selectedAlignment,
    selectedPortfolio,
    searchQuery
  ]);

  // Reset pagination when filter changes (skip initial mount to preserve restored page)
  useEffect(() => {
    if (!hasMountedLedgerResetRef.current) {
      hasMountedLedgerResetRef.current = true;
      return;
    }
    setLedgerPage(1);
  }, [
    selectedCampaign,
    selectedPantheon,
    selectedDomain,
    selectedTier,
    selectedAlignment,
    selectedPortfolio,
    hideForbidden,
    searchQuery
  ]);

  const groupedDeities = useMemo(() => {
    const groups = new Map<string, { pantheonName: string; campaignId: string; items: ArchiveEntry[] }>();
    for (const d of filteredDeities) {
      const pName = d.pantheon || getCampaignDisplayName(d.campaign_id);
      const key = `${d.campaign_id || 'other'}::${pName}`;
      if (!groups.has(key)) {
        groups.set(key, {
          pantheonName: pName,
          campaignId: d.campaign_id || 'other',
          items: []
        });
      }
      groups.get(key)!.items.push(d);
    }
    return Array.from(groups.values()).sort((a, b) => {
      if (a.pantheonName === 'Cataclysms') return 1;
      if (b.pantheonName === 'Cataclysms') return -1;
      if (a.campaignId !== b.campaignId) return a.campaignId.localeCompare(b.campaignId);
      return a.pantheonName.localeCompare(b.pantheonName);
    });
  }, [filteredDeities]);

  const orderedDirectoryDeities = useMemo(
    () => groupedDeities.flatMap(g => g.items),
    [groupedDeities]
  );

  // Keep an active deity selected in Directory mode
  const activeDeity = useMemo(() => {
    if (orderedDirectoryDeities.length === 0) return null;
    if (selectedDeityId) {
      const found = orderedDirectoryDeities.find(d => d.id === selectedDeityId);
      if (found) return found;
    }
    return orderedDirectoryDeities[0];
  }, [orderedDirectoryDeities, selectedDeityId]);

  const activeIndex = useMemo(() => {
    if (!activeDeity) return -1;
    return orderedDirectoryDeities.findIndex(d => d.id === activeDeity.id);
  }, [orderedDirectoryDeities, activeDeity]);

  const canGoPrev = activeIndex > 0;
  const canGoNext = activeIndex >= 0 && activeIndex < orderedDirectoryDeities.length - 1;

  const goPrevDeity = () => {
    if (canGoPrev) {
      const prevId = orderedDirectoryDeities[activeIndex - 1].id;
      setSelectedDeityId(prevId);
      scrollActiveListItemIntoView(deityRosterRef.current, prevId);
    }
  };

  const goNextDeity = () => {
    if (canGoNext) {
      const nextId = orderedDirectoryDeities[activeIndex + 1].id;
      setSelectedDeityId(nextId);
      scrollActiveListItemIntoView(deityRosterRef.current, nextId);
    }
  };

  // Up/Down arrow navigation in Directory mode
  useEffect(() => {
    if (viewMode !== 'directory' || orderedDirectoryDeities.length <= 1) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea' || target?.isContentEditable) {
        return;
      }

      if (e.key === 'ArrowUp' && activeIndex > 0) {
        e.preventDefault();
        const prevId = orderedDirectoryDeities[activeIndex - 1].id;
        setSelectedDeityId(prevId);
        scrollActiveListItemIntoView(deityRosterRef.current, prevId);
      } else if (e.key === 'ArrowDown' && activeIndex < orderedDirectoryDeities.length - 1) {
        e.preventDefault();
        const nextId = orderedDirectoryDeities[activeIndex + 1].id;
        setSelectedDeityId(nextId);
        scrollActiveListItemIntoView(deityRosterRef.current, nextId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewMode, orderedDirectoryDeities, activeIndex]);

  // Sorted Ledger Rows
  const sortedLedgerDeities = useMemo(() => {
    const list = [...filteredDeities];
    list.sort((a, b) => {
      let cmp = 0;
      if (sortColumn === 'title') {
        cmp = a.title.localeCompare(b.title);
      } else if (sortColumn === 'pantheon') {
        const pa = a.pantheon || getCampaignDisplayName(a.campaign_id);
        const pb = b.pantheon || getCampaignDisplayName(b.campaign_id);
        cmp = pa.localeCompare(pb) || a.title.localeCompare(b.title);
      } else if (sortColumn === 'tier') {
        const ta = DIVINE_TIER_ORDER.indexOf(getDivineTierCategory(a));
        const tb = DIVINE_TIER_ORDER.indexOf(getDivineTierCategory(b));
        cmp = ta - tb || (a.divine_rank || '').localeCompare(b.divine_rank || '') || a.title.localeCompare(b.title);
      } else if (sortColumn === 'alignment') {
        cmp = (a.alignment || 'Unaligned').localeCompare(b.alignment || 'Unaligned') || a.title.localeCompare(b.title);
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [filteredDeities, sortColumn, sortDirection]);

  const totalLedgerPages = Math.max(1, Math.ceil(sortedLedgerDeities.length / LEDGER_PAGE_SIZE));
  const paginatedLedgerDeities = useMemo(() => {
    const start = (ledgerPage - 1) * LEDGER_PAGE_SIZE;
    return sortedLedgerDeities.slice(start, start + LEDGER_PAGE_SIZE);
  }, [sortedLedgerDeities, ledgerPage]);

  const handleSortColumn = (col: SortColumn) => {
    if (sortColumn === col) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(col);
      setSortDirection('asc');
    }
    setLedgerPage(1);
  };

  const renderSortIcon = (col: SortColumn) => {
    if (sortColumn !== col) return <ArrowUpDown className="w-3 h-3 text-stone-400 opacity-70" />;
    return sortDirection === 'asc' ? (
      <ChevronUp className="w-3.5 h-3.5 text-amber-300" />
    ) : (
      <ChevronDown className="w-3.5 h-3.5 text-amber-300" />
    );
  };

  const clearUrlCampaignParam = () => {
    if (typeof window === 'undefined' || hideCampaignSelector) return;
    const h = window.location.hash;
    if (h.includes('campaign=')) {
      const cleaned = h
        .replace(/([?&])campaign=[^&]*&?/g, (_, sep) => sep)
        .replace(/[?&]$/, '');
      window.history.replaceState(null, '', cleaned || '#pantheons');
    }
  };

  const resetFilters = () => {
    if (!hideCampaignSelector) {
      setSelectedCampaign('all');
      clearUrlCampaignParam();
    }
    setSelectedPantheon('all');
    setSelectedDomain('all');
    setSelectedTier('all');
    setSelectedAlignment('all');
    setSelectedPortfolio(null);
    setHideForbidden(false);
    setSearchQuery('');
    setLedgerPage(1);
  };

  const hasActiveFilters =
    (!hideCampaignSelector && selectedCampaign !== 'all') ||
    selectedPantheon !== 'all' ||
    selectedDomain !== 'all' ||
    selectedTier !== 'all' ||
    selectedAlignment !== 'all' ||
    selectedPortfolio !== null ||
    hideForbidden ||
    searchQuery.trim() !== '';

  const hasForbiddenInScope = useMemo(
    () => campaignScopedDeities.some(d => d.worship_forbidden),
    [campaignScopedDeities]
  );

  const activeOverviewEntry = useMemo(
    () => (selectedCampaign !== 'all' ? getPantheonOverviewForCampaign(selectedCampaign) : undefined),
    [selectedCampaign]
  );

  const handleSelectDeityRow = (deity: ArchiveEntry, openModal = false) => {
    setSelectedDeityId(deity.id);
    if (openModal) {
      setMobileInspectorOpen(true);
    } else if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileInspectorOpen(true);
    }
  };

  const togglePortfolioFilter = (portfolio: string) => {
    setSelectedPortfolio(prev =>
      prev && prev.toLowerCase() === portfolio.toLowerCase() ? null : portfolio
    );
  };

  const activePantheonDescription =
    selectedPantheon !== 'all' ? getPantheonDescription(selectedPantheon) : null;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Unified Header & Operational Filter Strip */}
      <section
        className={`rounded-xl border border-stone-800 space-y-4 ${
          hideCampaignSelector ? 'bg-stone-950/75 p-4' : 'bg-stone-900/85 p-5 sm:p-6 space-y-5'
        }`}
      >
        {!hideCampaignSelector ? (
          <>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <div className="text-xs font-sans tracking-wide text-amber-400 flex items-center gap-2">
                  <PantheonCrest className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="font-mono tabular-nums">
                    Cosmology & Setting Faiths · {filteredDeities.length} of {allDeities.length} Powers
                  </span>
                </div>
                <h1 className="font-fantasy text-3xl sm:text-4xl font-bold tracking-tight text-amber-100 text-balance">
                  Pantheons & Worship
                </h1>
                <p className="text-sm font-serif text-stone-300 leading-relaxed">
                  Browse deities, Archangels, Archdevils, Spirits, and Sovereigns by pantheon, domain, or portfolio—or adopt a patron inside the Character Builder.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectEntry('campaigns')}
                  className="px-3.5 py-2 rounded-lg border border-stone-700 bg-stone-950 hover:bg-stone-800 text-xs font-sans font-medium text-stone-200 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <Compass className="w-4 h-4 text-amber-400" />
                  <span>Campaign Hub</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSelectEntry(
                      selectedCampaign !== 'all'
                        ? `builder?campaign=${encodeURIComponent(selectedCampaign)}`
                        : 'builder'
                    )
                  }
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-sans font-bold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
                >
                  <CrossedSwords className="w-4 h-4" />
                  <span>Create Devoted Hero</span>
                </button>
              </div>
            </div>

            <TaperedRule variant="amber" />
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-sans text-amber-400 font-semibold flex items-center gap-2">
              <PantheonCrest className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="font-mono tabular-nums">
                {getCampaignDisplayName(selectedCampaign)} Registry · {filteredDeities.length} Powers
              </span>
            </div>
          </div>
        )}

        {/* Controls Row 1: Realm Switcher (if standalone) & Lore/View Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {!hideCampaignSelector ? (
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-stone-950 border border-stone-800">
              {[
                { id: 'all', label: 'All Realms' },
                { id: 'ra-golvek', label: "Ra Gol'vek" },
                { id: 'curse-of-strahd', label: 'Curse of Strahd' },
                { id: 'vyrun', label: 'Vyrun' }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSelectedCampaign(tab.id);
                    if (tab.id === 'all') clearUrlCampaignParam();
                    setSelectedPantheon('all');
                    setSelectedDomain('all');
                    setSelectedTier('all');
                    setSelectedAlignment('all');
                    setSelectedPortfolio(null);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-sans transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    selectedCampaign === tab.id
                      ? 'bg-amber-500 text-stone-950 font-bold'
                      : 'text-stone-400 hover:text-stone-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="text-xs font-sans text-stone-400">
              Filter by Cleric domain, divine tier, or alignment
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {!hideCampaignSelector && activeOverviewEntry && (
              <button
                type="button"
                onClick={() => onSelectEntry(activeOverviewEntry.id)}
                className="text-xs font-sans font-medium text-amber-300 hover:text-amber-200 underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                Read Realm Registry →
              </button>
            )}

            {selectedCampaign === 'ra-golvek' && (
              <button
                type="button"
                onClick={() =>
                  onSelectEntry('campaigns/ra-golvek/rules/Divine Portfolios and Mythic Rank')
                }
                className="text-xs font-sans font-medium text-cyan-300 hover:text-cyan-200 underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                Portfolios & Mythic Rules →
              </button>
            )}

            {/* View Mode Switch */}
            <div
              className="flex items-center gap-1 p-1 rounded-lg bg-stone-950 border border-stone-800"
              role="group"
              aria-label="View layout"
            >
              <button
                type="button"
                onClick={() => switchViewMode('directory')}
                className={`px-2.5 py-1 rounded-md text-xs font-sans flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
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
                onClick={() => switchViewMode('ledger')}
                className={`px-2.5 py-1 rounded-md text-xs font-sans flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  viewMode === 'ledger'
                    ? 'bg-stone-800 text-amber-200 font-semibold'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>Table</span>
              </button>
            </div>
          </div>
        </div>

        {/* Controls Row 2: Search & Facets */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center font-sans">
          <div className="sm:col-span-4 relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search name, title, portfolio, sin, symbol..."
              aria-label="Search deities and divine powers"
              className="w-full bg-stone-950 border border-stone-800 rounded-lg pl-9 pr-3 py-2 text-xs text-stone-100 placeholder-stone-500 focus:border-amber-500 focus:outline-none focus-visible:outline-2 focus-visible:outline-amber-400"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={selectedDomain}
              onChange={e => setSelectedDomain(e.target.value)}
              aria-label="Filter by 5e Cleric domain"
              className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-2 text-xs text-stone-200 focus:border-amber-500 focus:outline-none focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
            >
              <option value="all">All Cleric Domains ({availableClericDomains.length})</option>
              {availableClericDomains.map(dom => (
                <option key={dom} value={dom}>
                  {dom} Domain
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <select
              value={selectedTier}
              onChange={e => setSelectedTier(e.target.value)}
              aria-label="Filter by divine tier"
              className="w-full bg-stone-950 border border-stone-800 rounded-lg px-3 py-2 text-xs text-stone-200 focus:border-amber-500 focus:outline-none focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
            >
              <option value="all">All Tiers</option>
              {availableTiers.map(item => (
                <option key={item.tier} value={item.tier}>
                  {item.tier} ({item.count})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2.5">
            <select
              value={selectedAlignment}
              onChange={e => setSelectedAlignment(e.target.value)}
              aria-label="Filter by alignment"
              className="flex-1 min-w-[130px] bg-stone-950 border border-stone-800 rounded-lg px-3 py-2 text-xs text-stone-200 focus:border-amber-500 focus:outline-none focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
            >
              <option value="all">All Alignments</option>
              {allAlignments.map(align => (
                <option key={align} value={align}>
                  {align}
                </option>
              ))}
            </select>

            {hasForbiddenInScope && (
              <label className="flex items-center gap-1.5 text-xs text-stone-300 cursor-pointer select-none whitespace-nowrap shrink-0">
                <input
                  type="checkbox"
                  checked={hideForbidden}
                  onChange={e => setHideForbidden(e.target.checked)}
                  className="rounded border-stone-700 bg-stone-950 text-amber-500 focus:ring-amber-500 cursor-pointer"
                />
                <span>Hide Forbidden</span>
              </label>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-amber-400 hover:text-amber-200 underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Active Portfolio Filter Notice (triggered by clicking any Portfolio inside Inspector) */}
        {selectedPortfolio && (
          <div className="flex items-center justify-between gap-3 pt-1 text-xs font-sans text-stone-300 border-t border-stone-800/70">
            <span>
              Filtering by portfolio:{' '}
              <strong className="text-cyan-300 font-semibold">{selectedPortfolio}</strong>
            </span>
            <button
              type="button"
              onClick={() => setSelectedPortfolio(null)}
              className="text-amber-300 hover:text-amber-100 underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              Clear portfolio filter
            </button>
          </div>
        )}
      </section>

      {/* Mobile Pantheon Select */}
      <div className="lg:hidden">
        <select
          value={selectedPantheon}
          onChange={e => setSelectedPantheon(e.target.value)}
          aria-label="Select pantheon or divine structure"
          className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-2.5 text-xs font-sans text-stone-100 focus:border-amber-500 focus:outline-none focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
        >
          <option value="all">
            All Pantheons & Structures ({campaignScopedDeities.length})
          </option>
          {availablePantheons.map(p => (
            <option key={p.name} value={p.name}>
              {p.name} ({p.count}) {selectedCampaign === 'all' ? `· ${getCampaignDisplayName(p.campaignId)}` : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Empty State */}
      {filteredDeities.length === 0 ? (
        <div className="rounded-xl border border-stone-800 bg-stone-900/70 p-10 text-center space-y-3">
          <h2 className="font-fantasy text-lg font-bold text-stone-200">No Matching Powers</h2>
          <p className="text-xs font-sans text-stone-400 max-w-md mx-auto">
            No deities, spirits, or sovereigns matched your current realm, pantheon, or filter criteria.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 rounded-lg bg-amber-500 text-stone-950 text-xs font-sans font-bold hover:bg-amber-400 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            Show All Powers
          </button>
        </div>
      ) : viewMode === 'directory' ? (
        /* DIRECTORY VIEW: 3-Pane Master-Detail Codex */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Pane 1: Pantheon & Structure Index Rail (Desktop) */}
          <aside className="hidden lg:block lg:col-span-3 rounded-xl border border-stone-800 bg-stone-950/75 overflow-hidden">
            <div className="px-4 py-3 border-b border-stone-800 flex items-center justify-between">
              <span className="text-xs font-sans font-semibold text-stone-300">
                Pantheons & Structures
              </span>
              <span className="text-[11px] font-mono text-stone-400 tabular-nums">
                {availablePantheons.length}
              </span>
            </div>

            <nav className="max-h-[70vh] overflow-y-auto divide-y divide-stone-800/50" aria-label="Pantheons">
              <button
                type="button"
                onClick={() => setSelectedPantheon('all')}
                className={`w-full px-4 py-2.5 text-left text-xs font-sans flex items-center justify-between gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  selectedPantheon === 'all'
                    ? 'bg-stone-800/90 text-amber-200 font-semibold'
                    : 'text-stone-300 hover:bg-stone-900/70 hover:text-stone-100'
                }`}
              >
                <span className="truncate">All Structures</span>
                <span className="text-[11px] font-mono text-stone-400 tabular-nums shrink-0">
                  {campaignScopedDeities.length}
                </span>
              </button>

              {railRealmGroups.map(realmGroup => (
                <div key={realmGroup.campaignId}>
                  {selectedCampaign === 'all' && railRealmGroups.length > 1 && (
                    <div className="px-4 py-2 bg-stone-900/80 border-y border-stone-800/80 flex items-center gap-2 text-[11px] font-sans font-semibold text-stone-300">
                      {getRealmIcon(realmGroup.campaignId)}
                      <span className="truncate">{realmGroup.label}</span>
                    </div>
                  )}

                  <div className="divide-y divide-stone-800/40">
                    {realmGroup.items.map(p => {
                      const isActive = selectedPantheon === p.name;
                      const isCataclysm = p.name === 'Cataclysms';
                      const desc = getPantheonDescription(p.name);
                      return (
                        <button
                          key={`${p.campaignId}-${p.name}`}
                          type="button"
                          onClick={() => setSelectedPantheon(p.name)}
                          title={desc}
                          className={`w-full px-4 py-2.5 text-left text-xs font-sans flex items-start justify-between gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                            isActive
                              ? 'bg-stone-800/90 text-amber-200'
                              : 'text-stone-300 hover:bg-stone-900/70 hover:text-stone-100'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div
                              className={`truncate ${
                                isActive ? 'font-semibold' : 'font-medium'
                              } ${isCataclysm ? 'text-rose-300' : ''}`}
                            >
                              {p.name}
                            </div>
                            <div className="text-[11px] text-stone-400 line-clamp-1 leading-snug">
                              {desc}
                            </div>
                          </div>
                          <span className="text-[11px] font-mono text-stone-400 tabular-nums shrink-0 pt-0.5">
                            {p.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </aside>

          {/* Pane 2: Compact Deity Roster */}
          <div className="lg:col-span-4 rounded-xl border border-stone-800 bg-stone-950/75 overflow-hidden">
            <div className="px-4 py-3 border-b border-stone-800 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-sans font-semibold text-stone-200 truncate">
                  {selectedPantheon === 'all' ? 'Registered Powers' : selectedPantheon}
                </div>
                <span className="text-[11px] font-mono text-stone-400 tabular-nums shrink-0">
                  {filteredDeities.length} {filteredDeities.length === 1 ? 'entry' : 'entries'}
                </span>
              </div>
              {activePantheonDescription && (
                <p className="text-[11px] font-sans text-stone-400 leading-snug">
                  {activePantheonDescription}
                </p>
              )}
            </div>

            <div ref={deityRosterRef} className="lg:max-h-[70vh] overflow-y-auto divide-y divide-stone-800/70">
              {groupedDeities.map(group => {
                const showGroupHeader = selectedPantheon === 'all' && groupedDeities.length > 1;
                return (
                  <div key={`${group.campaignId}-${group.pantheonName}`}>
                    {showGroupHeader && (
                      <div className="sticky top-0 z-10 px-4 py-2 bg-stone-900/95 backdrop-blur-sm border-b border-stone-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 text-xs font-sans">
                          {getRealmIcon(group.campaignId)}
                          <span
                            className={`font-semibold truncate ${
                              group.pantheonName === 'Cataclysms'
                                ? 'text-rose-300'
                                : 'text-amber-200'
                            }`}
                          >
                            {group.pantheonName}
                          </span>
                          <span className="text-stone-400 font-mono text-[11px] tabular-nums shrink-0">
                            {group.items.length}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedPantheon(group.pantheonName)}
                          className="text-[11px] font-sans font-medium text-stone-300 hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
                        >
                          Focus →
                        </button>
                      </div>
                    )}

                    <div className="divide-y divide-stone-800/60">
                      {group.items.map(deity => {
                        const isSelected = activeDeity?.id === deity.id;
                        const signature = getDeitySignatureText(deity);
                        const attrLine = getDeityAttributeLine(deity);

                        return (
                          <button
                            key={deity.id}
                            data-entry-id={deity.id}
                            type="button"
                            onClick={() => handleSelectDeityRow(deity, false)}
                            className={`w-full px-4 py-3 text-left transition-colors cursor-pointer block focus-visible:outline-2 focus-visible:outline-amber-400 ${
                              isSelected ? 'bg-stone-800/85' : 'hover:bg-stone-900/70'
                            }`}
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span
                                className={`font-fantasy text-sm font-bold truncate ${
                                  isSelected
                                    ? 'text-amber-200'
                                    : deity.worship_forbidden
                                    ? 'text-rose-200'
                                    : 'text-stone-100'
                                }`}
                              >
                                {deity.title}
                              </span>
                              <span
                                className={`text-[11px] font-sans shrink-0 ${
                                  deity.worship_forbidden ? 'text-rose-400 font-medium' : 'text-stone-400'
                                }`}
                              >
                                {deity.alignment || 'Unaligned'}
                              </span>
                            </div>

                            {(signature || attrLine) && (
                              <div className="mt-1 text-xs font-sans text-stone-300 truncate">
                                {signature || attrLine}
                              </div>
                            )}

                            {attrLine && signature && attrLine !== signature && (
                              <div className="mt-0.5 text-[11px] font-sans text-stone-400 truncate">
                                {attrLine}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pane 3: Sticky Deity Inspector (Desktop) */}
          <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-6">
            {activeDeity && (
              <DeityInspector
                deity={activeDeity}
                onSelectEntry={onSelectEntry}
                onPrev={canGoPrev ? goPrevDeity : undefined}
                onNext={canGoNext ? goNextDeity : undefined}
                positionLabel={
                  activeIndex >= 0
                    ? `${activeIndex + 1} / ${orderedDirectoryDeities.length}`
                    : undefined
                }
                selectedPortfolio={selectedPortfolio}
                onSelectPortfolio={togglePortfolioFilter}
              />
            )}
          </div>
        </div>
      ) : (
        /* LEDGER VIEW: Sortable Scannable Table with Pagination */
        <div className="space-y-4">
          <div className="rounded-xl border border-stone-800 bg-stone-950/85 overflow-hidden">
            <div className="px-4 py-3 border-b border-stone-800 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-sans font-semibold text-stone-200">
                    {selectedPantheon === 'all'
                      ? 'All Pantheons Ledger'
                      : `${selectedPantheon} Ledger`}
                  </span>
                  {selectedPantheon !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSelectedPantheon('all')}
                      className="text-xs font-sans text-amber-400 hover:text-amber-200 underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                    >
                      Show All Structures
                    </button>
                  )}
                </div>
                {activePantheonDescription && (
                  <p className="text-[11px] font-sans text-stone-400">
                    {activePantheonDescription}
                  </p>
                )}
              </div>

              <div className="hidden lg:flex items-center gap-2">
                <select
                  value={selectedPantheon}
                  onChange={e => setSelectedPantheon(e.target.value)}
                  aria-label="Filter ledger by pantheon"
                  className="bg-stone-900 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs font-sans text-stone-200 focus:border-amber-500 focus:outline-none focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
                >
                  <option value="all">All Pantheons ({availablePantheons.length})</option>
                  {availablePantheons.map(p => (
                    <option key={p.name} value={p.name}>
                      {p.name} ({p.count})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-sans">
                <thead>
                  <tr className="border-b border-stone-800 bg-stone-900/70 text-stone-300">
                    <th className="py-2.5 px-4 font-semibold">
                      <button
                        type="button"
                        onClick={() => handleSortColumn('title')}
                        className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400"
                      >
                        <span>Power</span>
                        {renderSortIcon('title')}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 font-semibold">
                      <button
                        type="button"
                        onClick={() => handleSortColumn('pantheon')}
                        className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400"
                      >
                        <span>Pantheon</span>
                        {renderSortIcon('pantheon')}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 font-semibold">
                      <button
                        type="button"
                        onClick={() => handleSortColumn('tier')}
                        className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400"
                      >
                        <span>Rank / Tier</span>
                        {renderSortIcon('tier')}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 font-semibold">
                      <button
                        type="button"
                        onClick={() => handleSortColumn('alignment')}
                        className="inline-flex items-center gap-1.5 hover:text-amber-200 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400"
                      >
                        <span>Alignment</span>
                        {renderSortIcon('alignment')}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 font-semibold whitespace-nowrap">
                      Domains & Symbol
                    </th>
                    <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/70">
                  {paginatedLedgerDeities.map(deity => {
                    const attrLine = getDeityAttributeLine(deity);
                    const sig = getDeitySignatureText(deity);
                    const tierLabel = deity.divine_rank || getDivineTierCategory(deity);
                    return (
                      <tr key={deity.id} className="hover:bg-stone-900/60 transition-colors">
                        <td className="py-2.5 px-4 align-top">
                          <button
                            type="button"
                            onClick={() => handleSelectDeityRow(deity, true)}
                            className={`font-fantasy font-bold text-sm text-left hover:text-amber-300 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                              deity.worship_forbidden ? 'text-rose-300' : 'text-stone-100'
                            }`}
                          >
                            {deity.title}
                          </button>
                          {sig && (
                            <div className="text-[11px] font-sans text-stone-400 mt-0.5 max-w-xs truncate">
                              {sig}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-4 align-top text-stone-200 whitespace-nowrap">
                          <span>{deity.pantheon || getCampaignDisplayName(deity.campaign_id)}</span>
                          {selectedCampaign === 'all' && (
                            <div className="text-[11px] text-stone-400">
                              {getCampaignDisplayName(deity.campaign_id)}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-4 align-top text-stone-300 whitespace-nowrap">
                          <span className="font-mono text-[11px]">{tierLabel}</span>
                        </td>
                        <td className="py-2.5 px-4 align-top whitespace-nowrap">
                          <span
                            className={
                              deity.worship_forbidden
                                ? 'text-rose-400 font-medium'
                                : 'text-stone-300'
                            }
                          >
                            {deity.alignment || 'Unaligned'}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 align-top text-stone-300 max-w-xs">
                          <div className="line-clamp-1">{attrLine || '—'}</div>
                          {deity.symbol && (
                            <div className="text-[11px] text-stone-400 mt-0.5 line-clamp-1">
                              {deity.symbol}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-4 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handleSelectDeityRow(deity, true)}
                              className="text-xs font-sans text-stone-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
                            >
                              Quick View
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectEntry(deity.id)}
                              className="text-xs font-sans font-semibold text-amber-400 hover:text-amber-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
                            >
                              Lore →
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalLedgerPages > 1 && (
              <div className="px-4 py-3 border-t border-stone-800 flex items-center justify-between gap-3 text-xs font-sans text-stone-400">
                <span className="font-mono tabular-nums">
                  Showing {(ledgerPage - 1) * LEDGER_PAGE_SIZE + 1}–
                  {Math.min(ledgerPage * LEDGER_PAGE_SIZE, sortedLedgerDeities.length)} of{' '}
                  {sortedLedgerDeities.length}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLedgerPage(p => Math.max(1, p - 1))}
                    disabled={ledgerPage === 1}
                    className="px-2.5 py-1 rounded-md border border-stone-800 bg-stone-900 text-stone-200 disabled:opacity-40 hover:bg-stone-800 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <span className="font-mono tabular-nums px-1">
                    {ledgerPage} / {totalLedgerPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLedgerPage(p => Math.min(totalLedgerPages, p + 1))}
                    disabled={ledgerPage === totalLedgerPages}
                    className="px-2.5 py-1 rounded-md border border-stone-800 bg-stone-900 text-stone-200 disabled:opacity-40 hover:bg-stone-800 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Inspector Modal (Mobile in Directory mode, or any screen in Table/Ledger mode) */}
      {mobileInspectorOpen && activeDeity && (
        <div
          className={`fixed inset-0 z-50 bg-stone-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 ${
            viewMode === 'directory' ? 'lg:hidden' : ''
          }`}
          onClick={() => setMobileInspectorOpen(false)}
        >
          <div className="w-full max-w-xl" onClick={e => e.stopPropagation()}>
            <DeityInspector
              deity={activeDeity}
              onSelectEntry={id => {
                setMobileInspectorOpen(false);
                onSelectEntry(id);
              }}
              onClose={() => setMobileInspectorOpen(false)}
              onPrev={canGoPrev ? goPrevDeity : undefined}
              onNext={canGoNext ? goNextDeity : undefined}
              positionLabel={
                activeIndex >= 0
                  ? `${activeIndex + 1} / ${orderedDirectoryDeities.length}`
                  : undefined
              }
              selectedPortfolio={selectedPortfolio}
              onSelectPortfolio={port => {
                togglePortfolioFilter(port);
                setMobileInspectorOpen(false);
              }}
              isModal
            />
          </div>
        </div>
      )}
    </div>
  );
};
