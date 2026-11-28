import React from 'react';

export type GlyphKey =
  | 'bleeding-eye-scythe'
  | 'endless-knot'
  | 'sarcophagus'
  | 'moon-branches'
  | 'sun-rising-mist'
  | 'moon-weeping'
  | 'eye-basalt'
  | 'eye-dragon'
  | 'sun-eclipsed'
  | 'serpent-spire'
  | 'gale-ring'
  | 'furnace-diamond'
  | 'basalt-vein'
  | 'ammonite-spiral'
  | 'crown-needle'
  | 'hourglass-moth'
  | 'antler-briar'
  | 'reed-fireflies'
  | 'pearwood-mirror'
  | 'iron-hearth-lantern'
  | 'ash-mistletoe-antlers'
  | 'bound-wolf-fang'
  | 'ley-monolith'
  | 'horned-mountain-moon'
  | 'ram-skull-iron'
  | 'shattered-pillar-cords'
  | 'quiver-arrows'
  | 'gleipnir-fangs'
  | 'midgard-ouroboros'
  | 'hourglass-sickle'
  | 'was-scepter-storm'
  | 'muspel-greatsword'
  | 'nine-storm-vortex'
  | 'winged-sword-tower'
  | 'trumpet-lily'
  | 'rose-stars'
  | 'astrolabe'
  | 'cube-quill'
  | 'flaming-sword-scales'
  | 'golden-gate'
  | 'palm-flame'
  | 'olive-shield'
  | 'peacock-ash-wheel'
  | 'thorned-lock'
  | 'hound-underworld-jaws'
  | 'pentagram-chains'
  | 'goetic-crown-flame'
  | 'pact-scroll-scales'
  | 'coin-talon'
  | 'quill-ice-flame'
  | 'ice-mirror'
  | 'lizard-moon'
  | 'shell-pearl'
  | 'laurel-lyre'
  | 'crescent-bow'
  | 'owl-spear'
  | 'gauntlet-pillar'
  | 'wheat-sheaf'
  | 'anvil-forge'
  | 'peacock-diadem'
  | 'winged-caduceus'
  | 'bifrons-keys'
  | 'mithras-tauroctony-wheel'
  | 'winged-laurel'
  | 'key-unfurled-scroll'
  | 'sea-trident'
  | 'comedy-ivy-mask'
  | 'bronze-helm-spear'
  | 'rod-of-asclepius'
  | 'weeping-veil-lotus'
  | 'lightning-apple'
  | 'stone-fist-mountain'
  | 'fanged-warmask'
  | 'kallisti-apple'
  | 'chalice'
  | 'winged-spearhead'
  | 'chained-broadblade'
  | 'wolf-lightning'
  | 'torch-two-tone'
  | 'gorgon-lion-shield'
  | 'colliding-crowns'
  | 'torch-winged-spur'
  | 'crescent-serpent-key'
  | 'three-ravens-spear'
  | 'surya-lotus-rays'
  | 'tyr-hand-sword'
  | 'pomegranate'
  | 'uraeus-solar-disc'
  | 'jackal-scales'
  | 'bastet-sistrum'
  | 'heka-crossed-serpents'
  | 'eye-horus'
  | 'tyet-knot'
  | 'crook-flail'
  | 'djed-pillar'
  | 'lioness-solar-disc'
  | 'ibis-moon-palette'
  | 'brisingamen-falcon'
  | 'spindle-keys'
  | 'war-horn'
  | 'hel-split-visage'
  | 'twin-flames'
  | 'ship-prow'
  | 'odin-valknut'
  | 'crossed-skis-arrow'
  | 'warhammer'
  | 'xiuhcoatl-hummingbird'
  | 'inti-sun-face'
  | 'mayan-loom-moon'
  | 'mictlan-tecpatl-skull'
  | 'chakana-cross'
  | 'wind-jewel-serpent'
  | 'smoking-mirror'
  | 'tlaloc-goggles'
  | 'shark-fin'
  | 'kanaloa-squid'
  | 'kane-spring'
  | 'ku-war-tiki'
  | 'lono-makahiki'
  | 'fishhook'
  | 'volcano'
  | 'snow-crest'
  | 'brahma-four-veda'
  | 'durga-ten-arms'
  | 'ganesha-tusk-ankusha'
  | 'indra-vajra'
  | 'kali-khanda-mundamala'
  | 'lakshmi-coin-lotus'
  | 'swan-veena'
  | 'shiva-trishula-damaru'
  | 'chakra-conch'
  | 'noose-staff'
  | 'green-dragon-guandao'
  | 'jingu-circlet';

type GlyphDrawer = (p: string, s: string) => React.ReactNode;

