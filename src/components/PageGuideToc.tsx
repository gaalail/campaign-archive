import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Hash,
  ChevronsUpDown
} from 'lucide-react';
import type { MarkdownHeading } from './MarkdownView';
import { TaperedRule } from './GothicIcons';

export interface PageGuideQuickLink {
  id: string;
  label: string;
  count?: number;
  onClick: () => void;
}

interface ChapterGroup {
  key: string;
  numberLabel: string | null;
  heading: MarkdownHeading | null;
  children: MarkdownHeading[];
}

function groupHeadingsIntoChapters(headings: MarkdownHeading[]): ChapterGroup[] {
  const groups: ChapterGroup[] = [];
  let chapterIndex = 0;

  for (const h of headings) {
    if (h.level === 2) {
      chapterIndex += 1;
      groups.push({
        key: h.slug,
        numberLabel: String(chapterIndex).padStart(2, '0'),
        heading: h,
        children: []
      });
    } else {
      if (groups.length === 0) {
        groups.push({
          key: `intro-${h.slug}`,
          numberLabel: null,
          heading: null,
          children: [h]
        });
      } else {
        groups[groups.length - 1].children.push(h);
      }
    }
  }

  return groups;
}

function formatCopyUrl(entryId: string, slug: string): string {
  if (typeof window === 'undefined') return `#${entryId}#${slug}`;
  return `${window.location.origin}${window.location.pathname}${window.location.search}#${entryId}#${slug}`;
}

interface PageGuideDesktopProps {
  entryId: string;
  headings: MarkdownHeading[];
  activeSlug: string;
  readProgressPct: number;
  readingMinutes: number;
  isStrahd?: boolean;
  quickLinks?: PageGuideQuickLink[];
  onJumpToSection: (slug: string) => void;
}

