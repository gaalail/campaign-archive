import React, { useEffect } from 'react';
import { ArchiveEntry } from '../../types/archive';
import { MarkdownView } from '../MarkdownView';
import { MonsterStatblock } from '../MonsterStatblock';
import { DeitySymbolCrest } from '../DeitySymbolCrest';
import { X, Check, BookOpen, ExternalLink } from 'lucide-react';
import { QuillScroll } from '../GothicIcons';
import { PinToggleButton } from '../PinToggleButton';
import { SpellUpcastBar } from '../SpellUpcastBar';
import {
  getSourceBadgeInfo,
  hasCreatureStatblock,
  getCampaignDisplayName,
  getSpellLevelLabel
} from '../../utils/archiveUtils';

interface RuleInspectorDrawerProps {
  entry: ArchiveEntry | null;
  isOpen: boolean;
  onClose: () => void;
  onSelectOption?: (entry: ArchiveEntry) => void;
  isSelected?: boolean;
  onNavigateToEntry: (id: string) => void;
  characterLevel?: number;
}

function stripDuplicateDivineProfile(body: string): string {
  return body
    .replace(/\r?\n##\s+Divine Profile\s*\r?\n[\s\S]*?(?=\r?\n##\s+|\r?\n---\s*(?:\r?\n|$)|$)/i, '')
    .trim();
}

export const RuleInspectorDrawer: React.FC<RuleInspectorDrawerProps> = ({
  entry,
  isOpen,
  onClose,
  onSelectOption,
  isSelected,
  onNavigateToEntry,
  characterLevel
}) => {
  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !entry) return null;

  const badge = getSourceBadgeInfo(entry.source_type, entry.source);
  const isDeity = (entry.category === 'pantheons' || entry.entity_type === 'deity') && !entry.id.endsWith('/index');
  const isSpell = (entry.category === 'spells' || entry.entity_type === 'spell') && !entry.id.endsWith('/index');
  const isCreature = hasCreatureStatblock(entry);

  const spellLevel = entry.level ?? (entry.frontmatter?.level !== undefined ? Number(entry.frontmatter.level) : 0);
  const spellSchool = entry.school || entry.frontmatter?.school || 'Universal';
  const spellCastingTime = entry.casting_time || entry.frontmatter?.casting_time || '1 action';
  const spellRange = entry.range || entry.frontmatter?.range || 'Self';
  const spellComponents = entry.components || entry.frontmatter?.components || 'V, S';
  const spellDuration = entry.duration || entry.frontmatter?.duration || 'Instantaneous';
  const spellConcentration = Boolean(entry.concentration ?? entry.frontmatter?.concentration);
  const spellRitual = Boolean(entry.ritual ?? entry.frontmatter?.ritual);

  const deityFacts: Array<{ label: string; value: string }> = [];
  if (isDeity) {
    if (entry.pantheon || entry.campaign_id) {
      deityFacts.push({ label: 'Pantheon', value: entry.pantheon || getCampaignDisplayName(entry.campaign_id) });
    }
    if (entry.divine_rank) deityFacts.push({ label: 'Classification', value: entry.divine_rank });
    if (entry.alignment) deityFacts.push({ label: 'Alignment', value: entry.alignment });
    if (entry.domains && entry.domains.length > 0) deityFacts.push({ label: 'Domains', value: entry.domains.join(', ') });
    if (entry.portfolios && entry.portfolios.length > 0) deityFacts.push({ label: 'Portfolios', value: entry.portfolios.join(', ') });
    if (entry.favored_weapon) deityFacts.push({ label: 'Favored Weapon', value: entry.favored_weapon });
    if (entry.symbol) deityFacts.push({ label: 'Holy Symbol', value: entry.symbol });
  }

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-stone-950/80 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={entry.title}
          className="w-screen max-w-2xl bg-stone-900 border-l border-stone-800 flex flex-col transform transition-transform duration-300 animate-in slide-in-from-right"
        >
          {/* Header */}
          <div className="p-4 md:p-6 border-b border-stone-800 bg-stone-950/90 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              {isDeity && <DeitySymbolCrest deity={entry} size="md" />}
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs uppercase tracking-wider font-sans font-semibold text-amber-400 flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>RAW Compendium Inspector</span>
                  </span>
                  <span className={`text-[10px] px-2 py-0.5 rounded border font-sans font-medium ${badge.bg} ${badge.text} ${badge.border}`}>
                    {badge.label}
                  </span>
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-stone-800 text-stone-300 border border-stone-700">
                    {entry.category}
                  </span>
                </div>
                <h2 className="font-fantasy text-xl sm:text-2xl font-bold text-amber-100 truncate">
                  {entry.title}
                </h2>
                {entry.summary && (
                  <p className="text-xs font-serif text-stone-400 line-clamp-2 italic">
                    {entry.summary}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onSelectOption && !entry.worship_forbidden && (
                <button
                  type="button"
                  onClick={() => onSelectOption(entry)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-sans font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                      : 'bg-amber-500 text-stone-950 hover:bg-amber-400 font-bold'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isSelected ? 'Selected' : 'Select Option'}</span>
                </button>
              )}

              <PinToggleButton entryId={entry.id} entryTitle={entry.title} compact />

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors cursor-pointer"
                aria-label="Close inspector"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Quick Info Bar */}
          <div className="px-4 md:px-6 py-2.5 bg-stone-950/60 border-b border-stone-800 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-400 font-mono">
            <span className="truncate">ID: <code className="text-amber-400/90">{entry.id}</code></span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigateToEntry(entry.id);
              }}
              className="text-amber-400 hover:text-amber-200 font-sans font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Open in Full Codex</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          {/* Main Body Container */}
          <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5">
            {isDeity && deityFacts.length > 0 && (
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-stone-800/80 border border-stone-800 rounded-xl overflow-hidden text-xs font-sans">
                {deityFacts.map(fact => (
                  <div
                    key={fact.label}
                    className={`bg-stone-950/90 px-3.5 py-2.5 space-y-0.5 ${fact.label === 'Holy Symbol' ? 'sm:col-span-2' : ''}`}
                  >
                    <dt className="text-[10px] uppercase tracking-wider font-bold text-amber-400">
                      {fact.label}
                    </dt>
                    <dd className="text-stone-200 leading-snug">
                      {fact.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            {isSpell && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-serif italic text-xs text-violet-300">
                    {spellLevel === 0 ? `${spellSchool} Cantrip` : `${getSpellLevelLabel(spellLevel)} ${spellSchool}`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {spellConcentration && (
                      <span className="font-sans tracking-wider text-[10px] uppercase font-bold px-2 py-0.5 rounded border border-cyan-800/70 bg-cyan-950/40 text-cyan-300">
                        Concentration
                      </span>
                    )}
                    {spellRitual && (
                      <span className="font-sans tracking-wider text-[10px] uppercase font-bold px-2 py-0.5 rounded border border-emerald-800/70 bg-emerald-950/40 text-emerald-300">
                        Ritual
                      </span>
                    )}
                  </div>
                </div>

                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-stone-800/80 border border-stone-800 rounded-xl overflow-hidden text-xs font-sans">
                  <div className="bg-stone-950/90 px-3 py-2 space-y-0.5">
                    <dt className="text-[10px] uppercase tracking-wider font-bold text-amber-400">Casting Time</dt>
                    <dd className="text-stone-200 font-medium leading-snug">{spellCastingTime}</dd>
                  </div>
                  <div className="bg-stone-950/90 px-3 py-2 space-y-0.5">
                    <dt className="text-[10px] uppercase tracking-wider font-bold text-amber-400">Range</dt>
                    <dd className="text-stone-200 font-medium leading-snug">{spellRange}</dd>
                  </div>
                  <div className="bg-stone-950/90 px-3 py-2 space-y-0.5">
                    <dt className="text-[10px] uppercase tracking-wider font-bold text-amber-400">Components</dt>
                    <dd className="text-amber-200/90 font-mono leading-snug">{spellComponents}</dd>
                  </div>
                  <div className="bg-stone-950/90 px-3 py-2 space-y-0.5">
                    <dt className="text-[10px] uppercase tracking-wider font-bold text-amber-400">Duration</dt>
                    <dd className="text-stone-200 font-medium leading-snug">{spellDuration}</dd>
                  </div>
                </dl>

                <SpellUpcastBar spell={entry} compact initialCasterLevel={characterLevel} />
              </div>
            )}

            {isCreature ? (
              <MonsterStatblock
                entry={entry}
                isCompact={true}
                onNavigate={(id) => {
                  onClose();
                  onNavigateToEntry(id);
                }}
              />
            ) : (
              <MarkdownView
                content={(isDeity ? stripDuplicateDivineProfile(entry.body || '') : entry.body) || entry.summary || ''}
                currentEntryId={entry.id}
                onNavigate={(id) => {
                  onClose();
                  onNavigateToEntry(id);
                }}
                suppressLeadingH1
              />
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-stone-800 bg-stone-950/90 flex items-center justify-between gap-3 text-xs text-stone-400 font-sans">
            <div className="flex items-center gap-1.5 text-stone-400 min-w-0">
              <QuillScroll className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="truncate">Full rules loaded directly from local archive data</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Done Reading
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
