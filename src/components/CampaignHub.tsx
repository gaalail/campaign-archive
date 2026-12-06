import React, { useMemo, useState, useEffect } from 'react';
import { archiveDb, getAllMonsters } from '../utils/archiveUtils';
import { readViewState, writeViewState } from '../utils/viewStateUtils';
import {
  GothicRaven,
  GothicBat,
  GothicChalice,
  CrossedSwords,
  SpellTome,
  DragonShield,
  RavenloftCrest,
  WaxSeal,
  DndFleuronDivider,
  LanternIcon,
  PantheonCrest
} from './GothicIcons';
import { DeitySymbolCrest } from './DeitySymbolCrest';
import { ARCHIVAL_PLATES } from '../utils/archivalPlates';
import { BookOpen, ArrowUpRight, Network } from 'lucide-react';

interface CampaignHubProps {
  onNavigate: (id: string) => void;
  onOpenCharacterBuilder: (campaignId?: string) => void;
  onOpenGraph: () => void;
}

type RealmId = 'all' | 'curse-of-strahd' | 'ra-golvek' | 'vyrun';
type CodexSectionTab = 'chronicles' | 'deities' | 'monsters';

function matchesRealm(entry: { campaign_id?: string | null; path: string; id: string }, realm: Exclude<RealmId, 'all'>): boolean {
  if (entry.campaign_id === realm) return true;
  if (entry.path.includes(realm)) return true;
  if (realm === 'curse-of-strahd' && entry.id.includes('strahd')) return true;
  return false;
}

