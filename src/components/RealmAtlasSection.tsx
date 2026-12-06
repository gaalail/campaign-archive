import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  Map as MapIcon,
  MapPin,
  Upload,
  Link2,
  Plus,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
  Maximize2,
  ArrowUpRight,
  Compass,
  Search,
  RotateCcw
} from 'lucide-react';
import { ARCHIVAL_PLATES } from '../utils/archivalPlates';
import { archiveDb } from '../utils/archiveUtils';
import {
  CampaignRealmKey,
  RealmMapPin,
  RealmMapSlot,
  compressImageFile,
  useRealmAtlas
} from '../utils/mediaStorageUtils';

type RealmFilter = 'all' | CampaignRealmKey;
type PinKind = NonNullable<RealmMapPin['kind']>;

interface RealmAtlasSectionProps {
  selectedRealm: RealmFilter;
  onSelectRealm: (realm: RealmFilter) => void;
  onNavigate: (entryId: string) => void;
  atlas: ReturnType<typeof useRealmAtlas>;
}

const REALM_META: Record<
  CampaignRealmKey,
  { label: string; shortLabel: string; accentText: string; accentBorder: string; accentBar: string }
> = {
  'curse-of-strahd': {
    label: 'Curse of Strahd',
    shortLabel: 'Barovia',
    accentText: 'text-rose-300',
    accentBorder: 'hover:border-rose-700/70',
    accentBar: 'bg-rose-500/80'
  },
  'ra-golvek': {
    label: "Ra Gol'vek",
    shortLabel: "Ra Gol'vek",
    accentText: 'text-cyan-300',
    accentBorder: 'hover:border-cyan-700/70',
    accentBar: 'bg-cyan-400/80'
  },
  vyrun: {
    label: 'Vyrun',
    shortLabel: 'Vyrun',
    accentText: 'text-amber-300',
    accentBorder: 'hover:border-amber-700/70',
    accentBar: 'bg-amber-400/80'
  }
};

const PIN_KIND_META: Record<
  PinKind,
  { label: string; fill: string; stroke: string; badgeClass: string }
> = {
  city: {
    label: 'Settlement',
    fill: '#f59e0b',
    stroke: '#1c1917',
    badgeClass: 'text-amber-300 border-amber-700/60 bg-amber-950/40'
  },
  landmark: {
    label: 'Landmark',
    fill: '#22d3ee',
    stroke: '#083344',
    badgeClass: 'text-cyan-300 border-cyan-700/60 bg-cyan-950/40'
  },
  temple: {
    label: 'Sanctum',
    fill: '#f5f5f4',
    stroke: '#78350f',
    badgeClass: 'text-stone-100 border-stone-600 bg-stone-900'
  },
  danger: {
    label: 'Hazard / Lair',
    fill: '#fb7185',
    stroke: '#4c0519',
    badgeClass: 'text-rose-300 border-rose-700/60 bg-rose-950/40'
  }
};

const CompassRoseOrnament: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <circle cx="32" cy="32" r="24" stroke="currentColor" strokeWidth="0.9" strokeDasharray="2 2.5" opacity="0.55" />
    <circle cx="32" cy="32" r="16" stroke="currentColor" strokeWidth="0.75" opacity="0.45" />
    <polygon points="32,6 35.5,28.5 32,24 28.5,28.5" fill="currentColor" opacity="0.78" />
    <polygon points="32,58 35.5,35.5 32,40 28.5,35.5" stroke="currentColor" strokeWidth="0.9" opacity="0.65" />
    <polygon points="6,32 28.5,28.5 24,32 28.5,35.5" stroke="currentColor" strokeWidth="0.9" opacity="0.65" />
    <polygon points="58,32 35.5,28.5 40,32 35.5,35.5" stroke="currentColor" strokeWidth="0.9" opacity="0.65" />
    <circle cx="32" cy="32" r="2.2" fill="currentColor" />
  </svg>
);