export const PageGuideDesktop: React.FC<PageGuideDesktopProps> = ({
  entryId,
  headings,
  activeSlug,
  readProgressPct,
  readingMinutes,
  isStrahd = false,
  quickLinks = [],
  onJumpToSection
}) => {
  const chapters = useMemo(() => groupHeadingsIntoChapters(headings), [headings]);
  const hasSubheadings = useMemo(
    () => chapters.some(c => c.heading !== null && c.children.length > 0),
    [chapters]
  );
  const autoCompactEligible = hasSubheadings && headings.length > 10;

  const [expandAll, setExpandAll] = useState(false);
  const [manualToggles, setManualToggles] = useState<Record<string, boolean>>({});
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const navRef = useRef<HTMLElement>(null);
  const activeBtnRef = useRef<HTMLButtonElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  // Reset user expansion overrides when changing entries
  useEffect(() => {
    setExpandAll(false);
    setManualToggles({});
    setCopiedSlug(null);
  }, [entryId]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const activeChapterKey = useMemo(() => {
    if (!activeSlug) return chapters[0]?.key ?? null;
    for (const c of chapters) {
      if (c.heading?.slug === activeSlug) return c.key;
      if (c.children.some(child => child.slug === activeSlug)) return c.key;
    }
    return chapters[0]?.key ?? null;
  }, [chapters, activeSlug]);

  const activeHeadingIndex = useMemo(() => {
    if (!activeSlug) return 0;
    const idx = headings.findIndex(h => h.slug === activeSlug);
    return idx >= 0 ? idx : 0;
  }, [headings, activeSlug]);

  // Keep active heading comfortably visible inside the TOC nav without scrolling the window
  useEffect(() => {
    const nav = navRef.current;
    const btn = activeBtnRef.current;
    if (!nav || !btn) return;
    if (nav.scrollHeight <= nav.clientHeight + 4) return;

    const navRect = nav.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const offsetTop = btnRect.top - navRect.top + nav.scrollTop;
    const targetTop = offsetTop - nav.clientHeight * 0.38;
    const margin = 44;

    if (btnRect.top < navRect.top + margin || btnRect.bottom > navRect.bottom - margin) {
      nav.scrollTo({
        top: Math.max(0, targetTop),
        behavior: 'smooth'
      });
    }
  }, [activeSlug]);

  const isChapterExpanded = (chapter: ChapterGroup): boolean => {
    if (chapter.children.length === 0) return false;
    if (chapter.heading === null) return true;
    if (!autoCompactEligible || expandAll) {
      return manualToggles[chapter.key] ?? true;
    }
    if (manualToggles[chapter.key] !== undefined) {
      return manualToggles[chapter.key];
    }
    return chapter.key === activeChapterKey;
  };

  const toggleChapter = (chapter: ChapterGroup) => {
    const currentlyOpen = isChapterExpanded(chapter);
    setManualToggles(prev => ({ ...prev, [chapter.key]: !currentlyOpen }));
  };

  const handleCopyAnchor = async (slug: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const url = formatCopyUrl(entryId, slug);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      setCopiedSlug(slug);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedSlug(null), 1400);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const clampedPct = Math.max(0, Math.min(100, Math.round(readProgressPct)));
  const progressFill = isStrahd ? '#fb7185' : '#fbbf24';
  const tickClass = isStrahd ? 'bg-rose-400' : 'bg-amber-400';
  const activeTextClass = isStrahd ? 'text-rose-200' : 'text-amber-100';
  const activeNumClass = isStrahd ? 'text-rose-400' : 'text-amber-400';
  const subtleAccentHover = isStrahd ? 'hover:text-rose-200' : 'hover:text-amber-200';

  return (
    <aside
      aria-label="Page guide"
      className="hidden xl:block w-60 shrink-0 sticky top-8 print:hidden"
    >
      <div className="flex flex-col max-h-[calc(100vh-4rem)]">
        {/* Margin Header */}
        <div className="pb-2.5 space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-serif italic text-[16px] leading-none text-stone-200 tracking-wide">
              Page Guide
            </h2>
            <span className="font-mono tabular-nums text-[10px] text-stone-400">
              ~{readingMinutes} min · {clampedPct}%
            </span>
          </div>

          {/* Live reading depth hairline (SVG, zero inline styles) */}
          <svg
            viewBox="0 0 100 2"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="w-full h-[2px] block overflow-hidden rounded-xs"
          >
            <rect x="0" y="0" width="100" height="2" fill="#292524" />
            <rect x="0" y="0" width={clampedPct} height="2" fill={progressFill} />
          </svg>

          <div className="flex items-center justify-between gap-2 text-[10.5px] font-sans text-stone-400">
            <span className="font-mono tabular-nums">
              {activeHeadingIndex + 1} / {headings.length} sections
            </span>
            {autoCompactEligible && (
              <button
                type="button"
                onClick={() => {
                  setExpandAll(prev => !prev);
                  setManualToggles({});
                }}
                className={`inline-flex items-center gap-1 text-stone-400 ${subtleAccentHover} transition-colors cursor-pointer`}
              >
                <ChevronsUpDown className="w-3 h-3" />
                <span>{expandAll ? 'Compact' : 'Expand all'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Numbered Spine Navigation */}
        <nav
          ref={navRef}
          aria-label="Document sections"
          className="relative flex-1 overflow-y-auto pr-1 py-1 space-y-0.5 border-l border-stone-800/85"
        >
          {chapters.map(chapter => {
            const h2 = chapter.heading;
            const h2Active = Boolean(h2 && activeSlug === h2.slug);
            const chapterContainsActive = chapter.key === activeChapterKey;
            const expanded = isChapterExpanded(chapter);
            const hasChildren = chapter.children.length > 0;

            return (
              <div key={chapter.key} className="space-y-0.5">
                {h2 && (
                  <div className="group relative flex items-start gap-1 pl-3 pr-0.5">
                    {/* Crisp vertical brass/rose tick riding the 1px spine */}
                    <span
                      aria-hidden="true"
                      className={`absolute left-[-1px] top-1.5 bottom-1.5 w-[2.5px] transition-opacity duration-150 ${tickClass} ${
                        h2Active
                          ? 'opacity-100'
                          : chapterContainsActive
                            ? 'opacity-45'
                            : 'opacity-0 group-hover:opacity-25'
                      }`}
                    />

                    <button
                      ref={el => {
                        if (h2Active) activeBtnRef.current = el;
                      }}
                      type="button"
                      onClick={() => onJumpToSection(h2.slug)}
                      aria-current={h2Active ? 'location' : undefined}
                      className={`flex-1 min-w-0 text-left py-1 rounded-xs font-sans text-[12px] leading-snug transition-colors cursor-pointer flex items-baseline gap-2 ${
                        h2Active
                          ? `${activeTextClass} font-medium`
                          : chapterContainsActive
                            ? 'text-stone-200 font-medium'
                            : 'text-stone-400 hover:text-stone-100'
                      }`}
                    >
                      <span
                        className={`font-mono tabular-nums text-[9.5px] shrink-0 select-none ${
                          h2Active || chapterContainsActive
                            ? activeNumClass
                            : 'text-stone-500 group-hover:text-stone-400'
                        }`}
                      >
                        {chapter.numberLabel}
                      </span>
                      <span className="line-clamp-2">{h2.text}</span>
                    </button>

                    <div className="flex items-center shrink-0 pt-1">
                      <button
                        type="button"
                        onClick={e => handleCopyAnchor(h2.slug, e)}
                        title={copiedSlug === h2.slug ? 'Link copied' : `Copy link to ${h2.text}`}
                        aria-label={`Copy link to ${h2.text}`}
                        className={`p-0.5 rounded-xs transition-opacity cursor-pointer ${
                          copiedSlug === h2.slug
                            ? `${activeNumClass} opacity-100`
                            : 'text-stone-500 hover:text-stone-200 opacity-0 group-hover:opacity-100 focus:opacity-100'
                        }`}
                      >
                        {copiedSlug === h2.slug ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Hash className="w-3 h-3" />
                        )}
                      </button>

                      {hasChildren && (
                        <button
                          type="button"
                          onClick={() => toggleChapter(chapter)}
                          aria-expanded={expanded}
                          aria-label={`${expanded ? 'Collapse' : 'Expand'} ${h2.text} subsections`}
                          title={`${chapter.children.length} subsection${chapter.children.length === 1 ? '' : 's'}`}
                          className="p-0.5 text-stone-500 hover:text-stone-200 rounded-xs transition-colors cursor-pointer"
                        >
                          {expanded ? (
                            <ChevronDown className="w-3 h-3" />
                          ) : (
                            <ChevronRight className="w-3 h-3" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {expanded && hasChildren && (
                  <div className={h2 ? 'space-y-0.5 pb-1' : 'space-y-0.5'}>
                    {chapter.children.map(child => {
                      const isActive = activeSlug === child.slug;
                      return (
                        <div
                          key={child.slug}
                          className={`group relative flex items-start gap-1 pr-0.5 ${
                            h2 ? 'pl-[30px]' : 'pl-3'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`absolute left-[-1px] top-1.5 bottom-1.5 w-[2.5px] transition-opacity duration-150 ${tickClass} ${
                              isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-25'
                            }`}
                          />
                          <button
                            ref={el => {
                              if (isActive) activeBtnRef.current = el;
                            }}
                            type="button"
                            onClick={() => onJumpToSection(child.slug)}
                            aria-current={isActive ? 'location' : undefined}
                            className={`flex-1 min-w-0 text-left py-0.5 rounded-xs font-sans text-[11px] leading-snug transition-colors cursor-pointer flex items-baseline gap-1.5 ${
                              isActive
                                ? `${activeTextClass} font-medium`
                                : 'text-stone-400/90 hover:text-stone-200'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`text-[9px] shrink-0 select-none ${
                                isActive ? activeNumClass : 'text-stone-600'
                              }`}
                            >
                              ·
                            </span>
                            <span className="line-clamp-2">{child.text}</span>
                          </button>

                          <button
                            type="button"
                            onClick={e => handleCopyAnchor(child.slug, e)}
                            title={copiedSlug === child.slug ? 'Link copied' : `Copy link to ${child.text}`}
                            aria-label={`Copy link to ${child.text}`}
                            className={`p-0.5 mt-0.5 rounded-xs shrink-0 transition-opacity cursor-pointer ${
                              copiedSlug === child.slug
                                ? `${activeNumClass} opacity-100`
                                : 'text-stone-500 hover:text-stone-200 opacity-0 group-hover:opacity-100 focus:opacity-100'
                            }`}
                          >
                            {copiedSlug === child.slug ? (
                              <Check className="w-2.5 h-2.5" />
                            ) : (
                              <Hash className="w-2.5 h-2.5" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Colophon Footer & Folio Quick-Links */}
        <div className="pt-3 space-y-2.5">
          <TaperedRule variant={isStrahd ? 'crimson' : 'stone'} />

          {quickLinks.length > 0 && (
            <div className="space-y-1">
              <div className="font-serif italic text-[11.5px] text-stone-400">
                Also in this folio
              </div>
              <div className="space-y-0.5">
                {quickLinks.map(link => (
                  <button
                    key={link.id}
                    type="button"
                    onClick={link.onClick}
                    className={`w-full flex items-center justify-between gap-2 py-1 px-1.5 rounded-xs text-[11.5px] font-sans text-stone-300 ${subtleAccentHover} hover:bg-stone-900/60 transition-colors cursor-pointer`}
                  >
                    <span className="truncate">{link.label}</span>
                    {typeof link.count === 'number' && (
                      <span className="font-mono tabular-nums text-[10px] text-stone-500 shrink-0">
                        {link.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className={`w-full flex items-center justify-between py-1 text-[11px] font-sans text-stone-400 ${subtleAccentHover} transition-colors cursor-pointer`}
          >
            <span className="inline-flex items-center gap-1.5">
              <ArrowUp className="w-3 h-3" />
              <span>Return to top</span>
            </span>
            <span className="font-mono tabular-nums text-[10px] text-stone-500">
              {clampedPct}%
            </span>
          </button>
        </div>
      </div>
    </aside>
  );
};

interface PageGuideMobileProps {
  headings: MarkdownHeading[];
  activeSlug: string;
  readProgressPct: number;
  readingMinutes: number;
  isStrahd?: boolean;
  isOpen: boolean;
  quickLinks?: PageGuideQuickLink[];
  onToggle: () => void;
  onJumpToSection: (slug: string) => void;
}

export const PageGuideMobile: React.FC<PageGuideMobileProps> = ({
  headings,
  activeSlug,
  readProgressPct,
  readingMinutes,
  isStrahd = false,
  isOpen,
  quickLinks = [],
  onToggle,
  onJumpToSection
}) => {
  const chapters = useMemo(() => groupHeadingsIntoChapters(headings), [headings]);
  const activeIdx = useMemo(() => {
    if (!activeSlug) return 0;
    const found = headings.findIndex(h => h.slug === activeSlug);
    return found >= 0 ? found : 0;
  }, [headings, activeSlug]);
  const activeHeading = headings[activeIdx] || headings[0];
  const clampedPct = Math.max(0, Math.min(100, Math.round(readProgressPct)));
  const progressFill = isStrahd ? '#fb7185' : '#fbbf24';
  const accentText = isStrahd ? 'text-rose-300' : 'text-amber-300';
  const activeBg = isStrahd ? 'bg-rose-950/50 text-rose-100' : 'bg-amber-500/12 text-amber-100';

  return (
    <div className="xl:hidden rounded-sm border border-stone-800/85 bg-[#100e0c] overflow-hidden print:hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs font-sans text-stone-200 hover:bg-stone-900/60 transition-colors cursor-pointer"
      >
        <span className="flex items-baseline gap-2 min-w-0">
          <span className={`font-serif italic text-[14px] shrink-0 ${accentText}`}>
            Page Guide
          </span>
          {activeHeading && (
            <>
              <span aria-hidden="true" className="text-stone-600 shrink-0">·</span>
              <span className="truncate text-[12px] text-stone-300 font-normal">
                {activeHeading.text}
              </span>
            </>
          )}
        </span>

        <span className="flex items-center gap-2 shrink-0 text-[10.5px] font-mono tabular-nums text-stone-400">
          <span>
            {activeIdx + 1}/{headings.length}
          </span>
          <span className="hidden sm:inline text-stone-500">~{readingMinutes}m</span>
          {isOpen ? (
            <ChevronDown className="w-3.5 h-3.5 text-stone-400 rotate-180 transition-transform" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-stone-400 transition-transform" />
          )}
        </span>
      </button>

      {/* Bottom edge reading depth hairline */}
      <svg
        viewBox="0 0 100 2"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="w-full h-[2px] block"
      >
        <rect x="0" y="0" width="100" height="2" fill="#1c1917" />
        <rect x="0" y="0" width={clampedPct} height="2" fill={progressFill} />
      </svg>

      {isOpen && (
        <div className="p-3 space-y-3 max-h-72 overflow-y-auto bg-[#0d0b09]">
          <nav
            aria-label="Jump to section"
            className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2"
          >
            {chapters.map(chapter => {
              const h2 = chapter.heading;
              const h2Active = Boolean(h2 && activeSlug === h2.slug);

              return (
                <div key={chapter.key} className="space-y-0.5 min-w-0">
                  {h2 && (
                    <button
                      type="button"
                      onClick={() => onJumpToSection(h2.slug)}
                      className={`w-full text-left px-2 py-1 rounded-xs text-[12px] font-sans transition-colors cursor-pointer flex items-baseline gap-2 ${
                        h2Active
                          ? `${activeBg} font-medium`
                          : 'text-stone-200 hover:bg-stone-900/70'
                      }`}
                    >
                      <span
                        className={`font-mono tabular-nums text-[9.5px] shrink-0 ${
                          h2Active ? accentText : 'text-stone-500'
                        }`}
                      >
                        {chapter.numberLabel}
                      </span>
                      <span className="truncate">{h2.text}</span>
                    </button>
                  )}

                  {chapter.children.length > 0 && (
                    <div className={h2 ? 'pl-5 border-l border-stone-800/70 ml-3 space-y-0.5' : 'space-y-0.5'}>
                      {chapter.children.map(child => {
                        const isActive = activeSlug === child.slug;
                        return (
                          <button
                            key={child.slug}
                            type="button"
                            onClick={() => onJumpToSection(child.slug)}
                            className={`w-full text-left px-2 py-0.5 rounded-xs text-[11px] font-sans transition-colors cursor-pointer truncate ${
                              isActive
                                ? `${activeBg} font-medium`
                                : 'text-stone-400 hover:text-stone-100 hover:bg-stone-900/70'
                            }`}
                          >
                            {child.text}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {quickLinks.length > 0 && (
            <div className="pt-2 border-t border-stone-800/80 flex flex-wrap items-center gap-1.5">
              <span className="font-serif italic text-[11px] text-stone-400 mr-1">
                Also in folio:
              </span>
              {quickLinks.map(link => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => {
                    onToggle();
                    link.onClick();
                  }}
                  className="px-2 py-0.5 rounded-xs border border-stone-800 bg-stone-900/60 hover:border-amber-500/45 text-[11px] font-sans text-stone-300 hover:text-amber-100 transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <span>{link.label}</span>
                  {typeof link.count === 'number' && (
                    <span className="font-mono tabular-nums text-[10px] text-stone-400">
                      {link.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
