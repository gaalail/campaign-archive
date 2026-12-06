import React, { useId } from 'react';
import { ArchiveEntry } from '../types/archive';
import { GlyphKey, renderDeityGlyphSvg } from './deityGlyphs';

export type CrestSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export type FrameVariant =
  | 'celestial'
  | 'infernal'
  | 'cataclysm'
  | 'sylvan'
  | 'nocturne'
  | 'sacred';

interface PaletteTokens {
  primary: string;
  secondary: string;
  glow: string;
  enamelCenter: string;
  enamelMid: string;
  enamelRim: string;
  bgTint: string;
  borderTint: string;
}

const PALETTES: Record<FrameVariant, PaletteTokens> = {
  celestial: {
    primary: '#ebd088',
    secondary: '#a8cbe0',
    glow: 'rgba(235, 208, 136, 0.28)',
    enamelCenter: '#2a2214',
    enamelMid: '#18140d',
    enamelRim: '#0c0a07',
    bgTint: 'bg-[#120f0b]',
    borderTint: 'border-amber-500/45'
  },
  infernal: {
    primary: '#dc828c',
    secondary: '#dda05a',
    glow: 'rgba(196, 68, 78, 0.28)',
    enamelCenter: '#2c1316',
    enamelMid: '#190d0f',
    enamelRim: '#0c0708',
    bgTint: 'bg-[#120c0d]',
    borderTint: 'border-rose-800/65'
  },
  cataclysm: {
    primary: '#dc6b7a',
    secondary: '#e5b9be',
    glow: 'rgba(192, 42, 64, 0.34)',
    enamelCenter: '#2f1016',
    enamelMid: '#18090c',
    enamelRim: '#090506',
    bgTint: 'bg-[#100a0b]',
    borderTint: 'border-rose-700/70'
  },
  sylvan: {
    primary: '#97c7b4',
    secondary: '#e0c37e',
    glow: 'rgba(112, 178, 152, 0.26)',
    enamelCenter: '#152720',
    enamelMid: '#0f1814',
    enamelRim: '#080c0a',
    bgTint: 'bg-[#0e110f]',
    borderTint: 'border-emerald-800/65'
  },
  nocturne: {
    primary: '#c3b7e0',
    secondary: '#d4adb8',
    glow: 'rgba(148, 128, 198, 0.28)',
    enamelCenter: '#1f182c',
    enamelMid: '#13101a',
    enamelRim: '#09080d',
    bgTint: 'bg-[#100e13]',
    borderTint: 'border-violet-800/60'
  },
  sacred: {
    primary: '#e2bc72',
    secondary: '#e5d2ad',
    glow: 'rgba(218, 170, 88, 0.26)',
    enamelCenter: '#261e13',
    enamelMid: '#16120c',
    enamelRim: '#0b0907',
    bgTint: 'bg-[#120f0c]',
    borderTint: 'border-amber-700/50'
  }
};

interface EnamelOverride {
  center: string;
  mid: string;
  rim: string;
  glow: string;
  borderTint?: string;
}

