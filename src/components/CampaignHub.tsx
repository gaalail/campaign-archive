import React, { useMemo, useState, useEffect } from 'react';
import { archiveDb, getAllMonsters } from '../utils/archiveUtils';
import { readViewState, writeViewState } from '../utils/viewStateUtils';
import {
  CrossedSwords,
  DndFleuronDivider,
  PantheonCrest
} from './GothicIcons';
import { DeitySymbolCrest } from './DeitySymbolCrest';
import { ARCHIVAL_PLATES } from '../utils/archivalPlates';
import { useRealmAtlas, CampaignRealmKey } from '../utils/mediaStorageUtils';
import { RealmAtlasSection } from './RealmAtlasSection';
import { BookOpen, ArrowUpRight, Network, Compass, Layers } from 'lucide-react';

interface CampaignHubProps {
  onNavigate: (id: string) => void;
  onOpenCharacterBuilder: (campaignId?: string) => void;
  onOpenGraph: () => void;
}

type RealmId = 'all' | CampaignRealmKey;
type CodexSectionTab = 'chronicles' | 'deities' | 'monsters';

function matchesRealm(
  entry: { campaign_id?: string | null; path: string; id: string },
  realm: CampaignRealmKey
): boolean {
  if (entry.campaign_id === realm) return true;
  if (entry.path.includes(realm)) return true;
  if (realm === 'curse-of-strahd' && entry.id.includes('strahd')) return true;
  return false;
}

