import React, { useMemo, useState } from 'react';
import {
  archiveDb,
  getAllMonsters,
  getAllFamiliarsAndCompanions,
  getEntryById,
  getRecentEntryIds
} from '../utils/archiveUtils';
import { usePinnedEntries } from '../utils/pinboardUtils';
import { ARCHIVAL_PLATES } from '../utils/archivalPlates';
import { ArchiveEntry } from '../types/archive';
import { MarkdownView } from './MarkdownView';
import { TaperedRule, ArcaneSigil } from './GothicIcons';
import { ArrowUpRight, Search, ChevronDown } from 'lucide-react';

interface HomeHubProps {
  entry: ArchiveEntry;
  onNavigate: (target: string) => void;
  onOpenSearch?: () => void;
}

interface PlateImageProps {
  src: string;
  alt: string;
  className?: string;
}

const PlateImage: React.FC<PlateImageProps> = ({ src, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-br from-stone-900 via-[#15120f] to-stone-950 flex items-center justify-center"
      >
        <ArcaneSigil className="w-12 h-12 text-amber-500/20" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

function matchesRealm(
  item: { campaign_id?: string | null; path: string; id: string },
  realm: 'curse-of-strahd' | 'ra-golvek' | 'vyrun'
): boolean {
  if (item.campaign_id === realm) return true;
  if (item.path.includes(realm)) return true;
  if (realm === 'curse-of-strahd' && item.id.includes('strahd')) return true;
  return false;
}

export const HomeHub: React.FC<HomeHubProps> = ({ entry, onNavigate, onOpenSearch }) => {
  const [directoryNotesOpen, setDirectoryNotesOpen] = useState(false);
  const { pinnedEntries } = usePinnedEntries();

  const allMonsters = useMemo(() => getAllMonsters(), []);
  const allCompanions = useMemo(() => getAllFamiliarsAndCompanions(), []);

  const recentEntries = useMemo(() => {
    return getRecentEntryIds()
      .map(id => getEntryById(id))
      .filter((e): e is ArchiveEntry => Boolean(e && e.id !== 'index'))
      .slice(0, 5);
  }, []);

  const realmStats = useMemo(() => {
    const chronicles = archiveDb.entries.filter(
      e =>
        (e.category === 'campaigns' || e.category === 'rules') &&
        Boolean(e.campaign_id || e.category === 'campaigns') &&
        !e.id.includes('/pantheon/')
    );
    const deities = archiveDb.entries.filter(
      e => e.category === 'pantheons' && !e.id.endsWith('/index') && Boolean(e.campaign_id)
    );
    const monsters = allMonsters.filter(m =>
      Boolean(m.campaign_id || m.path.includes('curse-of-strahd') || m.id.includes('strahd'))
    );

    const forRealm = (realm: 'curse-of-strahd' | 'ra-golvek' | 'vyrun') => ({
      chronicles: chronicles.filter(e => matchesRealm(e, realm)).length,
      deities: deities.filter(e => matchesRealm(e, realm)).length,
      monsters: monsters.filter(e => matchesRealm(e, realm)).length
    });

    return {
      strahd: forRealm('curse-of-strahd'),
      raGolvek: forRealm('ra-golvek'),
      vyrun: forRealm('vyrun')
    };
  }, [allMonsters]);

  const volumes = useMemo(
    () => [
      {
        num: '01',
        title: 'Character Builder',
        count: `${archiveDb.stats.classes} classes`,
        description:
          'Assemble fifth-edition characters with live stats, spellbooks, subclass choices, and printable sheets.',
        target: 'builder'
      },
      {
        num: '02',
        title: 'Spell Grimoire',
        count: `${archiveDb.stats.spells.toLocaleString()} spells`,
        description:
          'Browse incantations across every circle, school, and class list with built-in upcast calculators.',
        target: 'spells'
      },
      {
        num: '03',
        title: 'Bestiary & Companions',
        count: `${allMonsters.length + allCompanions.length} entries`,
        description:
          'Statblocks, familiars, and an integrated encounter workbench with live initiative and HP tracking.',
        target: 'monsters'
      },
      {
        num: '04',
        title: 'Armory & Relics',
        count: `${archiveDb.stats.items.toLocaleString()} items`,
        description:
          'Enchanted arms, armor, potions, rings, and artifacts indexed by rarity and attunement.',
        target: 'items'
      },
      {
        num: '05',
        title: 'Classes & Archetypes',
        count: `${archiveDb.stats.subclasses} subclasses`,
        description:
          'Core and homebrew progressions, class option pools, feats, backgrounds, and lineages.',
        target: 'character-options/classes/index'
      },
      {
        num: '06',
        title: 'Pantheons & Deities',
        count: `${archiveDb.stats.pantheons} powers`,
        description:
          'Regional faiths, divine domains, tenets, sacred oaths, and forbidden powers across all realms.',
        target: 'pantheons'
      }
    ],
    [allMonsters.length, allCompanions.length]
  );

  const realms = useMemo(
    () => [
      {
        id: 'curse-of-strahd' as const,
        plate: ARCHIVAL_PLATES.barovia,
        kicker: 'Domain of Dread',
        title: 'Curse of Strahd',
        epigraph: 'Mist-choked valley beneath the black pillarstone of Castle Ravenloft.',
        target: 'campaigns/curse-of-strahd/index',
        counts: realmStats.strahd,
        accentHover: 'group-hover:text-rose-200'
      },
      {
        id: 'ra-golvek' as const,
        plate: ARCHIVAL_PLATES.raGolvek,
        kicker: 'Cosmic Cycle · 1199 AMH',
        title: "Ra Gol'vek",
        epigraph: 'Four continents bound beneath bridged Deitric realms and a looming convergence.',
        target: 'campaigns/ra-golvek/index',
        counts: realmStats.raGolvek,
        accentHover: 'group-hover:text-cyan-200'
      },
      {
        id: 'vyrun' as const,
        plate: ARCHIVAL_PLATES.vyrun,
        kicker: 'Untamed Frontier',
        title: 'Vyrun',
        epigraph: 'Primeval megaliths, border forts, and reawakened gods beyond the wilds.',
        target: 'campaigns/vyrun/index',
        counts: realmStats.vyrun,
        accentHover: 'group-hover:text-amber-200'
      }
    ],
    [realmStats]
  );

  const ledgerStats = useMemo(
    () => [
      { label: 'Indexed Records', value: archiveDb.stats.totalEntries.toLocaleString(), target: 'graph' },
      { label: 'Spells', value: archiveDb.stats.spells.toLocaleString(), target: 'spells' },
      { label: 'Creatures', value: allMonsters.length.toLocaleString(), target: 'monsters' },
      { label: 'Magic Items', value: archiveDb.stats.items.toLocaleString(), target: 'items' },
      { label: 'Deities & Powers', value: archiveDb.stats.pantheons.toLocaleString(), target: 'pantheons' }
    ],
    [allMonsters.length]
  );

  const hasDeskActivity = pinnedEntries.length > 0 || recentEntries.length > 0;

  return (
    <div className="max-w-6xl mx-auto space-y-12 pb-16 folio-enter">
      {/* Frontispiece Editorial Hero */}
      <section className="relative overflow-hidden rounded-md border border-stone-800/90 bg-[#0f0d0b] min-h-[340px] sm:min-h-[400px] lg:min-h-[430px] flex flex-col justify-end">
        <PlateImage
          src={ARCHIVAL_PLATES.heroCodex.src}
          alt={ARCHIVAL_PLATES.heroCodex.alt}
          className="absolute inset-0 w-full h-full object-cover object-[72%_center] sm:object-right opacity-90"
        />

        {/* Measured chiaroscuro vignette scrim for crisp >= 4.5:1 legibility */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0b0908] via-[#0b0908]/85 to-[#0b0908]/12"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0b0908] via-[#0b0908]/25 to-[#0b0908]/35"
        />

        {/* Quiet interior hairline frame */}
        <div
          aria-hidden="true"
          className="hidden sm:block absolute inset-3 border border-amber-200/10 pointer-events-none rounded-sm"
        />

        <div className="relative z-10 p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-xl space-y-4">
            <p className="text-xs font-sans tracking-[0.14em] text-amber-300/90">
              Fifth Edition Reference <span aria-hidden="true" className="mx-1.5 text-stone-500">·</span> Table Codex
            </p>

            <h1 className="font-fantasy font-medium text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.06] tracking-tight text-stone-100 text-balance">
              Campaign Archive
            </h1>

            <p className="font-serif italic text-lg sm:text-[1.18rem] text-stone-300 leading-relaxed max-w-lg">
              A curated ledger of classes, spells, relics, pantheons, creatures, and living chronicles assembled for the table.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('builder')}
                className="px-5 py-2.5 rounded-sm bg-amber-400 hover:bg-amber-300 text-stone-950 font-sans text-xs font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Open Character Builder
              </button>

              {onOpenSearch && (
                <button
                  type="button"
                  onClick={onOpenSearch}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-sm border border-stone-700/90 bg-stone-950/70 hover:border-amber-500/60 hover:text-amber-100 text-stone-200 font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 backdrop-blur-xs"
                >
                  <Search className="w-3.5 h-3.5 text-amber-400/90" />
                  <span>Search Codex</span>
                  <kbd className="ml-1 text-[10px] font-mono text-stone-400">Ctrl+K</kbd>
                </button>
              )}
            </div>
          </div>

          <figcaption className="hidden lg:block font-serif italic text-xs text-stone-400/90 text-right shrink-0">
            {ARCHIVAL_PLATES.heroCodex.caption}
          </figcaption>
        </div>
      </section>

      {/* Hairline Accession Ledger Strip */}
      <nav
        aria-label="Archive holdings summary"
        className="border-y border-stone-800/85 grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-stone-800/85"
      >
        {ledgerStats.map(stat => (
          <button
            key={stat.label}
            type="button"
            onClick={() => onNavigate(stat.target)}
            className="group py-4 px-4 sm:px-5 text-left hover:bg-stone-900/45 transition-colors cursor-pointer"
          >
            <div className="font-mono tabular-nums text-xl sm:text-2xl font-medium text-stone-100 group-hover:text-amber-200 transition-colors">
              {stat.value}
            </div>
            <div className="mt-0.5 text-xs font-sans text-stone-400 group-hover:text-stone-300 transition-colors">
              {stat.label}
            </div>
          </button>
        ))}
      </nav>

      {/* Active Reading Desk (Pinned + Recent) */}
      {hasDeskActivity && (
        <section aria-label="Reading desk" className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
          {pinnedEntries.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-baseline justify-between border-b border-stone-800/80 pb-2">
                <h2 className="font-fantasy text-sm font-medium tracking-wide text-amber-200/95">
                  Pinned for Session
                </h2>
                <span className="font-mono tabular-nums text-xs text-stone-400">
                  {pinnedEntries.length}
                </span>
              </div>
              <ul className="divide-y divide-stone-800/50">
                {pinnedEntries.slice(0, 5).map(pin => (
                  <li key={pin.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(pin.id)}
                      className="w-full py-2 flex items-center justify-between gap-3 text-left group cursor-pointer"
                    >
                      <span className="text-sm font-serif text-stone-200 group-hover:text-amber-200 transition-colors truncate">
                        {pin.title}
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-stone-500 group-hover:text-amber-300 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {recentEntries.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-baseline justify-between border-b border-stone-800/80 pb-2">
                <h2 className="font-fantasy text-sm font-medium tracking-wide text-stone-200">
                  Recently Consulted
                </h2>
                <span className="font-mono tabular-nums text-xs text-stone-400">
                  {recentEntries.length}
                </span>
              </div>
              <ul className="divide-y divide-stone-800/50">
                {recentEntries.map(rec => (
                  <li key={rec.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(rec.id)}
                      className="w-full py-2 flex items-center justify-between gap-3 text-left group cursor-pointer"
                    >
                      <span className="text-sm font-serif text-stone-200 group-hover:text-amber-200 transition-colors truncate">
                        {rec.title}
                      </span>
                      <span className="text-xs font-sans text-stone-400 capitalize whitespace-nowrap shrink-0">
                        {rec.category.replace(/-/g, ' ')}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Index of Volumes — Hairline Architectural Grid */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div className="space-y-1">
            <h2 className="font-fantasy text-2xl sm:text-[1.7rem] font-medium tracking-tight text-stone-100">
              Index of Volumes
            </h2>
            <p className="font-serif text-sm sm:text-base text-stone-400">
              Primary compendiums, character progressions, and tabletop reference tools.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('guide/character-builder')}
            className="text-xs font-sans text-amber-300/90 hover:text-amber-200 underline underline-offset-4 decoration-amber-500/40 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            New player guide
          </button>
        </div>

        <div className="border border-stone-800/85 rounded-md overflow-hidden bg-stone-800/60">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px">
            {volumes.map(vol => (
              <button
                key={vol.num}
                type="button"
                onClick={() => onNavigate(vol.target)}
                className="group bg-[#12100e] hover:bg-[#191613] p-6 text-left flex flex-col justify-between gap-5 transition-colors duration-150 cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-stone-400">
                    <span className="text-amber-400/85">{vol.num}</span>
                    <span>{vol.count}</span>
                  </div>
                  <h3 className="font-fantasy text-lg font-medium text-stone-100 group-hover:text-amber-200 transition-colors">
                    {vol.title}
                  </h3>
                  <p className="font-serif text-[0.95rem] text-stone-400 leading-relaxed">
                    {vol.description}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-stone-800/60 text-xs font-sans text-stone-400 group-hover:text-amber-200/90 transition-colors">
                  <span>Open volume</span>
                  <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </button>
            ))}
          </div>

          {/* Symmetrical Two-Column Secondary Utility Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-px border-t border-stone-800/60">
            <button
              type="button"
              onClick={() => onNavigate('graph')}
              className="group bg-[#0f0d0b] hover:bg-[#181512] px-6 py-4 text-left flex items-center justify-between gap-4 transition-colors duration-150 cursor-pointer"
            >
              <div className="min-w-0">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono tabular-nums text-xs text-amber-400/85">07</span>
                  <h3 className="font-fantasy text-base font-medium text-stone-100 group-hover:text-amber-200 transition-colors">
                    Knowledge Graph
                  </h3>
                </div>
                <p className="font-serif text-sm text-stone-400 mt-0.5">
                  Interactive network tracing links across all{' '}
                  <span className="font-mono tabular-nums text-stone-300 text-xs">
                    {archiveDb.stats.totalEntries.toLocaleString()}
                  </span>{' '}
                  entries.
                </p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-amber-300 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('rules/index')}
              className="group bg-[#0f0d0b] hover:bg-[#181512] px-6 py-4 text-left flex items-center justify-between gap-4 transition-colors duration-150 cursor-pointer"
            >
              <div className="min-w-0">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono tabular-nums text-xs text-amber-400/85">08</span>
                  <h3 className="font-fantasy text-base font-medium text-stone-100 group-hover:text-amber-200 transition-colors">
                    Rules Codex
                  </h3>
                </div>
                <p className="font-serif text-sm text-stone-400 mt-0.5">
                  House rulings, variant combat systems, crafting, and table standards ({archiveDb.stats.rules} guides).
                </p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-amber-300 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Running Table Chronicles — Illustrated Triptych */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div className="space-y-1">
            <h2 className="font-fantasy text-2xl sm:text-[1.7rem] font-medium tracking-tight text-stone-100">
              Active Chronicles
            </h2>
            <p className="font-serif text-sm sm:text-base text-stone-400">
              Three campaign worlds with dedicated regional laws, pantheons, and creatures.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('campaigns')}
            className="inline-flex items-center gap-1 text-xs font-sans text-amber-300/90 hover:text-amber-200 underline underline-offset-4 decoration-amber-500/40 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <span>Open campaign directory</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {realms.map(realm => (
            <button
              key={realm.id}
              type="button"
              onClick={() => onNavigate(realm.target)}
              className="group text-left flex flex-col border border-stone-800/85 hover:border-stone-700 rounded-md overflow-hidden bg-[#12100e] transition-colors cursor-pointer"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-950">
                <PlateImage
                  src={realm.plate.src}
                  alt={realm.plate.alt}
                  className="folio-plate-img absolute inset-0 w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#12100e] via-[#12100e]/15 to-transparent"
                />
                <span className="absolute bottom-2.5 left-4 font-serif italic text-[11px] text-stone-300/90">
                  {realm.plate.caption}
                </span>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-sans text-stone-400">
                    {realm.kicker}
                  </p>
                  <h3 className={`font-fantasy text-xl font-medium text-stone-100 transition-colors ${realm.accentHover}`}>
                    {realm.title}
                  </h3>
                  <p className="font-serif italic text-sm text-stone-300/90 leading-relaxed">
                    {realm.epigraph}
                  </p>
                </div>

                <div className="pt-3 border-t border-stone-800/70 flex items-center justify-between text-xs font-sans text-stone-400">
                  <span className="font-mono tabular-nums text-[11px]">
                    {realm.counts.chronicles} records · {realm.counts.deities} powers · {realm.counts.monsters} foes
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-amber-300 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Collapsible Full Root Markdown Colophon */}
      {entry.body && entry.body.trim().length > 0 && (
        <section className="pt-2 space-y-4">
          <TaperedRule variant="amber" />
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-fantasy text-base font-medium text-stone-200">
                Archival Notes &amp; Cross-Reference Map
              </h2>
              <p className="font-serif text-sm text-stone-400">
                Complete root index links for races, backgrounds, feats, fighting styles, and getting-started guides.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDirectoryNotesOpen(prev => !prev)}
              aria-expanded={directoryNotesOpen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-stone-800 bg-[#12100e] hover:border-stone-700 text-xs font-sans text-stone-300 hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{directoryNotesOpen ? 'Hide index' : 'Read full index'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  directoryNotesOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          {directoryNotesOpen && (
            <div className="folio-sheet rounded-md border border-stone-800/80 p-6 sm:p-8 max-w-4xl">
              <MarkdownView
                content={entry.body}
                currentEntryId={entry.id}
                onNavigate={onNavigate}
                suppressLeadingH1
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
};