function resolveDeityEnamel(
  deity: Pick<ArchiveEntry, 'title' | 'domains' | 'pantheon' | 'worship_forbidden'>,
  fallback: PaletteTokens
): EnamelOverride {
  if (deity.worship_forbidden) {
    return {
      center: fallback.enamelCenter,
      mid: fallback.enamelMid,
      rim: fallback.enamelRim,
      glow: fallback.glow
    };
  }
  const title = deity.title.toLowerCase();
  const pantheon = (deity.pantheon || '').toLowerCase();
  const domains = (deity.domains || []).map(d => String(d).toLowerCase());

  if (
    title === 'poseidon' ||
    title === 'kanaloa' ||
    title === 'kamohoaliʻi' ||
    title === 'njord' ||
    title.includes('und') ||
    (pantheon.includes('kaheawahu') && !domains.includes('war') && !domains.includes('nature') && title !== 'pele' && title !== 'poliʻahu')
  ) {
    return {
      center: '#122932',
      mid: '#0d1a20',
      rim: '#070d10',
      glow: 'rgba(104, 186, 206, 0.28)',
      borderTint: 'border-cyan-800/65'
    };
  }
  if (title === 'skadi' || title === 'poliʻahu' || title === 'pythael') {
    return {
      center: '#182836',
      mid: '#101922',
      rim: '#080c11',
      glow: 'rgba(154, 202, 232, 0.28)',
      borderTint: 'border-sky-800/60'
    };
  }
  if (title === 'pele' || title === 'surtr' || title === 'hephaestus' || title === 'ptah' || title.includes('gni') || domains.includes('forge')) {
    return {
      center: '#301a0e',
      mid: '#1b110b',
      rim: '#0c0806',
      glow: 'rgba(222, 126, 68, 0.3)',
      borderTint: 'border-orange-800/65'
    };
  }
  if (domains.includes('tempest') && !domains.includes('light')) {
    return {
      center: '#16242b',
      mid: '#10171c',
      rim: '#080b0e',
      glow: 'rgba(126, 174, 198, 0.26)',
      borderTint: 'border-cyan-900/65'
    };
  }
  if ((domains.includes('arcana') || domains.includes('knowledge')) && !domains.includes('light') && !domains.includes('war')) {
    return {
      center: '#181f33',
      mid: '#101420',
      rim: '#080a10',
      glow: 'rgba(136, 162, 218, 0.25)',
      borderTint: 'border-indigo-800/55'
    };
  }
  if (pantheon.includes('shaivi') || pantheon.includes('daidōis')) {
    return {
      center: '#2b1814',
      mid: '#18100d',
      rim: '#0b0807',
      glow: 'rgba(218, 134, 92, 0.26)',
      borderTint: 'border-amber-700/55'
    };
  }
  return {
    center: fallback.enamelCenter,
    mid: fallback.enamelMid,
    rim: fallback.enamelRim,
    glow: fallback.glow
  };
}

export function resolveDeityFrame(
  deity: Pick<ArchiveEntry, 'worship_forbidden' | 'pantheon' | 'divine_rank' | 'domains' | 'campaign_id'>
): FrameVariant {
  if (deity.worship_forbidden) return 'cataclysm';
  const rank = (deity.divine_rank || '').toLowerCase();
  const pantheon = (deity.pantheon || '').toLowerCase();
  const domains = (deity.domains || []).map(d => String(d).toLowerCase());

  if (
    rank.includes('cataclysm') ||
    rank.includes('overbeing') ||
    rank.includes('end-herald') ||
    pantheon.includes('cataclysm') ||
    pantheon.includes('heralds of the end')
  ) {
    return 'cataclysm';
  }
  if (rank.includes('archdevil') || pantheon.includes('avehrneol')) {
    return 'infernal';
  }
  if (rank.includes('archangel') || pantheon.includes('daevayim')) {
    return 'celestial';
  }
  if (
    pantheon.includes('faewyld') ||
    pantheon.includes('primaeval') ||
    pantheon.includes('reawakened old gods') ||
    rank.includes('faeble') ||
    rank.includes('primaeval')
  ) {
    return 'sylvan';
  }
  if (
    pantheon.includes('kingdoms of night') ||
    pantheon.includes('barovia') ||
    (deity.campaign_id === 'curse-of-strahd' && !domains.includes('dawn') && !domains.includes('light'))
  ) {
    return 'nocturne';
  }
  if (domains.includes('light') && domains.includes('life')) {
    return 'celestial';
  }
  if (domains.includes('death') || domains.includes('grave') || domains.includes('shadow')) {
    return 'nocturne';
  }
  if (domains.includes('nature') && !domains.includes('war')) {
    return 'sylvan';
  }
  return 'sacred';
}

