import { useEffect, useState, useCallback } from 'react';
import type { ArchivalPlateKey } from './archivalPlates';

const PORTRAIT_STORAGE_KEY = 'codex_character_portraits_v1';
const ATLAS_STORAGE_KEY = 'codex_realm_atlas_v1';
const MEDIA_EVENT = 'codex-media-updated';

export type CampaignRealmKey = 'curse-of-strahd' | 'ra-golvek' | 'vyrun';

export interface RealmMapPin {
  id: string;
  x: number; // 0..100 (% of map width)
  y: number; // 0..100 (% of map height)
  label: string;
  note?: string;
  entryId?: string;
  kind?: 'city' | 'landmark' | 'danger' | 'temple';
}

export interface RealmMapSlot {
  id: string;
  realm: CampaignRealmKey;
  title: string;
  scale: string;
  regionLabel: string;
  description: string;
  linkedEntryId?: string;
  placeholderPlate: ArchivalPlateKey;
  isDefault?: boolean;
  imageSrc?: string;
  imageCaption?: string;
  updatedAt?: string;
  pins: RealmMapPin[];
}

interface StoredAtlasOverrides {
  slots: Record<
    string,
    {
      imageSrc?: string;
      imageCaption?: string;
      updatedAt?: string;
      pins?: RealmMapPin[];
    }
  >;
  customMaps: RealmMapSlot[];
}

export const DEFAULT_REALM_MAP_SLOTS: ReadonlyArray<Omit<RealmMapSlot, 'pins'>> = [
  // CURSE OF STRAHD
  {
    id: 'cos-barovia-valley',
    realm: 'curse-of-strahd',
    title: 'Valley of Barovia',
    scale: 'Regional · 1 hex = ¼ mile',
    regionLabel: 'Domain of Dread',
    description:
      'Overland map spanning the Old Svalich Road from the eastern Gates of Barovia through Vallaki and Krezk to the Amber Temple.',
    linkedEntryId: 'campaigns/curse-of-strahd/index',
    placeholderPlate: 'barovia',
    isDefault: true,
  },
  {
    id: 'cos-vallaki',
    realm: 'curse-of-strahd',
    title: 'Town of Vallaki',
    scale: 'Settlement Plan',
    regionLabel: 'Lake Zarovich Shore',
    description:
      'Walled burgomaster seat, Blue Water Inn, St. Andral’s Church, Wachterhaus, and the festival square.',
    linkedEntryId: 'campaigns/curse-of-strahd/index',
    placeholderPlate: 'backgroundHearth',
    isDefault: true,
  },
  {
    id: 'cos-ravenloft',
    realm: 'curse-of-strahd',
    title: 'Castle Ravenloft',
    scale: 'Stronghold Blueprint',
    regionLabel: 'Pillarstone Crag',
    description:
      'Isometric or stacked floorplans of Strahd’s spires, chapels, dungeons, and catacombs above the valley floor.',
    linkedEntryId: 'monsters/Strahd von Zarovich',
    placeholderPlate: 'deityNocturne',
    isDefault: true,
  },

  // RA GOL'VEK
  {
    id: 'rg-world-1199',
    realm: 'ra-golvek',
    title: 'Known World — Year 1199 AMH',
    scale: 'World Atlas · Four Continents',
    regionLabel: 'Planetary Chart',
    description:
      'Full hemisphere chart linking Exoria, Omathu, Ayineawa, Ulta, sea lanes, and primary Nexus Gate corridors.',
    linkedEntryId: 'campaigns/ra-golvek/Lands & Kingdoms',
    placeholderPlate: 'raGolvek',
    isDefault: true,
  },
  {
    id: 'rg-omathu',
    realm: 'ra-golvek',
    title: 'Omathu & Cursed Borderlands',
    scale: 'Continental Chart',
    regionLabel: 'Central Heartland',
    description:
      'Great mortal cities, the fallen fragment of Heaven beneath the Church of the Archangels, and scarred frontier marches.',
    linkedEntryId: 'campaigns/ra-golvek/The Church of the Archangels',
    placeholderPlate: 'deityCelestial',
    isDefault: true,
  },
  {
    id: 'rg-exoria',
    realm: 'ra-golvek',
    title: 'Exoria — The Lost Continent',
    scale: 'Continental Chart',
    regionLabel: 'Eternal Warfront',
    description:
      'Shattered battlefields of the Godly Wars, exiled titan-holds, and contested divine domains.',
    linkedEntryId: 'campaigns/ra-golvek/Cosmology & History',
    placeholderPlate: 'deityInfernal',
    isDefault: true,
  },
  {
    id: 'rg-ayineawa',
    realm: 'ra-golvek',
    title: 'Ayineawa — Land of Living Magic',
    scale: 'Continental Chart',
    regionLabel: 'Rites & Verdant Reach',
    description:
      'Blood and land shrines, leyline sanctuaries, and esoteric spirit traditions beyond the Entente.',
    linkedEntryId: 'campaigns/ra-golvek/Factions & Faiths',
    placeholderPlate: 'deitySylvan',
    isDefault: true,
  },
  {
    id: 'rg-ulta',
    realm: 'ra-golvek',
    title: 'Ulta — Forge of Stone & Steel',
    scale: 'Continental Chart',
    regionLabel: 'Highland Bastions',
    description:
      'Mountain citadels, deep delvings, trade roads, and volcanic foundries of the northern peaks.',
    linkedEntryId: 'campaigns/ra-golvek/Lands & Kingdoms',
    placeholderPlate: 'classArmory',
    isDefault: true,
  },

  // VYRUN
  {
    id: 'vy-frontier',
    realm: 'vyrun',
    title: 'The Vyrun Frontier',
    scale: 'Hex-Crawl Region',
    regionLabel: 'Untamed Wilds',
    description:
      'Wilderness atlas tracking explored hexes, ancient ruins, ley-scars of the Reawakened Old Gods, and monster lairs.',
    linkedEntryId: 'campaigns/vyrun/index',
    placeholderPlate: 'vyrun',
    isDefault: true,
  },
  {
    id: 'vy-outpost',
    realm: 'vyrun',
    title: 'Frontier Haven / Settlement',
    scale: 'Local District Map',
    regionLabel: 'Expedition Base',
    description:
      'Player basecamp, guild hall, supply depots, watchtowers, and starting rumors board.',
    linkedEntryId: 'campaigns/vyrun/rules/index',
    placeholderPlate: 'lineageCavern',
    isDefault: true,
  },
];