export const CampaignHub: React.FC<CampaignHubProps> = ({
  onNavigate,
  onOpenCharacterBuilder,
  onOpenGraph
}) => {
  const initialSnapshot = useMemo(
    () =>
      readViewState<{ selectedFilter: RealmId; activeDirectoryTab: CodexSectionTab }>(
        'campaigns_hub',
        { selectedFilter: 'all', activeDirectoryTab: 'chronicles' }
      ),
    []
  );

  const [selectedFilter, setSelectedFilter] = useState<RealmId>(initialSnapshot.selectedFilter);
  const [activeDirectoryTab, setActiveDirectoryTab] = useState<CodexSectionTab>(initialSnapshot.activeDirectoryTab);

  useEffect(() => {
    writeViewState('campaigns_hub', { selectedFilter, activeDirectoryTab });
  }, [selectedFilter, activeDirectoryTab]);

  const jumpToDirectory = (realm: RealmId, tab: CodexSectionTab) => {
    setSelectedFilter(realm);
    setActiveDirectoryTab(tab);
    window.setTimeout(() => {
      document.getElementById('campaign-directory')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const allMonsters = useMemo(() => getAllMonsters(), []);

  const chroniclesAndRules = useMemo(() => {
    return archiveDb.entries
      .filter(
        e =>
          (e.category === 'campaigns' || e.category === 'rules') &&
          Boolean(e.campaign_id || e.category === 'campaigns') &&
          !e.id.includes('/pantheon/')
      )
      .sort((a, b) => a.title.localeCompare(b.title));
  }, []);

  const realmDeities = useMemo(() => {
    return archiveDb.entries
      .filter(e => e.category === 'pantheons' && !e.id.endsWith('/index') && Boolean(e.campaign_id))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, []);

  const realmMonsters = useMemo(() => {
    return allMonsters
      .filter(m => Boolean(m.campaign_id || m.path.includes('curse-of-strahd') || m.id.includes('strahd')))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [allMonsters]);

  const realmCounts = useMemo(() => {
    const countFor = (realm: Exclude<RealmId, 'all'>) => ({
      chronicles: chroniclesAndRules.filter(e => matchesRealm(e, realm)).length,
      deities: realmDeities.filter(e => matchesRealm(e, realm)).length,
      monsters: realmMonsters.filter(e => matchesRealm(e, realm)).length
    });
    return {
      strahd: countFor('curse-of-strahd'),
      raGolvek: countFor('ra-golvek'),
      vyrun: countFor('vyrun')
    };
  }, [chroniclesAndRules, realmDeities, realmMonsters]);

  const activePool =
    activeDirectoryTab === 'chronicles'
      ? chroniclesAndRules
      : activeDirectoryTab === 'deities'
        ? realmDeities
        : realmMonsters;

  const filteredEntries = useMemo(() => {
    if (selectedFilter === 'all') return activePool;
    return activePool.filter(e => matchesRealm(e, selectedFilter));
  }, [activePool, selectedFilter]);

  const tabCounts = useMemo(() => {
    const filterList = <T extends { campaign_id?: string | null; path: string; id: string }>(list: T[]) =>
      selectedFilter === 'all' ? list.length : list.filter(e => matchesRealm(e, selectedFilter)).length;
    return {
      chronicles: filterList(chroniclesAndRules),
      deities: filterList(realmDeities),
      monsters: filterList(realmMonsters)
    };
  }, [chroniclesAndRules, realmDeities, realmMonsters, selectedFilter]);

  return (
    <div className="max-w-6xl mx-auto space-y-10 pb-16 folio-enter">
      {/* Editorial Campaign Header */}
      <header className="border-b border-stone-800/85 pb-7 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <p className="text-xs font-sans tracking-[0.14em] text-amber-300/85">
            Campaign Archives <span aria-hidden="true" className="mx-1.5 text-stone-500">·</span> Fifth Edition
          </p>
          <h1 className="font-fantasy font-medium text-3xl sm:text-5xl tracking-tight text-stone-100 text-balance">
            Worlds of Blood &amp; Myth
          </h1>
          <p className="font-serif italic text-base sm:text-lg text-stone-300 leading-relaxed">
            Chronicles, regional laws, living pantheons, and creatures drawn from our running table sagas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenCharacterBuilder()}
            className="px-4 py-2.5 rounded-sm bg-amber-400 text-stone-950 hover:bg-amber-300 font-sans font-semibold text-xs tracking-wide transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <CrossedSwords className="w-3.5 h-3.5" />
            <span>Open Character Builder</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pantheons')}
            className="px-3.5 py-2.5 rounded-sm bg-[#12100e] hover:bg-stone-900 border border-stone-800 hover:border-stone-700 text-stone-200 hover:text-amber-200 text-xs font-sans font-medium transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <PantheonCrest className="w-3.5 h-3.5 text-stone-400" />
            <span>Pantheons</span>
          </button>
          <button
            type="button"
            onClick={onOpenGraph}
            className="px-3.5 py-2.5 rounded-sm bg-[#12100e] hover:bg-stone-900 border border-stone-800 hover:border-stone-700 text-stone-200 hover:text-amber-200 text-xs font-sans font-medium transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Network className="w-3.5 h-3.5 text-stone-400" />
            <span>Knowledge Graph</span>
          </button>
        </div>
      </header>

      {/* The Three Illustrated Realm Monographs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* CURSE OF STRAHD */}
        <article className="group folio-sheet rounded-md border border-stone-800/90 hover:border-rose-900/80 overflow-hidden flex flex-col justify-between transition-colors">
          <div>
            <button
              type="button"
              onClick={() => onNavigate('campaigns/curse-of-strahd/index')}
              className="relative block aspect-[4/3] w-full overflow-hidden bg-stone-950 text-left cursor-pointer"
            >
              <img
                src={ARCHIVAL_PLATES.barovia.src}
                alt={ARCHIVAL_PLATES.barovia.alt}
                referrerPolicy="no-referrer"
                className="folio-plate-img absolute inset-0 w-full h-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#12100e] via-[#12100e]/20 to-black/25"
              />
              <span className="absolute top-3 left-4 font-mono tabular-nums text-[11px] text-stone-200/90 tracking-wider">
                01 / Domain of Dread
              </span>
              <span className="absolute bottom-2.5 left-4 font-serif italic text-[11px] text-stone-300/90">
                {ARCHIVAL_PLATES.barovia.caption}
              </span>
            </button>

            <div className="p-6 space-y-4">
              <div className="space-y-1.5">
                <p className="text-xs font-sans text-rose-300/90">
                  Eternal Twilight <span aria-hidden="true" className="text-stone-500 mx-1">·</span> Souls Entrapped
                </p>
                <h2 className="font-fantasy text-2xl font-medium tracking-tight text-stone-100 group-hover:text-rose-200 transition-colors">
                  Curse of Strahd
                </h2>
                <p className="font-serif italic text-sm text-rose-200/80 leading-snug">
                  &ldquo;I am the Ancient. I am the Land. My beginnings are lost in darkness...&rdquo;
                </p>
              </div>

              <p className="text-xs sm:text-[13px] text-stone-300 leading-relaxed font-sans">
                A mist-shrouded valley severed from the multiverse. Lord Strahd von Zarovich rules Barovia from the spires of Castle Ravenloft, hunting heroes who step into the fog.
              </p>

              <div className="text-xs font-sans text-stone-400 flex flex-wrap items-center gap-x-2 gap-y-1 pt-1">
                <button
                  type="button"
                  onClick={() => jumpToDirectory('curse-of-strahd', 'chronicles')}
                  className="hover:text-rose-200 underline-offset-4 hover:underline cursor-pointer"
                >
                  <strong className="font-mono tabular-nums text-stone-200">{realmCounts.strahd.chronicles}</strong> chronicles
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => jumpToDirectory('curse-of-strahd', 'deities')}
                  className="hover:text-rose-200 underline-offset-4 hover:underline cursor-pointer"
                >
                  <strong className="font-mono tabular-nums text-stone-200">{realmCounts.strahd.deities}</strong> powers
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => jumpToDirectory('curse-of-strahd', 'monsters')}
                  className="hover:text-rose-200 underline-offset-4 hover:underline cursor-pointer"
                >
                  <strong className="font-mono tabular-nums text-stone-200">{realmCounts.strahd.monsters}</strong> monsters
                </button>
              </div>
            </div>
          </div>

          <div className="px-6 pb-6 pt-4 border-t border-stone-800/80 space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigate('campaigns/curse-of-strahd/index')}
              className="w-full py-2.5 px-4 rounded-sm bg-rose-950/70 hover:bg-rose-900/75 border border-rose-800/70 text-xs font-sans font-semibold text-rose-100 transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>Open Barovia Chronicle</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-rose-300" />
            </button>

            <div className="divide-y divide-stone-800/55 text-xs font-sans">
              <button
                type="button"
                onClick={() => onNavigate('campaigns/curse-of-strahd/rules/alterations-to-magic')}
                className="w-full py-2 text-stone-300 hover:text-rose-200 transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>Alterations to Magic</span>
                <span className="text-[11px] text-stone-400">Rules →</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('pantheons?campaign=curse-of-strahd')}
                className="w-full py-2 text-stone-300 hover:text-rose-200 transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>Faiths of Barovia</span>
                <span className="text-[11px] text-stone-400">Pantheon →</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('monsters?campaign=curse-of-strahd')}
                className="w-full py-2 text-stone-300 hover:text-rose-200 transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>Barovian Bestiary &amp; Strahd</span>
                <span className="text-[11px] text-stone-400">Bestiary →</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenCharacterBuilder('curse-of-strahd')}
                className="w-full py-2 text-stone-200 hover:text-rose-100 font-medium transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>Create Barovian Character</span>
                <span className="text-[11px] text-rose-300">Builder →</span>
              </button>
            </div>
          </div>
        </article>

        {/* RA GOL'VEK */}
        <article className="group folio-sheet rounded-md border border-stone-800/90 hover:border-cyan-900/80 overflow-hidden flex flex-col justify-between transition-colors">
          <div>
            <button
              type="button"
              onClick={() => onNavigate('campaigns/ra-golvek/index')}
              className="relative block aspect-[4/3] w-full overflow-hidden bg-stone-950 text-left cursor-pointer"
            >
              <img
                src={ARCHIVAL_PLATES.raGolvek.src}
                alt={ARCHIVAL_PLATES.raGolvek.alt}
                referrerPolicy="no-referrer"
                className="folio-plate-img absolute inset-0 w-full h-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#12100e] via-[#12100e]/20 to-black/25"
              />
              <span className="absolute top-3 left-4 font-mono tabular-nums text-[11px] text-stone-200/90 tracking-wider">
                02 / 1199 AMH
              </span>
              <span className="absolute bottom-2.5 left-4 font-serif italic text-[11px] text-stone-300/90">
                {ARCHIVAL_PLATES.raGolvek.caption}
              </span>
            </button>

            <div className="p-6 space-y-4">
              <div className="space-y-1.5">
                <p className="text-xs font-sans text-cyan-300/90">
                  Deitric Realms <span aria-hidden="true" className="text-stone-500 mx-1">·</span> Severed Fate
                </p>
                <h2 className="font-fantasy text-2xl font-medium tracking-tight text-stone-100 group-hover:text-cyan-200 transition-colors">
                  Ra Gol&apos;vek
                </h2>
                <p className="font-serif italic text-sm text-cyan-200/80 leading-snug">
                  &ldquo;Torn from a dying multiverse, bound to rebirth—until severed threads rewrite the end.&rdquo;
                </p>
              </div>

              <p className="text-xs sm:text-[13px] text-stone-300 leading-relaxed font-sans">
                Four continents—Exoria, Omathu, Ayineawa, and Ulta—standing beneath bridged Deitric realms and the Entente&apos;s 2,000-year clock as heroes pulled from death confront a looming convergence.
              </p>

              <div className="text-xs font-sans text-stone-400 flex flex-wrap items-center gap-x-2 gap-y-1 pt-1">
                <button
                  type="button"
                  onClick={() => jumpToDirectory('ra-golvek', 'chronicles')}
                  className="hover:text-cyan-200 underline-offset-4 hover:underline cursor-pointer"
                >
                  <strong className="font-mono tabular-nums text-stone-200">{realmCounts.raGolvek.chronicles}</strong> chronicles
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => jumpToDirectory('ra-golvek', 'deities')}
                  className="hover:text-cyan-200 underline-offset-4 hover:underline cursor-pointer"
                >
                  <strong className="font-mono tabular-nums text-stone-200">{realmCounts.raGolvek.deities}</strong> powers
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => jumpToDirectory('ra-golvek', 'monsters')}
                  className="hover:text-cyan-200 underline-offset-4 hover:underline cursor-pointer"
                >
                  <strong className="font-mono tabular-nums text-stone-200">{realmCounts.raGolvek.monsters}</strong> monsters
                </button>
              </div>
            </div>
          </div>

          <div className="px-6 pb-6 pt-4 border-t border-stone-800/80 space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigate('campaigns/ra-golvek/index')}
              className="w-full py-2.5 px-4 rounded-sm bg-cyan-950/65 hover:bg-cyan-900/70 border border-cyan-800/70 text-xs font-sans font-semibold text-cyan-100 transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>Open Ra Gol&apos;vek Chronicle</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-cyan-300" />
            </button>

            <div className="divide-y divide-stone-800/55 text-xs font-sans">
              <button
                type="button"
                onClick={() => onNavigate('campaigns/ra-golvek/rules/index')}
                className="w-full py-2 text-stone-300 hover:text-cyan-200 transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>Severed Fate &amp; Entente Rules</span>
                <span className="text-[11px] text-stone-400">Rules →</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('pantheons?campaign=ra-golvek')}
                className="w-full py-2 text-stone-300 hover:text-cyan-200 transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>Deitric Realms &amp; Pantheons</span>
                <span className="text-[11px] text-stone-400">Pantheon →</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('monsters?campaign=ra-golvek')}
                className="w-full py-2 text-stone-300 hover:text-cyan-200 transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>Ra Gol&apos;vek Bestiary</span>
                <span className="text-[11px] text-stone-400">Bestiary →</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenCharacterBuilder('ra-golvek')}
                className="w-full py-2 text-stone-200 hover:text-cyan-100 font-medium transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>Create Ra Gol&apos;vek Character</span>
                <span className="text-[11px] text-cyan-300">Builder →</span>
              </button>
            </div>
          </div>
        </article>

        {/* VYRUN */}
        <article className="group folio-sheet rounded-md border border-stone-800/90 hover:border-amber-800/80 overflow-hidden flex flex-col justify-between transition-colors">
          <div>
            <button
              type="button"
              onClick={() => onNavigate('campaigns/vyrun/index')}
              className="relative block aspect-[4/3] w-full overflow-hidden bg-stone-950 text-left cursor-pointer"
            >
              <img
                src={ARCHIVAL_PLATES.vyrun.src}
                alt={ARCHIVAL_PLATES.vyrun.alt}
                referrerPolicy="no-referrer"
                className="folio-plate-img absolute inset-0 w-full h-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#12100e] via-[#12100e]/20 to-black/25"
              />
              <span className="absolute top-3 left-4 font-mono tabular-nums text-[11px] text-stone-200/90 tracking-wider">
                03 / Pioneer Realm
              </span>
              <span className="absolute bottom-2.5 left-4 font-serif italic text-[11px] text-stone-300/90">
                {ARCHIVAL_PLATES.vyrun.caption}
              </span>
            </button>

            <div className="p-6 space-y-4">
              <div className="space-y-1.5">
                <p className="text-xs font-sans text-amber-300/90">
                  Untamed Frontier <span aria-hidden="true" className="text-stone-500 mx-1">·</span> Lost Megaliths
                </p>
                <h2 className="font-fantasy text-2xl font-medium tracking-tight text-stone-100 group-hover:text-amber-200 transition-colors">
                  Vyrun
                </h2>
                <p className="font-serif italic text-sm text-amber-200/80 leading-snug">
                  &ldquo;Beyond the border forts lie primordial ruins and beast-gods.&rdquo;
                </p>
              </div>

              <p className="text-xs sm:text-[13px] text-stone-300 leading-relaxed font-sans">
                A dangerous wilderness frontier awaiting brave expeditions. Ancient megaliths, primeval beasts, and lost dungeons challenge those carving civilization from the wild.
              </p>

              <div className="text-xs font-sans text-stone-400 flex flex-wrap items-center gap-x-2 gap-y-1 pt-1">
                <button
                  type="button"
                  onClick={() => jumpToDirectory('vyrun', 'chronicles')}
                  className="hover:text-amber-200 underline-offset-4 hover:underline cursor-pointer"
                >
                  <strong className="font-mono tabular-nums text-stone-200">{realmCounts.vyrun.chronicles}</strong> chronicles
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => jumpToDirectory('vyrun', 'deities')}
                  className="hover:text-amber-200 underline-offset-4 hover:underline cursor-pointer"
                >
                  <strong className="font-mono tabular-nums text-stone-200">{realmCounts.vyrun.deities}</strong> powers
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => jumpToDirectory('vyrun', 'monsters')}
                  className="hover:text-amber-200 underline-offset-4 hover:underline cursor-pointer"
                >
                  <strong className="font-mono tabular-nums text-stone-200">{realmCounts.vyrun.monsters}</strong> monsters
                </button>
              </div>
            </div>
          </div>

          <div className="px-6 pb-6 pt-4 border-t border-stone-800/80 space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigate('campaigns/vyrun/index')}
              className="w-full py-2.5 px-4 rounded-sm bg-amber-950/65 hover:bg-amber-900/70 border border-amber-800/70 text-xs font-sans font-semibold text-amber-100 transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>Open Vyrun Chronicle</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-amber-300" />
            </button>

            <div className="divide-y divide-stone-800/55 text-xs font-sans">
              <button
                type="button"
                onClick={() => onNavigate('campaigns/vyrun/rules/index')}
                className="w-full py-2 text-stone-300 hover:text-amber-200 transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>Wilderness Survival Rules</span>
                <span className="text-[11px] text-stone-400">Rules →</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('pantheons?campaign=vyrun')}
                className="w-full py-2 text-stone-300 hover:text-amber-200 transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>The Reawakened Old Gods</span>
                <span className="text-[11px] text-stone-400">Pantheon →</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('monsters?campaign=vyrun')}
                className="w-full py-2 text-stone-300 hover:text-amber-200 transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>Vyrun Frontier Bestiary</span>
                <span className="text-[11px] text-stone-400">Bestiary →</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenCharacterBuilder('vyrun')}
                className="w-full py-2 text-stone-200 hover:text-amber-100 font-medium transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>Create Vyrun Character</span>
                <span className="text-[11px] text-amber-300">Builder →</span>
              </button>
            </div>
          </div>
        </article>
      </div>

      <DndFleuronDivider variant="amber" />

      {/* Categorized Campaign Archives Directory */}
      <div
        id="campaign-directory"
        className="scroll-mt-20 folio-sheet rounded-md border border-stone-800/85 p-6 md:p-8 space-y-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-stone-800 pb-4">
          <div className="flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-amber-500" />
            <div>
              <h3 className="font-fantasy text-xl font-bold text-stone-100">
                Campaign Chronicles, Powers &amp; Bestiary Directory
              </h3>
              <p className="text-xs text-stone-400 mt-0.5">
                Browse realm lore &amp; rules cleanly separated from pantheon powers and monsters.
              </p>
            </div>
          </div>

          {/* Realm Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 bg-stone-950 p-1 rounded-xl border border-stone-800">
            {[
              { id: 'all', label: 'All Realms' },
              { id: 'curse-of-strahd', label: 'Curse of Strahd' },
              { id: 'ra-golvek', label: "Ra Gol'vek" },
              { id: 'vyrun', label: 'Vyrun' }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedFilter(tab.id as RealmId)}
                className={`px-3 py-1.5 rounded-lg text-xs font-sans transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedFilter === tab.id
                    ? 'bg-amber-500 text-stone-950 font-bold'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-sans">
          <button
            type="button"
            onClick={() => setActiveDirectoryTab('chronicles')}
            className={`px-3.5 py-1.5 rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeDirectoryTab === 'chronicles'
                ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                : 'bg-stone-950 border-stone-800 text-stone-300 hover:border-stone-700'
            }`}
          >
            Chronicles &amp; House Rules <span className="font-mono tabular-nums ml-1 text-[11px] opacity-80">({tabCounts.chronicles})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDirectoryTab('deities')}
            className={`px-3.5 py-1.5 rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeDirectoryTab === 'deities'
                ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                : 'bg-stone-950 border-stone-800 text-stone-300 hover:border-stone-700'
            }`}
          >
            Deities &amp; Powers <span className="font-mono tabular-nums ml-1 text-[11px] opacity-80">({tabCounts.deities})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDirectoryTab('monsters')}
            className={`px-3.5 py-1.5 rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeDirectoryTab === 'monsters'
                ? 'bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold'
                : 'bg-stone-950 border-stone-800 text-stone-300 hover:border-stone-700'
            }`}
          >
            Realm Monsters <span className="font-mono tabular-nums ml-1 text-[11px] opacity-80">({tabCounts.monsters})</span>
          </button>
        </div>

        {/* Entries Grid */}
        {filteredEntries.length === 0 ? (
          <div className="p-8 text-center rounded-xl border border-dashed border-stone-800 bg-stone-950/60 text-xs font-sans text-stone-400">
            No entries in this category for the selected realm.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredEntries.map(entry => {
              const isStrahdEntry = matchesRealm(entry, 'curse-of-strahd');
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onNavigate(entry.id)}
                  className={`p-3.5 rounded-xl border text-left transition-all space-y-1.5 group cursor-pointer ${
                    isStrahdEntry
                      ? 'bg-stone-950/80 border-rose-950/60 hover:border-rose-600 hover:bg-rose-950/20'
                      : 'bg-stone-950/80 border-stone-800/80 hover:border-amber-500/50 hover:bg-stone-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {activeDirectoryTab === 'deities' && (
                        <DeitySymbolCrest deity={entry} size="xs" decorative />
                      )}
                      <h4 className="font-serif font-bold text-stone-200 group-hover:text-amber-300 text-sm transition-colors truncate">
                        {entry.title}
                      </h4>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {activeDirectoryTab === 'monsters' && entry.cr !== undefined && entry.cr !== null && entry.cr !== '' && (
                        <span className="text-[10px] font-mono tabular-nums text-stone-300 px-1.5 py-0.5 rounded bg-stone-900 border border-stone-800">
                          CR {entry.cr}
                        </span>
                      )}
                      {isStrahdEntry ? (
                        <span className="text-[10px] font-sans uppercase tracking-wider text-rose-400">
                          Barovia
                        </span>
                      ) : (
                        <span className="text-[10px] font-sans uppercase tracking-wider text-amber-400/90">
                          {entry.pantheon || entry.campaign_id?.replace(/-/g, ' ') || 'Chronicle'}
                        </span>
                      )}
                    </div>
                  </div>
                  {entry.summary && (
                    <p className="text-xs text-stone-400 line-clamp-2 leading-relaxed">
                      {entry.summary}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