// 1-to-1 unique glyph mapping for every deity in the archive (zero repeats)
const EXACT_TITLE_GLYPHS: Record<string, GlyphKey> = {
  'acera blightstar': 'bleeding-eye-scythe',
  "a'aeshtar, the first mother": 'endless-knot',
  'the dark powers': 'sarcophagus',
  'mother night': 'moon-branches',
  'the morninglord': 'sun-rising-mist',
  "raz'a noct": 'moon-weeping',
  'z': 'eye-basalt',
  'aramisia': 'eye-dragon',
  "raz'a nur": 'sun-eclipsed',
  'syfendra': 'serpent-spire',
  "raz'a eur": 'gale-ring',
  "raz'a gni": 'furnace-diamond',
  "raz'a llus": 'basalt-vein',
  "raz'a und": 'ammonite-spiral',
  'king orvald': 'crown-needle',
  'father midnight': 'hourglass-moth',
  'maeru': 'antler-briar',
  'prince of fireflies': 'reed-fireflies',
  'serafina': 'pearwood-mirror',
  'solarys the first ember': 'iron-hearth-lantern',
  'kaelen of the ash-bough': 'ash-mistletoe-antlers',
  'gorrak the iron-tooth': 'bound-wolf-fang',
  'the whispering ley': 'ley-monolith',
  'chernabog': 'horned-mountain-moon',
  'azazel': 'ram-skull-iron',
  'mastema': 'shattered-pillar-cords',
  'reshef': 'quiver-arrows',
  'fenrir': 'gleipnir-fangs',
  'jörmungandr': 'midgard-ouroboros',
  'kronos': 'hourglass-sickle',
  'set': 'was-scepter-storm',
  'surtr': 'muspel-greatsword',
  'typhon': 'nine-storm-vortex',
  'camael': 'winged-sword-tower',
  'gabriel': 'trumpet-lily',
  'jophiel': 'rose-stars',
  'kokabiel': 'astrolabe',
  'metatron': 'cube-quill',
  'michael': 'flaming-sword-scales',
  'ridwan': 'golden-gate',
  'uriel': 'palm-flame',
  'zadkiel': 'olive-shield',
  'adrammelech': 'peacock-ash-wheel',
  'algaemoni': 'thorned-lock',
  'am-heh': 'hound-underworld-jaws',
  'asmodeus': 'pentagram-chains',
  'belial': 'goetic-crown-flame',
  'faustus': 'pact-scroll-scales',
  'mammon': 'coin-talon',
  'mephistopheles': 'quill-ice-flame',
  'pythael': 'ice-mirror',
  'whiro': 'lizard-moon',
  'aphrodite': 'shell-pearl',
  'apollo': 'laurel-lyre',
  'artemis': 'crescent-bow',
  'athena': 'owl-spear',
  'bia': 'gauntlet-pillar',
  'demeter': 'wheat-sheaf',
  'hephaestus': 'anvil-forge',
  'hera': 'peacock-diadem',
  'hermes': 'winged-caduceus',
  'janus': 'bifrons-keys',
  'mithras': 'mithras-tauroctony-wheel',
  'nike': 'winged-laurel',
  'poros': 'key-unfurled-scroll',
  'poseidon': 'sea-trident',
  'thalia': 'comedy-ivy-mask',
  'ares': 'bronze-helm-spear',
  'asclepius': 'rod-of-asclepius',
  'achlys': 'weeping-veil-lotus',
  'atë': 'lightning-apple',
  'cottus': 'stone-fist-mountain',
  'deimos': 'fanged-warmask',
  'eris': 'kallisti-apple',
  'hedone': 'chalice',
  'ioke': 'winged-spearhead',
  'kratos': 'chained-broadblade',
  'lyssa': 'wolf-lightning',
  'melinoë': 'torch-two-tone',
  'phobos': 'gorgon-lion-shield',
  'strife': 'colliding-crowns',
  'zelus': 'torch-winged-spur',
  'machaloth': 'crescent-serpent-key',
  'morrigan': 'three-ravens-spear',
  'surya': 'surya-lotus-rays',
  'tyr': 'tyr-hand-sword',
  'zagreus': 'pomegranate',
  'amun-ra': 'uraeus-solar-disc',
  'anubis': 'jackal-scales',
  'bastet': 'bastet-sistrum',
  'heka': 'heka-crossed-serpents',
  'horus': 'eye-horus',
  'isis': 'tyet-knot',
  'osiris': 'crook-flail',
  'ptah': 'djed-pillar',
  'sekhmet': 'lioness-solar-disc',
  'thoth': 'ibis-moon-palette',
  'freyja': 'brisingamen-falcon',
  'frigg': 'spindle-keys',
  'heimdall': 'war-horn',
  'hel': 'hel-split-visage',
  'loki': 'twin-flames',
  'njord': 'ship-prow',
  'odin': 'odin-valknut',
  'skadi': 'crossed-skis-arrow',
  'thor': 'warhammer',
  'huitzilopochtli': 'xiuhcoatl-hummingbird',
  'inti': 'inti-sun-face',
  'ixchel': 'mayan-loom-moon',
  'mictlantecuhtli': 'mictlan-tecpatl-skull',
  'pachamama': 'chakana-cross',
  'quetzalcoatl': 'wind-jewel-serpent',
  'tezcatlipoca': 'smoking-mirror',
  'tlaloc': 'tlaloc-goggles',
  'kamohoaliʻi': 'shark-fin',
  'kanaloa': 'kanaloa-squid',
  'kāne': 'kane-spring',
  'kū': 'ku-war-tiki',
  'lono': 'lono-makahiki',
  'māui': 'fishhook',
  'pele': 'volcano',
  'poliʻahu': 'snow-crest',
  'brahma': 'brahma-four-veda',
  'durga': 'durga-ten-arms',
  'ganesha': 'ganesha-tusk-ankusha',
  'indra': 'indra-vajra',
  'kali': 'kali-khanda-mundamala',
  'lakshmi': 'lakshmi-coin-lotus',
  'saraswati': 'swan-veena',
  'shiva': 'shiva-trishula-damaru',
  'vishnu': 'chakra-conch',
  'yama': 'noose-staff',
  'guan yu': 'green-dragon-guandao',
  'sun wukong': 'jingu-circlet'
};

