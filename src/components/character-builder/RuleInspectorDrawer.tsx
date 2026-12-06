import React, { useEffect, useState } from 'react';
import { ArchiveEntry } from '../../types/archive';
import { MarkdownView } from '../MarkdownView';
import { MonsterStatblock } from '../MonsterStatblock';
import { DeitySymbolCrest } from '../DeitySymbolCrest';
import { DeityBackdropLayer, EngravedMotifSvg, resolveDeityAtmosphere } from '../DeityBackdrop';
import { resolveEntryAtmosphere } from './builderAtmosphere';
import { X, Check, ArrowUpRight } from 'lucide-react';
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
  const [classImgFailed, setClassImgFailed] = useState(false);

  useEffect(() => {
    setClassImgFailed(false);
  }, [entry?.id]);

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
  const isDeity =
    (entry.category === 'pantheons' || entry.entity_type === 'deity') && !entry.id.endsWith('/index');
  const isClass =
    (entry.category === 'classes' && entry.entity_type === 'class') ||
    /^character-options\/classes\/[^/]+$/.test(entry.id);
  const isSpell =
    (entry.category === 'spells' || entry.entity_type === 'spell') && !entry.id.endsWith('/index');
  const isCreature = hasCreatureStatblock(entry);

  const deityAtmosphere = isDeity ? resolveDeityAtmosphere(entry) : null;
  const entryAtmosphere = !isDeity ? resolveEntryAtmosphere(entry) : null;

  const spellLevel =
    entry.level ?? (entry.frontmatter?.level !== undefined ? Number(entry.frontmatter.level) : 0);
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
      deityFacts.push({
        label: 'Pantheon',
        value: entry.pantheon || getCampaignDisplayName(entry.campaign_id)
      });
    }
    if (entry.divine_rank) deityFacts.push({ label: 'Classification', value: entry.divine_rank });
    if (entry.alignment) deityFacts.push({ label: 'Alignment', value: entry.alignment });
    if (entry.domains && entry.domains.length > 0) {
      deityFacts.push({ label: 'Domains', value: entry.domains.join(' · ') });
    }
    if (entry.portfolios && entry.portfolios.length > 0) {
      deityFacts.push({ label: 'Portfolios', value: entry.portfolios.join(' · ') });
    }
    if (entry.favored_weapon) deityFacts.push({ label: 'Favored Weapon', value: entry.favored_weapon });
    if (entry.symbol) deityFacts.push({ label: 'Holy Symbol', value: entry.symbol });
  }

  const categoryLabel = entry.category
    ? entry.category.charAt(0).toUpperCase() + entry.category.slice(1).replace(/[-_]/g, ' ')
    : 'Entry';

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={entry.title}
          className="w-screen max-w-2xl bg-[#110f0d] border-l border-stone-800/90 shadow-2xl flex flex-col folio-enter"
        >
          {/* Atmospheric Header */}
          <div className="relative overflow-hidden p-5 md:p-6 border-b border-stone-800/85 bg-[#0e0c0a] flex items-start justify-between gap-4">
            {deityAtmosphere && (
              <DeityBackdropLayer
                key={entry.id}
                atmosphere={deityAtmosphere}
                variant="profile"
              />
            )}
            {!deityAtmosphere && entryAtmosphere && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 overflow-hidden ${entryAtmosphere.fallbackBgClass}`}
              >
                {!classImgFailed && (
                  <div className={`w-full h-full ${entryAtmosphere.flipped ? '-scale-x-100' : ''}`}>
                    <img
                      src={entryAtmosphere.plate.src}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={() => setClassImgFailed(true)}
                      className={`w-full h-full object-cover ${entryAtmosphere.heroPos} ${isClass ? 'opacity-50' : 'opacity-38'}`}
                    />
                  </div>
                )}
                <div className={`absolute inset-0 ${entryAtmosphere.washClass}`} />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0e0c0a]/96 via-[#0e0c0a]/80 to-[#0e0c0a]/35" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0e0c0a] via-transparent to-[#0e0c0a]/45" />
              </div>
            )}

            <div className="relative z-10 flex items-center gap-4 min-w-0">
              {isDeity && deityAtmosphere && (
                <div className="relative flex items-center justify-center shrink-0">
                  <EngravedMotifSvg
                    motif={deityAtmosphere.motif}
                    accent={deityAtmosphere.palette.accentHex}
                    secondary={deityAtmosphere.palette.secondaryHex}
                    className="pointer-events-none absolute w-24 h-24 opacity-60"
                  />
                  <div
                    className={`relative z-10 p-1 rounded-full bg-[#0d0b09]/92 ring-1 ${deityAtmosphere.palette.collarRingClass}`}
                  >
                    <DeitySymbolCrest deity={entry} size="md" />
                  </div>
                </div>
              )}

              <div className="space-y-1 min-w-0 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                <div className="flex items-center gap-x-2 gap-y-0.5 flex-wrap text-xs font-sans text-stone-400">
                  <span className="text-amber-300/90">Compendium</span>
                  <span aria-hidden="true" className="text-stone-600">·</span>
                  <span className={badge.text}>{badge.label}</span>
                  <span aria-hidden="true" className="text-stone-600">·</span>
                  <span className="text-stone-300">{categoryLabel}</span>
                </div>
                <h2 className="font-fantasy text-xl sm:text-2xl font-medium text-stone-50 tracking-tight truncate">
                  {entry.title}
                </h2>
                {entry.summary && (
                  <p className="text-xs font-serif text-stone-300 line-clamp-2 italic leading-relaxed">
                    {entry.summary}
                  </p>
                )}
              </div>
            </div>

            <div className="relative z-10 flex items-center gap-1.5 shrink-0">
              {onSelectOption && !entry.worship_forbidden && (
                <button
                  type="button"
                  onClick={() => onSelectOption(entry)}
                  className={`px-3 py-1.5 rounded-sm text-xs font-sans font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[#191510] text-amber-200 border border-amber-500/45'
                      : 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isSelected ? 'Selected' : 'Select'}</span>
                </button>
              )}

              <PinToggleButton entryId={entry.id} entryTitle={entry.title} compact />

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-sm bg-[#0e0c0a]/70 text-stone-400 hover:text-stone-100 hover:bg-stone-800/80 transition-colors cursor-pointer shrink-0"
                aria-label="Close inspector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Running Accession Reference Strip */}
          <div className="px-5 md:px-6 py-2 bg-[#0c0a08] border-b border-stone-800/80 flex items-center justify-between gap-3 text-[11.5px] text-stone-400">
            <span className="truncate font-mono text-stone-400">{entry.id}</span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigateToEntry(entry.id);
              }}
              className="text-amber-300 hover:text-amber-100 font-sans font-medium inline-flex items-center gap-1 underline underline-offset-4 decoration-amber-500/35 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Open Full Entry</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          {/* Main Body Container */}
          <div className="flex-1 overflow-y-auto p-5 md:p-6 space-y-5">
            {isDeity && deityFacts.length > 0 && (
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-stone-800/55 border border-stone-800/85 rounded-md overflow-hidden text-xs font-sans">
                {deityFacts.map(fact => (
                  <div
                    key={fact.label}
                    className={`bg-[#141210] px-3.5 py-2.5 space-y-0.5 ${
                      fact.label === 'Holy Symbol' ? 'sm:col-span-2' : ''
                    }`}
                  >
                    <dt className="text-[11px] text-stone-400">{fact.label}</dt>
                    <dd className="text-stone-200 leading-snug">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {isSpell && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-serif italic text-violet-200/90">
                    {spellLevel === 0
                      ? `${spellSchool} Cantrip`
                      : `${getSpellLevelLabel(spellLevel)} ${spellSchool}`}
                  </span>
                  {spellConcentration && (
                    <>
                      <span aria-hidden="true" className="text-stone-600">·</span>
                      <span className="font-sans text-cyan-300">Concentration</span>
                    </>
                  )}
                  {spellRitual && (
                    <>
                      <span aria-hidden="true" className="text-stone-600">·</span>
                      <span className="font-sans text-amber-200/95">Ritual</span>
                    </>
                  )}
                </div>

                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-stone-800/55 border border-stone-800/85 rounded-md overflow-hidden text-xs font-sans">
                  <div className="bg-[#141210] px-3 py-2.5 space-y-0.5">
                    <dt className="text-[11px] text-stone-400">Casting Time</dt>
                    <dd className="text-stone-200 font-medium leading-snug">{spellCastingTime}</dd>
                  </div>
                  <div className="bg-[#141210] px-3 py-2.5 space-y-0.5">
                    <dt className="text-[11px] text-stone-400">Range</dt>
                    <dd className="text-stone-200 font-medium leading-snug">{spellRange}</dd>
                  </div>
                  <div className="bg-[#141210] px-3 py-2.5 space-y-0.5">
                    <dt className="text-[11px] text-stone-400">Components</dt>
                    <dd className="text-amber-200/95 font-mono leading-snug">{spellComponents}</dd>
                  </div>
                  <div className="bg-[#141210] px-3 py-2.5 space-y-0.5">
                    <dt className="text-[11px] text-stone-400">Duration</dt>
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
                onNavigate={id => {
                  onClose();
                  onNavigateToEntry(id);
                }}
              />
            ) : (
              <MarkdownView
                content={
                  (isDeity ? stripDuplicateDivineProfile(entry.body || '') : entry.body) ||
                  entry.summary ||
                  ''
                }
                currentEntryId={entry.id}
                onNavigate={id => {
                  onClose();
                  onNavigateToEntry(id);
                }}
                suppressLeadingH1
              />
            )}
          </div>

          {/* Quiet Footer */}
          <div className="px-5 md:px-6 py-3 border-t border-stone-800/85 bg-[#0c0a08] flex items-center justify-end gap-3 text-xs font-sans">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-sm border border-stone-700/90 bg-[#141210] hover:border-stone-500 text-stone-200 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
