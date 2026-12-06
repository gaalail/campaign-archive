import heroCodexLibrary from '../assets/images/hero_codex_library_1796543458666.jpg';
import realmBaroviaPlate from '../assets/images/realm_barovia_plate_1796543460165.jpg';
import realmRagolvekPlate from '../assets/images/realm_ragolvek_plate_1796543462798.jpg';
import realmVyrunPlate from '../assets/images/realm_vyrun_plate_1796543463336.jpg';
import pantheonCelestialDome from '../assets/images/pantheon_celestial_dome_1796545080787.jpg';
import deityBgCelestial from '../assets/images/deity_bg_celestial_1796546153824.jpg';
import deityBgInfernal from '../assets/images/deity_bg_infernal_1796546156378.jpg';
import deityBgAbyssal from '../assets/images/deity_bg_abyssal_1796546157391.jpg';
import deityBgNocturne from '../assets/images/deity_bg_nocturne_1796546159170.jpg';
import deityBgSylvan from '../assets/images/deity_bg_sylvan_1796546159845.jpg';
import deityBgTempest from '../assets/images/deity_bg_tempest_1796546161232.jpg';

export const ARCHIVAL_PLATES = {
  heroCodex: {
    src: heroCodexLibrary,
    alt: 'Candlelit vaulted stone scriptorium desk with an antique brass armillary sphere, leather-bound folios, iron lantern, crimson wax seal, and quill.',
    caption: 'Plate I — The Archivist’s Desk'
  },
  barovia: {
    src: realmBaroviaPlate,
    alt: 'Oil painting of a stark Gothic castle spire perched atop a black basalt cliff rising from a mist-shrouded pine valley under muted crimson-gray twilight clouds.',
    caption: 'Plate II — The Pillarstone of Ravenloft'
  },
  raGolvek: {
    src: realmRagolvekPlate,
    alt: 'Oil painting of an ancient carved basalt bridge and weathered bronze astrolabe arch soaring above a sea of twilight clouds and distant misty mountain peaks.',
    caption: 'Plate III — The Celestial Causeway'
  },
  vyrun: {
    src: realmVyrunPlate,
    alt: 'Oil painting of towering moss-draped ancient stone megaliths overlooking a vast misty conifer frontier valley and distant jagged ridge at amber dawn.',
    caption: 'Plate IV — The Old Frontier'
  },
  pantheonSanctuary: {
    src: pantheonCelestialDome,
    alt: 'Oil painting of a candlelit vaulted stone temple sanctuary with faded celestial frescoes and an inlaid antique-bronze armillary relief lit by votive tapers.',
    caption: 'Plate V — Vault of the Heavens'
  },
  deityCelestial: {
    src: deityBgCelestial,
    alt: 'Chiaroscuro oil painting of golden dawn rays streaming through a ruined marble temple oculus and towering smoky clouds.',
    caption: 'Plate VI — The Solar Oculus'
  },
  deityInfernal: {
    src: deityBgInfernal,
    alt: 'Chiaroscuro oil painting of a subterranean basalt vault lit by banked furnace embers, molten bronze fissures, and rising ash smoke.',
    caption: 'Plate VII — The Obsidian Forge'
  },
  deityAbyssal: {
    src: deityBgAbyssal,
    alt: 'Chiaroscuro oil painting of a fractured black solar eclipse suspended in ash-gray and oxblood storm clouds above shattered basalt monoliths.',
    caption: 'Plate VIII — The Riven Eclipse'
  },
  deityNocturne: {
    src: deityBgNocturne,
    alt: 'Chiaroscuro oil painting of a pale silver crescent moon shining through midnight clouds above gnarled leafless oaks and mist-draped standing stones.',
    caption: 'Plate IX — The Lunar Standing Stones'
  },
  deitySylvan: {
    src: deityBgSylvan,
    alt: 'Chiaroscuro oil painting of mossy arching oak boughs, silver briars, ferns, and warm amber firefly motes glowing softly over a primordial forest pool.',
    caption: 'Plate X — The Elder Grove'
  },
  deityTempest: {
    src: deityBgTempest,
    alt: 'Chiaroscuro maritime oil painting of slate-teal ocean swells surging beneath brooding thunderheads split by pale silver-cyan lightning.',
    caption: 'Plate XI — The Storm-Torn Deep'
  }
} as const;

export type ArchivalPlateKey = keyof typeof ARCHIVAL_PLATES;
