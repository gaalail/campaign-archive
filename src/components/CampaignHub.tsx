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
import { BookOpen, MapPin, ChevronRight, Network, Flame } from 'lucide-react';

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
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      {/* Ancient Chronicles & Worlds Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-amber-900/40 bg-gradient-to-b from-stone-900 via-stone-950 to-stone-950 p-6 md:p-9">
        <div className="absolute top-2 left-2 text-amber-700/40 text-xs font-serif select-none" aria-hidden="true">╔</div>
        <div className="absolute top-2 right-2 text-amber-700/40 text-xs font-serif select-none" aria-hidden="true">╗</div>
        <div className="absolute bottom-2 left-2 text-amber-700/40 text-xs font-serif select-none" aria-hidden="true">╚</div>
        <div className="absolute bottom-2 right-2 text-amber-700/40 text-xs font-serif select-none" aria-hidden="true">╝</div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-sans tracking-wider uppercase text-amber-400 font-semibold">
              <CrossedSwords className="w-4 h-4 text-amber-400" />
              <span>The Grand Campaign Archives · 5th Edition</span>
            </div>
            <h1 className="font-fantasy text-3xl md:text-5xl font-bold tracking-tight text-amber-100">
              Worlds of Blood &amp; Myth
            </h1>
            <p className="text-stone-400 text-sm md:text-base max-w-2xl leading-relaxed font-sans">
              Chronicles, regional house rules, pantheons, and creatures from our running table sagas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenCharacterBuilder()}
              className="px-4 py-2.5 rounded-lg bg-amber-500 text-stone-950 hover:bg-amber-400 font-sans font-bold text-xs uppercase tracking-wider transition-colors flex items-center gap-2 border border-amber-400/40 cursor-pointer whitespace-nowrap shrink-0"
            >
              <CrossedSwords className="w-4 h-4" />
              <span>Forge a Hero</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pantheons')}
              className="px-4 py-2.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-amber-800/60 text-amber-200 text-xs font-sans font-medium uppercase tracking-wider transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <PantheonCrest className="w-4 h-4 text-amber-400" />
              <span>Pantheons</span>
            </button>
            <button
              type="button"
              onClick={onOpenGraph}
              className="px-4 py-2.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 text-xs font-sans font-medium uppercase tracking-wider transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Network className="w-4 h-4 text-amber-400" />
              <span>Living Map</span>
            </button>
          </div>
        </div>
      </div>

      {/* The Three Great Campaign Tomes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* CURSE OF STRAHD */}
        <div className="relative group rounded-2xl border border-rose-900/50 bg-gradient-to-b from-stone-950 via-rose-950/25 to-stone-950 p-6 flex flex-col justify-between space-y-6 hover:border-rose-700 transition-colors">
          <div className="absolute inset-0 bg-radial from-rose-900/10 via-transparent to-transparent pointer-events-none rounded-2xl" />

          <div className="space-y-4 relative z-10">
            <div className="flex items-center justify-between border-b border-rose-900/40 pb-3">
              <div className="flex items-center gap-2.5">
                <RavenloftCrest className="w-7 h-7 text-rose-500" />
                <div>
                  <span className="font-sans tracking-wider uppercase text-[10px] text-rose-400 font-bold block">
                    Domain of Dread
                  </span>
                  <span className="text-[11px] text-stone-400 italic">Barovian Mists</span>
                </div>
              </div>
              <WaxSeal label="S" className="w-8 h-8" />
            </div>

            <div>
              <h2 className="font-fantasy text-2xl font-bold tracking-wide text-rose-100 group-hover:text-rose-200 transition-colors">
                Curse of Strahd
              </h2>
              <div className="font-serif italic text-xs text-rose-300/80 mt-1">
                &quot;I am the Ancient. I am the Land. My beginnings are lost in darkness...&quot;
              </div>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed font-sans">
              A mist-shrouded valley severed from the multiverse. Lord Strahd von Zarovich rules Barovia from the spires of Castle Ravenloft, hunting heroes who dared step into the fog.
            </p>

            <div className="text-[11px] font-sans text-stone-300 flex flex-wrap items-center gap-x-2 gap-y-1">
              <button
                type="button"
                onClick={() => jumpToDirectory('curse-of-strahd', 'chronicles')}
                className="hover:text-rose-100 underline-offset-4 hover:underline cursor-pointer"
              >
                <strong className="font-mono tabular-nums text-rose-200">{realmCounts.strahd.chronicles}</strong> chronicles
              </button>
              <span className="text-stone-400" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => jumpToDirectory('curse-of-strahd', 'deities')}
                className="hover:text-rose-100 underline-offset-4 hover:underline cursor-pointer"
              >
                <strong className="font-mono tabular-nums text-rose-200">{realmCounts.strahd.deities}</strong> powers
              </button>
              <span className="text-stone-400" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => jumpToDirectory('curse-of-strahd', 'monsters')}
                className="hover:text-rose-100 underline-offset-4 hover:underline cursor-pointer"
              >
                <strong className="font-mono tabular-nums text-rose-200">{realmCounts.strahd.monsters}</strong> monsters
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] font-sans pt-1">
              <div className="bg-rose-950/50 border border-rose-900/40 rounded p-2 text-rose-200 flex items-center gap-1.5">
                <GothicBat className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span>Eternal Twilight</span>
              </div>
              <div className="bg-rose-950/50 border border-rose-900/40 rounded p-2 text-rose-200 flex items-center gap-1.5">
                <GothicChalice className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span>Souls Entrapped</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-rose-900/50 space-y-2 relative z-10">
            <button
              type="button"
              onClick={() => onNavigate('campaigns/curse-of-strahd/index')}
              className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-rose-950 via-rose-900 to-rose-950 hover:from-rose-900 hover:to-rose-800 border border-rose-700/80 text-xs font-sans font-bold uppercase tracking-wider text-rose-100 transition-colors flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <GothicRaven className="w-4 h-4 text-rose-400" />
                <span>Enter Barovia Hub</span>
              </span>
              <ChevronRight className="w-4 h-4 text-rose-400" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('campaigns/curse-of-strahd/rules/alterations-to-magic')}
              className="w-full py-1.5 px-3 rounded-lg hover:bg-rose-950/50 text-[11px] font-sans text-rose-300/90 hover:text-rose-200 transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>Alterations to Magic in Ravenloft</span>
              <span className="text-[10px] uppercase tracking-wider">Gothic Laws →</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('pantheons?campaign=curse-of-strahd')}
              className="w-full py-1.5 px-3 rounded-lg hover:bg-rose-950/50 text-[11px] font-sans text-rose-300/90 hover:text-rose-100 transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>Faiths of Barovia</span>
              <span className="text-[10px] uppercase tracking-wider">Pantheon →</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('monsters?campaign=curse-of-strahd')}
              className="w-full py-1.5 px-3 rounded-lg hover:bg-rose-950/50 text-[11px] font-sans text-rose-300/90 hover:text-rose-100 transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>Barovian Bestiary &amp; Strahd</span>
              <span className="text-[10px] uppercase tracking-wider">Monsters →</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenCharacterBuilder('curse-of-strahd')}
              className="w-full py-1.5 px-3 rounded-lg hover:bg-rose-950/50 text-[11px] font-sans text-rose-200 hover:text-white font-medium transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>Create Barovian Hero</span>
              <span className="text-[10px] uppercase tracking-wider">Builder →</span>
            </button>
          </div>
        </div>

        {/* RA GOL'VEK */}
        <div className="relative group rounded-2xl border border-cyan-900/50 bg-gradient-to-b from-stone-950 via-cyan-950/20 to-stone-950 p-6 flex flex-col justify-between space-y-6 hover:border-cyan-700 transition-colors">
          <div className="space-y-4 relative z-10">
            <div className="flex items-center justify-between border-b border-cyan-900/40 pb-3">
              <div className="flex items-center gap-2.5">
                <PantheonCrest className="w-6 h-6 text-cyan-400" />
                <div>
                  <span className="font-sans tracking-wider uppercase text-[10px] text-cyan-400 font-bold block">
                    Cosmic Cycle &amp; High Magic
                  </span>
                  <span className="text-[11px] text-stone-400 italic">Law of Recurrence</span>
                </div>
              </div>
              <div className="text-xs font-mono tabular-nums text-cyan-300 px-2 py-0.5 rounded border border-cyan-800/60 bg-cyan-950/40">
                1199 AMH
              </div>
            </div>

            <div>
              <h2 className="font-fantasy text-2xl font-bold tracking-wide text-cyan-100 group-hover:text-cyan-200 transition-colors">
                Ra Gol&apos;vek
              </h2>
              <div className="font-serif italic text-xs text-cyan-300/80 mt-1">
                &quot;Torn from a dying multiverse, bound to rebirth—until severed threads rewrite the end.&quot;
              </div>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed font-sans">
              Four continents—Exoria, Omathu, Ayineawa, and Ulta—standing beneath bridged Deitric realms and the Entente&apos;s 2,000-year clock as heroes pulled from death confront a looming convergence.
            </p>

            <div className="text-[11px] font-sans text-stone-300 flex flex-wrap items-center gap-x-2 gap-y-1">
              <button
                type="button"
                onClick={() => jumpToDirectory('ra-golvek', 'chronicles')}
                className="hover:text-cyan-100 underline-offset-4 hover:underline cursor-pointer"
              >
                <strong className="font-mono tabular-nums text-cyan-200">{realmCounts.raGolvek.chronicles}</strong> chronicles
              </button>
              <span className="text-stone-400" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => jumpToDirectory('ra-golvek', 'deities')}
                className="hover:text-cyan-100 underline-offset-4 hover:underline cursor-pointer"
              >
                <strong className="font-mono tabular-nums text-cyan-200">{realmCounts.raGolvek.deities}</strong> powers
              </button>
              <span className="text-stone-400" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => jumpToDirectory('ra-golvek', 'monsters')}
                className="hover:text-cyan-100 underline-offset-4 hover:underline cursor-pointer"
              >
                <strong className="font-mono tabular-nums text-cyan-200">{realmCounts.raGolvek.monsters}</strong> monsters
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] font-sans pt-1">
              <div className="bg-cyan-950/50 border border-cyan-900/40 rounded p-2 text-cyan-200 flex items-center gap-1.5">
                <LanternIcon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>Deitric Realms</span>
              </div>
              <div className="bg-cyan-950/50 border border-cyan-900/40 rounded p-2 text-cyan-200 flex items-center gap-1.5">
                <DragonShield className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>Severed Fate</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-cyan-900/50 space-y-2 relative z-10">
            <button
              type="button"
              onClick={() => onNavigate('campaigns/ra-golvek/index')}
              className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-cyan-950 via-cyan-900 to-cyan-950 hover:from-cyan-900 hover:to-cyan-800 border border-cyan-700/80 text-xs font-sans font-bold uppercase tracking-wider text-cyan-100 transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>Explore Ra Gol&apos;vek</span>
              <ChevronRight className="w-4 h-4 text-cyan-400" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('campaigns/ra-golvek/rules/index')}
              className="w-full py-1.5 px-3 rounded-lg hover:bg-cyan-950/50 text-[11px] font-sans text-cyan-300/90 hover:text-cyan-200 transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>Severed Fate, Entente &amp; Rules</span>
              <span className="text-[10px] uppercase tracking-wider">Codex →</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('pantheons?campaign=ra-golvek')}
              className="w-full py-1.5 px-3 rounded-lg hover:bg-cyan-950/50 text-[11px] font-sans text-cyan-300/90 hover:text-cyan-100 transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>Deitric Realms &amp; Pantheons</span>
              <span className="text-[10px] uppercase tracking-wider">Pantheon →</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('monsters?campaign=ra-golvek')}
              className="w-full py-1.5 px-3 rounded-lg hover:bg-cyan-950/50 text-[11px] font-sans text-cyan-300/90 hover:text-cyan-100 transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>Ra Gol&apos;vek Bestiary</span>
              <span className="text-[10px] uppercase tracking-wider">Monsters →</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenCharacterBuilder('ra-golvek')}
              className="w-full py-1.5 px-3 rounded-lg hover:bg-cyan-950/50 text-[11px] font-sans text-cyan-200 hover:text-white font-medium transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>Create Ra Gol&apos;vek Hero</span>
              <span className="text-[10px] uppercase tracking-wider">Builder →</span>
            </button>
          </div>
        </div>

        {/* VYRUN */}
        <div className="relative group rounded-2xl border border-emerald-900/50 bg-gradient-to-b from-stone-950 via-emerald-950/20 to-stone-950 p-6 flex flex-col justify-between space-y-6 hover:border-emerald-700 transition-colors">
          <div className="space-y-4 relative z-10">
            <div className="flex items-center justify-between border-b border-emerald-900/40 pb-3">
              <div className="flex items-center gap-2.5">
                <Flame className="w-6 h-6 text-emerald-400" />
                <div>
                  <span className="font-sans tracking-wider uppercase text-[10px] text-emerald-400 font-bold block">
                    Untamed Frontier
                  </span>
                  <span className="text-[11px] text-stone-400 italic">Primal Wilderness</span>
                </div>
              </div>
              <div className="text-[11px] font-sans uppercase tracking-wider text-emerald-300 px-2 py-0.5 rounded border border-emerald-800/60 bg-emerald-950/40">
                Pioneer Realm
              </div>
            </div>

            <div>
              <h2 className="font-fantasy text-2xl font-bold tracking-wide text-emerald-100 group-hover:text-emerald-200 transition-colors">
                Vyrun
              </h2>
              <div className="font-serif italic text-xs text-emerald-300/80 mt-1">
                &quot;Beyond the border forts lie primordial ruins and beast-gods.&quot;
              </div>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed font-sans">
              A dangerous wilderness frontier awaiting brave expeditions. Ancient megaliths, primeval beasts, and lost dungeons challenge those carving civilization from the wild.
            </p>

            <div className="text-[11px] font-sans text-stone-300 flex flex-wrap items-center gap-x-2 gap-y-1">
              <button
                type="button"
                onClick={() => jumpToDirectory('vyrun', 'chronicles')}
                className="hover:text-emerald-100 underline-offset-4 hover:underline cursor-pointer"
              >
                <strong className="font-mono tabular-nums text-emerald-200">{realmCounts.vyrun.chronicles}</strong> chronicles
              </button>
              <span className="text-stone-400" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => jumpToDirectory('vyrun', 'deities')}
                className="hover:text-emerald-100 underline-offset-4 hover:underline cursor-pointer"
              >
                <strong className="font-mono tabular-nums text-emerald-200">{realmCounts.vyrun.deities}</strong> powers
              </button>
              <span className="text-stone-400" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => jumpToDirectory('vyrun', 'monsters')}
                className="hover:text-emerald-100 underline-offset-4 hover:underline cursor-pointer"
              >
                <strong className="font-mono tabular-nums text-emerald-200">{realmCounts.vyrun.monsters}</strong> monsters
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] font-sans pt-1">
              <div className="bg-emerald-950/50 border border-emerald-900/40 rounded p-2 text-emerald-200 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Expeditions</span>
              </div>
              <div className="bg-emerald-950/50 border border-emerald-900/40 rounded p-2 text-emerald-200 flex items-center gap-1.5">
                <SpellTome className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Lost Megaliths</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-emerald-900/50 space-y-2 relative z-10">
            <button
              type="button"
              onClick={() => onNavigate('campaigns/vyrun/index')}
              className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-emerald-950 via-emerald-900 to-emerald-950 hover:from-emerald-900 hover:to-emerald-800 border border-emerald-700/80 text-xs font-sans font-bold uppercase tracking-wider text-emerald-100 transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>Venture into Vyrun</span>
              <ChevronRight className="w-4 h-4 text-emerald-400" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('campaigns/vyrun/rules/index')}
              className="w-full py-1.5 px-3 rounded-lg hover:bg-emerald-950/50 text-[11px] font-sans text-emerald-300/90 hover:text-emerald-200 transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>Wilderness Survival Rules</span>
              <span className="text-[10px] uppercase tracking-wider">Manual →</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('pantheons?campaign=vyrun')}
              className="w-full py-1.5 px-3 rounded-lg hover:bg-emerald-950/50 text-[11px] font-sans text-emerald-300/90 hover:text-emerald-100 transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>The Reawakened Old Gods</span>
              <span className="text-[10px] uppercase tracking-wider">Pantheon →</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('monsters?campaign=vyrun')}
              className="w-full py-1.5 px-3 rounded-lg hover:bg-emerald-950/50 text-[11px] font-sans text-emerald-300/90 hover:text-emerald-100 transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>Vyrun Frontier Bestiary</span>
              <span className="text-[10px] uppercase tracking-wider">Monsters →</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenCharacterBuilder('vyrun')}
              className="w-full py-1.5 px-3 rounded-lg hover:bg-emerald-950/50 text-[11px] font-sans text-emerald-200 hover:text-white font-medium transition-colors flex items-center justify-between cursor-pointer"
            >
              <span>Create Vyrun Pioneer</span>
              <span className="text-[10px] uppercase tracking-wider">Builder →</span>
            </button>
          </div>
        </div>
      </div>

      <DndFleuronDivider variant="amber" />

      {/* Categorized Campaign Archives Directory */}
      <div
        id="campaign-directory"
        className="scroll-mt-20 rounded-2xl border border-stone-800 bg-stone-900/80 p-6 md:p-8 space-y-5"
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