/**
 * Strictly validates image URLs or raster data URIs to prevent script/SVG injection.
 */
export function isSafeImageSource(src?: string | null): boolean {
  if (!src || typeof src !== 'string') return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Downscales and compresses an uploaded raster image file into a compact JPEG/WebP Data URL
 * suitable for browser localStorage without hitting quota immediately.
 */
export function compressImageFile(
  file: File,
  options: { maxWidth: number; maxHeight: number; quality?: number }
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      reject(new Error('Please choose a PNG, JPG, or WebP image file.'));
      return;
    }
    if (file.size > 18 * 1024 * 1024) {
      reject(new Error('Image is larger than 18 MB. Try a slightly smaller export.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode this image file.'));
      img.onload = () => {
        const { maxWidth, maxHeight, quality = 0.82 } = options;
        let { width, height } = img;
        const ratio = Math.min(1, maxWidth / width, maxHeight / height);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas image processing is unavailable in this browser.'));
          return;
        }
        ctx.fillStyle = '#12100e';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const out = canvas.toDataURL('image/jpeg', quality);
        resolve(out);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

// ==================== CHARACTER PORTRAITS ====================

function readPortraitMap(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PORTRAIT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && isSafeImageSource(v)) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

function writePortraitMap(map: Record<string, string>): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(PORTRAIT_STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(MEDIA_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function getCharacterPortraitKey(characterId?: string, characterName?: string): string {
  if (characterId && characterId.trim()) return `id:${characterId.trim()}`;
  const cleanName = (characterName || '').trim().toLowerCase();
  return cleanName ? `name:${cleanName}` : 'draft:active';
}

export function useCharacterPortrait(characterId?: string, characterName?: string) {
  const key = getCharacterPortraitKey(characterId, characterName);
  const [portraitSrc, setPortraitSrc] = useState<string | null>(() => {
    const map = readPortraitMap();
    return map[key] || map['draft:active'] || null;
  });

  useEffect(() => {
    const sync = () => {
      const map = readPortraitMap();
      setPortraitSrc(map[key] || (characterId ? null : map['draft:active']) || null);
    };
    sync();
    window.addEventListener(MEDIA_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(MEDIA_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [key, characterId]);

  const savePortrait = useCallback(
    (src: string): { ok: boolean; error?: string } => {
      if (!isSafeImageSource(src)) {
        return { ok: false, error: 'Enter a valid https:// image link or upload a PNG/JPG/WebP.' };
      }
      const map = readPortraitMap();
      map[key] = src.trim();
      const ok = writePortraitMap(map);
      if (!ok) {
        return {
          ok: false,
          error: 'Browser storage is full. Try removing an older portrait/map or pasting an https:// image link.',
        };
      }
      setPortraitSrc(src.trim());
      return { ok: true };
    },
    [key]
  );

  const removePortrait = useCallback(() => {
    const map = readPortraitMap();
    delete map[key];
    if (!characterId) delete map['draft:active'];
    writePortraitMap(map);
    setPortraitSrc(null);
  }, [key, characterId]);

  return { portraitSrc, savePortrait, removePortrait };
}

// ==================== CAMPAIGN REALM ATLAS ====================

function readAtlasOverrides(): StoredAtlasOverrides {
  if (typeof window === 'undefined') return { slots: {}, customMaps: [] };
  try {
    const raw = window.localStorage.getItem(ATLAS_STORAGE_KEY);
    if (!raw) return { slots: {}, customMaps: [] };
    const parsed = JSON.parse(raw);
    const slots = parsed?.slots && typeof parsed.slots === 'object' ? parsed.slots : {};
    const customMaps = Array.isArray(parsed?.customMaps) ? parsed.customMaps : [];
    return { slots, customMaps };
  } catch {
    return { slots: {}, customMaps: [] };
  }
}

function writeAtlasOverrides(data: StoredAtlasOverrides): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(ATLAS_STORAGE_KEY, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent(MEDIA_EVENT));
    return true;
  } catch {
    return false;
  }
}

function buildMergedAtlas(): RealmMapSlot[] {
  const stored = readAtlasOverrides();
  const defaults: RealmMapSlot[] = DEFAULT_REALM_MAP_SLOTS.map(slot => {
    const ov = stored.slots[slot.id];
    const safeImg = ov?.imageSrc && isSafeImageSource(ov.imageSrc) ? ov.imageSrc : undefined;
    return {
      ...slot,
      imageSrc: safeImg,
      imageCaption: ov?.imageCaption,
      updatedAt: ov?.updatedAt,
      pins: Array.isArray(ov?.pins) ? ov.pins : [],
    };
  });

  const customs: RealmMapSlot[] = stored.customMaps
    .filter(m => m && typeof m.id === 'string' && typeof m.title === 'string')
    .map(m => ({
      ...m,
      imageSrc: m.imageSrc && isSafeImageSource(m.imageSrc) ? m.imageSrc : undefined,
      pins: Array.isArray(m.pins) ? m.pins : [],
      isDefault: false,
    }));

  return [...defaults, ...customs];
}

export function useRealmAtlas() {
  const [maps, setMaps] = useState<RealmMapSlot[]>(() => buildMergedAtlas());

  useEffect(() => {
    const sync = () => setMaps(buildMergedAtlas());
    window.addEventListener(MEDIA_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(MEDIA_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const setMapImage = useCallback(
    (mapId: string, imageSrc: string, caption?: string): { ok: boolean; error?: string } => {
      if (!isSafeImageSource(imageSrc)) {
        return { ok: false, error: 'Please upload a PNG/JPG/WebP or enter a valid https:// image URL.' };
      }
      const stored = readAtlasOverrides();
      const customIdx = stored.customMaps.findIndex(m => m.id === mapId);
      const now = new Date().toISOString();
      if (customIdx >= 0) {
        stored.customMaps[customIdx] = {
          ...stored.customMaps[customIdx],
          imageSrc: imageSrc.trim(),
          imageCaption: caption?.trim() || stored.customMaps[customIdx].imageCaption,
          updatedAt: now,
        };
      } else {
        stored.slots[mapId] = {
          ...(stored.slots[mapId] || {}),
          imageSrc: imageSrc.trim(),
          imageCaption: caption?.trim() || stored.slots[mapId]?.imageCaption,
          updatedAt: now,
        };
      }
      if (!writeAtlasOverrides(stored)) {
        return {
          ok: false,
          error: 'Browser storage quota exceeded. Use an https:// image link or remove a large local map first.',
        };
      }
      setMaps(buildMergedAtlas());
      return { ok: true };
    },
    []
  );

  const clearMapImage = useCallback((mapId: string) => {
    const stored = readAtlasOverrides();
    const customIdx = stored.customMaps.findIndex(m => m.id === mapId);
    if (customIdx >= 0) {
      stored.customMaps[customIdx] = {
        ...stored.customMaps[customIdx],
        imageSrc: undefined,
        updatedAt: new Date().toISOString(),
      };
    } else if (stored.slots[mapId]) {
      delete stored.slots[mapId].imageSrc;
      delete stored.slots[mapId].updatedAt;
    }
    writeAtlasOverrides(stored);
    setMaps(buildMergedAtlas());
  }, []);

  const addCustomMap = useCallback(
    (payload: {
      realm: CampaignRealmKey;
      title: string;
      scale: string;
      regionLabel: string;
      description: string;
      imageSrc?: string;
    }): { ok: boolean; id?: string; error?: string } => {
      if (payload.imageSrc && !isSafeImageSource(payload.imageSrc)) {
        return { ok: false, error: 'Image URL must be a valid https:// link or raster upload.' };
      }
      const id = `custom-map-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const plateByRealm: Record<CampaignRealmKey, ArchivalPlateKey> = {
        'curse-of-strahd': 'barovia',
        'ra-golvek': 'raGolvek',
        vyrun: 'vyrun',
      };
      const stored = readAtlasOverrides();
      stored.customMaps.push({
        id,
        realm: payload.realm,
        title: payload.title.trim(),
        scale: payload.scale.trim() || 'Regional Chart',
        regionLabel: payload.regionLabel.trim() || 'Campaign Plate',
        description: payload.description.trim() || 'Custom campaign map plate.',
        placeholderPlate: plateByRealm[payload.realm],
        imageSrc: payload.imageSrc?.trim() || undefined,
        updatedAt: payload.imageSrc ? new Date().toISOString() : undefined,
        isDefault: false,
        pins: [],
      });
      if (!writeAtlasOverrides(stored)) {
        return {
          ok: false,
          error: 'Browser storage quota exceeded. Try using an https:// image link for large maps.',
        };
      }
      setMaps(buildMergedAtlas());
      return { ok: true, id };
    },
    []
  );

  const deleteCustomMap = useCallback((mapId: string) => {
    const stored = readAtlasOverrides();
    stored.customMaps = stored.customMaps.filter(m => m.id !== mapId);
    writeAtlasOverrides(stored);
    setMaps(buildMergedAtlas());
  }, []);

  const addMapPin = useCallback((mapId: string, pin: Omit<RealmMapPin, 'id'>) => {
    const stored = readAtlasOverrides();
    const newPin: RealmMapPin = {
      ...pin,
      id: `pin-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      x: Math.min(98, Math.max(2, Number(pin.x.toFixed(2)))),
      y: Math.min(98, Math.max(2, Number(pin.y.toFixed(2)))),
    };
    const customIdx = stored.customMaps.findIndex(m => m.id === mapId);
    if (customIdx >= 0) {
      stored.customMaps[customIdx].pins = [...(stored.customMaps[customIdx].pins || []), newPin];
    } else {
      stored.slots[mapId] = {
        ...(stored.slots[mapId] || {}),
        pins: [...(stored.slots[mapId]?.pins || []), newPin],
      };
    }
    writeAtlasOverrides(stored);
    setMaps(buildMergedAtlas());
  }, []);

  const removeMapPin = useCallback((mapId: string, pinId: string) => {
    const stored = readAtlasOverrides();
    const customIdx = stored.customMaps.findIndex(m => m.id === mapId);
    if (customIdx >= 0) {
      stored.customMaps[customIdx].pins = (stored.customMaps[customIdx].pins || []).filter(
        p => p.id !== pinId
      );
    } else if (stored.slots[mapId]) {
      stored.slots[mapId].pins = (stored.slots[mapId].pins || []).filter(p => p.id !== pinId);
    }
    writeAtlasOverrides(stored);
    setMaps(buildMergedAtlas());
  }, []);

  return {
    maps,
    setMapImage,
    clearMapImage,
    addCustomMap,
    deleteCustomMap,
    addMapPin,
    removeMapPin,
  };
}