export function resolveDeityGlyph(
  deity: Pick<ArchiveEntry, 'title' | 'symbol' | 'domains' | 'worship_forbidden'>
): GlyphKey {
  const titleKey = deity.title.toLowerCase().replace(/’/g, "'").trim();
  if (EXACT_TITLE_GLYPHS[titleKey]) {
    return EXACT_TITLE_GLYPHS[titleKey];
  }

  const s = (deity.symbol || '').toLowerCase();
  if (s.includes('scythe') && s.includes('eye')) return 'bleeding-eye-scythe';
  if (s.includes('sarcophagus')) return 'sarcophagus';
  if (s.includes('pentagram')) return 'pentagram-chains';
  if (s.includes('hourglass') && s.includes('moth')) return 'hourglass-moth';
  if (s.includes('hourglass')) return 'hourglass-sickle';
  if (s.includes('caduceus')) return 'winged-caduceus';
  if (s.includes('trishula')) return 'shiva-trishula-damaru';
  if (s.includes('trident')) return 'sea-trident';
  if (s.includes('anvil')) return 'anvil-forge';
  if (s.includes('lyre')) return 'laurel-lyre';
  if (s.includes('veena')) return 'swan-veena';
  if (s.includes('mjölnir') || s.includes('warhammer')) return 'warhammer';
  if (s.includes('lantern')) return 'iron-hearth-lantern';
  if (s.includes('antler')) return 'antler-briar';
  if (s.includes('mirror')) return 'pearwood-mirror';
  if (s.includes('chalice')) return 'chalice';
  if (s.includes('scales') && s.includes('sword')) return 'flaming-sword-scales';
  if (s.includes('scales')) return 'jackal-scales';
  if (s.includes('crescent moon') || s.includes('black moon')) return 'moon-branches';
  if (s.includes('rising sun')) return 'sun-rising-mist';
  if (s.includes('solar') || s.includes('sun')) return 'inti-sun-face';
  if (s.includes('skull')) return 'ram-skull-iron';
  if (s.includes('raven')) return 'odin-valknut';
  if (s.includes('owl')) return 'owl-spear';
  if (s.includes('wolf') || s.includes('fang')) return 'bound-wolf-fang';
  if (s.includes('dragon') && s.includes('eye')) return 'eye-dragon';
  if (s.includes('eye')) return 'eye-basalt';
  if (s.includes('key')) return 'bifrons-keys';
  if (s.includes('quill') || s.includes('scroll')) return 'key-unfurled-scroll';
  if (s.includes('lotus')) return 'lakshmi-coin-lotus';
  if (s.includes('crown')) return 'peacock-diadem';
  if (s.includes('bow')) return 'crescent-bow';
  if (s.includes('arrow') || s.includes('quiver')) return 'quiver-arrows';
  if (s.includes('spear') || s.includes('glaive')) return 'bronze-helm-spear';
  if (s.includes('torch')) return 'torch-two-tone';
  if (s.includes('serpent')) return 'midgard-ouroboros';
  if (s.includes('thunderbolt') || s.includes('vajra')) return 'indra-vajra';
  if (s.includes('volcano')) return 'volcano';
  if (s.includes('shell')) return 'shell-pearl';
  if (s.includes('shield')) return 'olive-shield';
  if (s.includes('mask')) return 'comedy-ivy-mask';
  if (s.includes('horn')) return 'war-horn';
  if (s.includes('wheat')) return 'wheat-sheaf';

  const domains = (deity.domains || []).map(d => String(d).toLowerCase());
  if (domains.includes('forge')) return 'anvil-forge';
  if (domains.includes('tempest')) return 'indra-vajra';
  if (domains.includes('light') || domains.includes('dawn')) return 'sun-rising-mist';
  if (domains.includes('twilight')) return 'moon-branches';
  if (domains.includes('death') || domains.includes('grave')) return 'sarcophagus';
  if (domains.includes('nature')) return 'antler-briar';
  if (domains.includes('knowledge') || domains.includes('arcana')) return 'astrolabe';
  if (domains.includes('trickery')) return 'comedy-ivy-mask';
  if (domains.includes('order')) return 'tyr-hand-sword';
  if (domains.includes('war')) return 'bronze-helm-spear';
  if (deity.worship_forbidden) return 'bleeding-eye-scythe';
  return 'surya-lotus-rays';
}

