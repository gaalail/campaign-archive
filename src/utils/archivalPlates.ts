import heroCodexLibrary from '../assets/images/hero_codex_library_1796543458666.jpg';
import realmBaroviaPlate from '../assets/images/realm_barovia_plate_1796543460165.jpg';
import realmRagolvekPlate from '../assets/images/realm_ragolvek_plate_1796543462798.jpg';
import realmVyrunPlate from '../assets/images/realm_vyrun_plate_1796543463336.jpg';
import pantheonCelestialDome from '../assets/images/pantheon_celestial_dome_1796545080787.jpg';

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
  }
} as const;