const GLYPH_DRAWERS: Record<GlyphKey, GlyphDrawer> = {
  // === Ra Gol'vek, Barovia, Vyrun & Cataclysms ===
  'bleeding-eye-scythe': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M84 26C62 18 32 30 24 58c-5 17 1 32 10 40" stroke={s} strokeWidth="3" fill="none" />
      <path d="M84 26c-8 7-17 10-27 9 9-6 18-11 27-9z" fill={s} fillOpacity="0.35" stroke={s} strokeWidth="1.5" />
      <path d="M82 28L38 94" stroke={p} strokeWidth="2.4" />
      <path d="M36 58c10-12 38-12 48 0-10 12-38 12-48 0z" fill={p} fillOpacity="0.18" stroke={p} strokeWidth="2.2" />
      <circle cx="60" cy="58" r="7.5" fill={p} fillOpacity="0.32" stroke={p} strokeWidth="2" />
      <circle cx="60" cy="58" r="2.8" fill={p} />
      <path d="M55 69c-2 6-3 11 0 15 3-4 2-9 0-15z" fill={p} fillOpacity="0.7" />
      <path d="M66 68c-1.5 4.5-2 8 0 11 2-3 1.5-6.5 0-11z" fill={p} fillOpacity="0.55" />
    </g>
  ),
  'endless-knot': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <rect x="40" y="40" width="40" height="40" rx="8" transform="rotate(45 60 60)" fill={p} fillOpacity="0.12" stroke={p} strokeWidth="2.2" />
      <circle cx="60" cy="60" r="21" fill="none" stroke={s} strokeWidth="2.2" />
      <circle cx="60" cy="34" r="3" fill={p} />
      <circle cx="60" cy="86" r="3" fill={p} />
      <circle cx="34" cy="60" r="3" fill={p} />
      <circle cx="86" cy="60" r="3" fill={p} />
      <circle cx="60" cy="60" r="5" fill={s} fillOpacity="0.4" stroke={p} strokeWidth="1.8" />
    </g>
  ),
  sarcophagus: (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="48,26 72,26 80,44 74,92 46,92 40,44" fill={p} fillOpacity="0.14" stroke={p} strokeWidth="2.4" />
      <path d="M60 28l-6 18 10 12-8 16 6 18" stroke={s} strokeWidth="2" fill="none" />
      <path d="M28 84c10-6 18 4 32-2s22 4 32-2" stroke={s} strokeWidth="1.8" fill="none" opacity="0.8" />
    </g>
  ),
  'moon-branches': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M68 28a27 27 0 1 0 0 58 21 21 0 1 1 0-58z" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.4" />
      <path d="M32 88c8-14 14-24 16-36M38 90c9-10 16-18 22-26M78 86c-6-10-10-18-10-28" stroke={s} strokeWidth="1.8" fill="none" />
      <circle cx="76" cy="50" r="2.2" fill={s} />
    </g>
  ),
  'sun-rising-mist': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M34 68a26 26 0 0 1 52 0" fill={p} fillOpacity="0.24" stroke={p} strokeWidth="2.4" />
      <path d="M60 28v10M37 37l7 7M83 37l-7 7M26 58h9M85 58h9" stroke={p} strokeWidth="2.2" />
      <path d="M24 72h72M30 80c12-4 24 4 36 0s18-2 24 1M36 88c14-3 32 3 48-1" stroke={s} strokeWidth="2" fill="none" />
    </g>
  ),
  'moon-weeping': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M70 30a26 26 0 1 0 0 54 20 20 0 1 1 0-54z" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.4" />
      <path d="M58 67c-2.5 7-3.5 13 0 18 3.5-5 2.5-11 0-18z" fill={s} stroke={s} strokeWidth="1.4" />
      <circle cx="76" cy="48" r="1.8" fill={s} />
      <circle cx="84" cy="60" r="1.4" fill={s} />
    </g>
  ),
  'eye-basalt': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="60,22 86,44 82,88 38,88 34,44" fill={s} fillOpacity="0.12" stroke={s} strokeWidth="2" />
      <path d="M38 58c9-11 35-11 44 0-9 11-35 11-44 0z" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.3" />
      <circle cx="60" cy="58" r="7" fill="none" stroke={p} strokeWidth="2" />
      <circle cx="60" cy="58" r="2.8" fill={p} />
    </g>
  ),
  'eye-dragon': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="60" r="28" fill="none" stroke={s} strokeWidth="1.8" strokeDasharray="5 3" />
      <path d="M30 60c12-16 48-16 60 0-12 16-48 16-60 0z" fill={p} fillOpacity="0.18" stroke={p} strokeWidth="2.4" />
      <path d="M60 44c3.5 9 3.5 23 0 32-3.5-9-3.5-23 0-32z" fill={p} />
    </g>
  ),
  'sun-eclipsed': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="58" r="21" fill={p} fillOpacity="0.16" stroke={p} strokeWidth="2.4" />
      <path d="M60 37a21 21 0 0 0 0 42z" fill={s} fillOpacity="0.25" />
      <path d="M26 70c12-16 26-22 34-12 8-10 22-4 34 12-14-4-24-2-34 6-10-8-20-10-34-6z" fill={s} fillOpacity="0.35" stroke={s} strokeWidth="2" />
    </g>
  ),
  'serpent-spire': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="60,22 68,90 52,90" fill={s} fillOpacity="0.18" stroke={s} strokeWidth="2.2" />
      <path d="M46 44c24 5 26 15 0 20s-4 14 22 18" stroke={p} strokeWidth="2.4" fill="none" />
      <circle cx="48" cy="43" r="3" fill={p} />
    </g>
  ),
  'gale-ring': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="60" r="22" fill="none" stroke={p} strokeWidth="2.6" />
      <path d="M30 48h46c6 0 8-8 2-10M28 60h56M36 72h42c6 0 8 8 2 10" stroke={s} strokeWidth="2.2" fill="none" />
    </g>
  ),
  'furnace-diamond': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M34 86V56a26 26 0 0 1 52 0v30H34z" fill="none" stroke={p} strokeWidth="2.4" />
      <polygon points="60,40 73,60 60,80 47,60" fill={s} fillOpacity="0.35" stroke={s} strokeWidth="2.2" />
      <path d="M28 86h64" stroke={p} strokeWidth="2.4" />
    </g>
  ),
  'basalt-vein': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="48,26 72,26 78,60 72,92 48,92 42,60" fill={p} fillOpacity="0.16" stroke={p} strokeWidth="2.4" />
      <path d="M56 26l-6 20 12 14-8 18 6 14" stroke={s} strokeWidth="2.4" fill="none" />
    </g>
  ),
  'ammonite-spiral': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 56c4-4 10 0 10 6 0 9-9 14-16 12-12-3-16-16-12-26 5-14 20-20 32-14 14 7 18 24 10 38" fill="none" stroke={p} strokeWidth="2.4" />
      <path d="M26 84c14-6 22 4 34 0s22 4 34-2" stroke={s} strokeWidth="2" fill="none" />
    </g>
  ),
  'crown-needle': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="34,70 38,44 50,56 60,38 70,56 82,44 86,70" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.2" />
      <path d="M60 22v70" stroke={s} strokeWidth="2.2" />
      <ellipse cx="60" cy="27" rx="3" ry="5" fill="none" stroke={s} strokeWidth="1.8" />
    </g>
  ),
  'hourglass-moth': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M42 28h36M42 92h36M45 28l15 28 15-28M45 92l15-28 15 28" fill={p} fillOpacity="0.14" stroke={p} strokeWidth="2.2" />
      <path d="M60 58c-12-10-24-6-22 4 2 8 12 8 22 2 10 6 20 6 22-2 2-10-10-14-22-4z" fill={s} fillOpacity="0.32" stroke={s} strokeWidth="1.8" />
    </g>
  ),
  'antler-briar': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 82c-16-4-28-18-28-40 4 8 10 12 16 12M36 58c-6-6-8-14-6-24M44 68c-2-10 2-18 8-24" stroke={p} strokeWidth="2.4" fill="none" />
      <path d="M60 82c16-4 28-18 28-40-4 8-10 12-16 12M84 58c6-6 8-14 6-24M76 68c2-10-2-18-8-24" stroke={p} strokeWidth="2.4" fill="none" />
      <circle cx="60" cy="58" r="6" fill={s} fillOpacity="0.35" stroke={s} strokeWidth="1.8" />
      <circle cx="42" cy="48" r="2.5" fill={s} />
      <circle cx="78" cy="48" r="2.5" fill={s} />
    </g>
  ),
  'reed-fireflies': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="60" cy="60" rx="15" ry="24" fill={p} fillOpacity="0.14" stroke={p} strokeWidth="2.2" />
      <path d="M60 36v48M48 48h24M46 60h28M48 72h24" stroke={p} strokeWidth="1.4" opacity="0.7" />
      <circle cx="36" cy="42" r="3" fill={s} />
      <circle cx="84" cy="48" r="3" fill={s} />
      <circle cx="40" cy="78" r="2.5" fill={s} />
    </g>
  ),
  'pearwood-mirror': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="60" cy="50" rx="18" ry="23" fill={s} fillOpacity="0.16" stroke={p} strokeWidth="2.5" />
      <path d="M52 44l10-10M50 56l16-16M60 73v19" stroke={s} strokeWidth="1.8" />
      <circle cx="42" cy="42" r="3" fill={s} />
      <circle cx="78" cy="42" r="3" fill={s} />
    </g>
  ),
  'iron-hearth-lantern': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M52 28h16M44 40h32l-4 36H48l-4-36z" fill={p} fillOpacity="0.14" stroke={p} strokeWidth="2.2" />
      <path d="M46 76h28M50 86h20M60 28v12" stroke={p} strokeWidth="2.2" />
      <path d="M60 48c5 6 7 11 7 15a7 7 0 0 1-14 0c0-4 2-9 7-15z" fill={s} fillOpacity="0.55" stroke={s} strokeWidth="1.8" />
    </g>
  ),
  'ash-mistletoe-antlers': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 80c-14-4-24-18-26-38M44 64l-14-14M52 72l-8-18M60 80c14-4 24-18 26-38M76 64l14-14M68 72l8-18" stroke={p} strokeWidth="2.3" fill="none" />
      <path d="M60 40v48M54 50l6-6 6 6" stroke={s} strokeWidth="1.9" fill="none" />
      <circle cx="54" cy="64" r="2.5" fill={s} />
      <circle cx="66" cy="64" r="2.5" fill={s} />
    </g>
  ),
  'bound-wolf-fang': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M40 30c4 22 14 44 26 58 6-18 4-38-2-58H40z" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2.4" />
      <path d="M38 44h28M42 54h24" stroke={s} strokeWidth="2.2" />
    </g>
  ),
  'ley-monolith': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="54" r="24" fill="none" stroke={p} strokeWidth="2" />
      <circle cx="60" cy="54" r="16" fill="none" stroke={s} strokeWidth="1.8" strokeDasharray="4 3" />
      <circle cx="60" cy="54" r="8" fill={p} fillOpacity="0.25" stroke={p} strokeWidth="1.8" />
      <path d="M44 88l16-12 16 12" stroke={s} strokeWidth="2.2" fill="none" />
    </g>
  ),
  'horned-mountain-moon': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="48" r="20" fill={s} fillOpacity="0.16" stroke={s} strokeWidth="2" strokeDasharray="6 3" />
      <polygon points="28,88 46,48 60,64 74,48 92,88" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2.4" />
      <path d="M42 30c-4 10 0 18 8 22M78 30c4 10 0 18-8 22" stroke={p} strokeWidth="2.2" fill="none" />
    </g>
  ),
  'ram-skull-iron': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M46 46c-12-10-22-4-20 8 2 10 12 10 18 4M74 46c12-10 22-4 20 8-2 10-12 10-18 4" stroke={s} strokeWidth="2.4" fill="none" />
      <polygon points="48,44 72,44 68,78 52,78" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2.2" />
      <polygon points="48,38 54,28 60,36 66,28 72,38" fill="none" stroke={s} strokeWidth="2" />
      <circle cx="55" cy="56" r="2.5" fill={s} />
      <circle cx="65" cy="56" r="2.5" fill={s} />
    </g>
  ),
  'shattered-pillar-cords': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="46,28 74,28 72,56 48,56" fill={p} fillOpacity="0.16" stroke={p} strokeWidth="2.2" />
      <polygon points="48,64 72,64 76,88 44,88" fill={p} fillOpacity="0.16" stroke={p} strokeWidth="2.2" />
      <path d="M40 42l40 28M80 42L40 70" stroke={s} strokeWidth="2.2" />
    </g>
  ),
  'quiver-arrows': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="48,40 72,40 66,88 54,88" fill={p} fillOpacity="0.18" stroke={p} strokeWidth="2.2" />
      <path d="M52 40l-4-14M60 40V22M68 40l4-14" stroke={s} strokeWidth="2.2" />
      <path d="M45 28l3-4 3 4M57 24l3-4 3 4M69 28l3-4 3 4" stroke={s} strokeWidth="1.6" fill="none" />
    </g>
  ),
  'gleipnir-fangs': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M36 38l10 22 10-16 8 16 10-22" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2.2" />
      <path d="M36 82l10-20 10 14 8-14 10 20" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2.2" />
      <path d="M24 60h18M78 60h18" stroke={s} strokeWidth="2.4" strokeDasharray="5 3" />
    </g>
  ),
  'midgard-ouroboros': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="60" r="25" fill="none" stroke={p} strokeWidth="5" strokeOpacity="0.22" />
      <path d="M60 34a26 26 0 1 1-14 4.2" fill="none" stroke={p} strokeWidth="2.6" />
      <polygon points="59,28 69,34 59,40" fill={s} stroke={p} strokeWidth="1.4" />
      <circle cx="60" cy="60" r="14" fill="none" stroke={s} strokeWidth="1.4" strokeDasharray="3 3" />
    </g>
  ),
  'hourglass-sickle': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M44 30h32M44 90h32M47 30l13 26 13-26M47 90l13-26 13 26" fill={p} fillOpacity="0.16" stroke={p} strokeWidth="2.2" />
      <path d="M30 78C36 42 62 24 88 32" stroke={s} strokeWidth="2.6" fill="none" />
    </g>
  ),
  'was-scepter-storm': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Authentic Egyptian Was-Scepter (Set-animal head top + forked base + chaos lightning) */}
      <path d="M60 28v54M60 28c-6-4-14-4-18 2 6 0 10 2 14 6M60 28l10-6" stroke={p} strokeWidth="2.5" fill="none" />
      <path d="M52 82l8-6 8 6" stroke={p} strokeWidth="2.4" fill="none" />
      <path d="M74 44l-8 14h10l-8 16" stroke={s} strokeWidth="2.1" fill="none" />
    </g>
  ),
  'muspel-greatsword': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 20l6 12-2 46h-8l-2-46 6-12z" fill={p} fillOpacity="0.28" stroke={p} strokeWidth="2.2" />
      <path d="M42 74l18 4 18-4M60 78v16M54 94h12" stroke={s} strokeWidth="2.4" />
      <path d="M46 60c-8-10-4-24 6-30M74 60c8-10 4-24-6-30" stroke={s} strokeWidth="2" fill="none" />
    </g>
  ),
  'nine-storm-vortex': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="60" r="12" fill={s} fillOpacity="0.25" stroke={p} strokeWidth="2.2" />
      <path d="M60 48c0-14 12-20 22-16M72 60c14 0 20 12 16 22M60 72c0 14-12 20-22 16M48 60c-14 0-20-12-16-22" stroke={p} strokeWidth="2.2" fill="none" />
      <path d="M50 50c-10-10-22-4-22 6M70 50c10-10 22-4 22 6M70 70c10 10 22 4 22-6M50 70c-10 10-22 4-22-6" stroke={s} strokeWidth="1.6" fill="none" />
    </g>
  ),

  // === Daevayim & Avehrneol ===
  'winged-sword-tower': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <rect x="46" y="54" width="28" height="34" fill={s} fillOpacity="0.16" stroke={s} strokeWidth="2.2" />
      <path d="M46 54v-6h6v6h6v-6h4v6h6v-6h6v6" stroke={s} strokeWidth="1.8" fill="none" />
      <path d="M60 22v56M54 34h12" stroke={p} strokeWidth="2.5" />
      <path d="M58 34c-14-4-24 2-26 12 8 2 16 0 26-4M62 34c14-4 24 2 26 12-8 2-16 0-26-4" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="1.8" />
    </g>
  ),
  'trumpet-lily': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M36 74l40-34 8 8-48 26z" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2.2" />
      <path d="M44 48c0-10 8-16 14-18-2 8-4 14-14 18z" fill={s} fillOpacity="0.32" stroke={s} strokeWidth="1.8" />
    </g>
  ),
  'rose-stars': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="62" r="14" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2.2" />
      <path d="M60 48c4 8 4 18 0 28M48 62c8-4 18-4 24 0" stroke={s} strokeWidth="1.6" />
      <circle cx="42" cy="36" r="2" fill={s} />
      <circle cx="60" cy="30" r="2.4" fill={s} />
      <circle cx="78" cy="36" r="2" fill={s} />
    </g>
  ),
  astrolabe: (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="60" r="23" fill="none" stroke={p} strokeWidth="2.2" />
      <ellipse cx="60" cy="60" rx="23" ry="10" transform="rotate(-30 60 60)" fill="none" stroke={s} strokeWidth="1.8" />
      <ellipse cx="60" cy="60" rx="23" ry="10" transform="rotate(30 60 60)" fill="none" stroke={s} strokeWidth="1.8" />
      <circle cx="60" cy="60" r="3.5" fill={p} />
    </g>
  ),
  'cube-quill': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Metatron's Cube geometry */}
      <polygon points="60,28 86,44 86,74 60,90 34,74 34,44" fill={p} fillOpacity="0.14" stroke={p} strokeWidth="2.1" />
      <polygon points="60,28 86,74 34,74" fill="none" stroke={s} strokeWidth="1.5" />
      <polygon points="60,90 86,44 34,44" fill="none" stroke={s} strokeWidth="1.5" />
      <circle cx="60" cy="59" r="7" fill="none" stroke={p} strokeWidth="1.6" />
    </g>
  ),
  'flaming-sword-scales': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 22l4 8v54h-8V30l4-8z" fill={p} fillOpacity="0.26" stroke={p} strokeWidth="2.2" />
      <path d="M32 46h56M60 84v10M54 94h12" stroke={s} strokeWidth="2.4" />
      <path d="M36 46l-7 18h14l-7-18zM84 46l-7 18h14l-7-18z" fill={s} fillOpacity="0.22" stroke={s} strokeWidth="1.8" />
    </g>
  ),
  'golden-gate': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M38 88V50a22 22 0 0 1 44 0v38M32 88h56" fill="none" stroke={p} strokeWidth="2.5" />
      <path d="M60 28v60M48 40v48M72 40v48" stroke={s} strokeWidth="1.8" />
    </g>
  ),
  'palm-flame': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M40 72c0 10 8 16 20 16s20-6 20-16l2-14-8 4-6-6-8 6-8-6-10 4 2 12z" fill={p} fillOpacity="0.14" stroke={p} strokeWidth="2" />
      <path d="M60 26c7 8 10 16 8 22-2 5-5 6-8 6s-6-1-8-6c-2-6 1-14 8-22z" fill={s} fillOpacity="0.45" stroke={s} strokeWidth="2" />
    </g>
  ),
  'olive-shield': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 28l22 10v20c0 16-9 26-22 32-13-6-22-16-22-32V38l22-10z" fill={p} fillOpacity="0.16" stroke={p} strokeWidth="2.3" />
      <path d="M52 72c6-12 10-22 16-30M54 58l-6-4M60 50l8-2" stroke={s} strokeWidth="2" fill="none" />
    </g>
  ),
  'peacock-ash-wheel': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="60" r="18" fill={p} fillOpacity="0.16" stroke={p} strokeWidth="2.2" />
      <path d="M60 24v18M60 78v18M24 60h18M78 60h18M35 35l12 12M73 73l12 12M85 35L73 47M47 73L35 85" stroke={s} strokeWidth="2" />
      <ellipse cx="60" cy="60" rx="6" ry="9" fill={s} fillOpacity="0.4" stroke={p} strokeWidth="1.6" />
    </g>
  ),
  'thorned-lock': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M46 50V40a14 14 0 0 1 28 0v10" fill="none" stroke={p} strokeWidth="2.5" />
      <rect x="40" y="50" width="40" height="34" rx="4" fill={p} fillOpacity="0.18" stroke={p} strokeWidth="2.4" />
      <path d="M28 84l64-48M48 64l4-8M68 54l4 8" stroke={s} strokeWidth="2.2" />
    </g>
  ),
  'hound-underworld-jaws': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M34 40l20 12 28-10-12 18 12 18-28-10-20 12" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.3" />
      <path d="M52 44l4 8 6-6 6 6 4-8" stroke={s} strokeWidth="1.8" fill="none" />
    </g>
  ),
  'pentagram-chains': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="60" r="28" fill={p} fillOpacity="0.1" stroke={s} strokeWidth="2" strokeDasharray="6 3" />
      <polygon points="60,86 43,38 84,67 36,67 77,38" fill={p} fillOpacity="0.18" stroke={p} strokeWidth="2.2" />
    </g>
  ),
  'goetic-crown-flame': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Ars Goetia angular bind-cross crown */}
      <polygon points="34,74 38,44 50,58 56,42 54,74" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.2" />
      <polygon points="86,74 82,44 70,58 64,42 66,74" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.2" />
      <path d="M60 24v64M46 84h28" stroke={s} strokeWidth="2" />
    </g>
  ),
  'pact-scroll-scales': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 28v58M44 86h32M32 42h56" stroke={p} strokeWidth="2.2" />
      <rect x="28" y="54" width="16" height="20" rx="2" fill={s} fillOpacity="0.25" stroke={s} strokeWidth="1.8" />
      <path d="M84 56c-5-5-12 0-10 7 2 6 10 12 10 12s8-6 10-12c2-7-5-12-10-7z" fill={p} fillOpacity="0.4" stroke={p} strokeWidth="1.8" />
    </g>
  ),
  'coin-talon': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="58" r="21" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.4" />
      <path d="M50 48c4 10 6 18 10 22M60 44v26M70 48c-4 10-6 18-10 22" stroke={s} strokeWidth="2.2" fill="none" />
    </g>
  ),
  'quill-ice-flame': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="60,26 74,56 60,78 46,56" fill={s} fillOpacity="0.2" stroke={s} strokeWidth="2.1" />
      <path d="M36 84L82 32M70 34l8-2-2 10" stroke={p} strokeWidth="2.4" fill="none" />
    </g>
  ),
  'ice-mirror': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="60,24 68,54 60,72 52,54" fill={s} fillOpacity="0.35" stroke={s} strokeWidth="2" />
      <rect x="40" y="64" width="40" height="24" rx="4" fill={p} fillOpacity="0.16" stroke={p} strokeWidth="2.2" />
    </g>
  ),
  'lizard-moon': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="60" r="22" fill={p} fillOpacity="0.14" stroke={p} strokeWidth="2.2" />
      <path d="M48 44c8 6 16 14 16 26 0 6-6 10-10 12M48 56l-8-4M64 56l8-4M54 68l-8 6M64 68l8 6" stroke={s} strokeWidth="2.1" fill="none" />
    </g>
  ),

  // === Graikorioi, Exoría & Iusiurand ===
  'shell-pearl': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M32 64c0-18 12-30 28-30s28 12 28 30c-10 10-18 16-28 18-10-2-18-8-28-18z" fill={p} fillOpacity="0.16" stroke={p} strokeWidth="2.2" />
      <path d="M60 34v46M46 38l14 42M74 38L60 80" stroke={p} strokeWidth="1.6" opacity="0.75" />
      <circle cx="60" cy="60" r="7" fill={s} fillOpacity="0.45" stroke={s} strokeWidth="2" />
    </g>
  ),
  'laurel-lyre': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M40 34c-8 16-4 40 20 46 24-6 28-30 20-46" fill="none" stroke={p} strokeWidth="2.6" />
      <path d="M40 36h40M48 80h24M52 36v42M57 36v43M63 36v43M68 36v42" stroke={s} strokeWidth="1.6" />
    </g>
  ),
  'crescent-bow': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M48 28c24 14 24 50 0 64" fill="none" stroke={p} strokeWidth="2.8" />
      <path d="M48 28v64" stroke={s} strokeWidth="1.4" strokeOpacity="0.8" />
      <path d="M32 60h56M78 54l10 6-10 6" stroke={s} strokeWidth="2.2" fill="none" />
    </g>
  ),
  'owl-spear': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 22v72M55 32l5-10 5 10z" fill={s} fillOpacity="0.25" stroke={s} strokeWidth="2" />
      <path d="M42 52c0-10 8-16 18-16s18 6 18 16c0 12-8 22-18 24-10-2-18-12-18-24z" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.2" />
      <circle cx="53" cy="50" r="3.5" fill="none" stroke={p} strokeWidth="1.8" />
      <circle cx="67" cy="50" r="3.5" fill="none" stroke={p} strokeWidth="1.8" />
      <path d="M58 56l2 4 2-4" stroke={p} strokeWidth="1.8" />
    </g>
  ),
  'gauntlet-pillar': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <rect x="44" y="34" width="32" height="52" fill={s} fillOpacity="0.14" stroke={s} strokeWidth="2.1" />
      <path d="M52 34v52M60 34v52M68 34v52M40 34h40M40 86h40" stroke={s} strokeWidth="1.4" opacity="0.6" />
      <rect x="42" y="48" width="36" height="22" rx="4" fill={p} fillOpacity="0.32" stroke={p} strokeWidth="2.2" />
      <path d="M48 48v22M56 48v22M64 48v22M72 48v22" stroke={p} strokeWidth="1.8" />
    </g>
  ),
  'wheat-sheaf': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 28v60M44 40c6 8 10 18 16 30M76 40c-6 8-10 18-16 30" stroke={p} strokeWidth="2.2" fill="none" />
      <ellipse cx="60" cy="36" rx="4" ry="7" fill={p} fillOpacity="0.3" stroke={p} strokeWidth="1.6" />
      <ellipse cx="47" cy="46" rx="3.5" ry="6" transform="rotate(-20 47 46)" fill={p} fillOpacity="0.25" stroke={p} strokeWidth="1.6" />
      <ellipse cx="73" cy="46" rx="3.5" ry="6" transform="rotate(20 73 46)" fill={p} fillOpacity="0.25" stroke={p} strokeWidth="1.6" />
      <path d="M48 70h24" stroke={s} strokeWidth="3" />
    </g>
  ),
  'anvil-forge': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M28 52h52l10 8H76c-4 6-6 12-4 18h10v8H38v-8h10c2-6 0-12-4-18H28v-8z" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.3" />
      <path d="M48 44l4-10M60 40v-12M72 44l-4-10" stroke={s} strokeWidth="2.2" />
      <circle cx="52" cy="28" r="2" fill={s} />
      <circle cx="68" cy="28" r="2" fill={s} />
    </g>
  ),
  'peacock-diadem': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="34,76 38,54 50,62 60,46 70,62 82,54 86,76" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2.2" />
      <ellipse cx="60" cy="34" rx="8" ry="12" fill={s} fillOpacity="0.24" stroke={s} strokeWidth="2" />
      <circle cx="60" cy="34" r="3" fill={p} />
    </g>
  ),
  'winged-caduceus': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 26v66" stroke={p} strokeWidth="2.5" />
      <circle cx="60" cy="26" r="4" fill={p} />
      <path d="M58 34c-14-6-24-4-28 2 6 4 14 4 28 2M62 34c14-6 24-4 28 2-6 4-14 4-28 2" fill={s} fillOpacity="0.2" stroke={s} strokeWidth="1.8" />
      <path d="M46 46c18 6 18 14 0 20s-2 14 14 18M74 46c-18 6-18 14 0 20s2 14-14 18" stroke={p} strokeWidth="2" fill="none" />
    </g>
  ),
  'bifrons-keys': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Roman Janus Bifrons medallion over crossed doorway keys */}
      <circle cx="60" cy="46" r="16" fill={p} fillOpacity="0.18" stroke={p} strokeWidth="2.2" />
      <path d="M60 30v32M48 44h6M66 44h6M50 52c3 2 6 2 10 0M60 52c4 2 7 2 10 0" stroke={s} strokeWidth="1.8" fill="none" />
      <path d="M40 84l40-18M80 84L40 66" stroke={p} strokeWidth="2.2" />
      <circle cx="40" cy="84" r="4.5" fill="none" stroke={s} strokeWidth="2" />
      <circle cx="80" cy="84" r="4.5" fill="none" stroke={s} strokeWidth="2" />
    </g>
  ),
  'mithras-tauroctony-wheel': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Phrygian cap + radiant solar wheel + tauroctony dagger */}
      <circle cx="60" cy="60" r="21" fill={p} fillOpacity="0.14" stroke={p} strokeWidth="2.2" />
      <path d="M60 22l4 10v54h-8V32l4-10z" fill={s} fillOpacity="0.32" stroke={s} strokeWidth="2" />
      <path d="M32 60h56M42 42l36 36M78 42L42 78" stroke={p} strokeWidth="1.8" />
    </g>
  ),
  'winged-laurel': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="60" r="16" fill="none" stroke={s} strokeWidth="2.4" strokeDasharray="3 3" />
      <path d="M44 60c-14-4-20-14-18-26 8 4 14 10 18 18M76 60c14-4 20-14 18-26-8 4-14 10-18 18" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.2" />
    </g>
  ),
  'key-unfurled-scroll': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <rect x="34" y="34" width="44" height="44" rx="4" fill={p} fillOpacity="0.14" stroke={p} strokeWidth="2.1" />
      <path d="M42 46h28M42 56h20" stroke={p} strokeWidth="1.8" />
      <circle cx="46" cy="70" r="6" fill={s} fillOpacity="0.28" stroke={s} strokeWidth="2" />
      <path d="M52 70h30M74 70v6M80 70v6" stroke={s} strokeWidth="2.2" />
    </g>
  ),
  'sea-trident': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 24v70M40 34v18c0 10 9 16 20 16s20-6 20-16V34" fill="none" stroke={p} strokeWidth="2.6" />
      <path d="M40 30l-4 8h8l-4-8zM60 22l-4 8h8l-4-8zM80 30l-4 8h8l-4-8z" fill={p} />
      <path d="M28 82c10-5 20 5 32 0s22 5 32 0" stroke={s} strokeWidth="2" fill="none" />
    </g>
  ),
  'comedy-ivy-mask': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M38 38h44v20c0 16-10 26-22 30-12-4-22-14-22-30V38z" fill={p} fillOpacity="0.18" stroke={p} strokeWidth="2.3" />
      <path d="M46 52c2-3 6-3 8 0M66 52c2-3 6-3 8 0M48 64c6 9 18 9 24 0" stroke={s} strokeWidth="2.1" fill="none" />
    </g>
  ),
  'bronze-helm-spear': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Corinthian helm crest + crossed spear */}
      <path d="M42 60a18 18 0 0 1 36 0v22H64V66h-8v16H42V60z" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2.2" />
      <path d="M42 38c6-12 30-12 36 0" stroke={s} strokeWidth="3.2" fill="none" />
      <path d="M28 84l64-56" stroke={s} strokeWidth="2.2" />
    </g>
  ),
  'rod-of-asclepius': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Authentic single serpent coiled around cypress staff (no wings) */}
      <path d="M60 24v70" stroke={p} strokeWidth="3" />
      <path d="M52 34c16 6 16 14 0 20s-16 14 0 20 14 10 8 14" stroke={s} strokeWidth="2.3" fill="none" />
      <circle cx="52" cy="34" r="3" fill={s} />
    </g>
  ),
  'weeping-veil-lotus': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M34 36c14-8 38-8 52 0l-6 40c-12 6-28 6-40 0l-6-40z" fill={p} fillOpacity="0.14" stroke={p} strokeWidth="2" />
      <path d="M50 70c10-8 10-8 20 0M60 44c-2 6-3 10 0 14 3-4 2-8 0-14z" fill={s} fillOpacity="0.45" stroke={s} strokeWidth="1.8" />
    </g>
  ),
  'lightning-apple': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M55 38c-12 0-19 10-19 22 0 14 9 24 19 24M65 38c12 0 19 10 19 22 0 14-9 24-19 24" fill={p} fillOpacity="0.18" stroke={p} strokeWidth="2.3" />
      <polygon points="62,24 54,54 64,54 56,88 70,48 60,48" fill={s} fillOpacity="0.4" stroke={s} strokeWidth="1.8" />
    </g>
  ),
  'stone-fist-mountain': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="28,88 52,44 68,60 78,48 94,88" fill={s} fillOpacity="0.18" stroke={s} strokeWidth="2.2" />
      <rect x="44" y="28" width="32" height="22" rx="4" fill={p} fillOpacity="0.28" stroke={p} strokeWidth="2.2" />
      <path d="M52 28v22M60 28v22M68 28v22" stroke={p} strokeWidth="1.6" />
    </g>
  ),
  'fanged-warmask': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="38,34 82,34 78,72 60,86 42,72" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.3" />
      <path d="M46 48l8 4M74 48l-8 4M48 68l4-8 4 8 4-6 4 6 4-8 4 8" stroke={s} strokeWidth="2" fill="none" />
    </g>
  ),
  'kallisti-apple': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 36c-16 0-24 12-24 24 0 15 10 26 24 26s24-11 24-26c0-12-8-24-24-24z" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.3" />
      <path d="M60 36c2-8 8-12 14-12M44 58c10 8 22 8 32 0" stroke={s} strokeWidth="2.2" fill="none" />
    </g>
  ),
  chalice: (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M38 32h44l-4 24a18 18 0 0 1-36 0l-4-24z" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.4" />
      <path d="M60 72v18M44 90h32" stroke={p} strokeWidth="2.4" />
      <path d="M40 42h40" stroke={s} strokeWidth="1.6" />
    </g>
  ),
  'winged-spearhead': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="84,26 50,52 68,70" fill={p} fillOpacity="0.28" stroke={p} strokeWidth="2.2" />
      <path d="M30 88l28-28M44 50c-10-4-16-2-18 6M70 76c4 10 2 16-6 18" stroke={s} strokeWidth="2.1" fill="none" />
    </g>
  ),
  'chained-broadblade': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M54 24h12l-2 54H56l-2-54z" fill={p} fillOpacity="0.24" stroke={p} strokeWidth="2.2" />
      <path d="M42 78h36M60 78v14" stroke={p} strokeWidth="2.4" />
      <path d="M36 42l48 20M84 42L36 62" stroke={s} strokeWidth="2.2" strokeDasharray="5 3" />
    </g>
  ),
  'wolf-lightning': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="36,42 54,38 78,52 54,60 76,74 44,78" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.2" />
      <path d="M72 24l-10 18h10l-8 16" stroke={s} strokeWidth="2.2" fill="none" />
    </g>
  ),
  'torch-two-tone': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Melinoë: half-dark, half-light chthonic torch */}
      <path d="M54 54h12l-2 36h-8l-2-36z" fill={p} fillOpacity="0.24" stroke={p} strokeWidth="2.2" />
      <path d="M60 54V90" stroke={s} strokeWidth="2" />
      <path d="M60 24c8 10 12 18 10 24-2 5-6 6-10 6s-8-1-10-6c-2-6 2-14 10-24z" fill={s} fillOpacity="0.36" stroke={s} strokeWidth="2" />
    </g>
  ),
  'gorgon-lion-shield': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="60" r="24" fill={p} fillOpacity="0.16" stroke={p} strokeWidth="2.4" />
      <circle cx="52" cy="54" r="3.5" fill={s} />
      <circle cx="68" cy="54" r="3.5" fill={s} />
      <path d="M48 68c6 6 18 6 24 0M36 44l6 4M84 44l-6 4" stroke={s} strokeWidth="2" fill="none" />
    </g>
  ),
  'colliding-crowns': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="30,52 38,34 48,44 56,34 52,56" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2" />
      <polygon points="90,52 82,34 72,44 64,34 68,56" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2" />
      <path d="M34 86l52-24M86 86L34 62" stroke={s} strokeWidth="2.2" />
    </g>
  ),
  'torch-winged-spur': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M46 84l26-44M70 28c6 6 6 12 0 16-6-4-6-10 0-16z" fill={s} fillOpacity="0.35" stroke={p} strokeWidth="2.2" />
      <path d="M36 48l38 28M70 72l12-4-6 10" stroke={s} strokeWidth="2.2" fill="none" />
    </g>
  ),
  'crescent-serpent-key': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M72 30a24 24 0 1 0 0 54 18 18 0 1 1 0-54z" fill={p} fillOpacity="0.18" stroke={p} strokeWidth="2.3" />
      <path d="M60 22v68M54 80h12M54 86h10" stroke={s} strokeWidth="2.2" />
      <circle cx="60" cy="26" r="4.5" fill="none" stroke={s} strokeWidth="2" />
    </g>
  ),
  'three-ravens-spear': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 22v70M55 34l5-12 5 12z" fill={s} fillOpacity="0.3" stroke={s} strokeWidth="2" />
      <path d="M30 46c8-6 16-6 22 0-8 2-14 6-22 0zM68 46c6-6 14-6 22 0-8 6-14 2-22 0zM48 66c8-6 16-6 24 0-8 2-16 6-24 0z" fill={p} fillOpacity="0.32" stroke={p} strokeWidth="1.8" />
    </g>
  ),
  'surya-lotus-rays': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="60" r="14" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2.2" />
      <path d="M60 24l4 18h-8l4-18zM60 96l4-18h-8l4 18zM24 60l18-4v8l-18-4zM96 60l-18-4v8l18-4z" fill={s} fillOpacity="0.35" stroke={s} strokeWidth="1.5" />
      <path d="M35 35l12 12M85 35L73 47M35 85l12-12M85 85L73 73" stroke={p} strokeWidth="2" />
    </g>
  ),
  'tyr-hand-sword': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Tiwaz Rune / Upright Tyr Sword + Iron Scales */}
      <path d="M60 22v68M42 40l18-18 18 18M48 76h24" stroke={p} strokeWidth="2.6" fill="none" />
      <path d="M36 52l-6 14h12l-6-14zM84 52l-6 14h12l-6-14zM36 52h48" stroke={s} strokeWidth="1.8" fill={s} fillOpacity="0.2" />
    </g>
  ),
  pomegranate: (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="64" r="20" fill={p} fillOpacity="0.18" stroke={p} strokeWidth="2.3" />
      <path d="M40 44c-6-8-4-16 4-20M80 44c6-8 4-16-4-20" stroke={s} strokeWidth="2.4" fill="none" />
      <circle cx="54" cy="64" r="2.2" fill={s} />
      <circle cx="63" cy="60" r="2.2" fill={s} />
      <circle cx="61" cy="70" r="2.2" fill={s} />
    </g>
  ),

  // === Metu Neter (Egyptian) ===
  'uraeus-solar-disc': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx="60" cy="54" r="19" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2.4" />
      <path d="M60 88V64c0-7 6-12 10-12 4 0 6 4 3 9-3 5-8 7-13 7s-10-2-13-7c-3-5-1-9 3-9 4 0 10 5 10 12" fill={s} fillOpacity="0.2" stroke={s} strokeWidth="2.2" />
      <path d="M44 88h32" stroke={p} strokeWidth="2.2" />
    </g>
  ),
  'jackal-scales': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 28v58M44 86h32M32 42h56" stroke={p} strokeWidth="2.3" />
      <path d="M36 42l-8 20h16l-8-20zM84 42l-8 20h16l-8-20z" fill={s} fillOpacity="0.2" stroke={s} strokeWidth="1.8" />
      <polygon points="52,28 56,18 60,26 68,26 64,34 54,34" fill={p} fillOpacity="0.4" stroke={p} strokeWidth="1.6" />
    </g>
  ),
  'bastet-sistrum': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Authentic Egyptian Sistrum rattle */}
      <path d="M44 58V40a16 16 0 0 1 32 0v18c0 8-7 12-16 12s-16-4-16-12z" fill={p} fillOpacity="0.16" stroke={p} strokeWidth="2.3" />
      <path d="M40 38h40M40 48h40M40 58h40M60 70v22M52 92h16" stroke={s} strokeWidth="2.2" />
      <circle cx="48" cy="24" r="3" fill={p} />
      <circle cx="72" cy="24" r="3" fill={p} />
    </g>
  ),
  'heka-crossed-serpents': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Primordial Heka holding twin writhing serpents */}
      <path d="M46 28c16 10 18 22 0 32s-12 20 14 28M74 28c-16 10-18 22 0 32s12 20-14 28" stroke={p} strokeWidth="2.3" fill="none" />
      <circle cx="46" cy="28" r="3" fill={s} />
      <circle cx="74" cy="28" r="3" fill={s} />
      <path d="M50 76h20" stroke={s} strokeWidth="2" />
    </g>
  ),
  'eye-horus': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M28 45c14-10 38-12 58-2" stroke={s} strokeWidth="2.6" fill="none" />
      <path d="M32 58c11-11 35-11 50 0-15 11-39 11-50 0z" fill={p} fillOpacity="0.16" stroke={p} strokeWidth="2.2" />
      <circle cx="57" cy="58" r="6.5" fill={p} fillOpacity="0.3" stroke={p} strokeWidth="2" />
      <path d="M55 68v18M55 72c-8 1-14 6-18 14M66 66l14 14" stroke={p} strokeWidth="2.2" fill="none" />
    </g>
  ),
  'tyet-knot': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Authentic Knot of Isis (Tyet): oval loop top, downward-curved sash arms, central pillar */}
      <ellipse cx="60" cy="36" rx="9" ry="12" fill={p} fillOpacity="0.18" stroke={p} strokeWidth="2.4" />
      <path d="M40 66c0-10 8-14 20-14s20 4 20 14M60 48v42M50 88h20" stroke={s} strokeWidth="2.5" fill="none" />
    </g>
  ),
  'crook-flail': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M44 84l26-44c4-6 12-4 12 4 0 5-5 8-9 6" stroke={p} strokeWidth="2.5" fill="none" />
      <path d="M76 84L48 38M48 38l-8 14M48 38l-14 6M48 38l-4 18" stroke={s} strokeWidth="2.2" fill="none" />
    </g>
  ),
  'djed-pillar': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M54 34v54h12V34M42 40h36M44 48h32M46 56h28M44 88h32" stroke={p} strokeWidth="2.4" fill="none" />
      <path d="M60 22v12" stroke={s} strokeWidth="2" />
      <circle cx="60" cy="24" r="3" fill={s} />
    </g>
  ),
  'lioness-solar-disc': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Sekhmet: Crimson Solar Disc + Lioness crest */}
      <circle cx="60" cy="38" r="14" fill={s} fillOpacity="0.32" stroke={s} strokeWidth="2.2" />
      <path d="M42 56c6-6 30-6 36 0l-6 26H48l-6-26z" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.3" />
      <path d="M50 66l4 2M70 66l-4 2M54 76h12" stroke={s} strokeWidth="2" />
    </g>
  ),
  'ibis-moon-palette': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Thoth: Crescent cradling full moon disc + scribe reed & palette */}
      <path d="M44 36a18 18 0 0 0 32 0" fill="none" stroke={p} strokeWidth="2.4" />
      <circle cx="60" cy="34" r="9" fill={s} fillOpacity="0.3" stroke={s} strokeWidth="2" />
      <rect x="42" y="56" width="22" height="32" rx="3" fill={p} fillOpacity="0.14" stroke={p} strokeWidth="2" />
      <circle cx="53" cy="64" r="2.5" fill={s} />
      <circle cx="53" cy="72" r="2.5" fill={s} />
      <path d="M74 52v36" stroke={s} strokeWidth="2.4" />
    </g>
  ),

  // === Norse ===
  'brisingamen-falcon': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Freyja's Amber Torque Necklace Brísingamen */}
      <path d="M36 42c4 28 44 28 48 0" fill="none" stroke={p} strokeWidth="3.2" />
      <circle cx="60" cy="66" r="5" fill={s} fillOpacity="0.45" stroke={s} strokeWidth="2" />
      <circle cx="46" cy="59" r="3" fill={s} />
      <circle cx="74" cy="59" r="3" fill={s} />
      <path d="M46 76l14 14 14-14" stroke={p} strokeWidth="2" fill="none" />
    </g>
  ),
  'spindle-keys': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 24v70" stroke={p} strokeWidth="2.3" />
      <ellipse cx="60" cy="56" rx="11" ry="18" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.1" />
      <path d="M40 60h40" stroke={s} strokeWidth="1.8" />
    </g>
  ),
  'war-horn': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M34 46c10 28 32 34 52 24l-4-14c-14 8-28 4-36-16l-12 6z" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2.4" />
      <path d="M84 54c4 5 5 11 2 18" stroke={s} strokeWidth="2" fill="none" />
    </g>
  ),
  'hel-split-visage': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Half-living, half-corpse split mask */}
      <path d="M60 28c-14 0-22 12-22 28s8 28 22 32V28z" fill={p} fillOpacity="0.14" stroke={p} strokeWidth="2.2" />
      <path d="M60 28c14 0 22 12 22 28s-8 28-22 32V28z" fill={s} fillOpacity="0.26" stroke={s} strokeWidth="2.2" />
      <circle cx="50" cy="52" r="3.5" fill={p} />
      <circle cx="70" cy="52" r="4" fill="none" stroke={s} strokeWidth="2" />
    </g>
  ),
  'twin-flames': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M48 80c-10-12-8-28 4-42 0 12 4 18 8 24 4-6 8-12 8-24 12 14 14 30 4 42-6 6-18 6-24 0z" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2.2" />
      <circle cx="60" cy="68" r="5" fill={s} fillOpacity="0.4" />
    </g>
  ),
  'ship-prow': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M34 68c10-20 26-34 46-36-8 14-8 26-2 38H34z" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.4" />
      <path d="M26 78c14-5 24 5 34 0s22 5 34 0" stroke={s} strokeWidth="2" fill="none" />
    </g>
  ),
  'odin-valknut': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Authentic Norse Valknut (three interlocking triangles) */}
      <polygon points="52,32 34,64 70,64" fill={p} fillOpacity="0.14" stroke={p} strokeWidth="2.2" />
      <polygon points="68,32 50,64 86,64" fill={p} fillOpacity="0.14" stroke={p} strokeWidth="2.2" />
      <polygon points="60,48 42,80 78,80" fill={s} fillOpacity="0.16" stroke={s} strokeWidth="2.2" />
    </g>
  ),
  'crossed-skis-arrow': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M36 86l48-56M84 86L36 30" stroke={p} strokeWidth="2.8" />
      <path d="M60 22v68M54 34l6-12 6 12" stroke={s} strokeWidth="2.2" fill="none" />
    </g>
  ),
  warhammer: (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <rect x="34" y="34" width="52" height="24" rx="4" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2.5" />
      <path d="M56 58v34h8V58" fill={s} fillOpacity="0.2" stroke={s} strokeWidth="2.2" />
      <path d="M44 40v12M76 40v12M54 46h12" stroke={s} strokeWidth="1.8" />
    </g>
  ),

  // === Mayincatec (Aztec, Mayan, Inca) ===
  'xiuhcoatl-hummingbird': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Huitzilopochtli: Xiuhcoatl turquoise fire-serpent + solar war-shield */}
      <circle cx="60" cy="60" r="18" fill={p} fillOpacity="0.16" stroke={p} strokeWidth="2.2" />
      <path d="M36 42l20-10-6 18 22-8-10 22 24-6" stroke={s} strokeWidth="2.4" fill="none" />
      <path d="M42 78l-6 10M60 78v12M78 78l6 10" stroke={p} strokeWidth="2" />
    </g>
  ),
  'inti-sun-face': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Inca Inti golden solar face with alternating rays */}
      <circle cx="60" cy="60" r="19" fill={p} fillOpacity="0.24" stroke={p} strokeWidth="2.4" />
      <circle cx="53" cy="56" r="2.2" fill={s} />
      <circle cx="67" cy="56" r="2.2" fill={s} />
      <path d="M54 66h12" stroke={s} strokeWidth="2" />
      <path d="M60 22v14M60 84v14M22 60h14M84 60h14M34 34l10 10M76 76l10 10M86 34L76 44M44 76L34 86" stroke={p} strokeWidth="2" />
    </g>
  ),
  'mayan-loom-moon': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Ixchel: Mayan crescent moon + backstrap loom grid */}
      <path d="M36 42c0 24 48 24 48 0-8 16-40 16-48 0z" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2.3" />
      <path d="M46 66v22M60 68v20M74 66v22M40 76h40M40 84h40" stroke={s} strokeWidth="1.9" />
    </g>
  ),
  'mictlan-tecpatl-skull': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Mictlantecuhtli: Aztec skull + crossed obsidian Tecpatl flint knives */}
      <polygon points="32,86 88,30 82,24 26,80" fill={s} fillOpacity="0.2" stroke={s} strokeWidth="1.8" />
      <polygon points="88,86 32,30 38,24 94,80" fill={s} fillOpacity="0.2" stroke={s} strokeWidth="1.8" />
      <path d="M44 52a16 16 0 1 1 32 0c0 8-3 13-6 15v10H50V67c-3-2-6-7-6-15z" fill={p} fillOpacity="0.24" stroke={p} strokeWidth="2.2" />
      <circle cx="54" cy="54" r="3.5" fill={s} />
      <circle cx="66" cy="54" r="3.5" fill={s} />
    </g>
  ),
  'chakana-cross': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Authentic Inca Chakana stepped Andean cross */}
      <polygon
        points="50,26 70,26 70,38 82,38 82,50 94,50 94,70 82,70 82,82 70,82 70,94 50,94 50,82 38,82 38,70 26,70 26,50 38,50 38,38 50,38"
        fill={p}
        fillOpacity="0.16"
        stroke={p}
        strokeWidth="2.2"
      />
      <circle cx="60" cy="60" r="10" fill={s} fillOpacity="0.28" stroke={s} strokeWidth="2" />
    </g>
  ),
  'wind-jewel-serpent': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Quetzalcoatl: Ehēcailacocozcatl cut-conch wind-jewel spiral + quetzal plumes */}
      <path d="M60 32a26 26 0 1 1-18 8M60 44a14 14 0 1 1-10 4" fill="none" stroke={p} strokeWidth="2.5" />
      <circle cx="60" cy="60" r="5" fill={s} />
      <path d="M36 28c14-6 34-6 48 0" stroke={s} strokeWidth="2.2" fill="none" />
    </g>
  ),
  'smoking-mirror': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Tezcatlipoca: Obsidian Tezcatl mirror wreathed in smoke volutes */}
      <circle cx="60" cy="60" r="21" fill={p} fillOpacity="0.26" stroke={p} strokeWidth="2.6" />
      <path d="M36 40c-6-10 4-18 14-12M76 34c8-6 18 2 12 12M42 84c-8 4-14-4-8-10" stroke={s} strokeWidth="2.1" fill="none" />
    </g>
  ),
  'tlaloc-goggles': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Authentic Tlaloc goggled rain-eyes & fanged rain-bar */}
      <circle cx="45" cy="48" r="11" fill={s} fillOpacity="0.22" stroke={s} strokeWidth="2.5" />
      <circle cx="75" cy="48" r="11" fill={s} fillOpacity="0.22" stroke={s} strokeWidth="2.5" />
      <path d="M56 48h8M38 66h44" stroke={p} strokeWidth="2.5" />
      <path d="M40 66v14M50 66v10M60 66v12M70 66v10M80 66v14" stroke={p} strokeWidth="2.2" />
    </g>
  ),

  // === Kaheawahu (Hawaiian / Polynesian) ===
  'shark-fin': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M34 74c12-26 24-42 40-46-4 18-2 32 4 46" fill={p} fillOpacity="0.24" stroke={p} strokeWidth="2.5" />
      <path d="M24 78c14-6 24 6 36 0s22 6 36 0" stroke={s} strokeWidth="2.2" fill="none" />
    </g>
  ),
  'kanaloa-squid': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Hawaiian He'e / deep-sea squid */}
      <path d="M48 48c0-14 24-14 24 0l-4 14H52l-4-14z" fill={p} fillOpacity="0.24" stroke={p} strokeWidth="2.2" />
      <path d="M50 62c-8 10-12 18-10 26M56 62c-2 10-2 20 0 28M64 62c2 10 2 20 0 28M70 62c8 10 12 18 10 26" stroke={s} strokeWidth="2.1" fill="none" />
    </g>
  ),
  'kane-spring': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M40 52a20 20 0 0 1 40 0" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="2.2" />
      <path d="M30 56h60M44 64c8 6 8 16 0 24M60 62v28M76 64c-8 6-8 16 0 24" stroke={s} strokeWidth="2.2" fill="none" />
    </g>
  ),
  'ku-war-tiki': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Hawaiian Kūkāʻilimoku feathered war-tiki crest */}
      <path d="M42 36c6-10 30-10 36 0v46H42V36z" fill={p} fillOpacity="0.18" stroke={p} strokeWidth="2.3" />
      <path d="M46 46l12 4M74 46l-12 4M44 64h32l-4 10H48l-4-10z" stroke={s} strokeWidth="2.1" fill="none" />
      <path d="M52 64v10M60 64v10M68 64v10" stroke={s} strokeWidth="1.6" />
    </g>
  ),
  'lono-makahiki': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Authentic Hawaiian Makahiki crossbeam staff with kapa cloth banner */}
      <path d="M60 22v70M32 38h56" stroke={p} strokeWidth="2.5" />
      <path d="M36 38v34c8-4 16 4 24 0s16 4 24 0V38" fill={s} fillOpacity="0.22" stroke={s} strokeWidth="2" />
    </g>
  ),
  fishhook: (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M66 28v42a16 16 0 0 1-32 0c0-6 4-12 10-14l-4 8" fill="none" stroke={p} strokeWidth="2.8" />
      <circle cx="66" cy="28" r="4" fill={s} />
    </g>
  ),
  volcano: (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="28,86 48,48 72,48 92,86" fill={p} fillOpacity="0.18" stroke={p} strokeWidth="2.4" />
      <path d="M52 44c0-8 4-14 8-18 4 4 8 10 8 18" fill={s} fillOpacity="0.4" stroke={s} strokeWidth="2" />
      <path d="M56 48l4 18 6-18" stroke={s} strokeWidth="2" fill="none" />
    </g>
  ),
  'snow-crest': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polygon points="28,82 52,40 64,60 74,46 92,82" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.4" />
      <path d="M46 52l6 6 6-6 6 6 6-6" stroke={s} strokeWidth="2" fill="none" />
    </g>
  ),

  // === Shaivi (Hindu) ===
  'brahma-four-veda': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Four-directional Brahma lotus + Kamandalu/Veda book */}
      <path d="M60 26l8 16-8 10-8-10 8-16zM60 94l8-16-8-10-8 10 8 16zM26 60l16-8 10 8-10 8-16-8zM94 60l-16-8-10 8 10 8 16-8z" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="1.9" />
      <circle cx="60" cy="60" r="8" fill={s} fillOpacity="0.35" stroke={s} strokeWidth="2" />
    </g>
  ),
  'durga-ten-arms': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Radiant 10-weapon warrior halo */}
      <circle cx="60" cy="60" r="14" fill={p} fillOpacity="0.24" stroke={p} strokeWidth="2.2" />
      <path d="M60 22v24M60 74v24M22 60h24M74 60h24M33 33l17 17M70 70l17 17M87 33L70 50M50 70L33 87" stroke={s} strokeWidth="2" />
      <polygon points="60,52 66,64 54,64" fill={s} />
    </g>
  ),
  'ganesha-tusk-ankusha': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Ganesha's Ankusha elephant-goad & sweeping trunk/tusk */}
      <path d="M54 28v62M54 34c16-6 26 2 22 14-3 8-10 6-10 0" stroke={p} strokeWidth="2.6" fill="none" />
      <path d="M36 56c0 14 10 24 22 24" stroke={s} strokeWidth="2.4" fill="none" />
      <circle cx="42" cy="40" r="5" fill={s} fillOpacity="0.35" stroke={s} strokeWidth="1.8" />
    </g>
  ),
  'indra-vajra': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Authentic Hindu double-ended diamond Vajra thunderbolt */}
      <polygon points="60,22 70,38 60,52 50,38" fill={p} fillOpacity="0.24" stroke={p} strokeWidth="2.2" />
      <polygon points="60,98 70,82 60,68 50,82" fill={p} fillOpacity="0.24" stroke={p} strokeWidth="2.2" />
      <ellipse cx="60" cy="60" rx="10" ry="7" fill={s} fillOpacity="0.35" stroke={s} strokeWidth="2" />
      <path d="M44 36c-4 8-4 14 2 18M76 36c4 8 4 14-2 18M44 84c-4-8-4-14 2-18M76 84c4-8 4-14-2-18" stroke={p} strokeWidth="1.8" fill="none" />
    </g>
  ),
  'kali-khanda-mundamala': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Hindu broad-tipped Khanda scimitar + crescent Mundamala */}
      <path d="M56 26h10l6 14-10 38h-8l2-52z" fill={p} fillOpacity="0.26" stroke={p} strokeWidth="2.2" />
      <path d="M48 78h22M59 78v14" stroke={s} strokeWidth="2.4" />
      <path d="M32 52c0 16 12 28 28 28s28-12 28-28" fill="none" stroke={s} strokeWidth="1.8" strokeDasharray="3 5" />
    </g>
  ),
  'lakshmi-coin-lotus': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M60 30c8 12 8 28 0 42-8-14-8-30 0-42z" fill={p} fillOpacity="0.28" stroke={p} strokeWidth="2.2" />
      <path d="M60 72c-16-4-24-18-24-32 10 4 18 14 24 32zM60 72c16-4 24-18 24-32-10 4-18 14-24 32z" fill={s} fillOpacity="0.22" stroke={p} strokeWidth="2" />
      <circle cx="48" cy="82" r="3.5" fill={s} />
      <circle cx="60" cy="85" r="3.5" fill={s} />
      <circle cx="72" cy="82" r="3.5" fill={s} />
    </g>
  ),
  'swan-veena': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Saraswati Veena lute + Hamsa swan scroll */}
      <circle cx="46" cy="72" r="14" fill={p} fillOpacity="0.2" stroke={p} strokeWidth="2.2" />
      <circle cx="76" cy="36" r="8" fill={s} fillOpacity="0.24" stroke={s} strokeWidth="2" />
      <path d="M54 62l20-22" stroke={p} strokeWidth="3.5" />
      <path d="M44 74l32-36" stroke={s} strokeWidth="1.4" />
    </g>
  ),
  'shiva-trishula-damaru': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Authentic Hindu Trishula Trident + Damaru hourglass drum + crescent moon */}
      <path d="M60 22v70M42 36v14c0 10 8 14 18 14s18-4 18-14V36" fill="none" stroke={p} strokeWidth="2.5" />
      <polygon points="52,58 68,58 52,70 68,70" fill={s} fillOpacity="0.32" stroke={s} strokeWidth="1.8" />
      <path d="M74 28a8 8 0 1 0 0 12" fill="none" stroke={s} strokeWidth="1.8" />
    </g>
  ),
  'chakra-conch': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Sudarshana Chakra discus + central spiral */}
      <circle cx="60" cy="60" r="22" fill={p} fillOpacity="0.14" stroke={p} strokeWidth="2.3" strokeDasharray="6 3" />
      <circle cx="60" cy="60" r="9" fill={s} fillOpacity="0.3" stroke={s} strokeWidth="2" />
      <path d="M60 32v10M60 78v10M32 60h10M78 60h10" stroke={p} strokeWidth="2.2" />
    </g>
  ),
  'noose-staff': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Yama Pasha noose + Dharmadanda */}
      <path d="M46 28v62" stroke={p} strokeWidth="2.6" />
      <circle cx="68" cy="54" r="14" fill="none" stroke={s} strokeWidth="2.4" />
      <path d="M68 40V28" stroke={s} strokeWidth="2.2" />
    </g>
  ),

  // === Daidōis (East Asian) ===
  'green-dragon-guandao': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Guan Yu's Qinglong Yanyuedao Green Dragon Crescent Blade */}
      <path d="M42 88L72 34" stroke={p} strokeWidth="2.6" />
      <path d="M68 38c14-14 22-8 18 10-4 14-14 20-20 14l2-24z" fill={s} fillOpacity="0.28" stroke={p} strokeWidth="2.2" />
      <path d="M36 40h22v26l-11-6-11 6V40z" fill={s} fillOpacity="0.22" stroke={s} strokeWidth="1.8" />
    </g>
  ),
  'jingu-circlet': (p, s) => (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* Sun Wukong's Jin'gu Tightening Fillet + Ruyi Jingu Bang staff */}
      <path d="M26 74l68-30" stroke={p} strokeWidth="3.2" />
      <path d="M32 68l4 8M84 42l4 8" stroke={s} strokeWidth="2.4" />
      <path d="M42 56c0-14 36-14 36 0-6-8-14-4-18 4-4-8-12-12-18-4z" fill={s} fillOpacity="0.32" stroke={s} strokeWidth="2.2" />
    </g>
  )
};

export function renderDeityGlyphSvg(
  glyph: GlyphKey,
  primary: string,
  secondary: string
): React.ReactNode {
  return GLYPH_DRAWERS[glyph](primary, secondary);
}