function renderMedallionFrame(frame: FrameVariant, primary: string, secondary: string): React.ReactNode {
  switch (frame) {
    case 'celestial':
      return (
        <g opacity="0.82">
          <circle cx="60" cy="60" r="51" fill="none" stroke={primary} strokeWidth="1.2" strokeOpacity="0.45" />
          <circle cx="60" cy="60" r="45" fill="none" stroke={secondary} strokeWidth="1" strokeDasharray="3 4" strokeOpacity="0.6" />
          <path
            d="M60 4v8M60 108v8M4 60h8M108 60h8M20 20l6 6M94 94l6 6M100 20l-6 6M26 94l-6 6"
            stroke={primary}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
      );

    case 'infernal':
      return (
        <g opacity="0.85">
          <polygon
            points="60,6 98,22 114,60 98,98 60,114 22,98 6,60 22,22"
            fill="none"
            stroke={primary}
            strokeWidth="1.4"
            strokeOpacity="0.55"
          />
          <circle cx="60" cy="60" r="45" fill="none" stroke={secondary} strokeWidth="1" strokeDasharray="6 3" strokeOpacity="0.45" />
          <path d="M56 10l4 6 4-6M56 110l4-6 4 6M10 56l6 4-6 4M110 56l-6 4 6 4" stroke={primary} strokeWidth="1.3" fill="none" />
        </g>
      );

    case 'cataclysm':
      return (
        <g opacity="0.9">
          <circle cx="60" cy="60" r="50" fill="none" stroke={primary} strokeWidth="1.5" strokeDasharray="10 4 3 4" strokeOpacity="0.65" />
          <circle cx="60" cy="60" r="44" fill="none" stroke={secondary} strokeWidth="1" strokeOpacity="0.4" />
          <path
            d="M14 24l12 8M94 88l12 8M106 24l-12 8M26 88l-12 8M60 4v9M60 107v9"
            stroke={primary}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
      );

    case 'sylvan':
      return (
        <g opacity="0.82">
          <circle cx="60" cy="60" r="49" fill="none" stroke={primary} strokeWidth="1.3" strokeOpacity="0.5" />
          <circle cx="60" cy="60" r="43" fill="none" stroke={secondary} strokeWidth="1" strokeDasharray="2 5" strokeOpacity="0.55" />
          <path
            d="M60 7c3 4 3 8 0 11-3-3-3-7 0-11zM60 102c3 4 3 8 0 11-3-3-3-7 0-11zM7 60c4-3 8-3 11 0-3 3-7 3-11 0zM102 60c4-3 8-3 11 0-3 3-7 3-11 0z"
            fill={primary}
            fillOpacity="0.45"
          />
        </g>
      );

    case 'nocturne':
      return (
        <g opacity="0.84">
          <circle cx="60" cy="60" r="50" fill="none" stroke={primary} strokeWidth="1.3" strokeOpacity="0.5" />
          <circle cx="60" cy="60" r="44" fill="none" stroke={secondary} strokeWidth="1" strokeDasharray="4 6" strokeOpacity="0.5" />
          <circle cx="60" cy="10" r="2" fill={primary} />
          <circle cx="60" cy="110" r="2" fill={primary} />
          <circle cx="10" cy="60" r="2" fill={secondary} />
          <circle cx="110" cy="60" r="2" fill={secondary} />
        </g>
      );

    case 'sacred':
    default:
      return (
        <g opacity="0.82">
          <circle cx="60" cy="60" r="50" fill="none" stroke={primary} strokeWidth="1.4" strokeOpacity="0.5" />
          <circle cx="60" cy="60" r="44" fill="none" stroke={secondary} strokeWidth="1" strokeDasharray="2 4" strokeOpacity="0.55" />
          <polygon points="60,7 63,11 60,15 57,11" fill={primary} fillOpacity="0.65" />
          <polygon points="60,105 63,109 60,113 57,109" fill={primary} fillOpacity="0.65" />
          <polygon points="7,60 11,57 15,60 11,63" fill={primary} fillOpacity="0.65" />
          <polygon points="105,60 109,57 113,60 109,63" fill={primary} fillOpacity="0.65" />
        </g>
      );
  }
}