export const RealmAtlasSection: React.FC<RealmAtlasSectionProps> = ({
  selectedRealm,
  onSelectRealm,
  onNavigate,
  atlas
}) => {
  const { maps, setMapImage, clearMapImage, addCustomMap, deleteCustomMap, addMapPin, removeMapPin } =
    atlas;

  // Modals state
  const [attachTargetId, setAttachTargetId] = useState<string | null>(null);
  const [attachUrl, setAttachUrl] = useState('');
  const [attachCaption, setAttachCaption] = useState('');
  const [attachError, setAttachError] = useState<string | null>(null);
  const [attachBusy, setAttachBusy] = useState(false);
  const attachFileRef = useRef<HTMLInputElement | null>(null);

  const [showAddMapModal, setShowAddMapModal] = useState(false);
  const [newMapRealm, setNewMapRealm] = useState<CampaignRealmKey>('ra-golvek');
  const [newMapTitle, setNewMapTitle] = useState('');
  const [newMapScale, setNewMapScale] = useState('Regional Chart');
  const [newMapRegion, setNewMapRegion] = useState('');
  const [newMapDesc, setNewMapDesc] = useState('');
  const [newMapImage, setNewMapImage] = useState('');
  const [newMapError, setNewMapError] = useState<string | null>(null);
  const [newMapBusy, setNewMapBusy] = useState(false);
  const newMapFileRef = useRef<HTMLInputElement | null>(null);

  // Lightbox state
  const [lightboxMapId, setLightboxMapId] = useState<string | null>(null);
  const [zoomStep, setZoomStep] = useState<0 | 1 | 2>(0); // 1x, 1.5x, 2x
  const [pinMode, setPinMode] = useState(false);
  const [pendingCoords, setPendingCoords] = useState<{ x: number; y: number } | null>(null);
  const [focusedPinId, setFocusedPinId] = useState<string | null>(null);
  const [pinLabel, setPinLabel] = useState('');
  const [pinKind, setPinKind] = useState<PinKind>('city');
  const [pinNote, setPinNote] = useState('');
  const [pinEntryId, setPinEntryId] = useState('');
  const [pinEntrySearch, setPinEntrySearch] = useState('');
  const mapStageRef = useRef<HTMLDivElement | null>(null);

  const attachTarget = useMemo(
    () => maps.find((m) => m.id === attachTargetId) || null,
    [maps, attachTargetId]
  );

  const lightboxMap = useMemo(
    () => maps.find((m) => m.id === lightboxMapId) || null,
    [maps, lightboxMapId]
  );

  useEffect(() => {
    if (!attachTargetId && !showAddMapModal && !lightboxMapId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (attachTargetId) {
        setAttachTargetId(null);
      } else if (showAddMapModal) {
        setShowAddMapModal(false);
      } else if (pendingCoords) {
        setPendingCoords(null);
      } else if (lightboxMapId) {
        setLightboxMapId(null);
        setPinMode(false);
        setZoomStep(0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [attachTargetId, showAddMapModal, lightboxMapId, pendingCoords]);

  const countsByRealm = useMemo(() => {
    const count = (r: RealmFilter) => {
      const subset = r === 'all' ? maps : maps.filter((m) => m.realm === r);
      return {
        total: subset.length,
        charted: subset.filter((m) => Boolean(m.imageSrc)).length
      };
    };
    return {
      all: count('all'),
      'curse-of-strahd': count('curse-of-strahd'),
      'ra-golvek': count('ra-golvek'),
      vyrun: count('vyrun')
    };
  }, [maps]);

  const visibleMaps = useMemo(() => {
    if (selectedRealm === 'all') return maps;
    return maps.filter((m) => m.realm === selectedRealm);
  }, [maps, selectedRealm]);

  const searchableEntries = useMemo(() => {
    if (!lightboxMap) return [];
    const q = pinEntrySearch.trim().toLowerCase();
    const list = archiveDb.entries.filter((e) => {
      if (!q) return e.campaign_id === lightboxMap.realm;
      return (
        e.title.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q) ||
        (e.subcategory || '').toLowerCase().includes(q)
      );
    });
    return list
      .sort((a, b) => {
        const aMatch = a.campaign_id === lightboxMap.realm ? 0 : 1;
        const bMatch = b.campaign_id === lightboxMap.realm ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
        return a.title.localeCompare(b.title);
      })
      .slice(0, 10);
  }, [lightboxMap, pinEntrySearch]);

  const selectedPinEntryTitle = useMemo(() => {
    if (!pinEntryId) return '';
    return archiveDb.entries.find((e) => e.id === pinEntryId)?.title || pinEntryId;
  }, [pinEntryId]);

  const openAttachModal = (slot: RealmMapSlot) => {
    setAttachTargetId(slot.id);
    setAttachUrl(slot.imageSrc && /^https?:\/\//i.test(slot.imageSrc) ? slot.imageSrc : '');
    setAttachCaption(slot.imageCaption || '');
    setAttachError(null);
  };

  const openAddMapModal = () => {
    setNewMapRealm(selectedRealm === 'all' ? 'ra-golvek' : selectedRealm);
    setNewMapTitle('');
    setNewMapScale('Regional Chart');
    setNewMapRegion('');
    setNewMapDesc('');
    setNewMapImage('');
    setNewMapError(null);
    setShowAddMapModal(true);
  };

  const openLightbox = (slot: RealmMapSlot) => {
    if (!slot.imageSrc) {
      openAttachModal(slot);
      return;
    }
    setLightboxMapId(slot.id);
    setZoomStep(0);
    setPinMode(false);
    setPendingCoords(null);
    setFocusedPinId(slot.pins[0]?.id || null);
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !attachTargetId) return;
    setAttachError(null);
    setAttachBusy(true);
    try {
      const dataUrl = await compressImageFile(file, {
        maxWidth: 1920,
        maxHeight: 1280,
        quality: 0.8
      });
      const res = setMapImage(attachTargetId, dataUrl, attachCaption);
      if (!res.ok) {
        setAttachError(res.error || 'Could not save map image.');
      } else {
        setAttachTargetId(null);
      }
    } catch (err) {
      setAttachError(err instanceof Error ? err.message : 'Could not decode image.');
    } finally {
      setAttachBusy(false);
    }
  };

  const handleAttachUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!attachTargetId) return;
    setAttachError(null);
    const trimmed = attachUrl.trim();
    if (!trimmed) {
      setAttachError('Paste an https:// image link or upload a raster image file.');
      return;
    }
    const res = setMapImage(attachTargetId, trimmed, attachCaption);
    if (!res.ok) {
      setAttachError(res.error || 'Invalid image URL.');
    } else {
      setAttachTargetId(null);
    }
  };

  const handleNewMapFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNewMapError(null);
    setNewMapBusy(true);
    try {
      const dataUrl = await compressImageFile(file, {
        maxWidth: 1920,
        maxHeight: 1280,
        quality: 0.8
      });
      setNewMapImage(dataUrl);
    } catch (err) {
      setNewMapError(err instanceof Error ? err.message : 'Could not decode image.');
    } finally {
      setNewMapBusy(false);
    }
  };

  const handleCreateCustomMap = (e: React.FormEvent) => {
    e.preventDefault();
    setNewMapError(null);
    if (!newMapTitle.trim()) {
      setNewMapError('Give the map plate a title.');
      return;
    }
    const res = addCustomMap({
      realm: newMapRealm,
      title: newMapTitle,
      scale: newMapScale,
      regionLabel: newMapRegion || REALM_META[newMapRealm].shortLabel,
      description: newMapDesc,
      imageSrc: newMapImage.trim() || undefined
    });
    if (!res.ok) {
      setNewMapError(res.error || 'Could not save custom map plate.');
      return;
    }
    setShowAddMapModal(false);
  };

  const handleStageClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!pinMode || !mapStageRef.current) return;
    const rect = mapStageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setPendingCoords({
      x: Math.min(98, Math.max(2, Number(x.toFixed(1)))),
      y: Math.min(98, Math.max(2, Number(y.toFixed(1))))
    });
    setPinLabel('');
    setPinKind('city');
    setPinNote('');
    setPinEntryId('');
    setPinEntrySearch('');
  };

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lightboxMap || !pendingCoords || !pinLabel.trim()) return;
    addMapPin(lightboxMap.id, {
      x: pendingCoords.x,
      y: pendingCoords.y,
      label: pinLabel.trim(),
      kind: pinKind,
      note: pinNote.trim() || undefined,
      entryId: pinEntryId || undefined
    });
    setPendingCoords(null);
    setPinLabel('');
    setPinNote('');
    setPinEntryId('');
    setPinEntrySearch('');
  };

  const zoomWidthClass =
    zoomStep === 0 ? 'w-full' : zoomStep === 1 ? 'w-[150%]' : 'w-[200%]';
  const zoomLabel = zoomStep === 0 ? '1×' : zoomStep === 1 ? '1.5×' : '2×';

  return (
    <section
      id="campaign-atlas"
      className="scroll-mt-20 folio-sheet rounded-sm border border-stone-800/90 overflow-hidden"
    >
      {/* Header Bar */}
      <div className="p-6 md:p-7 border-b border-stone-800/90 flex flex-col lg:flex-row lg:items-end justify-between gap-4 bg-[#0f0d0b]">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-[11px] font-sans uppercase tracking-[0.14em] text-amber-300/85 flex items-center gap-2">
            <Compass className="w-3.5 h-3.5 text-amber-400" />
            <span>Cartography &amp; World Maps Atlas</span>
            <span aria-hidden="true" className="text-stone-600">·</span>
            <span className="font-mono tabular-nums text-stone-300">
              {countsByRealm.all.charted} / {countsByRealm.all.total} plates charted
            </span>
          </p>
          <h3 className="font-fantasy text-2xl font-medium tracking-tight text-stone-100">
            Realm Charts, Continents &amp; Battleplans
          </h3>
          <p className="font-serif italic text-sm text-stone-400 leading-relaxed">
            Attach local map uploads or hosted image links to canon realm slots, add custom charts, and drop interactive pins linked straight to archive folios. Stored locally in this browser.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddMapModal}
          className="px-3.5 py-2 rounded-xs bg-amber-400 hover:bg-amber-300 text-stone-950 font-sans font-semibold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Custom Map</span>
        </button>
      </div>

      {/* Synced Realm Thumb-Index Ribbon */}
      <div className="px-6 md:px-7 py-3 border-b border-stone-800/80 bg-[#0b0908] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'All Realms' },
              { id: 'curse-of-strahd', label: 'Curse of Strahd' },
              { id: 'ra-golvek', label: "Ra Gol'vek" },
              { id: 'vyrun', label: 'Vyrun' }
            ] as const
          ).map((tab) => {
            const c = countsByRealm[tab.id];
            const active = selectedRealm === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectRealm(tab.id)}
                className={`px-3 py-1.5 rounded-xs text-xs font-sans border transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap ${
                  active
                    ? 'bg-amber-400/15 border-amber-500/60 text-amber-200 font-semibold'
                    : 'bg-[#12100e] border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono tabular-nums text-[10px] opacity-80">
                  {c.charted}/{c.total}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] font-sans text-stone-500">
          Click any charted plate to inspect full screen &amp; place map pins.
        </p>
      </div>

      {/* Hairline Museum Grid of Map Plates */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-stone-800/75">
        {visibleMaps.map((slot) => {
          const meta = REALM_META[slot.realm];
          const placeholder = ARCHIVAL_PLATES[slot.placeholderPlate] || ARCHIVAL_PLATES.raGolvek;
          const isCharted = Boolean(slot.imageSrc);

          return (
            <article
              key={slot.id}
              className="group bg-[#110f0d] flex flex-col justify-between transition-colors hover:bg-[#15120f]"
            >
              <div>
                {/* Plate Viewport */}
                <button
                  type="button"
                  onClick={() => openLightbox(slot)}
                  className="relative block aspect-[16/10] w-full overflow-hidden bg-[#0a0908] text-left cursor-pointer border-b border-stone-800/80"
                >
                  {isCharted ? (
                    <>
                      <img
                        src={slot.imageSrc}
                        alt={slot.title}
                        referrerPolicy="no-referrer"
                        className="folio-plate-img absolute inset-0 w-full h-full object-cover"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#0b0908]/85 via-transparent to-[#0b0908]/35"
                      />
                      <span className="absolute top-2.5 left-3 px-2 py-0.5 bg-[#0b0908]/85 border border-stone-700/80 text-[10px] font-mono uppercase tracking-wider text-stone-200 inline-flex items-center gap-1.5">
                        <span aria-hidden="true" className={`w-1.5 h-1.5 ${meta.accentBar}`} />
                        Charted
                      </span>
                      {slot.pins.length > 0 && (
                        <span className="absolute top-2.5 right-3 px-2 py-0.5 bg-[#0b0908]/85 border border-amber-700/60 text-[10px] font-mono tabular-nums text-amber-200 inline-flex items-center gap-1">
                          <MapPin className="w-2.5 h-2.5 text-amber-400" />
                          {slot.pins.length} {slot.pins.length === 1 ? 'pin' : 'pins'}
                        </span>
                      )}
                      <span className="absolute bottom-2.5 right-3 px-2 py-1 bg-[#0b0908]/90 border border-stone-600/80 text-[10px] font-sans font-medium text-amber-200 opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1">
                        <Maximize2 className="w-2.5 h-2.5" />
                        Inspect &amp; Pin
                      </span>
                    </>
                  ) : (
                    <>
                      <img
                        src={placeholder.src}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover opacity-20 grayscale-[45%] group-hover:opacity-30 transition-opacity"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-3 border border-dashed border-stone-700/85 group-hover:border-amber-500/60 transition-colors pointer-events-none"
                      />
                      <div className="relative z-10 w-full h-full flex flex-col items-center justify-center text-center px-5 gap-1.5">
                        <CompassRoseOrnament className="w-10 h-10 text-stone-500 group-hover:text-amber-400/85 transition-colors" />
                        <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-stone-400 group-hover:text-amber-200 transition-colors">
                          Plate Uncharted
                        </span>
                        <span className="text-[11px] font-serif italic text-stone-500 group-hover:text-stone-300 transition-colors">
                          Click to upload or link map artwork
                        </span>
                      </div>
                      <span className="absolute top-2.5 left-3 text-[10px] font-mono uppercase tracking-wider text-stone-400">
                        {meta.shortLabel}
                      </span>
                    </>
                  )}
                </button>

                {/* Metadata Body */}
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.11em]">
                    <span className={meta.accentText}>{slot.regionLabel}</span>
                    <span className="text-stone-500 truncate">{slot.scale}</span>
                  </div>
                  <h4 className="font-fantasy text-base font-medium text-stone-100 group-hover:text-amber-200 transition-colors leading-snug">
                    {slot.title}
                  </h4>
                  <p className="text-xs font-serif text-stone-400 leading-relaxed line-clamp-2">
                    {slot.imageCaption || slot.description}
                  </p>
                </div>
              </div>

              {/* Action Footer */}
              <div className="px-4 py-2.5 border-t border-stone-800/75 bg-[#0e0c0a] flex items-center justify-between gap-2 text-[11px] font-sans">
                <div className="flex items-center gap-2 min-w-0">
                  {slot.linkedEntryId ? (
                    <button
                      type="button"
                      onClick={() => onNavigate(slot.linkedEntryId!)}
                      className="text-stone-400 hover:text-amber-200 inline-flex items-center gap-1 truncate cursor-pointer transition-colors"
                    >
                      <span className="truncate">Folio</span>
                      <ArrowUpRight className="w-3 h-3 shrink-0" />
                    </button>
                  ) : (
                    <span className="text-stone-500 font-mono text-[10px] uppercase">Custom Plate</span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isCharted ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openAttachModal(slot)}
                        className="text-stone-300 hover:text-amber-200 cursor-pointer transition-colors"
                      >
                        Replace
                      </button>
                      <span aria-hidden="true" className="text-stone-700">·</span>
                      <button
                        type="button"
                        onClick={() => clearMapImage(slot.id)}
                        className="text-stone-500 hover:text-rose-300 cursor-pointer transition-colors"
                      >
                        Clear
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openAttachModal(slot)}
                      className="text-amber-300 hover:text-amber-200 font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Upload className="w-3 h-3" />
                      <span>Attach Map</span>
                    </button>
                  )}
                  {!slot.isDefault && (
                    <>
                      <span aria-hidden="true" className="text-stone-700">·</span>
                      <button
                        type="button"
                        onClick={() => deleteCustomMap(slot.id)}
                        className="text-stone-500 hover:text-rose-300 cursor-pointer transition-colors"
                        aria-label={`Delete custom map ${slot.title}`}
                        title="Delete custom map plate"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Attach / Replace Map Modal */}
      {attachTarget && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Attach map for ${attachTarget.title}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setAttachTargetId(null);
          }}
        >
          <div className="bg-[#12100e] border border-stone-700/90 rounded-sm max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-stone-800 bg-[#0d0b09] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className={`text-[10px] font-mono uppercase tracking-[0.14em] ${REALM_META[attachTarget.realm].accentText}`}>
                  {REALM_META[attachTarget.realm].label} · {attachTarget.scale}
                </p>
                <h4 className="font-fantasy text-base font-medium text-stone-100 truncate">
                  {attachTarget.imageSrc ? 'Replace' : 'Attach'} Plate: {attachTarget.title}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setAttachTargetId(null)}
                className="p-1.5 text-stone-400 hover:text-stone-100 cursor-pointer"
                aria-label="Close attach map dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-sans uppercase tracking-[0.1em] text-stone-400 block">
                  Optional Cartographer Note / Caption
                </label>
                <input
                  type="text"
                  value={attachCaption}
                  onChange={(e) => setAttachCaption(e.target.value)}
                  placeholder={attachTarget.description}
                  className="w-full bg-[#0b0908] border border-stone-700/90 focus:border-amber-400 rounded-xs px-3 py-2 text-xs font-serif text-stone-100 placeholder-stone-500 focus:outline-none"
                />
              </div>

              <div className="p-4 border border-dashed border-stone-700 bg-[#0b0908] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-sans font-medium text-stone-200">
                    Upload Local Map File
                  </p>
                  <p className="text-[11px] font-sans text-stone-500">
                    PNG, JPG, or WebP · auto-scaled up to 1920×1280 for smooth zooming.
                  </p>
                </div>
                <input
                  ref={attachFileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleAttachFile}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={attachBusy}
                  onClick={() => attachFileRef.current?.click()}
                  className="px-3.5 py-2 rounded-xs bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-stone-950 font-sans font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{attachBusy ? 'Compressing…' : 'Choose File'}</span>
                </button>
              </div>

              <form onSubmit={handleAttachUrlSubmit} className="space-y-2 pt-1 border-t border-stone-800/80">
                <label className="flex items-center gap-1.5 text-[11px] font-sans uppercase tracking-[0.1em] text-stone-400 pt-2">
                  <Link2 className="w-3 h-3 text-amber-400/80" />
                  <span>Or Paste Hosted Image URL (Recommended for Huge Maps)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={attachUrl}
                    onChange={(e) => setAttachUrl(e.target.value)}
                    placeholder="https://example.com/world-map.webp"
                    className="flex-1 min-w-0 bg-[#0b0908] border border-stone-700/90 focus:border-amber-400 rounded-xs px-3 py-2 text-xs font-sans text-stone-100 placeholder-stone-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xs bg-stone-800 hover:bg-stone-700 border border-stone-600 text-stone-100 text-xs font-sans font-medium cursor-pointer shrink-0 transition-colors"
                  >
                    Save Link
                  </button>
                </div>
              </form>

              {attachError && (
                <p className="text-xs font-sans text-rose-300 bg-rose-950/40 border border-rose-800/60 px-3 py-2">
                  {attachError}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Custom Map Plate Modal */}
      {showAddMapModal && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Add Custom Map Plate"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAddMapModal(false);
          }}
        >
          <div className="bg-[#12100e] border border-stone-700/90 rounded-sm max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-stone-800 bg-[#0d0b09] flex items-center justify-between">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-amber-300/85">
                  New Atlas Slot
                </p>
                <h4 className="font-fantasy text-base font-medium text-stone-100">
                  Add Custom Campaign Map
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowAddMapModal(false)}
                className="p-1.5 text-stone-400 hover:text-stone-100 cursor-pointer"
                aria-label="Close custom map dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomMap} className="p-5 space-y-3.5 text-xs font-sans">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-[0.12em] text-stone-400 block">
                    Campaign Realm
                  </label>
                  <select
                    value={newMapRealm}
                    onChange={(e) => setNewMapRealm(e.target.value as CampaignRealmKey)}
                    className="w-full bg-[#0b0908] border border-stone-700/90 focus:border-amber-400 rounded-xs px-2.5 py-2 text-stone-100 focus:outline-none"
                  >
                    <option value="curse-of-strahd">Curse of Strahd</option>
                    <option value="ra-golvek">Ra Gol&apos;vek</option>
                    <option value="vyrun">Vyrun</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-[0.12em] text-stone-400 block">
                    Scale / Type
                  </label>
                  <input
                    type="text"
                    value={newMapScale}
                    onChange={(e) => setNewMapScale(e.target.value)}
                    placeholder="Dungeon · 5 ft grid"
                    className="w-full bg-[#0b0908] border border-stone-700/90 focus:border-amber-400 rounded-xs px-2.5 py-2 text-stone-100 placeholder-stone-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-[0.12em] text-stone-400 block">
                    Plate Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={newMapTitle}
                    onChange={(e) => setNewMapTitle(e.target.value)}
                    placeholder="e.g. The Amber Temple"
                    className="w-full bg-[#0b0908] border border-stone-700/90 focus:border-amber-400 rounded-xs px-2.5 py-2 text-stone-100 placeholder-stone-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-[0.12em] text-stone-400 block">
                    Region Label
                  </label>
                  <input
                    type="text"
                    value={newMapRegion}
                    onChange={(e) => setNewMapRegion(e.target.value)}
                    placeholder="e.g. Mount Ghakis"
                    className="w-full bg-[#0b0908] border border-stone-700/90 focus:border-amber-400 rounded-xs px-2.5 py-2 text-stone-100 placeholder-stone-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] uppercase tracking-[0.12em] text-stone-400 block">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={newMapDesc}
                  onChange={(e) => setNewMapDesc(e.target.value)}
                  placeholder="Key districts, landmarks, travel hazards, or session notes..."
                  className="w-full bg-[#0b0908] border border-stone-700/90 focus:border-amber-400 rounded-xs px-2.5 py-2 font-serif text-stone-100 placeholder-stone-500 focus:outline-none"
                />
              </div>

              <div className="space-y-2 border-t border-stone-800/80 pt-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[10px] uppercase tracking-[0.12em] text-stone-400">
                    Artwork (Optional — can attach later)
                  </label>
                  <input
                    ref={newMapFileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleNewMapFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={newMapBusy}
                    onClick={() => newMapFileRef.current?.click()}
                    className="text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{newMapBusy ? 'Processing…' : 'Upload File'}</span>
                  </button>
                </div>
                {newMapImage.startsWith('data:image/') ? (
                  <div className="flex items-center justify-between bg-[#0b0908] border border-amber-700/50 px-3 py-2 text-amber-200">
                    <span>Local image ready to attach</span>
                    <button
                      type="button"
                      onClick={() => setNewMapImage('')}
                      className="text-stone-400 hover:text-rose-300 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                ) : (
                  <input
                    type="url"
                    value={newMapImage}
                    onChange={(e) => setNewMapImage(e.target.value)}
                    placeholder="https://example.com/map.jpg"
                    className="w-full bg-[#0b0908] border border-stone-700/90 focus:border-amber-400 rounded-xs px-2.5 py-2 text-stone-100 placeholder-stone-500 focus:outline-none"
                  />
                )}
              </div>

              {newMapError && (
                <p className="text-rose-300 bg-rose-950/40 border border-rose-800/60 px-3 py-2">
                  {newMapError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800/80">
                <button
                  type="button"
                  onClick={() => setShowAddMapModal(false)}
                  className="px-3.5 py-2 text-stone-400 hover:text-stone-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xs bg-amber-400 hover:bg-amber-300 text-stone-950 font-semibold cursor-pointer"
                >
                  Create Plate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fullscreen Interactive Map Lightbox with SVG Pin Placement */}
      {lightboxMap && lightboxMap.imageSrc && (
        <div
          className="fixed inset-0 z-[65] flex flex-col bg-[#080706]/96 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Interactive map: ${lightboxMap.title}`}
        >
          {/* Toolbar */}
          <div className="shrink-0 px-4 sm:px-6 py-3 border-b border-stone-800 bg-[#110f0d] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <MapIcon className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <h4 className="font-fantasy text-sm sm:text-base font-medium text-stone-100 truncate">
                  {lightboxMap.title}
                </h4>
                <p className="text-[11px] font-mono text-stone-400 truncate">
                  {REALM_META[lightboxMap.realm].label} · {lightboxMap.scale}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-sans">
              {/* Zoom controls */}
              <div className="inline-flex items-center bg-[#0a0908] border border-stone-800 rounded-xs">
                <button
                  type="button"
                  disabled={zoomStep === 0}
                  onClick={() => setZoomStep((s) => (s > 0 ? ((s - 1) as 0 | 1 | 2) : 0))}
                  className="p-1.5 text-stone-300 hover:text-amber-200 disabled:opacity-35 cursor-pointer"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 font-mono tabular-nums text-[11px] text-stone-200 border-x border-stone-800">
                  {zoomLabel}
                </span>
                <button
                  type="button"
                  disabled={zoomStep === 2}
                  onClick={() => setZoomStep((s) => (s < 2 ? ((s + 1) as 0 | 1 | 2) : 2))}
                  className="p-1.5 text-stone-300 hover:text-amber-200 disabled:opacity-35 cursor-pointer"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                {zoomStep > 0 && (
                  <button
                    type="button"
                    onClick={() => setZoomStep(0)}
                    className="p-1.5 text-stone-400 hover:text-stone-100 border-l border-stone-800 cursor-pointer"
                    title="Reset zoom"
                    aria-label="Reset zoom"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Pin Mode Toggle */}
              <button
                type="button"
                onClick={() => {
                  setPinMode((v) => !v);
                  setPendingCoords(null);
                }}
                className={`px-3 py-1.5 rounded-xs border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  pinMode
                    ? 'bg-amber-400 text-stone-950 border-amber-300 font-semibold'
                    : 'bg-[#0a0908] border-stone-700 text-stone-200 hover:border-amber-500/60'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>{pinMode ? 'Click Map to Drop Pin' : 'Pin Mode'}</span>
              </button>

              <button
                type="button"
                onClick={() => openAttachModal(lightboxMap)}
                className="px-2.5 py-1.5 rounded-xs bg-[#0a0908] hover:bg-stone-900 border border-stone-700 text-stone-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden sm:inline">Replace</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLightboxMapId(null);
                  setPinMode(false);
                  setPendingCoords(null);
                  setZoomStep(0);
                }}
                className="p-1.5 rounded-xs border border-stone-800 hover:border-stone-600 text-stone-300 hover:text-stone-50 cursor-pointer"
                aria-label="Close map lightbox"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body: Scrollable Map Stage + Side Pin Ledger */}
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
            {/* Map Canvas */}
            <div className="flex-1 min-h-0 overflow-auto p-4 sm:p-6 bg-[#070605] flex items-start justify-center">
              <div
                ref={mapStageRef}
                className={`relative border border-stone-800 bg-black shadow-2xl transition-all duration-200 ${zoomWidthClass}`}
              >
                <img
                  src={lightboxMap.imageSrc}
                  alt={lightboxMap.title}
                  referrerPolicy="no-referrer"
                  className="block w-full h-auto select-none pointer-events-none"
                />

                {/* SVG Interactive Pin Overlay (zero inline styles) */}
                <svg
                  viewBox="0 0 160 100"
                  preserveAspectRatio="none"
                  onClick={handleStageClick}
                  className={`absolute inset-0 w-full h-full ${
                    pinMode ? 'cursor-crosshair' : 'cursor-default'
                  }`}
                  aria-label="Map pins overlay"
                >
                  {lightboxMap.pins.map((pin) => {
                    const cx = pin.x * 1.6;
                    const cy = pin.y;
                    const kindMeta = PIN_KIND_META[pin.kind || 'city'];
                    const isFocused = focusedPinId === pin.id;
                    const size = isFocused ? 2.5 : 1.85;
                    const points = `${cx},${cy - size} ${cx + size * 0.92},${cy} ${cx},${cy + size} ${cx - size * 0.92},${cy}`;

                    return (
                      <g
                        key={pin.id}
                        className="cursor-pointer"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setFocusedPinId(pin.id);
                        }}
                      >
                        <title>{pin.label}</title>
                        {isFocused && (
                          <polygon
                            points={`${cx},${cy - size * 1.65} ${cx + size * 1.5},${cy} ${cx},${cy + size * 1.65} ${cx - size * 1.5},${cy}`}
                            fill="none"
                            stroke="#fbbf24"
                            strokeWidth="0.45"
                            opacity="0.9"
                          />
                        )}
                        <polygon
                          points={points}
                          fill={kindMeta.fill}
                          stroke={kindMeta.stroke}
                          strokeWidth="0.45"
                        />
                        <circle cx={cx} cy={cy} r="0.45" fill={kindMeta.stroke} />
                      </g>
                    );
                  })}

                  {pendingCoords && (
                    <g pointerEvents="none">
                      <line
                        x1={pendingCoords.x * 1.6 - 3.2}
                        y1={pendingCoords.y}
                        x2={pendingCoords.x * 1.6 + 3.2}
                        y2={pendingCoords.y}
                        stroke="#fbbf24"
                        strokeWidth="0.4"
                      />
                      <line
                        x1={pendingCoords.x * 1.6}
                        y1={pendingCoords.y - 3.2}
                        x2={pendingCoords.x * 1.6}
                        y2={pendingCoords.y + 3.2}
                        stroke="#fbbf24"
                        strokeWidth="0.4"
                      />
                      <circle
                        cx={pendingCoords.x * 1.6}
                        cy={pendingCoords.y}
                        r="1.6"
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth="0.5"
                      />
                    </g>
                  )}
                </svg>
              </div>
            </div>

            {/* Side Pin Ledger */}
            <aside className="w-full lg:w-80 shrink-0 border-t lg:border-t-0 lg:border-l border-stone-800 bg-[#100e0c] flex flex-col max-h-[42vh] lg:max-h-none">
              <div className="px-4 py-3 border-b border-stone-800 flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-amber-300/90">
                  Map Pins ({lightboxMap.pins.length})
                </span>
                <span className="text-[10px] font-sans text-stone-500">
                  {pinMode ? 'Click canvas to drop' : 'Toggle Pin Mode to add'}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {/* Pending Pin Composer */}
                {pendingCoords && (
                  <form
                    onSubmit={handleSavePin}
                    className="p-3 border border-amber-500/60 bg-[#16120d] space-y-2.5 text-xs font-sans"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-amber-300">
                        New Pin · {pendingCoords.x}%, {pendingCoords.y}%
                      </span>
                      <button
                        type="button"
                        onClick={() => setPendingCoords(null)}
                        className="text-stone-400 hover:text-stone-100 cursor-pointer"
                        aria-label="Cancel new pin"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <input
                      type="text"
                      required
                      autoFocus
                      value={pinLabel}
                      onChange={(e) => setPinLabel(e.target.value)}
                      placeholder="Location or landmark name..."
                      className="w-full bg-[#0b0908] border border-stone-700 focus:border-amber-400 rounded-xs px-2.5 py-1.5 text-stone-100 placeholder-stone-500 focus:outline-none"
                    />

                    <div className="grid grid-cols-2 gap-1">
                      {(['city', 'landmark', 'temple', 'danger'] as PinKind[]).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setPinKind(k)}
                          className={`px-2 py-1 text-[10px] font-sans border rounded-xs cursor-pointer transition-colors ${
                            pinKind === k
                              ? PIN_KIND_META[k].badgeClass + ' font-semibold'
                              : 'bg-[#0b0908] border-stone-800 text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          {PIN_KIND_META[k].label}
                        </button>
                      ))}
                    </div>

                    <textarea
                      rows={2}
                      value={pinNote}
                      onChange={(e) => setPinNote(e.target.value)}
                      placeholder="Short note, encounter hook, or rumor..."
                      className="w-full bg-[#0b0908] border border-stone-700 focus:border-amber-400 rounded-xs px-2.5 py-1.5 font-serif text-stone-100 placeholder-stone-500 focus:outline-none"
                    />

                    {/* Searchable Archive Folio Linker */}
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase tracking-wider text-stone-400 flex items-center gap-1">
                        <Search className="w-2.5 h-2.5" />
                        <span>Link Archive Folio (Optional)</span>
                      </label>
                      {pinEntryId ? (
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#0b0908] border border-amber-700/60 text-amber-200 text-[11px]">
                          <span className="truncate">{selectedPinEntryTitle}</span>
                          <button
                            type="button"
                            onClick={() => setPinEntryId('')}
                            className="text-stone-400 hover:text-rose-300 cursor-pointer shrink-0"
                          >
                            Clear
                          </button>
                        </div>
                      ) : (
                        <>
                          <input
                            type="text"
                            value={pinEntrySearch}
                            onChange={(e) => setPinEntrySearch(e.target.value)}
                            placeholder="Search chronicle, deity, monster..."
                            className="w-full bg-[#0b0908] border border-stone-700 focus:border-amber-400 rounded-xs px-2.5 py-1.5 text-[11px] text-stone-100 placeholder-stone-500 focus:outline-none"
                          />
                          {searchableEntries.length > 0 && (
                            <div className="max-h-28 overflow-y-auto border border-stone-800 bg-[#0b0908] divide-y divide-stone-800/70">
                              {searchableEntries.map((entry) => (
                                <button
                                  key={entry.id}
                                  type="button"
                                  onClick={() => {
                                    setPinEntryId(entry.id);
                                    if (!pinLabel.trim()) setPinLabel(entry.title);
                                  }}
                                  className="w-full px-2.5 py-1.5 text-left text-[11px] text-stone-300 hover:bg-stone-900 hover:text-amber-200 flex items-center justify-between gap-2 cursor-pointer"
                                >
                                  <span className="truncate">{entry.title}</span>
                                  <span className="text-[9px] font-mono uppercase text-stone-500 shrink-0">
                                    {entry.category}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="w-full py-1.5 rounded-xs bg-amber-400 hover:bg-amber-300 text-stone-950 font-semibold cursor-pointer"
                    >
                      Drop Pin on Chart
                    </button>
                  </form>
                )}

                {/* Existing Pins List */}
                {lightboxMap.pins.length === 0 && !pendingCoords ? (
                  <div className="p-5 text-center border border-dashed border-stone-800 bg-[#0b0908] space-y-1.5">
                    <MapPin className="w-5 h-5 text-stone-600 mx-auto" />
                    <p className="text-xs font-serif italic text-stone-400">
                      No pins plotted on this chart yet.
                    </p>
                    <p className="text-[11px] font-sans text-stone-500">
                      Enable <strong className="text-stone-300">Pin Mode</strong> above and click any landmark to link it to an archive entry.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-stone-800/80 border border-stone-800/80 bg-[#0c0a09]">
                    {lightboxMap.pins.map((pin) => {
                      const kindMeta = PIN_KIND_META[pin.kind || 'city'];
                      const isFocused = focusedPinId === pin.id;
                      const linkedTitle = pin.entryId
                        ? archiveDb.entries.find((e) => e.id === pin.entryId)?.title
                        : undefined;
                      return (
                        <div
                          key={pin.id}
                          onClick={() => setFocusedPinId(pin.id)}
                          className={`p-3 space-y-1.5 cursor-pointer transition-colors ${
                            isFocused ? 'bg-amber-950/20' : 'hover:bg-stone-900/50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider border ${kindMeta.badgeClass}`}
                                >
                                  {kindMeta.label}
                                </span>
                                <span className="text-[10px] font-mono tabular-nums text-stone-500">
                                  {pin.x.toFixed(0)}, {pin.y.toFixed(0)}
                                </span>
                              </div>
                              <p className="font-serif font-bold text-sm text-stone-100 mt-1 leading-snug">
                                {pin.label}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                removeMapPin(lightboxMap.id, pin.id);
                                if (focusedPinId === pin.id) setFocusedPinId(null);
                              }}
                              className="p-1 text-stone-500 hover:text-rose-300 cursor-pointer shrink-0"
                              aria-label={`Remove pin ${pin.label}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {pin.note && (
                            <p className="text-xs font-serif text-stone-400 leading-relaxed">
                              {pin.note}
                            </p>
                          )}

                          {pin.entryId && (
                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                const targetId = pin.entryId!;
                                setLightboxMapId(null);
                                setPinMode(false);
                                setZoomStep(0);
                                onNavigate(targetId);
                              }}
                              className="text-[11px] font-sans text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 cursor-pointer pt-0.5"
                            >
                              <span className="truncate">Open: {linkedTitle || pin.entryId}</span>
                              <ArrowUpRight className="w-3 h-3 shrink-0" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </aside>
          </div>
        </div>
      )}
    </section>
  );
};