function parseCrValue(cr?: string | number | null): number | null {
  if (cr === undefined || cr === null || cr === '') return null;
  const s = String(cr).trim();
  if (s.includes('/')) {
    const [num, den] = s.split('/').map(Number);
    if (!Number.isNaN(num) && !Number.isNaN(den) && den !== 0) return num / den;
  }
  const n = Number(s);
  return Number.isNaN(n) ? null : n;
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
  const [activeDirectoryTab, setActiveDirectoryTab] = useState<CodexSectionTab>(
    initialSnapshot.activeDirectoryTab
  );

  const atlas = useRealmAtlas();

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

  const jumpToAtlas = (realm: RealmId) => {
    setSelectedFilter(realm);
    window.setTimeout(() => {
      document.getElementById('campaign-atlas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const allMonsters = useMemo(() => getAllMonsters(), []);

  const chroniclesAndRules = useMemo(() => {
    return archiveDb.entries
      .filter(
        e =>
          (e.category === 'campaigns' || e.category === 'rules') &&
          Boolean(e.campaign_id || e.category === 'campaigns') &&
          !e.id.includes('/pantheon/') &&
          e.id !== 'campaigns/index'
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

  const mapCounts = useMemo(() => {
    const forRealm = (realm: CampaignRealmKey) => {
      const subset = atlas.maps.filter(m => m.realm === realm);
      return {
        charted: subset.filter(m => Boolean(m.imageSrc)).length,
        total: subset.length,
        pins: subset.reduce((sum, m) => sum + m.pins.length, 0)
      };
    };
    return {
      'curse-of-strahd': forRealm('curse-of-strahd'),
      'ra-golvek': forRealm('ra-golvek'),
      vyrun: forRealm('vyrun')
    };
  }, [atlas.maps]);

  const realmCounts = useMemo(() => {
    const countFor = (realm: CampaignRealmKey) => ({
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

  // Live 7-pillar worldbuilding & readiness audit computed from archiveDb + atlas
  const readinessRows = useMemo(() => {
    const realms: {
      id: CampaignRealmKey;
      label: string;
      accent: string;
      eraHint: string;
      indexId: string;
    }[] = [
      {
        id: 'curse-of-strahd',
        label: 'Curse of Strahd',
        accent: 'text-rose-300',
        eraHint: 'Domain of Dread',
        indexId: 'campaigns/curse-of-strahd/index'
      },
      {
        id: 'ra-golvek',
        label: "Ra Gol'vek",
        accent: 'text-cyan-300',
        eraHint: 'Year 1199 AMH',
        indexId: 'campaigns/ra-golvek/index'
      },
      {
        id: 'vyrun',
        label: 'Vyrun',
        accent: 'text-amber-300',
        eraHint: 'Frontier Era',
        indexId: 'campaigns/vyrun/index'
      }
    ];

    return realms.map(r => {
      const allEntries = archiveDb.entries.filter(e => matchesRealm(e, r.id));
      const rootEntry = archiveDb.entries.find(e => e.id === r.indexId);
      const fm = (rootEntry?.frontmatter || {}) as Record<string, unknown>;
      const contentStatus = rootEntry?.content_status || 'incomplete';
      const incompleteReason =
        typeof fm.incomplete_reason === 'string' ? fm.incomplete_reason : '';

      const chronicles = chroniclesAndRules.filter(e => matchesRealm(e, r.id));
      const rules = chronicles.filter(e => e.id.includes('/rules/'));
      const deities = realmDeities.filter(e => matchesRealm(e, r.id));
      const pantheonNames = new Set(deities.map(d => d.pantheon).filter(Boolean));
      const monsters = realmMonsters.filter(m => matchesRealm(m, r.id));
      const crs = monsters
        .map(m => ({ raw: String(m.cr ?? ''), val: parseCrValue(m.cr) }))
        .filter((x): x is { raw: string; val: number } => x.val !== null)
        .sort((a, b) => a.val - b.val);
      const crSpan =
        crs.length > 1
          ? `CR ${crs[0].raw}–${crs[crs.length - 1].raw}`
          : crs.length === 1
            ? `CR ${crs[0].raw}`
            : 'No CRs';

      const locations = allEntries.filter(e => {
        const et = e.entity_type || '';
        return et === 'location' || et === 'settlement' || et === 'region';
      });
      const orgsAndNpcs = allEntries.filter(e => {
        const et = e.entity_type || '';
        return et === 'organization' || et === 'faction' || et === 'npc';
      });
      const wordEstimate =
        Math.round(
          chronicles.reduce((sum, e) => sum + (e.body ? e.body.trim().split(/\s+/).length : 0), 0) / 100
        ) * 100;

      const mc = mapCounts[r.id];

      return {
        ...r,
        totalEntries: allEntries.length,
        chronicleCount: chronicles.length,
        rulesCount: rules.length,
        wordEstimate,
        deityCount: deities.length,
        pantheonCount: pantheonNames.size || (deities.length > 0 ? 1 : 0),
        monsterCount: monsters.length,
        crSpan,
        locationCount: locations.length,
        hasOverviewGazetteer: r.id === 'ra-golvek',
        orgNpcCount: orgsAndNpcs.length,
        mapsCharted: mc.charted,
        mapsTotal: mc.total,
        mapPins: mc.pins,
        contentStatus,
        incompleteReason
      };
    });
  }, [chroniclesAndRules, realmDeities, realmMonsters, mapCounts]);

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
            Chronicles, world maps, regional laws, living pantheons, and creatures drawn from our running table sagas.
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
            onClick={() => jumpToAtlas(selectedFilter)}
            className="px-3.5 py-2.5 rounded-sm bg-[#12100e] hover:bg-stone-900 border border-stone-800 hover:border-amber-600/60 text-stone-200 hover:text-amber-200 text-xs font-sans font-medium transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Compass className="w-3.5 h-3.5 text-amber-400/90" />
            <span>World Maps</span>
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
        <article className="group folio-sheet rounded-sm border border-stone-800/90 hover:border-rose-900/80 overflow-hidden flex flex-col justify-between transition-colors">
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
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => jumpToAtlas('curse-of-strahd')}
                  className="hover:text-rose-200 underline-offset-4 hover:underline cursor-pointer"
                >
                  <strong className="font-mono tabular-nums text-stone-200">
                    {mapCounts['curse-of-strahd'].charted}/{mapCounts['curse-of-strahd'].total}
                  </strong>{' '}
                  maps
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
                onClick={() => jumpToAtlas('curse-of-strahd')}
                className="w-full py-2 text-stone-300 hover:text-rose-200 transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>Barovia Valley &amp; Castle Charts</span>
                <span className="text-[11px] text-stone-400">Atlas →</span>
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
        <article className="group folio-sheet rounded-sm border border-stone-800/90 hover:border-cyan-900/80 overflow-hidden flex flex-col justify-between transition-colors">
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
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => jumpToAtlas('ra-golvek')}
                  className="hover:text-cyan-200 underline-offset-4 hover:underline cursor-pointer"
                >
                  <strong className="font-mono tabular-nums text-stone-200">
                    {mapCounts['ra-golvek'].charted}/{mapCounts['ra-golvek'].total}
                  </strong>{' '}
                  maps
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
                onClick={() => jumpToAtlas('ra-golvek')}
                className="w-full py-2 text-stone-300 hover:text-cyan-200 transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>Four Continents World Atlas</span>
                <span className="text-[11px] text-stone-400">Atlas →</span>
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
        <article className="group folio-sheet rounded-sm border border-stone-800/90 hover:border-amber-800/80 overflow-hidden flex flex-col justify-between transition-colors">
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
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => jumpToAtlas('vyrun')}
                  className="hover:text-amber-200 underline-offset-4 hover:underline cursor-pointer"
                >
                  <strong className="font-mono tabular-nums text-stone-200">
                    {mapCounts.vyrun.charted}/{mapCounts.vyrun.total}
                  </strong>{' '}
                  maps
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
                onClick={() => jumpToAtlas('vyrun')}
                className="w-full py-2 text-stone-300 hover:text-amber-200 transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>Frontier Hex-Crawl Atlas</span>
                <span className="text-[11px] text-stone-400">Atlas →</span>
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

      {/* Live 7-Pillar Realm Worldbuilding & Completeness Ledger */}
      <section
        id="realm-readiness"
        className="folio-sheet rounded-sm border border-stone-800/90 overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-stone-800/90 bg-[#0f0d0b] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-sans uppercase tracking-[0.14em] text-amber-300/85 flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>Archive Audit · Live Counts</span>
            </p>
            <h3 className="font-fantasy text-xl font-medium text-stone-100">
              Realm Worldbuilding &amp; Readiness Ledger
            </h3>
            <p className="font-serif italic text-sm text-stone-400">
              Side-by-side comparison across seven campaign pillars to spotlight where each setting is deep and where folios remain unbuilt.
            </p>
          </div>
          <span className="text-[11px] font-mono text-stone-500 shrink-0">
            Click any populated cell to jump directly
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs font-sans">
            <thead>
              <tr className="bg-[#0b0908] border-b border-stone-800 text-[10px] font-mono uppercase tracking-[0.12em] text-stone-400">
                <th className="py-3 px-4 font-medium w-[170px]">Realm</th>
                <th className="py-3 px-3 font-medium border-l border-stone-800/80">Chronicles &amp; Lore</th>
                <th className="py-3 px-3 font-medium border-l border-stone-800/80">Cartography</th>
                <th className="py-3 px-3 font-medium border-l border-stone-800/80">Locations</th>
                <th className="py-3 px-3 font-medium border-l border-stone-800/80">Factions &amp; NPCs</th>
                <th className="py-3 px-3 font-medium border-l border-stone-800/80">Pantheons</th>
                <th className="py-3 px-3 font-medium border-l border-stone-800/80">Bestiary</th>
                <th className="py-3 px-3 font-medium border-l border-stone-800/80">Rules &amp; Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/80 bg-[#110f0d]">
              {readinessRows.map(row => (
                <tr key={row.id} className="align-top hover:bg-[#15120f] transition-colors">
                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => onNavigate(row.indexId)}
                      className="text-left group cursor-pointer"
                    >
                      <span className={`font-fantasy text-sm font-medium block group-hover:underline underline-offset-4 ${row.accent}`}>
                        {row.label}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-stone-500">
                        {row.totalEntries} entries · {row.eraHint}
                      </span>
                    </button>
                  </td>

                  <td className="py-3.5 px-3 border-l border-stone-800/70">
                    <button
                      type="button"
                      onClick={() => jumpToDirectory(row.id, 'chronicles')}
                      className="text-left hover:text-amber-200 cursor-pointer block"
                    >
                      <span className="font-mono tabular-nums text-stone-100 font-semibold block">
                        {row.chronicleCount} folios
                      </span>
                      <span className="text-[11px] text-stone-400 font-mono tabular-nums">
                        ~{row.wordEstimate.toLocaleString()} words
                      </span>
                    </button>
                  </td>

                  <td className="py-3.5 px-3 border-l border-stone-800/70">
                    <button
                      type="button"
                      onClick={() => jumpToAtlas(row.id)}
                      className="text-left hover:text-amber-200 cursor-pointer block"
                    >
                      <span
                        className={`font-mono tabular-nums font-semibold block ${
                          row.mapsCharted > 0 ? 'text-amber-200' : 'text-stone-400'
                        }`}
                      >
                        {row.mapsCharted} / {row.mapsTotal} plates
                      </span>
                      <span className="text-[11px] text-stone-500">
                        {row.mapPins > 0 ? `${row.mapPins} pins plotted` : 'Uncharted'}
                      </span>
                    </button>
                  </td>

                  <td className="py-3.5 px-3 border-l border-stone-800/70">
                    <span className="font-mono tabular-nums text-stone-400 block">
                      {row.locationCount} standalone
                    </span>
                    <span className="text-[11px] text-stone-500">
                      {row.hasOverviewGazetteer ? '4 continents in Ch. 3' : 'Gap — needs gazetteer'}
                    </span>
                  </td>

                  <td className="py-3.5 px-3 border-l border-stone-800/70">
                    {row.orgNpcCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => onNavigate('campaigns/ra-golvek/The Church of the Archangels')}
                        className="text-left hover:text-amber-200 cursor-pointer block"
                      >
                        <span className="font-mono tabular-nums text-stone-200 font-semibold block">
                          {row.orgNpcCount} org folio
                        </span>
                        <span className="text-[11px] text-stone-500">0 NPC dossiers</span>
                      </button>
                    ) : (
                      <>
                        <span className="font-mono tabular-nums text-stone-400 block">0 dossiers</span>
                        <span className="text-[11px] text-stone-500">Gap — needs NPCs</span>
                      </>
                    )}
                  </td>

                  <td className="py-3.5 px-3 border-l border-stone-800/70">
                    <button
                      type="button"
                      onClick={() => onNavigate(`pantheons?campaign=${row.id}`)}
                      className="text-left hover:text-amber-200 cursor-pointer block"
                    >
                      <span
                        className={`font-mono tabular-nums font-semibold block ${
                          row.deityCount >= 10 ? 'text-amber-200' : 'text-stone-200'
                        }`}
                      >
                        {row.deityCount} powers
                      </span>
                      <span className="text-[11px] text-stone-400 font-mono tabular-nums">
                        {row.pantheonCount} {row.pantheonCount === 1 ? 'pantheon' : 'pantheons'}
                      </span>
                    </button>
                  </td>

                  <td className="py-3.5 px-3 border-l border-stone-800/70">
                    <button
                      type="button"
                      onClick={() => onNavigate(`monsters?campaign=${row.id}`)}
                      className="text-left hover:text-amber-200 cursor-pointer block"
                    >
                      <span
                        className={`font-mono tabular-nums font-semibold block ${
                          row.monsterCount >= 5 ? 'text-amber-200' : 'text-stone-300'
                        }`}
                      >
                        {row.monsterCount} creatures
                      </span>
                      <span className="text-[11px] text-stone-400 font-mono tabular-nums">
                        {row.crSpan}
                      </span>
                    </button>
                  </td>

                  <td className="py-3.5 px-3 border-l border-stone-800/70" title={row.incompleteReason || undefined}>
                    <span
                      className={`font-mono text-[10px] uppercase tracking-wider font-semibold block ${
                        row.contentStatus === 'complete' ? 'text-amber-300' : 'text-rose-300/90'
                      }`}
                    >
                      {row.contentStatus === 'complete' ? 'Core Complete' : 'Incomplete'}
                    </span>
                    <span className="text-[11px] text-stone-400 font-mono tabular-nums">
                      {row.rulesCount} {row.rulesCount === 1 ? 'rule folio' : 'rule folios'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive World Maps & Cartography Atlas */}
      <RealmAtlasSection
        selectedRealm={selectedFilter}
        onSelectRealm={setSelectedFilter}
        onNavigate={onNavigate}
        atlas={atlas}
      />

      <DndFleuronDivider variant="amber" />

      {/* Categorized Campaign Archives Directory */}
      <section
        id="campaign-directory"
        className="scroll-mt-20 folio-sheet rounded-sm border border-stone-800/90 overflow-hidden"
      >
        <div className="p-6 md:p-7 space-y-5 border-b border-stone-800/80 bg-[#0f0d0b]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <BookOpen className="w-5 h-5 text-amber-500 shrink-0" />
              <div>
                <h3 className="font-fantasy text-xl font-medium text-stone-100">
                  Campaign Chronicles, Powers &amp; Bestiary Directory
                </h3>
                <p className="text-xs font-serif italic text-stone-400 mt-0.5">
                  Browse realm lore &amp; rules cleanly separated from pantheon powers and monsters.
                </p>
              </div>
            </div>

            {/* Realm Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1 bg-[#0b0908] p-1 rounded-xs border border-stone-800">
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
                  className={`px-3 py-1.5 rounded-xs text-xs font-sans transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedFilter === tab.id
                      ? 'bg-amber-400 text-stone-950 font-semibold'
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
              className={`px-3.5 py-1.5 rounded-xs border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeDirectoryTab === 'chronicles'
                  ? 'bg-amber-400/15 border-amber-500/60 text-amber-200 font-semibold'
                  : 'bg-[#0b0908] border-stone-800 text-stone-300 hover:border-stone-700'
              }`}
            >
              Chronicles &amp; House Rules{' '}
              <span className="font-mono tabular-nums ml-1 text-[11px] opacity-80">({tabCounts.chronicles})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveDirectoryTab('deities')}
              className={`px-3.5 py-1.5 rounded-xs border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeDirectoryTab === 'deities'
                  ? 'bg-amber-400/15 border-amber-500/60 text-amber-200 font-semibold'
                  : 'bg-[#0b0908] border-stone-800 text-stone-300 hover:border-stone-700'
              }`}
            >
              Deities &amp; Powers{' '}
              <span className="font-mono tabular-nums ml-1 text-[11px] opacity-80">({tabCounts.deities})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveDirectoryTab('monsters')}
              className={`px-3.5 py-1.5 rounded-xs border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeDirectoryTab === 'monsters'
                  ? 'bg-amber-400/15 border-amber-500/60 text-amber-200 font-semibold'
                  : 'bg-[#0b0908] border-stone-800 text-stone-300 hover:border-stone-700'
              }`}
            >
              Realm Monsters{' '}
              <span className="font-mono tabular-nums ml-1 text-[11px] opacity-80">({tabCounts.monsters})</span>
            </button>
          </div>
        </div>

        {/* Hairline Obsidian Entries Grid */}
        {filteredEntries.length === 0 ? (
          <div className="p-10 text-center bg-[#0d0b09] text-xs font-serif italic text-stone-400">
            No entries in this category for the selected realm.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-stone-800/75">
            {filteredEntries.map(entry => {
              const isStrahdEntry = matchesRealm(entry, 'curse-of-strahd');
              const isRaGolvekEntry = matchesRealm(entry, 'ra-golvek');
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onNavigate(entry.id)}
                  className="p-4 bg-[#0e0c0a] hover:bg-[#15120f] text-left transition-colors space-y-1.5 group cursor-pointer flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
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
                        {activeDirectoryTab === 'monsters' &&
                          entry.cr !== undefined &&
                          entry.cr !== null &&
                          entry.cr !== '' && (
                            <span className="text-[10px] font-mono tabular-nums text-stone-300 px-1.5 py-0.5 bg-stone-900 border border-stone-800">
                              CR {entry.cr}
                            </span>
                          )}
                        {isStrahdEntry ? (
                          <span className="text-[10px] font-mono uppercase tracking-wider text-rose-400">
                            Barovia
                          </span>
                        ) : isRaGolvekEntry ? (
                          <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-400/90 truncate max-w-[110px]">
                            {entry.pantheon || "Ra Gol'vek"}
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400/90 truncate max-w-[110px]">
                            {entry.pantheon || entry.campaign_id?.replace(/-/g, ' ') || 'Chronicle'}
                          </span>
                        )}
                      </div>
                    </div>
                    {entry.summary && (
                      <p className="text-xs font-serif text-stone-400 line-clamp-2 leading-relaxed">
                        {entry.summary}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