interface DeitySymbolCrestProps {
  deity: Pick<
    ArchiveEntry,
    'title' | 'symbol' | 'pantheon' | 'divine_rank' | 'domains' | 'worship_forbidden' | 'campaign_id'
  >;
  size?: CrestSize;
  className?: string;
  decorative?: boolean;
}

const SIZE_CLASSES: Record<CrestSize, string> = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-14 h-14',
  lg: 'w-20 h-20 sm:w-24 sm:h-24',
  xl: 'w-24 h-24 sm:w-28 sm:h-28'
};

export const DeitySymbolCrest: React.FC<DeitySymbolCrestProps> = ({
  deity,
  size = 'lg',
  className = '',
  decorative = false
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const frame = resolveDeityFrame(deity);
  const glyph = resolveDeityGlyph(deity);
  const palette = PALETTES[frame];
  const enamel = resolveDeityEnamel(deity, palette);
  const borderClass = enamel.borderTint || palette.borderTint;

  return (
    <div
      className={`relative shrink-0 rounded-full border ${borderClass} ${palette.bgTint} shadow-[0_6px_22px_rgba(0,0,0,0.6),inset_0_1px_2px_rgba(255,244,214,0.14),inset_0_-4px_10px_rgba(0,0,0,0.82)] flex items-center justify-center overflow-hidden ${SIZE_CLASSES[size]} ${className}`}
      title={deity.symbol ? `Holy Symbol: ${deity.symbol}` : `${deity.title} Sacred Seal`}
    >
      <svg
        viewBox="0 0 120 120"
        className="w-full h-full block"
        role={decorative ? undefined : 'img'}
        aria-hidden={decorative ? true : undefined}
        aria-label={
          decorative
            ? undefined
            : deity.symbol
            ? `Holy symbol of ${deity.title}: ${deity.symbol}`
            : `Sacred crest of ${deity.title}`
        }
      >
        <defs>
          <radialGradient id={`crest-enamel-${uid}`} cx="44%" cy="34%" r="68%">
            <stop offset="0%" stopColor={enamel.center} />
            <stop offset="56%" stopColor={enamel.mid} />
            <stop offset="100%" stopColor={enamel.rim} />
          </radialGradient>
          <radialGradient id={`crest-glow-${uid}`} cx="50%" cy="46%" r="52%">
            <stop offset="0%" stopColor={enamel.glow} />
            <stop offset="72%" stopColor="rgba(12, 10, 9, 0)" />
          </radialGradient>
          <linearGradient id={`crest-sheen-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(255, 248, 228, 0.08)" />
            <stop offset="45%" stopColor="rgba(255, 248, 228, 0)" />
            <stop offset="100%" stopColor="rgba(0, 0, 0, 0.25)" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="60" fill={`url(#crest-enamel-${uid})`} />
        <circle cx="60" cy="60" r="56" fill={`url(#crest-glow-${uid})`} />
        <circle cx="60" cy="60" r="58" fill={`url(#crest-sheen-${uid})`} />
        <circle
          cx="60"
          cy="60"
          r="55.5"
          fill="none"
          stroke={palette.primary}
          strokeWidth="0.6"
          strokeOpacity="0.22"
        />
        {renderMedallionFrame(frame, palette.primary, palette.secondary)}
        {renderDeityGlyphSvg(glyph, palette.primary, palette.secondary)}
      </svg>
    </div>
  );
};
