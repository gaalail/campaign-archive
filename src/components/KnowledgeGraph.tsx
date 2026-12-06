import React, { useRef, useEffect, useState, useMemo, useCallback } from 'react';
import { archiveDb, cleanFlavorText, getCampaignDisplayName, getSpellLevelLabel } from '../utils/archiveUtils';
import { ARCHIVAL_PLATES } from '../utils/archivalPlates';
import { readViewState, writeViewState } from '../utils/viewStateUtils';
import { InlineContent } from './MarkdownView';
import { ArchiveEntry, GraphEdge, GraphNode } from '../types/archive';
import {
  Search,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ExternalLink,
  ArrowRight,
  ArrowLeft,
  ChevronLeft,
  X,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Crosshair,
  GitBranch,
  RefreshCw,
  Route,
  Layers,
  BookOpen
} from 'lucide-react';
import { DeitySymbolCrest } from './DeitySymbolCrest';
import { DeityBackdropLayer, EngravedMotifSvg, resolveDeityAtmosphere } from './DeityBackdrop';
import { resolveEntryAtmosphere } from './character-builder/builderAtmosphere';

interface KnowledgeGraphProps {
  onSelectEntry: (id: string) => void;
  initialFocusId?: string | null;
}

type EdgeType = NonNullable<GraphEdge['type']>;
type NodeShape = 'circle' | 'hexagon' | 'lozenge' | 'diamond' | 'star';

interface NormalizedEdge {
  source: string;
  target: string;
  type: EdgeType;
  weight: number;
  bidirectional?: boolean;
}

interface SimNode extends GraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  visibleDegree: number;
  mass: number;
  color: string;
  shape: NodeShape;
}

interface LayerFilters {
  mentions: boolean;
  subclasses: boolean;
  options: boolean;
  campaigns: boolean;
  pantheons: boolean;
  spells: boolean;
  showOrphans: boolean;
}

interface ForceSettings {
  repelStrength: number;
  linkDistance: number;
  centerPull: number;
  showArrows: boolean;
  labelDensity: number;
}

interface KnowledgeGraphViewState {
  graphMode: 'global' | 'local';
  localDepth: 1 | 2 | 3;
  search: string;
  selectedCategory: string;
  selectedNodeId: string | null;
  activePresetId: string | null;
  layers: LayerFilters;
  forces: ForceSettings;
  zoom: number;
  pan: { x: number; y: number };
}

interface CategoryStyle {
  label: string;
  hex: string;
  swatchClass: string;
  textClass: string;
  topAccentClass: string;
  shape: NodeShape;
  family: 'foundations' | 'sacred' | 'arcana' | 'lore';
}

// Curated museum mineral-ink palette paired with distinct node silhouettes (zero neon rainbow)
const CATEGORY_STYLES: Record<string, CategoryStyle> = {
  classes: {
    label: 'Classes',
    hex: '#e6b35a',
    swatchClass: 'bg-[#e6b35a]',
    textClass: 'text-amber-200',
    topAccentClass: 'border-t-amber-400/75',
    shape: 'hexagon',
    family: 'foundations'
  },
  subclasses: {
    label: 'Subclasses',
    hex: '#d49a45',
    swatchClass: 'bg-[#d49a45]',
    textClass: 'text-amber-300/95',
    topAccentClass: 'border-t-amber-500/65',
    shape: 'circle',
    family: 'foundations'
  },
  'class-options': {
    label: 'Class Options',
    hex: '#b8894a',
    swatchClass: 'bg-[#b8894a]',
    textClass: 'text-amber-200/80',
    topAccentClass: 'border-t-amber-600/60',
    shape: 'circle',
    family: 'foundations'
  },
  'fighting-styles': {
    label: 'Fighting Styles',
    hex: '#c98355',
    swatchClass: 'bg-[#c98355]',
    textClass: 'text-amber-200/90',
    topAccentClass: 'border-t-amber-500/60',
    shape: 'circle',
    family: 'foundations'
  },
  pantheons: {
    label: 'Pantheons',
    hex: '#f3d98b',
    swatchClass: 'bg-[#f3d98b]',
    textClass: 'text-amber-100',
    topAccentClass: 'border-t-amber-300/80',
    shape: 'star',
    family: 'sacred'
  },
  campaigns: {
    label: 'Campaigns',
    hex: '#d9737f',
    swatchClass: 'bg-[#d9737f]',
    textClass: 'text-rose-200',
    topAccentClass: 'border-t-rose-400/75',
    shape: 'lozenge',
    family: 'sacred'
  },
  monsters: {
    label: 'Bestiary',
    hex: '#c2555d',
    swatchClass: 'bg-[#c2555d]',
    textClass: 'text-rose-300',
    topAccentClass: 'border-t-rose-500/75',
    shape: 'diamond',
    family: 'sacred'
  },
  spells: {
    label: 'Spells',
    hex: '#a58ad6',
    swatchClass: 'bg-[#a58ad6]',
    textClass: 'text-violet-200',
    topAccentClass: 'border-t-violet-400/75',
    shape: 'circle',
    family: 'arcana'
  },
  feats: {
    label: 'Feats',
    hex: '#be92d4',
    swatchClass: 'bg-[#be92d4]',
    textClass: 'text-violet-200/90',
    topAccentClass: 'border-t-violet-300/65',
    shape: 'circle',
    family: 'arcana'
  },
  items: {
    label: 'Armory Items',
    hex: '#60a8b0',
    swatchClass: 'bg-[#60a8b0]',
    textClass: 'text-cyan-200',
    topAccentClass: 'border-t-cyan-400/70',
    shape: 'circle',
    family: 'lore'
  },
  races: {
    label: 'Lineages',
    hex: '#72b0a0',
    swatchClass: 'bg-[#72b0a0]',
    textClass: 'text-cyan-200/90',
    topAccentClass: 'border-t-cyan-500/65',
    shape: 'circle',
    family: 'lore'
  },
  backgrounds: {
    label: 'Backgrounds',
    hex: '#bd989b',
    swatchClass: 'bg-[#bd989b]',
    textClass: 'text-rose-100/85',
    topAccentClass: 'border-t-rose-300/55',
    shape: 'circle',
    family: 'lore'
  },
  rules: {
    label: 'Rules',
    hex: '#7ca2bd',
    swatchClass: 'bg-[#7ca2bd]',
    textClass: 'text-cyan-100/85',
    topAccentClass: 'border-t-cyan-400/55',
    shape: 'circle',
    family: 'lore'
  },
  templates: {
    label: 'Templates',
    hex: '#a89f94',
    swatchClass: 'bg-[#a89f94]',
    textClass: 'text-stone-300',
    topAccentClass: 'border-t-stone-500/70',
    shape: 'circle',
    family: 'lore'
  },
  builder: {
    label: 'Builder',
    hex: '#b5aa9c',
    swatchClass: 'bg-[#b5aa9c]',
    textClass: 'text-stone-200',
    topAccentClass: 'border-t-stone-400/70',
    shape: 'circle',
    family: 'lore'
  },
  guide: {
    label: 'Guide',
    hex: '#9c9388',
    swatchClass: 'bg-[#9c9388]',
    textClass: 'text-stone-300',
    topAccentClass: 'border-t-stone-500/70',
    shape: 'circle',
    family: 'lore'
  }
};

const DEFAULT_CAT_STYLE: CategoryStyle = {
  label: 'Archive',
  hex: '#a89f94',
  swatchClass: 'bg-[#a89f94]',
  textClass: 'text-stone-300',
  topAccentClass: 'border-t-amber-500/65',
  shape: 'circle',
  family: 'lore'
};

function getCatStyle(category: string): CategoryStyle {
  return CATEGORY_STYLES[category] || DEFAULT_CAT_STYLE;
}

const CATEGORY_ORDER = [
  'classes',
  'subclasses',
  'class-options',
  'fighting-styles',
  'pantheons',
  'campaigns',
  'monsters',
  'spells',
  'feats',
  'items',
  'races',
  'backgrounds',
  'rules',
  'templates',
  'builder',
  'guide'
];

const LEGEND_FAMILIES: Array<{ id: CategoryStyle['family']; label: string }> = [
  { id: 'foundations', label: 'Foundations' },
  { id: 'sacred', label: 'Sacred & Realms' },
  { id: 'arcana', label: 'Arcana & Talents' },
  { id: 'lore', label: 'Artifacts & Lore' }
];

const EDGE_TYPE_META: Record<
  EdgeType,
  { label: string; hex: string; swatchClass: string; textClass: string; restFactor: number }
> = {
  subclass_of: {
    label: 'Subclass of',
    hex: '#e6b35a',
    swatchClass: 'bg-[#e6b35a]',
    textClass: 'text-amber-300',
    restFactor: 0.72
  },
  option_of: {
    label: 'Class option',
    hex: '#b8894a',
    swatchClass: 'bg-[#b8894a]',
    textClass: 'text-amber-200/85',
    restFactor: 0.85
  },
  campaign_content: {
    label: 'Campaign realm',
    hex: '#d9737f',
    swatchClass: 'bg-[#d9737f]',
    textClass: 'text-rose-300',
    restFactor: 0.95
  },
  domain_synergy: {
    label: 'Domain synergy',
    hex: '#72b0a0',
    swatchClass: 'bg-[#72b0a0]',
    textClass: 'text-cyan-200',
    restFactor: 1.05
  },
  spell_list: {
    label: 'Spell list',
    hex: '#a58ad6',
    swatchClass: 'bg-[#a58ad6]',
    textClass: 'text-violet-300',
    restFactor: 1.18
  },
  deity_of: {
    label: 'Divine patronage',
    hex: '#f3d98b',
    swatchClass: 'bg-[#f3d98b]',
    textClass: 'text-amber-100',
    restFactor: 1.28
  },
  mention: {
    label: 'Cross-reference',
    hex: '#7ca2bd',
    swatchClass: 'bg-[#7ca2bd]',
    textClass: 'text-cyan-200/90',
    restFactor: 1.0
  }
};

const LAYER_TOGGLE_ITEMS: Array<{ key: keyof LayerFilters; label: string; swatchClass: string }> = [
  { key: 'mentions', label: 'Cross-references', swatchClass: 'bg-[#7ca2bd]' },
  { key: 'subclasses', label: 'Subclasses', swatchClass: 'bg-[#e6b35a]' },
  { key: 'options', label: 'Class Options', swatchClass: 'bg-[#b8894a]' },
  { key: 'campaigns', label: 'Campaign Realms', swatchClass: 'bg-[#d9737f]' },
  { key: 'pantheons', label: 'Pantheons & Domains', swatchClass: 'bg-[#f3d98b]' },
  { key: 'spells', label: 'Spell Lists', swatchClass: 'bg-[#a58ad6]' },
  { key: 'showOrphans', label: 'Unlinked Entries', swatchClass: 'bg-stone-500' }
];

function edgeMatchesLayers(type: EdgeType, layers: LayerFilters): boolean {
  switch (type) {
    case 'mention':
      return layers.mentions;
    case 'subclass_of':
      return layers.subclasses;
    case 'option_of':
      return layers.options;
    case 'campaign_content':
      return layers.campaigns;
    case 'domain_synergy':
    case 'deity_of':
      return layers.pantheons;
    case 'spell_list':
      return layers.spells;
    default:
      return true;
  }
}

function getEdgeStyleDistance(type: EdgeType, baseDistance: number): number {
  return baseDistance * (EDGE_TYPE_META[type]?.restFactor ?? 1.0);
}

// Precompute immutable archive lookup tables once outside component renders
const ALL_GRAPH_NODES: GraphNode[] = archiveDb.graph.nodes;
const NODE_BY_ID = new Map<string, GraphNode>(ALL_GRAPH_NODES.map(n => [n.id, n]));
const ENTRY_BY_ID = new Map<string, ArchiveEntry>(archiveDb.entries.map(e => [e.id, e]));
const ACTIVE_CATEGORY_ORDER = CATEGORY_ORDER.filter(cat => ALL_GRAPH_NODES.some(n => n.category === cat));

const ALL_NORMALIZED_EDGES: NormalizedEdge[] = archiveDb.graph.edges
  .map(e => ({
    source: typeof e.source === 'string' ? e.source : e.source?.id || '',
    target: typeof e.target === 'string' ? e.target : e.target?.id || '',
    type: (e.type || 'mention') as EdgeType,
    weight: e.weight || 1,
    bidirectional: e.bidirectional
  }))
  .filter(e => e.source && e.target && e.source !== e.target && NODE_BY_ID.has(e.source) && NODE_BY_ID.has(e.target));

const FULL_ADJACENCY = (() => {
  const map = new Map<string, Array<{ neighbor: string; edge: NormalizedEdge; outgoing: boolean }>>();
  for (const edge of ALL_NORMALIZED_EDGES) {
    if (!map.has(edge.source)) map.set(edge.source, []);
    if (!map.has(edge.target)) map.set(edge.target, []);
    map.get(edge.source)!.push({ neighbor: edge.target, edge, outgoing: true });
    map.get(edge.target)!.push({ neighbor: edge.source, edge, outgoing: false });
  }
  return map;
})();

function describeEdgeStep(edge: NormalizedEdge, outgoing: boolean): string {
  switch (edge.type) {
    case 'subclass_of':
      return outgoing ? 'subclass of' : 'has subclass';
    case 'option_of':
      return outgoing ? 'option for' : 'grants option';
    case 'campaign_content':
      return outgoing ? 'part of realm' : 'contains';
    case 'domain_synergy':
      return outgoing ? 'favors archetype' : 'favored by';
    case 'spell_list':
      return outgoing ? 'on spell list of' : 'casts';
    case 'deity_of':
      return outgoing ? 'worshipped in' : 'patron deity';
    case 'mention':
    default:
      return edge.bidirectional ? 'mutual link' : outgoing ? 'references' : 'referenced by';
  }
}

interface PathHop {
  nodeId: string;
  viaEdge?: NormalizedEdge;
  viaLabel?: string;
}

interface TracedPath {
  hops: PathHop[];
  usedHiddenLayers: boolean;
}

function findShortestPath(
  startId: string,
  endId: string,
  layers: LayerFilters
): TracedPath | null {
  if (startId === endId) return { hops: [{ nodeId: startId }], usedHiddenLayers: false };

  const bfs = (respectLayers: boolean): PathHop[] | null => {
    const visited = new Set<string>([startId]);
    const parent = new Map<string, { prev: string; edge: NormalizedEdge; outgoing: boolean }>();
    const queue: string[] = [startId];
    let cursor = 0;

    while (cursor < queue.length) {
      const current = queue[cursor++];
      const links = FULL_ADJACENCY.get(current) || [];
      for (const link of links) {
        if (respectLayers && !edgeMatchesLayers(link.edge.type, layers)) continue;
        if (visited.has(link.neighbor)) continue;
        visited.add(link.neighbor);
        parent.set(link.neighbor, { prev: current, edge: link.edge, outgoing: link.outgoing });
        if (link.neighbor === endId) {
          const chain: PathHop[] = [];
          let cur: string | undefined = endId;
          while (cur) {
            const p = parent.get(cur);
            if (p) {
              chain.push({
                nodeId: cur,
                viaEdge: p.edge,
                viaLabel: describeEdgeStep(p.edge, p.outgoing)
              });
              cur = p.prev;
            } else {
              chain.push({ nodeId: cur });
              cur = undefined;
            }
          }
          chain.reverse();
          return chain;
        }
        queue.push(link.neighbor);
      }
    }
    return null;
  };

  const activeChain = bfs(true);
  if (activeChain) return { hops: activeChain, usedHiddenLayers: false };

  const fullChain = bfs(false);
  if (fullChain) return { hops: fullChain, usedHiddenLayers: true };

  return null;
}

interface GraphPreset {
  id: string;
  label: string;
  description: string;
  mode: 'global' | 'local';
  category: string;
  focusId: string | null;
  localDepth?: 1 | 2 | 3;
  plateKey: keyof typeof ARCHIVAL_PLATES;
  layers: LayerFilters;
}

const STRAHD_HOME_NODE_ID =
  ALL_GRAPH_NODES.find(n => n.id === 'campaigns/curse-of-strahd/index')?.id ||
  ALL_GRAPH_NODES.find(n => n.id.startsWith('campaigns/curse-of-strahd'))?.id ||
  null;

const RAGOLVEK_HOME_NODE_ID =
  ALL_GRAPH_NODES.find(n => n.id === 'campaigns/ra-golvek/index')?.id ||
  ALL_GRAPH_NODES.find(n => n.id.startsWith('campaigns/ra-golvek'))?.id ||
  null;

const VYRUN_HOME_NODE_ID =
  ALL_GRAPH_NODES.find(n => n.id === 'campaigns/vyrun/index')?.id ||
  ALL_GRAPH_NODES.find(n => n.id.startsWith('campaigns/vyrun'))?.id ||
  null;

const GRAPH_PRESETS: GraphPreset[] = [
  {
    id: 'all-connected',
    label: 'All Connected',
    description: 'Highest-degree interconnected entries across the entire codex',
    mode: 'global',
    category: 'all',
    focusId: null,
    plateKey: 'graphAtlas',
    layers: { mentions: true, subclasses: true, options: true, campaigns: true, pantheons: true, spells: false, showOrphans: false }
  },
  {
    id: 'ra-golvek-atlas',
    label: 'Ra Gol’vek',
    description: 'Cosmology, factions, divine portfolios, and bridged realms of Ra Gol’vek',
    mode: RAGOLVEK_HOME_NODE_ID ? 'local' : 'global',
    category: 'all',
    focusId: RAGOLVEK_HOME_NODE_ID,
    localDepth: 1,
    plateKey: 'raGolvek',
    layers: { mentions: true, subclasses: true, options: false, campaigns: true, pantheons: true, spells: false, showOrphans: false }
  },
  {
    id: 'strahd-web',
    label: 'Curse of Strahd',
    description: 'Barovian lore, alterations to magic, bestiary, and Ravenloft ties',
    mode: STRAHD_HOME_NODE_ID ? 'local' : 'global',
    category: 'all',
    focusId: STRAHD_HOME_NODE_ID,
    localDepth: 2,
    plateKey: 'barovia',
    layers: { mentions: true, subclasses: true, options: false, campaigns: true, pantheons: true, spells: false, showOrphans: false }
  },
  {
    id: 'vyrun-frontier',
    label: 'Vyrun',
    description: 'The Old Frontier, megaliths, borderlands, and reawakened powers',
    mode: VYRUN_HOME_NODE_ID ? 'local' : 'global',
    category: 'all',
    focusId: VYRUN_HOME_NODE_ID,
    localDepth: 2,
    plateKey: 'vyrun',
    layers: { mentions: true, subclasses: true, options: false, campaigns: true, pantheons: true, spells: false, showOrphans: false }
  },
  {
    id: 'pantheons-domains',
    label: 'Pantheons & Domains',
    description: 'Deities, sacred domains, campaign religions, and favored archetypes',
    mode: 'global',
    category: 'pantheons',
    focusId: null,
    plateKey: 'pantheonSanctuary',
    layers: { mentions: true, subclasses: true, options: false, campaigns: true, pantheons: true, spells: false, showOrphans: false }
  },
  {
    id: 'class-subclass-tree',
    label: 'Classes & Archetypes',
    description: 'Base classes mapped directly to their subclasses and oaths',
    mode: 'global',
    category: 'classes',
    focusId: null,
    plateKey: 'classArmory',
    layers: { mentions: false, subclasses: true, options: false, campaigns: false, pantheons: false, spells: false, showOrphans: false }
  },
  {
    id: 'arcane-spell-ecosystem',
    label: 'Spell Ecosystem',
    description: 'Spells linked across classes, patrons, domains, and lore',
    mode: 'global',
    category: 'spells',
    focusId: null,
    plateKey: 'classArcane',
    layers: { mentions: true, subclasses: true, options: false, campaigns: false, pantheons: false, spells: true, showOrphans: false }
  }
];

function edgeKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

function deterministicCurveSign(source: string, target: string): number {
  let hash = 0;
  const key = source + '|' + target;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return hash % 2 === 0 ? 1 : -1;
}

function computeQuadraticControl(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  curvature: number,
  sign: number
): { cx: number; cy: number } {
  const mx = (sx + tx) * 0.5;
  const my = (sy + ty) * 0.5;
  const dx = tx - sx;
  const dy = ty - sy;
  const len = Math.hypot(dx, dy) || 1;
  const offset = Math.min(48, len * curvature) * sign;
  return {
    cx: mx - (dy / len) * offset,
    cy: my + (dx / len) * offset
  };
}

function stepForceSimulation(
  nodes: SimNode[],
  edges: NormalizedEdge[],
  nodeMap: Map<string, SimNode>,
  width: number,
  height: number,
  forces: ForceSettings,
  draggedNode: SimNode | null,
  alpha: number
) {
  const count = nodes.length;
  if (count === 0) return;

  const centerX = width / 2;
  const centerY = height / 2;
  const maxRepelDist = 520;
  const maxRepelDistSq = maxRepelDist * maxRepelDist;

  // 1. Coulomb repulsion + minimum spacing collision forces
  for (let i = 0; i < count; i++) {
    const a = nodes[i];
    for (let j = i + 1; j < count; j++) {
      const b = nodes[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let distSq = dx * dx + dy * dy;

      if (distSq < 0.01) {
        const angle = ((i * 7 + j * 13) % 360) * (Math.PI / 180);
        dx = Math.cos(angle) * 1.5;
        dy = Math.sin(angle) * 1.5;
        distSq = dx * dx + dy * dy;
      }

      if (distSq > maxRepelDistSq) continue;

      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;

      const repulseMag = (forces.repelStrength * alpha * (a.mass + b.mass) * 0.45) / (distSq + 180);
      if (a !== draggedNode) {
        a.vx -= nx * repulseMag;
        a.vy -= ny * repulseMag;
      }
      if (b !== draggedNode) {
        b.vx += nx * repulseMag;
        b.vy += ny * repulseMag;
      }

      const minSpacing = a.radius + b.radius + 26 + (a.visibleDegree >= 10 || b.visibleDegree >= 10 ? 10 : 0);
      if (dist < minSpacing) {
        const overlap = minSpacing - dist;
        const push = overlap * 0.34;
        if (a !== draggedNode && b !== draggedNode) {
          const totalMass = a.mass + b.mass;
          const shareA = b.mass / totalMass;
          const shareB = a.mass / totalMass;
          a.x -= nx * push * shareA;
          a.y -= ny * push * shareA;
          b.x += nx * push * shareB;
          b.y += ny * push * shareB;
          a.vx -= nx * overlap * 0.08;
          a.vy -= ny * overlap * 0.08;
          b.vx += nx * overlap * 0.08;
          b.vy += ny * overlap * 0.08;
        } else if (a !== draggedNode) {
          a.x -= nx * overlap * 0.55;
          a.y -= ny * overlap * 0.55;
        } else if (b !== draggedNode) {
          b.x += nx * overlap * 0.55;
          b.y += ny * overlap * 0.55;
        }
      }
    }
  }

  // 2. Degree-damped link springs
  for (const edge of edges) {
    const s = nodeMap.get(edge.source);
    const t = nodeMap.get(edge.target);
    if (!s || !t) continue;

    const dx = t.x - s.x;
    const dy = t.y - s.y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    const restLen = getEdgeStyleDistance(edge.type, forces.linkDistance) + (s.radius + t.radius) * 0.6;
    const minDeg = Math.max(1, Math.min(s.visibleDegree, t.visibleDegree));
    const stiffness = (0.042 * alpha) / Math.sqrt(minDeg);
    const force = (dist - restLen) * stiffness;
    const fx = (dx / dist) * force;
    const fy = (dy / dist) * force;

    if (s !== draggedNode) {
      s.vx += fx;
      s.vy += fy;
    }
    if (t !== draggedNode) {
      t.vx -= fx;
      t.vy -= fy;
    }
  }

  // 3. Gentle centering gravity + viscous damping
  const gravity = forces.centerPull * 0.0014 * alpha;
  for (const n of nodes) {
    if (n === draggedNode) continue;
    n.vx += (centerX - n.x) * gravity;
    n.vy += (centerY - n.y) * gravity;
    n.vx *= 0.78;
    n.vy *= 0.78;

    const speed = Math.hypot(n.vx, n.vy);
    if (speed > 18) {
      n.vx = (n.vx / speed) * 18;
      n.vy = (n.vy / speed) * 18;
    }

    n.x += n.vx;
    n.y += n.vy;

    if (!Number.isFinite(n.x)) n.x = centerX;
    if (!Number.isFinite(n.y)) n.y = centerY;
  }
}

function traceNodeShape(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, shape: NodeShape) {
  ctx.beginPath();
  if (shape === 'hexagon') {
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 3) * i - Math.PI / 6;
      const px = x + Math.cos(ang) * r * 1.12;
      const py = y + Math.sin(ang) * r * 1.12;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (shape === 'lozenge') {
    const k = r * 1.2;
    ctx.moveTo(x, y - k);
    ctx.lineTo(x + k, y);
    ctx.lineTo(x, y + k);
    ctx.lineTo(x - k, y);
    ctx.closePath();
  } else if (shape === 'diamond') {
    const rx = r * 1.02;
    const ry = r * 1.28;
    ctx.moveTo(x, y - ry);
    ctx.lineTo(x + rx, y);
    ctx.lineTo(x, y + ry);
    ctx.lineTo(x - rx, y);
    ctx.closePath();
  } else {
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }
}

function drawCurvedArrowHead(
  ctx: CanvasRenderingContext2D,
  ctrlX: number,
  ctrlY: number,
  toX: number,
  toY: number,
  targetRadius: number,
  zoom: number,
  color: string
) {
  const dx = toX - ctrlX;
  const dy = toY - ctrlY;
  const dist = Math.hypot(dx, dy);
  if (dist < targetRadius + 8 / zoom) return;

  const angle = Math.atan2(dy, dx);
  const tipDist = targetRadius + 3.2 / zoom;
  const tipX = toX - Math.cos(angle) * tipDist;
  const tipY = toY - Math.sin(angle) * tipDist;
  const headLen = Math.max(4.5, Math.min(8.5, 7 / Math.sqrt(zoom)));

  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(
    tipX - headLen * Math.cos(angle - Math.PI / 7.5),
    tipY - headLen * Math.sin(angle - Math.PI / 7.5)
  );
  ctx.lineTo(
    tipX - headLen * Math.cos(angle + Math.PI / 7.5),
    tipY - headLen * Math.sin(angle + Math.PI / 7.5)
  );
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawAstrolabeReticle(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  zoom: number,
  isLocal: boolean,
  localDepth: 1 | 2 | 3
) {
  ctx.save();
  const inv = 1 / Math.max(0.28, zoom);

  // Subtle radial cardinal hairlines
  const maxR = isLocal ? (localDepth === 1 ? 260 : localDepth === 2 ? 420 : 560) : 820;
  ctx.strokeStyle = 'rgba(214, 174, 108, 0.065)';
  ctx.lineWidth = 0.85 * inv;
  ctx.beginPath();
  ctx.moveTo(originX - maxR, originY);
  ctx.lineTo(originX + maxR, originY);
  ctx.moveTo(originX, originY - maxR);
  ctx.lineTo(originX, originY + maxR);
  ctx.stroke();

  // Diagonal 45-degree faint bearings
  const diag = maxR * 0.68;
  ctx.strokeStyle = 'rgba(214, 174, 108, 0.032)';
  ctx.beginPath();
  ctx.moveTo(originX - diag, originY - diag);
  ctx.lineTo(originX + diag, originY + diag);
  ctx.moveTo(originX + diag, originY - diag);
  ctx.lineTo(originX - diag, originY + diag);
  ctx.stroke();

  // Concentric engraved brass rings
  const rings = isLocal
    ? [155, 275, 395].slice(0, localDepth)
    : [165, 330, 510, 720];

  rings.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(originX, originY, r, 0, Math.PI * 2);
    ctx.strokeStyle =
      isLocal
        ? idx === 0
          ? 'rgba(230, 179, 90, 0.14)'
          : 'rgba(214, 174, 108, 0.085)'
        : idx % 2 === 1
          ? 'rgba(214, 174, 108, 0.085)'
          : 'rgba(214, 174, 108, 0.048)';
    ctx.lineWidth = (isLocal && idx === 0 ? 1.05 : 0.8) * inv;
    if (isLocal && idx > 0) {
      ctx.setLineDash([4 * inv, 6 * inv]);
    } else {
      ctx.setLineDash([]);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Degree tick marks on primary brass ring
    if ((isLocal && idx === localDepth - 1) || (!isLocal && (idx === 1 || idx === 2))) {
      ctx.strokeStyle = 'rgba(214, 174, 108, 0.12)';
      ctx.lineWidth = 0.75 * inv;
      for (let deg = 0; deg < 360; deg += 15) {
        const rad = (deg * Math.PI) / 180;
        const tickLen = (deg % 45 === 0 ? 7 : 3.5) * inv;
        ctx.beginPath();
        ctx.moveTo(originX + Math.cos(rad) * r, originY + Math.sin(rad) * r);
        ctx.lineTo(originX + Math.cos(rad) * (r + tickLen), originY + Math.sin(rad) * (r + tickLen));
        ctx.stroke();
      }
    }

    // Subtle Roman orbital label in Local mode
    if (isLocal && zoom >= 0.35) {
      const roman = idx === 0 ? 'I · Direct' : idx === 1 ? 'II · 2 Hops' : 'III · 3 Hops';
      ctx.font = `500 ${Math.max(8.5, 9.5 * inv)}px "Cinzel", Georgia, serif`;
      ctx.fillStyle = 'rgba(230, 179, 90, 0.32)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(roman, originX, originY - r - 4 * inv);
    }
  });

  ctx.restore();
}

const CategoryGlyph: React.FC<{ style: CategoryStyle; className?: string }> = ({ style, className = 'w-2.5 h-2.5' }) => {
  if (style.shape === 'hexagon') {
    return (
      <svg viewBox="0 0 12 12" className={`${className} shrink-0`} aria-hidden="true">
        <polygon points="6,0.8 10.6,3.4 10.6,8.6 6,11.2 1.4,8.6 1.4,3.4" fill={style.hex} />
      </svg>
    );
  }
  if (style.shape === 'lozenge') {
    return (
      <svg viewBox="0 0 12 12" className={`${className} shrink-0`} aria-hidden="true">
        <polygon points="6,0.8 11.2,6 6,11.2 0.8,6" fill={style.hex} />
      </svg>
    );
  }
  if (style.shape === 'diamond') {
    return (
      <svg viewBox="0 0 12 12" className={`${className} shrink-0`} aria-hidden="true">
        <polygon points="6,0.6 10.1,6 6,11.4 1.9,6" fill={style.hex} />
      </svg>
    );
  }
  if (style.shape === 'star') {
    return (
      <svg viewBox="0 0 12 12" className={`${className} shrink-0`} aria-hidden="true">
        <path d="M6 0.4 L7.4 4.6 L11.6 6 L7.4 7.4 L6 11.6 L4.6 7.4 L0.4 6 L4.6 4.6 Z" fill={style.hex} />
      </svg>
    );
  }
  return <span className={`inline-block w-2 h-2 rounded-full shrink-0 ${style.swatchClass}`} aria-hidden="true" />;
};

export const KnowledgeGraph: React.FC<KnowledgeGraphProps> = ({ onSelectEntry, initialFocusId }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const hasInitialFocus = Boolean(initialFocusId && NODE_BY_ID.has(initialFocusId));
  const [savedView] = useState<KnowledgeGraphViewState | null>(() =>
    readViewState<KnowledgeGraphViewState | null>('knowledge_graph', null)
  );
  const shouldPreserveRestoredViewportRef = useRef<boolean>(Boolean(!hasInitialFocus && savedView));

  const [graphMode, setGraphMode] = useState<'global' | 'local'>(
    hasInitialFocus ? 'local' : savedView?.graphMode || 'global'
  );
  const [localDepth, setLocalDepth] = useState<1 | 2 | 3>(savedView?.localDepth || 2);
  const [search, setSearch] = useState(hasInitialFocus ? '' : savedView?.search || '');
  const [selectedCategory, setSelectedCategory] = useState<string>(
    hasInitialFocus ? 'all' : savedView?.selectedCategory || 'all'
  );
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    hasInitialFocus ? (initialFocusId || null) : (savedView?.selectedNodeId ?? null)
  );
  const [selectionHistory, setSelectionHistory] = useState<string[]>([]);
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);
  const [showForcesPanel, setShowForcesPanel] = useState(false);
  const [showLegend, setShowLegend] = useState(true);
  const [expandedViewport, setExpandedViewport] = useState(false);
  const [connectionFilter, setConnectionFilter] = useState('');

  // Shortest-path tracer state
  const [showPathPanel, setShowPathPanel] = useState(false);
  const [pathQuery, setPathQuery] = useState('');
  const [pathTargetId, setPathTargetId] = useState<string | null>(null);

  const [activePresetId, setActivePresetId] = useState<string | null>(
    hasInitialFocus ? null : (savedView ? savedView.activePresetId : 'all-connected')
  );
  const [layoutVersion, setLayoutVersion] = useState(0);

  const [layers, setLayers] = useState<LayerFilters>(() =>
    hasInitialFocus
      ? {
          mentions: true,
          subclasses: true,
          options: true,
          campaigns: true,
          pantheons: true,
          spells: true,
          showOrphans: false
        }
      : savedView?.layers || {
          mentions: true,
          subclasses: true,
          options: true,
          campaigns: true,
          pantheons: true,
          spells: false,
          showOrphans: false
        }
  );

  const [forces, setForces] = useState<ForceSettings>(() =>
    savedView?.forces || {
      repelStrength: 340,
      linkDistance: 120,
      centerPull: 1.0,
      showArrows: true,
      labelDensity: 1.0
    }
  );

  const [zoom, setZoom] = useState(() => (hasInitialFocus ? 1 : savedView?.zoom ?? 1));
  const [pan, setPan] = useState<{ x: number; y: number }>(() =>
    hasInitialFocus ? { x: 0, y: 0 } : savedView?.pan || { x: 0, y: 0 }
  );

  // Navigate to a node while optionally recording breadcrumb history
  const selectNodeWithHistory = useCallback((nextId: string | null, pushHistory = true) => {
    setSelectedNodeId(prev => {
      if (pushHistory && prev && nextId && prev !== nextId) {
        setSelectionHistory(hist => [...hist.slice(-14), prev]);
      }
      if (!nextId) {
        setSelectionHistory([]);
        setShowPathPanel(false);
        setPathTargetId(null);
        setPathQuery('');
      }
      return nextId;
    });
    setConnectionFilter('');
  }, []);

  const stepBackHistory = useCallback(() => {
    setSelectionHistory(hist => {
      if (hist.length === 0) return hist;
      const previous = hist[hist.length - 1];
      setSelectedNodeId(previous);
      setConnectionFilter('');
      return hist.slice(0, -1);
    });
  }, []);

  // Compute active traced path if selectedNodeId + pathTargetId are set
  const tracedPath = useMemo(() => {
    if (!selectedNodeId || !pathTargetId) return null;
    if (!NODE_BY_ID.has(selectedNodeId) || !NODE_BY_ID.has(pathTargetId)) return null;
    return findShortestPath(selectedNodeId, pathTargetId, layers);
  }, [selectedNodeId, pathTargetId, layers]);

  const pathNodeIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    if (tracedPath) {
      tracedPath.hops.forEach((hop, idx) => map.set(hop.nodeId, idx + 1));
    }
    return map;
  }, [tracedPath]);

  const pathEdgeKeySet = useMemo(() => {
    const set = new Set<string>();
    if (tracedPath) {
      for (let i = 1; i < tracedPath.hops.length; i++) {
        set.add(edgeKey(tracedPath.hops[i - 1].nodeId, tracedPath.hops[i].nodeId));
      }
    }
    return set;
  }, [tracedPath]);

  // Sync refs so the render loop reads live state without restarting physics
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  const hoveredRef = useRef(hoveredNodeId);
  const selectedRef = useRef(selectedNodeId);
  const forcesRef = useRef(forces);
  const graphModeRef = useRef(graphMode);
  const localDepthRef = useRef(localDepth);
  const searchMatchesRef = useRef<Set<string>>(new Set());
  const pathNodeMapRef = useRef<Map<string, number>>(new Map());
  const pathEdgeSetRef = useRef<Set<string>>(new Set());

  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  useEffect(() => { panRef.current = pan; }, [pan]);
  useEffect(() => { hoveredRef.current = hoveredNodeId; }, [hoveredNodeId]);
  useEffect(() => { selectedRef.current = selectedNodeId; }, [selectedNodeId]);
  useEffect(() => { forcesRef.current = forces; }, [forces]);
  useEffect(() => { graphModeRef.current = graphMode; }, [graphMode]);
  useEffect(() => { localDepthRef.current = localDepth; }, [localDepth]);
  useEffect(() => { pathNodeMapRef.current = pathNodeIndexMap; }, [pathNodeIndexMap]);
  useEffect(() => { pathEdgeSetRef.current = pathEdgeKeySet; }, [pathEdgeKeySet]);

  // Persist KnowledgeGraph state across navigation
  useEffect(() => {
    writeViewState<KnowledgeGraphViewState>('knowledge_graph', {
      graphMode,
      localDepth,
      search,
      selectedCategory,
      selectedNodeId,
      activePresetId,
      layers,
      forces,
      zoom,
      pan
    });
  }, [graphMode, localDepth, search, selectedCategory, selectedNodeId, activePresetId, layers, forces, zoom, pan]);

  // Autofocus target node if navigated from an entry page
  const prevInitialFocusRef = useRef<string | null | undefined>(initialFocusId);
  useEffect(() => {
    if (initialFocusId && NODE_BY_ID.has(initialFocusId) && prevInitialFocusRef.current !== initialFocusId) {
      shouldPreserveRestoredViewportRef.current = false;
      setSelectedNodeId(initialFocusId);
      setSelectionHistory([]);
      setPathTargetId(null);
      setShowPathPanel(false);
      setGraphMode('local');
      setSelectedCategory('all');
      setSearch('');
      setActivePresetId(null);
      setLayers(prev => ({ ...prev, spells: true }));
    }
    prevInitialFocusRef.current = initialFocusId;
  }, [initialFocusId]);

  // Keyboard Escape clears active path or closes panels gracefully
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (pathTargetId || showPathPanel) {
        setPathTargetId(null);
        setShowPathPanel(false);
        setPathQuery('');
      } else if (showFiltersPanel || showForcesPanel) {
        setShowFiltersPanel(false);
        setShowForcesPanel(false);
      } else if (selectedNodeId && graphMode === 'global') {
        selectNodeWithHistory(null, false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pathTargetId, showPathPanel, showFiltersPanel, showForcesPanel, selectedNodeId, graphMode, selectNodeWithHistory]);

  // Pointer & simulation refs
  const isDraggingCanvas = useRef(false);
  const draggedNode = useRef<SimNode | null>(null);
  const dragStart = useRef({ x: 0, y: 0 });
  const pointerDownPos = useRef({ x: 0, y: 0 });
  const pointerMoveDist = useRef(0);
  const simAlpha = useRef(1);
  const simNodesRef = useRef<SimNode[]>([]);
  const prefersReducedMotion = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    []
  );

  // Active edges matching selected relationship layers
  const layerEdges = useMemo(() => {
    return ALL_NORMALIZED_EDGES.filter(e => edgeMatchesLayers(e.type, layers));
  }, [layers]);

  // Adjacency across active layerEdges
  const layerAdjacency = useMemo(() => {
    const adj = new Map<string, Set<string>>();
    for (const e of layerEdges) {
      if (!adj.has(e.source)) adj.set(e.source, new Set());
      if (!adj.has(e.target)) adj.set(e.target, new Set());
      adj.get(e.source)!.add(e.target);
      adj.get(e.target)!.add(e.source);
    }
    return adj;
  }, [layerEdges]);

  const searchQuery = search.trim().toLowerCase();

  const searchMatchedNodes = useMemo(() => {
    if (!searchQuery) return [];
    return ALL_GRAPH_NODES.filter(n =>
      n.title.toLowerCase().includes(searchQuery) ||
      (n.parentClass && n.parentClass.toLowerCase().includes(searchQuery)) ||
      (n.category && n.category.replace('-', ' ').toLowerCase().includes(searchQuery)) ||
      (n.source && n.source.toLowerCase().includes(searchQuery))
    ).sort((a, b) => {
      const aExact = a.title.toLowerCase().startsWith(searchQuery) ? 1 : 0;
      const bExact = b.title.toLowerCase().startsWith(searchQuery) ? 1 : 0;
      if (aExact !== bExact) return bExact - aExact;
      return (layerAdjacency.get(b.id)?.size || 0) - (layerAdjacency.get(a.id)?.size || 0);
    });
  }, [searchQuery, layerAdjacency]);

  const pathCandidateNodes = useMemo(() => {
    const q = pathQuery.trim().toLowerCase();
    if (!q) return [];
    return ALL_GRAPH_NODES.filter(
      n =>
        n.id !== selectedNodeId &&
        (n.title.toLowerCase().includes(q) ||
          (n.parentClass && n.parentClass.toLowerCase().includes(q)))
    )
      .sort((a, b) => {
        const aExact = a.title.toLowerCase().startsWith(q) ? 1 : 0;
        const bExact = b.title.toLowerCase().startsWith(q) ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
        return b.linkCount - a.linkCount;
      })
      .slice(0, 7);
  }, [pathQuery, selectedNodeId]);

  const searchMatchIds = useMemo(() => {
    const set = new Set(searchMatchedNodes.map(n => n.id));
    searchMatchesRef.current = set;
    return set;
  }, [searchMatchedNodes]);

  // Compute visible nodes and edges cleanly for Global or Local mode
  const { visibleNodes, visibleEdges, degreeInView, categoryCountsInView } = useMemo(() => {
    const pickedIds = new Set<string>();

    if (graphMode === 'local' && selectedNodeId && NODE_BY_ID.has(selectedNodeId)) {
      const visited = new Map<string, number>();
      const queue: Array<{ id: string; depth: number }> = [{ id: selectedNodeId, depth: 0 }];
      visited.set(selectedNodeId, 0);

      const LOCAL_CAP = 200;
      let cursor = 0;
      while (cursor < queue.length && visited.size < LOCAL_CAP) {
        const current = queue[cursor++];
        if (current.depth >= localDepth) continue;

        const neighbors = Array.from(layerAdjacency.get(current.id) || []);
        neighbors.sort((a, b) => (layerAdjacency.get(b)?.size || 0) - (layerAdjacency.get(a)?.size || 0));

        for (const nbr of neighbors) {
          if (!visited.has(nbr)) {
            if (selectedCategory !== 'all') {
              const nbrNode = NODE_BY_ID.get(nbr);
              if (nbrNode && nbrNode.category !== selectedCategory && current.depth >= 1) continue;
            }
            visited.set(nbr, current.depth + 1);
            queue.push({ id: nbr, depth: current.depth + 1 });
            if (visited.size >= LOCAL_CAP) break;
          }
        }
      }

      for (const id of visited.keys()) pickedIds.add(id);
      for (const m of searchMatchedNodes.slice(0, 12)) {
        pickedIds.add(m.id);
      }
    } else {
      let pool = ALL_GRAPH_NODES.slice();

      if (selectedCategory !== 'all') {
        const categoryMatches = pool.filter(n => n.category === selectedCategory);
        const catSet = new Set(categoryMatches.map(n => n.id));
        const contextIds = new Set<string>();
        for (const n of categoryMatches.slice(0, 100)) {
          for (const nbr of layerAdjacency.get(n.id) || []) {
            if (!catSet.has(nbr)) contextIds.add(nbr);
          }
        }
        pool = pool.filter(
          n => catSet.has(n.id) || (contextIds.has(n.id) && (layerAdjacency.get(n.id)?.size || 0) >= 2)
        );
      }

      if (searchQuery) {
        const searchCluster = new Set<string>();
        for (const m of searchMatchedNodes.slice(0, 40)) {
          searchCluster.add(m.id);
          for (const nbr of layerAdjacency.get(m.id) || []) {
            searchCluster.add(nbr);
          }
        }
        pool = pool.filter(n => searchCluster.has(n.id));
      } else if (!layers.showOrphans) {
        pool = pool.filter(n => (layerAdjacency.get(n.id)?.size || 0) > 0);
      }

      pool.sort((a, b) => {
        const aMatch = searchMatchIds.has(a.id) ? 10000 : 0;
        const bMatch = searchMatchIds.has(b.id) ? 10000 : 0;
        const aDeg = layerAdjacency.get(a.id)?.size || 0;
        const bDeg = layerAdjacency.get(b.id)?.size || 0;
        return bMatch + bDeg - (aMatch + aDeg);
      });

      const GLOBAL_CAP = 260;
      for (const n of pool.slice(0, GLOBAL_CAP)) {
        pickedIds.add(n.id);
      }

      if (selectedNodeId && NODE_BY_ID.has(selectedNodeId)) {
        pickedIds.add(selectedNodeId);
        for (const nbr of Array.from(layerAdjacency.get(selectedNodeId) || []).slice(0, 28)) {
          pickedIds.add(nbr);
        }
      }
    }

    // Guarantee every hop in an active traced path stays visible on the canvas
    if (tracedPath) {
      for (const hop of tracedPath.hops) {
        pickedIds.add(hop.nodeId);
      }
    }

    const vEdges = layerEdges.filter(e => pickedIds.has(e.source) && pickedIds.has(e.target));

    // If a traced path bridged through a hidden layer edge, inject those path edges so the chain is unbroken
    if (tracedPath && tracedPath.usedHiddenLayers) {
      const existing = new Set(vEdges.map(e => edgeKey(e.source, e.target)));
      for (let i = 1; i < tracedPath.hops.length; i++) {
        const via = tracedPath.hops[i].viaEdge;
        if (via && !existing.has(edgeKey(via.source, via.target))) {
          vEdges.push(via);
          existing.add(edgeKey(via.source, via.target));
        }
      }
    }

    const degMap = new Map<string, number>();
    for (const e of vEdges) {
      degMap.set(e.source, (degMap.get(e.source) || 0) + 1);
      degMap.set(e.target, (degMap.get(e.target) || 0) + 1);
    }

    const vNodes = Array.from(pickedIds)
      .map(id => NODE_BY_ID.get(id))
      .filter((n): n is GraphNode => Boolean(n));

    const catCounts = new Map<string, number>();
    for (const n of vNodes) {
      catCounts.set(n.category, (catCounts.get(n.category) || 0) + 1);
    }

    return {
      visibleNodes: vNodes,
      visibleEdges: vEdges,
      degreeInView: degMap,
      categoryCountsInView: catCounts
    };
  }, [
    graphMode,
    selectedNodeId,
    localDepth,
    layerEdges,
    layerAdjacency,
    selectedCategory,
    searchQuery,
    searchMatchedNodes,
    searchMatchIds,
    layers.showOrphans,
    tracedPath
  ]);

  // Auto-exit local mode if user clears selection
  useEffect(() => {
    if (graphMode === 'local' && !selectedNodeId) {
      setGraphMode('global');
    }
  }, [graphMode, selectedNodeId]);

  const neighborsInView = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const e of visibleEdges) {
      if (!map.has(e.source)) map.set(e.source, new Set());
      if (!map.has(e.target)) map.set(e.target, new Set());
      map.get(e.source)!.add(e.target);
      map.get(e.target)!.add(e.source);
    }
    return map;
  }, [visibleEdges]);

  const fitNodesToViewport = useCallback((nodes: SimNode[], extraRightInset = 0) => {
    const container = containerRef.current;
    if (!container || nodes.length === 0) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }

    const width = container.clientWidth || 1000;
    const height = container.clientHeight || 660;
    const usableW = Math.max(260, width - extraRightInset);

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const n of nodes) {
      const pad = n.radius + 24;
      if (n.x - pad < minX) minX = n.x - pad;
      if (n.x + pad > maxX) maxX = n.x + pad;
      if (n.y - pad < minY) minY = n.y - pad;
      if (n.y + pad > maxY) maxY = n.y + pad;
    }

    const graphW = Math.max(120, maxX - minX);
    const graphH = Math.max(120, maxY - minY);
    const padding = 58;
    const scaleX = (usableW - padding * 2) / graphW;
    const scaleY = (height - padding * 2) / graphH;
    const nextZoom = Math.max(0.26, Math.min(1.65, Math.min(scaleX, scaleY)));
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;

    setZoom(nextZoom);
    setPan({
      x: usableW / 2 - midX * nextZoom,
      y: height / 2 - midY * nextZoom
    });
  }, []);

  const fitGraphToViewport = useCallback((nodesArg?: SimNode[]) => {
    const nodes = nodesArg || simNodesRef.current;
    fitNodesToViewport(nodes, 0);
  }, [fitNodesToViewport]);

  const fitPathToViewport = useCallback(() => {
    if (!tracedPath) return;
    const idSet = new Set(tracedPath.hops.map(h => h.nodeId));
    const subset = simNodesRef.current.filter(n => idSet.has(n.id));
    if (subset.length > 0) {
      const containerW = containerRef.current?.clientWidth || 1000;
      const rightInset = containerW >= 900 ? 370 : 0;
      fitNodesToViewport(subset, rightInset);
    }
  }, [tracedPath, fitNodesToViewport]);

  const centerOnNode = useCallback((nodeId: string, targetZoom?: number) => {
    const container = containerRef.current;
    const node = simNodesRef.current.find(n => n.id === nodeId);
    if (!container || !node) return;
    const width = container.clientWidth || 1000;
    const height = container.clientHeight || 660;
    const usableW = width >= 960 && selectedRef.current ? width - 350 : width;
    const nextZoom = targetZoom ?? Math.max(1.05, zoomRef.current);
    setZoom(nextZoom);
    setPan({
      x: usableW / 2 - node.x * nextZoom,
      y: height / 2 - node.y * nextZoom
    });
  }, []);

  const prevInitSignatureRef = useRef<string>('');
  const prevNodeSetKeyRef = useRef<string>('');

  // Deterministic initialization + synchronous warmup ticks
  useEffect(() => {
    const width = containerRef.current?.clientWidth || 1000;
    const height = containerRef.current?.clientHeight || 660;
    const centerX = width / 2;
    const centerY = height / 2;

    const nodeSetKey = visibleNodes.map(n => n.id).sort().join('|');
    const localFocusKey = graphMode === 'local' ? (selectedNodeId || '') : '';
    const layoutSignature = `${graphMode}::${localFocusKey}::${localDepth}::${selectedCategory}::${searchQuery}::${layoutVersion}::${layers.mentions}:${layers.subclasses}:${layers.options}:${layers.campaigns}:${layers.pantheons}:${layers.spells}:${layers.showOrphans}`;

    if (nodeSetKey === prevNodeSetKeyRef.current && layoutSignature === prevInitSignatureRef.current) {
      return;
    }

    const modeOrFocusChanged =
      !prevInitSignatureRef.current ||
      !prevInitSignatureRef.current.startsWith(`${graphMode}::${localFocusKey}::`) ||
      prevInitSignatureRef.current.split('::')[5] !== String(layoutVersion);

    prevNodeSetKeyRef.current = nodeSetKey;
    prevInitSignatureRef.current = layoutSignature;

    const existingMap = new Map<string, SimNode>();
    if (!modeOrFocusChanged) {
      for (const n of simNodesRef.current) existingMap.set(n.id, n);
    }

    const hopMap = new Map<string, number>();
    if (graphMode === 'local' && selectedNodeId) {
      const q: Array<{ id: string; d: number }> = [{ id: selectedNodeId, d: 0 }];
      hopMap.set(selectedNodeId, 0);
      let idx = 0;
      while (idx < q.length) {
        const cur = q[idx++];
        for (const nbr of neighborsInView.get(cur.id) || []) {
          if (!hopMap.has(nbr)) {
            hopMap.set(nbr, cur.d + 1);
            q.push({ id: nbr, d: cur.d + 1 });
          }
        }
      }
    }

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const newSimNodes: SimNode[] = visibleNodes.map((n, idx) => {
      const visDeg = degreeInView.get(n.id) || 0;
      const catStyle = getCatStyle(n.category);
      const isKeyHub = n.category === 'classes' || n.category === 'campaigns';
      const baseR = isKeyHub ? 6.2 : 4.4;
      const radius = Math.max(baseR, Math.min(18.5, baseR + Math.log2(visDeg + 1) * 2.1));
      const mass = 1 + Math.sqrt(visDeg) * 0.45;

      const prev = existingMap.get(n.id);
      if (prev) {
        return {
          ...prev,
          ...n,
          visibleDegree: visDeg,
          radius,
          mass,
          color: catStyle.hex,
          shape: catStyle.shape
        };
      }

      if (graphMode === 'local' && selectedNodeId) {
        if (n.id === selectedNodeId) {
          return {
            ...n,
            x: centerX,
            y: centerY,
            vx: 0,
            vy: 0,
            visibleDegree: visDeg,
            radius,
            mass,
            color: catStyle.hex,
            shape: catStyle.shape
          };
        }
        const hop = hopMap.get(n.id) ?? 2;
        const angle = idx * goldenAngle;
        const ringRadius = hop === 1 ? 155 + (idx % 3) * 18 : hop === 2 ? 275 + (idx % 4) * 26 : 395 + (idx % 4) * 28;
        return {
          ...n,
          x: centerX + Math.cos(angle) * ringRadius,
          y: centerY + Math.sin(angle) * ringRadius,
          vx: 0,
          vy: 0,
          visibleDegree: visDeg,
          radius,
          mass,
          color: catStyle.hex,
          shape: catStyle.shape
        };
      }

      const catIdx = Math.max(0, CATEGORY_ORDER.indexOf(n.category));
      const sectorAngle = (catIdx / CATEGORY_ORDER.length) * Math.PI * 2;
      const spreadAngle = sectorAngle + ((idx * goldenAngle) % (Math.PI * 0.7)) - Math.PI * 0.35;
      const radialDist = visDeg >= 12 ? 95 + (idx % 5) * 22 : 165 + Math.sqrt(idx + 1) * 26;

      return {
        ...n,
        x: centerX + Math.cos(spreadAngle) * radialDist,
        y: centerY + Math.sin(spreadAngle) * radialDist,
        vx: 0,
        vy: 0,
        visibleDegree: visDeg,
        radius,
        mass,
        color: catStyle.hex,
        shape: catStyle.shape
      };
    });

    const nodeMap = new Map<string, SimNode>(newSimNodes.map(n => [n.id, n]));
    const warmupSteps = prefersReducedMotion ? 165 : (modeOrFocusChanged ? 105 : 45);
    let alpha = modeOrFocusChanged ? 1.0 : 0.45;
    for (let step = 0; step < warmupSteps; step++) {
      stepForceSimulation(newSimNodes, visibleEdges, nodeMap, width, height, forcesRef.current, null, alpha);
      alpha *= 0.982;
    }

    simNodesRef.current = newSimNodes;
    simAlpha.current = prefersReducedMotion ? 0 : (modeOrFocusChanged ? 0.24 : 0.14);

    if (modeOrFocusChanged) {
      if (shouldPreserveRestoredViewportRef.current) {
        shouldPreserveRestoredViewportRef.current = false;
      } else {
        fitGraphToViewport(newSimNodes);
      }
    }
  }, [
    visibleNodes,
    visibleEdges,
    degreeInView,
    neighborsInView,
    graphMode,
    selectedNodeId,
    localDepth,
    selectedCategory,
    searchQuery,
    layers,
    layoutVersion,
    prefersReducedMotion,
    fitGraphToViewport
  ]);

  // Wake simulation gently if user adjusts force sliders
  useEffect(() => {
    if (!prefersReducedMotion) {
      simAlpha.current = Math.max(simAlpha.current, 0.45);
    }
  }, [forces.repelStrength, forces.linkDistance, forces.centerPull, prefersReducedMotion]);

  // Auto-resize canvas with DPR sharpness
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width === 0 || height === 0) continue;
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
    });

    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, []);

  // Wheel zoom centered at cursor
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const prevZoom = zoomRef.current;
      const nextZoom = Math.max(0.22, Math.min(3.8, prevZoom * factor));
      const ratio = nextZoom / prevZoom;
      const prevPan = panRef.current;

      setZoom(nextZoom);
      setPan({
        x: mouseX - (mouseX - prevPan.x) * ratio,
        y: mouseY - (mouseY - prevPan.y) * ratio
      });
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, []);

  // Celestial Cartography Simulation + Collision-free Label Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;

    const renderFrame = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = container.clientWidth || 1000;
      const height = container.clientHeight || 660;

      const nodes = simNodesRef.current;
      const nodeMap = new Map<string, SimNode>();
      for (const n of nodes) nodeMap.set(n.id, n);

      if ((simAlpha.current > 0.004 || draggedNode.current) && !prefersReducedMotion) {
        const activeAlpha = draggedNode.current ? Math.max(simAlpha.current, 0.25) : simAlpha.current;
        stepForceSimulation(
          nodes,
          visibleEdges,
          nodeMap,
          width,
          height,
          forcesRef.current,
          draggedNode.current,
          activeAlpha
        );
        if (!draggedNode.current) {
          simAlpha.current *= 0.976;
        }
      }

      const curZoom = zoomRef.current;
      const curPan = panRef.current;
      const curHover = hoveredRef.current;
      const curSelected = selectedRef.current;
      const curForces = forcesRef.current;
      const curMode = graphModeRef.current;
      const curDepth = localDepthRef.current;
      const curSearchMatches = searchMatchesRef.current;
      const curPathNodes = pathNodeMapRef.current;
      const curPathEdges = pathEdgeSetRef.current;
      const hasActivePath = curPathNodes.size >= 2;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Subtle warm antique-brass coordinate micro-ticks in screen space
      ctx.fillStyle = 'rgba(214, 174, 108, 0.055)';
      const gridStep = Math.max(22, 52 * curZoom);
      const startX = ((curPan.x % gridStep) + gridStep) % gridStep;
      const startY = ((curPan.y % gridStep) + gridStep) % gridStep;
      for (let gx = startX; gx < width; gx += gridStep) {
        for (let gy = startY; gy < height; gy += gridStep) {
          ctx.fillRect(gx - 0.5, gy - 0.5, 1.1, 1.1);
        }
      }

      // World transform
      ctx.save();
      ctx.translate(curPan.x, curPan.y);
      ctx.scale(curZoom, curZoom);

      // Engraved brass astrolabe reticle rings
      const focalNode = curMode === 'local' && curSelected ? nodeMap.get(curSelected) : null;
      const reticleX = focalNode ? focalNode.x : width / 2;
      const reticleY = focalNode ? focalNode.y : height / 2;
      drawAstrolabeReticle(ctx, reticleX, reticleY, curZoom, curMode === 'local' && Boolean(focalNode), curDepth);

      const activeFocusId = curHover || curSelected;
      const activeNeighbors = activeFocusId ? neighborsInView.get(activeFocusId) : null;

      // 1. Draw Curved Meridian Edges + Tapered Arrowheads
      const deferredPathEdges: NormalizedEdge[] = [];
      for (const edge of visibleEdges) {
        const isPathEdge = hasActivePath && curPathEdges.has(edgeKey(edge.source, edge.target));
        if (isPathEdge) {
          deferredPathEdges.push(edge);
          continue;
        }

        const s = nodeMap.get(edge.source);
        const t = nodeMap.get(edge.target);
        if (!s || !t) continue;

        const isDirect = Boolean(!hasActivePath && activeFocusId && (s.id === activeFocusId || t.id === activeFocusId));
        const edgeMeta = EDGE_TYPE_META[edge.type] || EDGE_TYPE_META.mention;
        const sign = deterministicCurveSign(edge.source, edge.target);
        const { cx, cy } = computeQuadraticControl(s.x, s.y, t.x, t.y, 0.11, sign);

        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.quadraticCurveTo(cx, cy, t.x, t.y);

        if (isDirect) {
          ctx.strokeStyle = edgeMeta.hex;
          ctx.globalAlpha = 0.88;
          ctx.lineWidth = 1.9 / Math.sqrt(curZoom);
        } else if (hasActivePath) {
          ctx.strokeStyle = '#57534e';
          ctx.globalAlpha = 0.08;
          ctx.lineWidth = 0.7 / curZoom;
        } else if (activeFocusId) {
          ctx.strokeStyle = '#57534e';
          ctx.globalAlpha = 0.11;
          ctx.lineWidth = 0.75 / curZoom;
        } else {
          const isStructural =
            edge.type === 'subclass_of' ||
            edge.type === 'campaign_content' ||
            edge.type === 'deity_of';
          ctx.strokeStyle = isStructural ? edgeMeta.hex : '#9a8e7c';
          ctx.globalAlpha = isStructural ? 0.3 : 0.17;
          ctx.lineWidth = (isStructural ? 1.05 : 0.85) / curZoom;
        }
        ctx.stroke();

        if (
          curForces.showArrows &&
          !hasActivePath &&
          (isDirect || (!activeFocusId && curZoom >= 0.62))
        ) {
          ctx.globalAlpha = isDirect ? 0.94 : 0.34;
          const arrowColor = isDirect ? edgeMeta.hex : '#b5a795';
          drawCurvedArrowHead(ctx, cx, cy, t.x, t.y, t.radius, curZoom, arrowColor);
          if (edge.bidirectional) {
            drawCurvedArrowHead(ctx, cx, cy, s.x, s.y, s.radius, curZoom, arrowColor);
          }
        }
        ctx.globalAlpha = 1;
      }

      // Draw glowing gilded Shortest-Path arcs on top
      for (const edge of deferredPathEdges) {
        const s = nodeMap.get(edge.source);
        const t = nodeMap.get(edge.target);
        if (!s || !t) continue;
        const sign = deterministicCurveSign(edge.source, edge.target);
        const { cx, cy } = computeQuadraticControl(s.x, s.y, t.x, t.y, 0.12, sign);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.quadraticCurveTo(cx, cy, t.x, t.y);
        ctx.strokeStyle = 'rgba(245, 198, 107, 0.32)';
        ctx.lineWidth = 6.5 / Math.sqrt(curZoom);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.quadraticCurveTo(cx, cy, t.x, t.y);
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2.4 / Math.sqrt(curZoom);
        ctx.stroke();

        if (curForces.showArrows) {
          drawCurvedArrowHead(ctx, cx, cy, t.x, t.y, t.radius, curZoom, '#fde68a');
        }
        ctx.restore();
      }

      // 2. Draw Engraved Archival Nodes
      for (const n of nodes) {
        const isHovered = curHover === n.id;
        const isSelected = curSelected === n.id;
        const isSearchMatch = curSearchMatches.has(n.id);
        const isNeighbor = Boolean(activeNeighbors?.has(n.id));
        const pathIndex = curPathNodes.get(n.id);
        const isOnPath = pathIndex !== undefined;

        const isDimmed = hasActivePath
          ? !isOnPath && !isHovered
          : Boolean(activeFocusId && !isHovered && !isSelected && !isNeighbor && !isSearchMatch);

        ctx.save();
        ctx.globalAlpha = isDimmed ? 0.18 : 1;

        // Soft warm ambient halo for major hubs, focal, hovered, or path nodes
        if (isSelected || isHovered || isOnPath || (!isDimmed && n.visibleDegree >= 16)) {
          const glowR = n.radius * (isSelected || isOnPath ? 2.5 : 2.0);
          const grad = ctx.createRadialGradient(n.x, n.y, n.radius * 0.3, n.x, n.y, glowR);
          grad.addColorStop(0, isOnPath ? 'rgba(253, 230, 138, 0.36)' : 'rgba(230, 179, 90, 0.22)');
          grad.addColorStop(1, 'rgba(9, 8, 7, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(n.x, n.y, glowR, 0, Math.PI * 2);
          ctx.fill();
        }

        // Subtle 4-point compass rays behind Pantheon deity medallions
        if (n.shape === 'star' && (curZoom >= 0.45 || isHovered || isSelected || isOnPath)) {
          const ray = n.radius + 4.2 / Math.sqrt(Math.max(0.4, curZoom));
          ctx.strokeStyle = isSelected || isOnPath ? 'rgba(253, 230, 138, 0.85)' : 'rgba(243, 217, 139, 0.42)';
          ctx.lineWidth = 0.9 / Math.max(0.45, curZoom);
          ctx.beginPath();
          ctx.moveTo(n.x - ray, n.y);
          ctx.lineTo(n.x + ray, n.y);
          ctx.moveTo(n.x, n.y - ray);
          ctx.lineTo(n.x, n.y + ray);
          ctx.stroke();
        }

        // Double engraved outer ring for major hubs, classes, and campaigns
        if (
          !isDimmed &&
          (n.category === 'classes' || n.category === 'campaigns' || n.visibleDegree >= 14) &&
          !isSelected &&
          !isHovered &&
          !isOnPath
        ) {
          traceNodeShape(ctx, n.x, n.y, n.radius + 2.8 / Math.sqrt(Math.max(0.4, curZoom)), n.shape);
          ctx.lineWidth = 0.85 / Math.max(0.45, curZoom);
          ctx.strokeStyle = n.category === 'campaigns'
            ? 'rgba(217, 115, 127, 0.48)'
            : 'rgba(230, 179, 90, 0.44)';
          ctx.stroke();
        }

        // Primary mineral-ink silhouette
        traceNodeShape(ctx, n.x, n.y, n.radius, n.shape);
        ctx.fillStyle = n.color;
        ctx.fill();

        // Dark recessed obsidian rim for crisp separation against crossing arcs
        ctx.lineWidth = (isSelected || isHovered || isOnPath ? 2.2 : 1.15) / curZoom;
        ctx.strokeStyle = isSelected || isHovered || isOnPath ? '#fef3c7' : '#090807';
        ctx.stroke();

        // Active selection / hover / search / path brass collar
        if (isSelected || isHovered || isSearchMatch || isOnPath) {
          traceNodeShape(ctx, n.x, n.y, n.radius + 4.2 / curZoom, n.shape);
          ctx.lineWidth = (isOnPath || isSelected ? 1.7 : 1.3) / curZoom;
          ctx.strokeStyle = isOnPath
            ? '#fde68a'
            : isSelected
              ? '#e6b35a'
              : isSearchMatch
                ? '#7dd3fc'
                : 'rgba(250, 245, 235, 0.78)';
          ctx.stroke();
        } else if (isNeighbor && !hasActivePath) {
          traceNodeShape(ctx, n.x, n.y, n.radius + 2.2 / curZoom, n.shape);
          ctx.lineWidth = 1.05 / curZoom;
          ctx.strokeStyle = 'rgba(230, 179, 90, 0.62)';
          ctx.stroke();
        }

        // Tiny subtle inner glint pip on large medallions
        if (n.radius >= 8 && !isDimmed && !isOnPath) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, Math.max(1.2, n.radius * 0.2), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(9, 8, 7, 0.32)';
          ctx.fill();
        }

        ctx.restore();
      }

      ctx.restore();

      // 3. Screen-Space Path Step Badges
      if (hasActivePath) {
        for (const n of nodes) {
          const stepNum = curPathNodes.get(n.id);
          if (stepNum === undefined) continue;
          const sx = n.x * curZoom + curPan.x;
          const sy = n.y * curZoom + curPan.y - n.radius * curZoom - 11;
          ctx.save();
          ctx.fillStyle = '#0e0c0a';
          ctx.strokeStyle = '#fde68a';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(sx, sy, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = '600 9.5px "JetBrains Mono", monospace';
          ctx.fillStyle = '#fef3c7';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(stepNum), sx, sy + 0.5);
          ctx.restore();
        }
      }

      // 4. Screen-Space Collision-Free Archival Typography (Cinzel hubs + Plus Jakarta Sans body)
      const baseSize = Math.max(10.5, Math.min(13, 11 * Math.pow(curZoom, 0.14)));
      const placedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
      const minDegreeForAutoLabel = Math.max(1, Math.round(9 / (curZoom * curForces.labelDensity)));

      const prioritizedLabels = nodes
        .map(n => {
          const isSelected = curSelected === n.id;
          const isHovered = curHover === n.id;
          const isSearchMatch = curSearchMatches.has(n.id);
          const isNeighbor = Boolean(activeNeighbors?.has(n.id));
          const isOnPath = curPathNodes.has(n.id);
          const isDisplayHub =
            n.category === 'classes' ||
            n.category === 'campaigns' ||
            n.visibleDegree >= 15;

          let priority = 0;
          if (isHovered) priority = 12000;
          else if (isSelected) priority = 10000;
          else if (isOnPath) priority = 9000 + n.visibleDegree;
          else if (hasActivePath) priority = 0;
          else if (isSearchMatch) priority = 7000 + n.visibleDegree;
          else if (isNeighbor) priority = 5000 + n.visibleDegree;
          else if (!activeFocusId && (curZoom >= 1.32 || n.visibleDegree >= minDegreeForAutoLabel)) {
            priority = (isDisplayHub ? 400 : 100) + n.visibleDegree;
          }

          return {
            node: n,
            priority,
            isImportant: isSelected || isHovered || isSearchMatch || isNeighbor || isOnPath,
            useSerif: isSelected || isHovered || isOnPath || isDisplayHub
          };
        })
        .filter(item => item.priority > 0)
        .sort((a, b) => b.priority - a.priority);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      for (const { node, isImportant, useSerif } of prioritizedLabels) {
        const sx = node.x * curZoom + curPan.x;
        const sy = (node.y + node.radius) * curZoom + curPan.y + 6;
        if (sx < -90 || sx > width + 90 || sy < -30 || sy > height + 30) continue;

        const fontSize = useSerif ? baseSize + 0.6 : baseSize;
        ctx.font = useSerif
          ? `500 ${fontSize}px "Cinzel", Georgia, serif`
          : `500 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;

        const labelText =
          node.title.length > 28 && !isImportant ? `${node.title.slice(0, 26)}…` : node.title;
        const textWidth = ctx.measureText(labelText).width;
        const padX = 6;
        const padY = 2.5;
        const box = {
          x1: sx - textWidth / 2 - padX,
          x2: sx + textWidth / 2 + padX,
          y1: sy - padY,
          y2: sy + fontSize + padY
        };

        const overlaps = placedBoxes.some(
          b => !(box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2)
        );
        const mustShow = curSelected === node.id || curHover === node.id || curPathNodes.has(node.id);
        if (overlaps && !mustShow) continue;

        placedBoxes.push(box);

        ctx.lineWidth = 4;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(9, 8, 7, 0.94)';
        ctx.strokeText(labelText, sx, sy);

        ctx.fillStyle =
          curSelected === node.id || curHover === node.id
            ? '#fef9ec'
            : curPathNodes.has(node.id)
              ? '#fde68a'
              : curSearchMatches.has(node.id)
                ? '#a5f3fc'
                : useSerif
                  ? '#e7e0d2'
                  : '#c9c1b4';
        ctx.fillText(labelText, sx, sy);
      }

      ctx.restore();
      animId = requestAnimationFrame(renderFrame);
    };

    animId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(animId);
  }, [visibleEdges, neighborsInView, prefersReducedMotion]);

  // Screen <-> World helpers
  const getGraphCoords = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - panRef.current.x) / zoomRef.current,
      y: (sy - panRef.current.y) / zoomRef.current
    };
  }, []);

  const findHitNode = useCallback((worldX: number, worldY: number): SimNode | undefined => {
    const pad = 6.5 / Math.max(0.5, zoomRef.current);
    const nodes = simNodesRef.current;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      const dx = n.x - worldX;
      const dy = n.y - worldY;
      if (dx * dx + dy * dy <= (n.radius + pad) * (n.radius + pad)) {
        return n;
      }
    }
    return undefined;
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
    pointerMoveDist.current = 0;

    const { x, y } = getGraphCoords(e.clientX, e.clientY);
    const hitNode = findHitNode(x, y);

    if (hitNode) {
      draggedNode.current = hitNode;
      if (!prefersReducedMotion) simAlpha.current = Math.max(simAlpha.current, 0.35);
    } else {
      isDraggingCanvas.current = true;
      dragStart.current = { x: e.clientX - panRef.current.x, y: e.clientY - panRef.current.y };
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const moved = Math.hypot(
      e.clientX - pointerDownPos.current.x,
      e.clientY - pointerDownPos.current.y
    );
    pointerMoveDist.current = Math.max(pointerMoveDist.current, moved);

    const { x, y } = getGraphCoords(e.clientX, e.clientY);

    if (draggedNode.current) {
      draggedNode.current.x = x;
      draggedNode.current.y = y;
      draggedNode.current.vx = 0;
      draggedNode.current.vy = 0;
      if (!prefersReducedMotion) simAlpha.current = Math.max(simAlpha.current, 0.28);
      return;
    }

    if (isDraggingCanvas.current) {
      setPan({
        x: e.clientX - dragStart.current.x,
        y: e.clientY - dragStart.current.y
      });
      return;
    }

    const hitNode = findHitNode(x, y);
    const nextHoverId = hitNode?.id || null;
    if (nextHoverId !== hoveredRef.current) {
      setHoveredNodeId(nextHoverId);
    }
  };

  const handleMouseUp = () => {
    if (draggedNode.current && !prefersReducedMotion) {
      simAlpha.current = Math.max(simAlpha.current, 0.16);
    }
    draggedNode.current = null;
    isDraggingCanvas.current = false;
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (pointerMoveDist.current > 4) return;

    const { x, y } = getGraphCoords(e.clientX, e.clientY);
    const hitNode = findHitNode(x, y);

    if (hitNode) {
      selectNodeWithHistory(hitNode.id, true);
    } else if (graphMode === 'global') {
      selectNodeWithHistory(null, false);
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x, y } = getGraphCoords(e.clientX, e.clientY);
    const hitNode = findHitNode(x, y);
    if (hitNode) {
      onSelectEntry(hitNode.id);
    }
  };

  const zoomAtCenter = useCallback((factor: number) => {
    const container = containerRef.current;
    const width = container?.clientWidth || 1000;
    const height = container?.clientHeight || 660;
    const cx = width / 2;
    const cy = height / 2;

    const prevZoom = zoomRef.current;
    const nextZoom = Math.max(0.22, Math.min(3.8, prevZoom * factor));
    const ratio = nextZoom / prevZoom;
    const prevPan = panRef.current;

    setZoom(nextZoom);
    setPan({
      x: cx - (cx - prevPan.x) * ratio,
      y: cy - (cy - prevPan.y) * ratio
    });
  }, []);

  const applyPreset = useCallback((preset: GraphPreset) => {
    setActivePresetId(preset.id);
    setSearch('');
    setSelectedCategory(preset.category);
    setLayers(preset.layers);
    if (preset.localDepth) setLocalDepth(preset.localDepth);
    setPathTargetId(null);
    setShowPathPanel(false);
    setSelectionHistory([]);
    setSelectedNodeId(preset.focusId);
    setGraphMode(preset.mode);
    setLayoutVersion(v => v + 1);
  }, []);

  const resetAll = () => {
    setActivePresetId('all-connected');
    setSearch('');
    setSelectedCategory('all');
    setGraphMode('global');
    selectNodeWithHistory(null, false);
    setLayers({
      mentions: true,
      subclasses: true,
      options: true,
      campaigns: true,
      pantheons: true,
      spells: false,
      showOrphans: false
    });
    setLayoutVersion(v => v + 1);
  };

  // Selected entry & full grouped archive relationships
  const selectedEntry = useMemo(
    () => (selectedNodeId ? ENTRY_BY_ID.get(selectedNodeId) || null : null),
    [selectedNodeId]
  );

  const selectedIsDeity = Boolean(
    selectedEntry && selectedEntry.category === 'pantheons' && !selectedEntry.id.endsWith('/index')
  );

  const selectedDeityAtmosphere = useMemo(
    () => (selectedEntry && selectedIsDeity ? resolveDeityAtmosphere(selectedEntry) : null),
    [selectedEntry, selectedIsDeity]
  );

  const selectedEntryAtmosphere = useMemo(
    () => (selectedEntry && !selectedIsDeity ? resolveEntryAtmosphere(selectedEntry) : null),
    [selectedEntry, selectedIsDeity]
  );

  // Dynamic Frontispiece Banner Plate (shifts smoothly on selection or active preset)
  const bannerFrontispiece = useMemo(() => {
    if (selectedEntry && selectedDeityAtmosphere) {
      return {
        src: selectedDeityAtmosphere.plate.src,
        alt: selectedDeityAtmosphere.plate.alt,
        caption: `${selectedDeityAtmosphere.plate.caption} · ${selectedEntry.title}`,
        objectPos: selectedDeityAtmosphere.objectPosClass,
        washClass: selectedDeityAtmosphere.palette.washClass,
        fallbackBgClass: selectedDeityAtmosphere.palette.fallbackBgClass,
        flipped: selectedDeityAtmosphere.flipped
      };
    }
    if (selectedEntry && selectedEntryAtmosphere) {
      return {
        src: selectedEntryAtmosphere.plate.src,
        alt: selectedEntryAtmosphere.plate.alt,
        caption: `${selectedEntryAtmosphere.plate.caption} · ${selectedEntry.title}`,
        objectPos: selectedEntryAtmosphere.heroPos,
        washClass: selectedEntryAtmosphere.washClass,
        fallbackBgClass: selectedEntryAtmosphere.fallbackBgClass,
        flipped: selectedEntryAtmosphere.flipped
      };
    }
    const preset = activePresetId ? GRAPH_PRESETS.find(p => p.id === activePresetId) : null;
    const plate = ARCHIVAL_PLATES[preset?.plateKey || 'graphAtlas'];
    return {
      src: plate.src,
      alt: plate.alt,
      caption: plate.caption,
      objectPos: preset && preset.plateKey !== 'graphAtlas' ? 'object-[68%_42%]' : 'object-[82%_52%]',
      washClass: 'bg-gradient-to-r from-[#0b0908]/90 via-[#0b0908]/45 to-amber-950/15',
      fallbackBgClass: 'bg-gradient-to-r from-[#120f0c] via-[#0e0c0a] to-[#090807]',
      flipped: false
    };
  }, [selectedEntry, selectedDeityAtmosphere, selectedEntryAtmosphere, activePresetId]);

  const selectedConnections = useMemo(() => {
    if (!selectedNodeId) return { structural: [], outgoing: [], incoming: [], hiddenSpellCount: 0, totalCount: 0 };

    const structural: Array<{ node: GraphNode; label: string; edgeType: EdgeType }> = [];
    const outgoing: Array<{ node: GraphNode; label: string; mutual?: boolean }> = [];
    const incoming: Array<{ node: GraphNode; label: string }> = [];
    let hiddenSpellCount = 0;

    for (const edge of ALL_NORMALIZED_EDGES) {
      const isSrc = edge.source === selectedNodeId;
      const isTgt = edge.target === selectedNodeId;
      if (!isSrc && !isTgt) continue;

      if (edge.type === 'spell_list' && !layers.spells) {
        hiddenSpellCount++;
      }

      const otherId = isSrc ? edge.target : edge.source;
      const otherNode = NODE_BY_ID.get(otherId);
      if (!otherNode) continue;

      if (edge.type === 'mention') {
        if (edge.bidirectional) {
          outgoing.push({ node: otherNode, label: 'Mutual link', mutual: true });
        } else if (isSrc) {
          outgoing.push({ node: otherNode, label: 'Mentions' });
        } else {
          incoming.push({ node: otherNode, label: 'Referenced by' });
        }
      } else {
        let relationLabel = EDGE_TYPE_META[edge.type]?.label || edge.type;
        if (edge.type === 'subclass_of') {
          relationLabel = isSrc ? 'Subclass of' : 'Subclass';
        } else if (edge.type === 'option_of') {
          relationLabel = isSrc ? 'Option for' : 'Class option';
        } else if (edge.type === 'campaign_content') {
          relationLabel = isSrc ? 'Part of realm' : 'Realm content';
        } else if (edge.type === 'domain_synergy') {
          relationLabel = isSrc ? 'Favored archetype' : 'Favored by deity';
        } else if (edge.type === 'spell_list') {
          relationLabel = isSrc ? 'Available to' : 'Spell on list';
        } else if (edge.type === 'deity_of') {
          relationLabel = isSrc ? 'Worshipped by' : 'Patron deity';
        }
        structural.push({ node: otherNode, label: relationLabel, edgeType: edge.type });
      }
    }

    const byTitle = (a: { node: GraphNode }, b: { node: GraphNode }) => a.node.title.localeCompare(b.node.title);
    structural.sort((a, b) => {
      if (a.edgeType !== b.edgeType) return a.edgeType.localeCompare(b.edgeType);
      return byTitle(a, b);
    });
    outgoing.sort(byTitle);
    incoming.sort(byTitle);

    return {
      structural,
      outgoing,
      incoming,
      hiddenSpellCount,
      totalCount: structural.length + outgoing.length + incoming.length
    };
  }, [selectedNodeId, layers.spells]);

  const filteredConnections = useMemo(() => {
    const q = connectionFilter.trim().toLowerCase();
    if (!q) return selectedConnections;
    const match = (title: string, extra?: string) =>
      title.toLowerCase().includes(q) || (extra ? extra.toLowerCase().includes(q) : false);
    return {
      ...selectedConnections,
      structural: selectedConnections.structural.filter(c =>
        match(c.node.title, `${c.label} ${c.node.category}`)
      ),
      outgoing: selectedConnections.outgoing.filter(c =>
        match(c.node.title, `${c.label} ${c.node.category}`)
      ),
      incoming: selectedConnections.incoming.filter(c =>
        match(c.node.title, `${c.label} ${c.node.category}`)
      )
    };
  }, [selectedConnections, connectionFilter]);

  const hoveredNode = useMemo(
    () => (hoveredNodeId ? NODE_BY_ID.get(hoveredNodeId) || null : null),
    [hoveredNodeId]
  );

  const hoveredEntry = useMemo(
    () => (hoveredNodeId ? ENTRY_BY_ID.get(hoveredNodeId) || null : null),
    [hoveredNodeId]
  );

  const previousNode = useMemo(() => {
    if (selectionHistory.length === 0) return null;
    return NODE_BY_ID.get(selectionHistory[selectionHistory.length - 1]) || null;
  }, [selectionHistory]);

  const activeLayerCount = useMemo(() => {
    return (
      (layers.mentions ? 1 : 0) +
      (layers.subclasses ? 1 : 0) +
      (layers.options ? 1 : 0) +
      (layers.campaigns ? 1 : 0) +
      (layers.pantheons ? 1 : 0) +
      (layers.spells ? 1 : 0)
    );
  }, [layers]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchMatchedNodes.length > 0) {
      const top = searchMatchedNodes[0];
      selectNodeWithHistory(top.id, true);
      centerOnNode(top.id, Math.max(1.15, zoomRef.current));
    }
  };

  const canvasCursorClass =
    draggedNode.current || isDraggingCanvas.current
      ? 'cursor-grabbing'
      : hoveredNodeId
        ? 'cursor-pointer'
        : 'cursor-grab';

  const selectedCatStyle = selectedEntry ? getCatStyle(selectedEntry.category) : DEFAULT_CAT_STYLE;

  const activePreset = activePresetId ? GRAPH_PRESETS.find(p => p.id === activePresetId) : null;

  return (
    <div className="max-w-7xl mx-auto space-y-3 folio-enter">
      {/* Compact Editorial Frontispiece Header */}
      <header
        className={`relative rounded-md border border-stone-800/90 overflow-hidden ${bannerFrontispiece.fallbackBgClass}`}
      >
        <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
          <div className={`w-full h-full ${bannerFrontispiece.flipped ? '-scale-x-100' : ''}`}>
            <img
              key={bannerFrontispiece.src}
              src={bannerFrontispiece.src}
              alt={bannerFrontispiece.alt}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover opacity-70 transition-opacity duration-500 ${bannerFrontispiece.objectPos}`}
            />
          </div>
          <div className={`absolute inset-0 ${bannerFrontispiece.washClass}`} />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0b0908]/96 via-[#0b0908]/76 to-[#0b0908]/22" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b0908]/88 via-transparent to-[#0b0908]/35" />
        </div>

        <div className="relative z-10 px-5 py-4 md:px-6 md:py-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="text-[11px] font-sans text-amber-200/85 tracking-wide">
              Cross-Reference Atlas
              {selectedEntry ? (
                <>
                  <span aria-hidden="true" className="mx-1.5 text-stone-500">·</span>
                  <span className="text-stone-300">Inspecting {selectedEntry.title}</span>
                </>
              ) : activePreset ? (
                <>
                  <span aria-hidden="true" className="mx-1.5 text-stone-500">·</span>
                  <span className="text-stone-300">{activePreset.label}</span>
                </>
              ) : null}
            </div>
            <h1 className="font-fantasy text-2xl md:text-[1.85rem] font-medium text-stone-50 tracking-tight leading-tight text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
              Knowledge Graph
            </h1>
            <p className="font-serif italic text-[0.95rem] text-stone-300/95 leading-snug drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
              {activePreset
                ? activePreset.description
                : 'An interactive celestial index linking realms, pantheons, lineages, classes, relics, and lore.'}
            </p>
          </div>

          <div className="flex flex-col md:items-end gap-1.5 shrink-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-mono tabular-nums text-stone-300 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
              <span>
                <strong className="text-stone-50 font-medium">{visibleNodes.length}</strong> shown
              </span>
              <span aria-hidden="true" className="text-stone-600">·</span>
              <span>
                <strong className="text-amber-200 font-medium">{visibleEdges.length.toLocaleString()}</strong> edges
              </span>
              <span aria-hidden="true" className="text-stone-600">·</span>
              <span className="text-stone-400">
                {graphMode === 'local'
                  ? `${localDepth}-hop orbit`
                  : `${ALL_GRAPH_NODES.length.toLocaleString()} indexed`}
              </span>
            </div>
            <span className="hidden md:inline text-[11px] font-serif italic text-stone-400/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
              {bannerFrontispiece.caption}
            </span>
          </div>
        </div>
      </header>

      {/* Unified Instrument Toolbar + Curated View Ribbon */}
      <div className="bg-[#0e0c0a] border border-stone-800/90 rounded-md divide-y divide-stone-800/80">
        {/* Row 1: Scope, Search, Category, Layers/Forces, Viewport Actions */}
        <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Global vs Local Scope */}
            <div className="inline-flex bg-[#090807] border border-stone-800 rounded-sm p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setGraphMode('global')}
                className={`px-3 py-1 rounded-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  graphMode === 'global'
                    ? 'bg-amber-950/75 text-amber-100 ring-1 ring-inset ring-amber-500/45'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                Global
              </button>
              <button
                type="button"
                onClick={() => {
                  if (selectedNodeId) {
                    setGraphMode('local');
                    setLayers(prev => ({ ...prev, spells: true }));
                  }
                }}
                disabled={!selectedNodeId}
                title={
                  selectedNodeId
                    ? 'Isolate orbital neighborhood around selected entry'
                    : 'Select a node first to open Local Graph'
                }
                className={`px-3 py-1 rounded-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  graphMode === 'local'
                    ? 'bg-amber-950/75 text-amber-100 ring-1 ring-inset ring-amber-500/45 cursor-pointer'
                    : selectedNodeId
                      ? 'text-stone-300 hover:text-stone-100 cursor-pointer'
                      : 'text-stone-500 opacity-50 cursor-not-allowed'
                }`}
              >
                <GitBranch className="w-3 h-3" />
                <span>Local</span>
              </button>
            </div>

            {/* Depth control in Local mode */}
            {graphMode === 'local' && (
              <div className="inline-flex items-center bg-[#090807] border border-stone-800 rounded-sm px-2 py-0.5 text-xs font-mono tabular-nums">
                <span className="text-stone-400 mr-1.5 font-sans text-[11px]">Depth</span>
                {([1, 2, 3] as const).map(d => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setLocalDepth(d)}
                    className={`w-6 h-6 rounded-xs text-center transition-colors cursor-pointer ${
                      localDepth === d
                        ? 'bg-stone-800 text-amber-200 font-semibold'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search archive node…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                className="bg-[#090807] border border-stone-800 rounded-sm pl-8 pr-7 py-1.5 text-xs text-stone-200 placeholder-stone-500 focus:border-amber-500/70 focus:outline-none w-48 md:w-56"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-200 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Quick match dropdown */}
              {searchQuery && searchMatchedNodes.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-[#12100e] border border-stone-700/90 rounded-sm shadow-2xl z-30 max-h-60 overflow-y-auto divide-y divide-stone-800/75 min-w-[16rem]">
                  {searchMatchedNodes.slice(0, 8).map(match => {
                    const cs = getCatStyle(match.category);
                    return (
                      <button
                        key={match.id}
                        type="button"
                        onClick={() => {
                          selectNodeWithHistory(match.id, true);
                          centerOnNode(match.id, 1.15);
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-stone-800/80 flex items-center justify-between gap-2.5 text-xs cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <CategoryGlyph style={cs} />
                          <span className="truncate text-stone-100 font-medium">{match.title}</span>
                        </span>
                        <span className="text-[11px] text-stone-400 font-sans shrink-0">
                          {cs.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Category Selector */}
            <select
              value={selectedCategory}
              onChange={e => {
                setSelectedCategory(e.target.value);
                setActivePresetId(null);
              }}
              className="bg-[#090807] border border-stone-800 text-xs text-stone-300 rounded-sm px-2.5 py-1.5 focus:border-amber-500/70 focus:outline-none cursor-pointer"
              aria-label="Filter by category"
            >
              <option value="all">All Categories</option>
              {ACTIVE_CATEGORY_ORDER.map(cat => (
                <option key={cat} value={cat}>
                  {getCatStyle(cat).label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Layer Filters & Forces Toggles */}
            <button
              type="button"
              onClick={() => {
                setShowFiltersPanel(v => !v);
                setShowForcesPanel(false);
              }}
              className={`px-2.5 py-1.5 rounded-sm border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                showFiltersPanel
                  ? 'bg-amber-950/55 border-amber-500/55 text-amber-200'
                  : 'bg-[#090807] border-stone-800 text-stone-300 hover:border-stone-700 hover:text-stone-100'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Layers</span>
              <span className="font-mono tabular-nums text-[10px] text-stone-400">
                {activeLayerCount}/6
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowForcesPanel(v => !v);
                setShowFiltersPanel(false);
              }}
              className={`px-2.5 py-1.5 rounded-sm border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                showForcesPanel
                  ? 'bg-amber-950/55 border-amber-500/55 text-amber-200'
                  : 'bg-[#090807] border-stone-800 text-stone-300 hover:border-stone-700 hover:text-stone-100'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Forces</span>
            </button>

            {/* Viewport Controls */}
            <div className="inline-flex items-center bg-[#090807] rounded-sm border border-stone-800 divide-x divide-stone-800/80 overflow-hidden">
              <button
                type="button"
                onClick={() => zoomAtCenter(1.22)}
                className="p-1.5 hover:bg-stone-800/80 text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
                title="Zoom in"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => zoomAtCenter(0.82)}
                className="p-1.5 hover:bg-stone-800/80 text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
                title="Zoom out"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => fitGraphToViewport()}
                className="px-2 py-1.5 hover:bg-stone-800/80 text-stone-400 hover:text-stone-100 text-[11px] font-sans transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Fit graph to screen"
              >
                Fit
              </button>
              {selectedNodeId && (
                <button
                  type="button"
                  onClick={() => centerOnNode(selectedNodeId)}
                  className="p-1.5 hover:bg-stone-800/80 text-amber-300 hover:text-amber-100 transition-colors cursor-pointer"
                  title="Center selected node"
                  aria-label="Center selected node"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setExpandedViewport(v => !v)}
                className="p-1.5 hover:bg-stone-800/80 text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
                title={expandedViewport ? 'Compact height' : 'Expand canvas height'}
                aria-label={expandedViewport ? 'Compact height' : 'Expand canvas height'}
              >
                {expandedViewport ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={resetAll}
                className="p-1.5 hover:bg-stone-800/80 text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
                title="Reset view"
                aria-label="Reset view"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Curated Plates / Preset Views (clean hairline tabs) */}
        <div className="px-3.5 py-2 flex items-center gap-1 overflow-x-auto text-xs bg-[#0b0908]/60">
          <span className="text-[11px] font-serif italic text-stone-400 mr-2 shrink-0">
            Curated charts
          </span>
          {GRAPH_PRESETS.map(preset => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                title={preset.description}
                className={`px-2.5 py-1 rounded-xs text-xs font-sans transition-colors cursor-pointer whitespace-nowrap shrink-0 border-b ${
                  isActive
                    ? 'bg-stone-800/70 text-amber-200 border-amber-400/80 font-medium'
                    : 'text-stone-400 border-transparent hover:text-stone-100 hover:bg-stone-900/70'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Collapsible Relationship Layers Drawer */}
        {showFiltersPanel && (
          <div className="px-4 py-3 bg-[#0b0908] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <span className="text-[11px] font-serif italic text-stone-400 mr-1">
              Connection layers
            </span>
            {LAYER_TOGGLE_ITEMS.map(item => {
              const checked = layers[item.key];
              return (
                <label
                  key={item.key}
                  className="inline-flex items-center gap-2 cursor-pointer select-none text-stone-300 hover:text-stone-100 whitespace-nowrap shrink-0"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={e => {
                      setActivePresetId(null);
                      setLayers(prev => ({ ...prev, [item.key]: e.target.checked }));
                    }}
                    className="accent-amber-500 rounded-xs border-stone-700 bg-[#090807] cursor-pointer"
                  />
                  <span className={`w-2 h-2 rounded-xs shrink-0 ${item.swatchClass}`} aria-hidden="true" />
                  <span>{item.label}</span>
                </label>
              );
            })}
          </div>
        )}

        {/* Collapsible Physics Forces Drawer */}
        {showForcesPanel && (
          <div className="px-4 py-3 bg-[#0b0908] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs items-center">
            <div>
              <div className="flex justify-between text-stone-400 mb-1">
                <span>Repel force</span>
                <span className="font-mono tabular-nums text-stone-200">{forces.repelStrength}</span>
              </div>
              <input
                type="range"
                min={140}
                max={680}
                step={20}
                value={forces.repelStrength}
                onChange={e => setForces(f => ({ ...f, repelStrength: Number(e.target.value) }))}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-stone-400 mb-1">
                <span>Link distance</span>
                <span className="font-mono tabular-nums text-stone-200">{forces.linkDistance}px</span>
              </div>
              <input
                type="range"
                min={60}
                max={220}
                step={10}
                value={forces.linkDistance}
                onChange={e => setForces(f => ({ ...f, linkDistance: Number(e.target.value) }))}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-stone-400 mb-1">
                <span>Center pull</span>
                <span className="font-mono tabular-nums text-stone-200">{forces.centerPull.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={2.4}
                step={0.1}
                value={forces.centerPull}
                onChange={e => setForces(f => ({ ...f, centerPull: Number(e.target.value) }))}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-stone-400 mb-1">
                <span>Label density</span>
                <span className="font-mono tabular-nums text-stone-200">{forces.labelDensity.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.1}
                value={forces.labelDensity}
                onChange={e => setForces(f => ({ ...f, labelDensity: Number(e.target.value) }))}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3">
              <label className="inline-flex items-center gap-2 cursor-pointer text-stone-300 select-none whitespace-nowrap shrink-0">
                <input
                  type="checkbox"
                  checked={forces.showArrows}
                  onChange={e => setForces(f => ({ ...f, showArrows: e.target.checked }))}
                  className="accent-amber-500 cursor-pointer"
                />
                <span>Arrows</span>
              </label>

              <button
                type="button"
                onClick={() => setLayoutVersion(v => v + 1)}
                className="px-3 py-1.5 rounded-sm bg-stone-800/90 hover:bg-stone-700 border border-stone-700/80 text-stone-100 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Re-layout</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Active Traced Path Banner (when inspecting a provenance chain) */}
      {tracedPath && selectedEntry && pathTargetId && (
        <div className="bg-[#15110c] border border-amber-700/50 rounded-md px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <Route className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="font-mono tabular-nums text-amber-200 mr-1">
              {tracedPath.hops.length - 1} {tracedPath.hops.length - 1 === 1 ? 'hop' : 'hops'}
            </span>
            {tracedPath.hops.map((hop, idx) => {
              const node = NODE_BY_ID.get(hop.nodeId);
              if (!node) return null;
              return (
                <React.Fragment key={hop.nodeId}>
                  {idx > 0 && (
                    <span className="text-[11px] font-serif italic text-stone-400 px-0.5">
                      — {hop.viaLabel} →
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => centerOnNode(hop.nodeId, Math.max(1.1, zoomRef.current))}
                    className="text-stone-100 hover:text-amber-200 font-medium underline decoration-amber-500/40 underline-offset-2 cursor-pointer whitespace-nowrap"
                  >
                    {idx + 1}. {node.title}
                  </button>
                </React.Fragment>
              );
            })}
            {tracedPath.usedHiddenLayers && (
              <span className="text-[11px] font-serif italic text-stone-400 ml-1">
                (bridges a hidden layer)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={fitPathToViewport}
              className="px-2.5 py-1 rounded-xs bg-amber-950/60 border border-amber-600/50 text-amber-200 hover:bg-amber-900/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Fit path
            </button>
            <button
              type="button"
              onClick={() => {
                setPathTargetId(null);
                setPathQuery('');
              }}
              className="px-2 py-1 rounded-xs text-stone-400 hover:text-stone-100 hover:bg-stone-800/80 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Main Celestial Cartography Canvas + Inspector Drawer */}
      <div
        className={`relative rounded-md border border-stone-800/95 bg-[#090807] overflow-hidden shadow-[inset_0_1px_0_rgba(230,179,90,0.08)] transition-all ${
          expandedViewport ? 'h-[calc(100vh-148px)] min-h-[680px]' : 'h-[660px]'
        }`}
      >
        {/* Whisper-subtle painted oil underlay (high-contrast obsidian center preserved via vignette) */}
        <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
          <img
            src={ARCHIVAL_PLATES.graphAtlas.src}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-[78%_54%] opacity-[0.09]"
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_68%_68%_at_50%_50%,rgba(9,8,7,0.84)_0%,rgba(9,8,7,0.58)_62%,rgba(7,6,5,0.92)_100%)]" />
        </div>

        {/* Interactive Force-Directed Canvas */}
        <div ref={containerRef} className="relative z-10 w-full h-full">
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onClick={handleClick}
            onDoubleClick={handleDoubleClick}
            className={`w-full h-full block ${canvasCursorClass}`}
          />
        </div>

        {/* Empty State */}
        {visibleNodes.length === 0 && (
          <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
            <div className="bg-[#110f0d]/96 border border-stone-800 rounded-md p-6 text-center max-w-sm pointer-events-auto space-y-2.5 shadow-2xl">
              <div className="font-fantasy text-base font-medium text-stone-100">
                No matching entries in view
              </div>
              <p className="text-xs font-serif italic text-stone-400 leading-relaxed">
                Enable Spell Lists, reveal unlinked entries, or clear your current search filter.
              </p>
              <button
                type="button"
                onClick={() => setLayers(prev => ({ ...prev, spells: true, showOrphans: true }))}
                className="px-4 py-1.5 rounded-sm bg-amber-950/75 border border-amber-500/55 text-amber-100 font-medium text-xs hover:bg-amber-900/60 transition-colors cursor-pointer"
              >
                Show all layers &amp; unlinked
              </button>
            </div>
          </div>
        )}

        {/* Collapsible Curatorial Index Legend (Desktop) */}
        <div className="absolute top-3 left-3 z-20 hidden md:block">
          {showLegend ? (
            <div className="bg-[#0e0c0a]/92 backdrop-blur-xs border border-stone-800/90 rounded-sm w-56 overflow-hidden shadow-xl">
              <div className="px-3 py-2 border-b border-stone-800/80 flex items-center justify-between gap-2">
                <span className="font-fantasy text-[11px] font-medium text-stone-300 tracking-wide">
                  Atlas Key
                </span>
                <div className="flex items-center gap-2">
                  {selectedCategory !== 'all' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('all');
                        setActivePresetId(null);
                      }}
                      className="text-[11px] text-amber-300 hover:text-amber-100 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowLegend(false)}
                    className="text-stone-500 hover:text-stone-200 cursor-pointer"
                    title="Collapse key"
                    aria-label="Collapse key"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="p-2.5 space-y-2.5 max-h-[420px] overflow-y-auto text-[11px]">
                {LEGEND_FAMILIES.map(fam => {
                  const cats = ACTIVE_CATEGORY_ORDER.filter(c => getCatStyle(c).family === fam.id);
                  if (cats.length === 0) return null;
                  return (
                    <div key={fam.id} className="space-y-1">
                      <div className="text-[10px] font-serif italic text-stone-500 px-1">
                        {fam.label}
                      </div>
                      <div className="space-y-0.5">
                        {cats.map(cat => {
                          const cs = getCatStyle(cat);
                          const count = categoryCountsInView.get(cat) || 0;
                          const active = selectedCategory === cat;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => {
                                setSelectedCategory(prev => (prev === cat ? 'all' : cat));
                                setActivePresetId(null);
                              }}
                              className={`w-full px-1.5 py-0.5 rounded-xs flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                                active
                                  ? 'bg-amber-950/60 text-amber-200 font-medium'
                                  : count > 0
                                    ? 'text-stone-300 hover:text-stone-50 hover:bg-stone-800/50'
                                    : 'text-stone-500 hover:text-stone-300 hover:bg-stone-800/35'
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <CategoryGlyph style={cs} />
                                <span className="truncate">{cs.label}</span>
                              </span>
                              <span className="font-mono tabular-nums text-[10px] text-stone-500 shrink-0">
                                {count}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowLegend(true)}
              className="px-2.5 py-1.5 rounded-sm bg-[#0e0c0a]/92 border border-stone-800/90 text-[11px] font-fantasy text-stone-300 hover:text-amber-200 hover:border-stone-700 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <BookOpen className="w-3 h-3 text-amber-300/80" />
              <span>Atlas Key</span>
            </button>
          )}
        </div>

        {/* Discrete Scale & Hint Readout (nudges left when Inspector Drawer is open) */}
        <div
          className={`absolute bottom-3 z-10 pointer-events-none hidden sm:flex items-center gap-2.5 bg-[#0e0c0a]/88 border border-stone-800/85 rounded-sm px-2.5 py-1 text-[11px] text-stone-400 transition-all ${
            selectedEntry ? 'right-3 lg:right-[25.5rem]' : 'right-3'
          }`}
        >
          <span className="font-mono tabular-nums text-stone-300">{(zoom * 100).toFixed(0)}%</span>
          <span aria-hidden="true" className="text-stone-600">·</span>
          <span className="font-sans">Click inspect · Drag move · Double-click open</span>
        </div>

        {/* Hover Preview Card (quiet, unboxed typography) */}
        {hoveredNode && hoveredNode.id !== selectedNodeId && (
          <div className="absolute bottom-3 left-3 z-20 bg-[#0e0c0a]/95 border border-stone-700/85 rounded-sm px-3.5 py-2.5 pointer-events-none max-w-xs shadow-2xl">
            <div className="flex items-center gap-2.5">
              {hoveredEntry && hoveredEntry.category === 'pantheons' && !hoveredEntry.id.endsWith('/index') ? (
                <DeitySymbolCrest deity={hoveredEntry} size="xs" decorative />
              ) : (
                <CategoryGlyph style={getCatStyle(hoveredNode.category)} className="w-3 h-3" />
              )}
              <div className="min-w-0">
                <div className="text-sm font-medium text-stone-50 font-fantasy leading-snug truncate">
                  {hoveredNode.title}
                </div>
                <div className="text-[11px] text-stone-400 mt-0.5 font-sans tabular-nums truncate">
                  {getCatStyle(hoveredNode.category).label}
                  {hoveredNode.parentClass ? ` · ${hoveredNode.parentClass}` : ''}
                  {hoveredEntry?.pantheon ? ` · ${hoveredEntry.pantheon}` : ''}
                  {` · ${hoveredNode.linkCount} links`}
                </div>
              </div>
            </div>
            {hoveredEntry?.primary_title && (
              <p className="font-serif italic text-xs text-amber-200/85 mt-1 truncate">
                {hoveredEntry.primary_title}
              </p>
            )}
          </div>
        )}

        {/* Illustrated Node Inspector Drawer */}
        {selectedEntry && (
          <aside
            className={`absolute top-3 right-3 bottom-3 w-[calc(100%-1.5rem)] sm:w-96 bg-[#0e0c0a]/97 border border-stone-700/90 border-t-2 ${selectedCatStyle.topAccentClass} rounded-sm flex flex-col z-30 overflow-hidden shadow-[0_24px_60px_-16px_rgba(0,0,0,0.92)]`}
            aria-label={`Inspector for ${selectedEntry.title}`}
          >
            {/* Painted Chiaroscuro Header Stage */}
            {selectedIsDeity && selectedDeityAtmosphere ? (
              <div
                className={`relative overflow-hidden border-b border-stone-800/90 p-4 ${selectedDeityAtmosphere.palette.fallbackBgClass}`}
              >
                <DeityBackdropLayer
                  key={selectedEntry.id}
                  atmosphere={selectedDeityAtmosphere}
                  variant="profile"
                />
                <div className="relative z-10 flex items-center justify-between gap-2 mb-3">
                  {previousNode ? (
                    <button
                      type="button"
                      onClick={stepBackHistory}
                      className="inline-flex items-center gap-1 text-[11px] text-stone-200 hover:text-amber-200 bg-[#0b0908]/75 border border-stone-700/70 rounded-xs px-2 py-0.5 transition-colors cursor-pointer max-w-[14rem]"
                      title={`Back to ${previousNode.title}`}
                    >
                      <ChevronLeft className="w-3 h-3 shrink-0" />
                      <span className="truncate">{previousNode.title}</span>
                    </button>
                  ) : (
                    <span className="text-[11px] font-sans text-amber-200/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                      {selectedEntry.campaign_id
                        ? getCampaignDisplayName(selectedEntry.campaign_id)
                        : 'Pantheon'}
                      {selectedEntry.pantheon ? ` · ${selectedEntry.pantheon}` : ''}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      selectNodeWithHistory(null, false);
                      setGraphMode('global');
                    }}
                    className="p-1 rounded-xs bg-[#0b0908]/65 hover:bg-stone-800 text-stone-300 hover:text-stone-50 transition-colors cursor-pointer shrink-0"
                    aria-label="Close inspector"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="relative z-10 flex items-center gap-3.5 drop-shadow-[0_2px_8px_rgba(0,0,0,0.92)]">
                  <div className="relative flex items-center justify-center shrink-0 w-14 h-14">
                    <EngravedMotifSvg
                      motif={selectedDeityAtmosphere.motif}
                      accent={selectedDeityAtmosphere.palette.accentHex}
                      secondary={selectedDeityAtmosphere.palette.secondaryHex}
                      className="pointer-events-none absolute w-20 h-20 opacity-65"
                    />
                    <div
                      className={`relative z-10 p-0.5 rounded-full bg-[#0d0b09]/92 ring-1 ${selectedDeityAtmosphere.palette.collarRingClass}`}
                    >
                      <DeitySymbolCrest deity={selectedEntry} size="sm" decorative />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <h3
                      className={`font-fantasy text-lg font-medium leading-tight truncate ${
                        selectedEntry.worship_forbidden ? 'text-rose-100' : 'text-stone-50'
                      }`}
                    >
                      {selectedEntry.title}
                    </h3>
                    {selectedEntry.primary_title && (
                      <p className="font-serif italic text-xs text-amber-200/90 line-clamp-1 mt-0.5">
                        {selectedEntry.primary_title}
                      </p>
                    )}
                    {selectedEntry.alignment && (
                      <div className="text-[11px] font-mono text-stone-300/90 mt-0.5">
                        {selectedEntry.alignment}
                        {selectedEntry.divine_rank ? ` · ${selectedEntry.divine_rank}` : ''}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div
                className={`relative overflow-hidden border-b border-stone-800/90 p-4 ${
                  selectedEntryAtmosphere?.fallbackBgClass || 'bg-[#14110e]'
                }`}
              >
                {selectedEntryAtmosphere && (
                  <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
                    <div className={`w-full h-full ${selectedEntryAtmosphere.flipped ? '-scale-x-100' : ''}`}>
                      <img
                        key={selectedEntryAtmosphere.plate.src}
                        src={selectedEntryAtmosphere.plate.src}
                        alt={selectedEntryAtmosphere.plate.alt}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover opacity-55 ${selectedEntryAtmosphere.objectPos}`}
                      />
                    </div>
                    <div className={`absolute inset-0 ${selectedEntryAtmosphere.washClass}`} />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0e0c0a] via-[#0e0c0a]/62 to-[#0e0c0a]/30" />
                  </div>
                )}

                <div className="relative z-10 flex items-center justify-between gap-2 mb-2.5">
                  {previousNode ? (
                    <button
                      type="button"
                      onClick={stepBackHistory}
                      className="inline-flex items-center gap-1 text-[11px] text-stone-200 hover:text-amber-200 bg-[#0b0908]/75 border border-stone-700/70 rounded-xs px-2 py-0.5 transition-colors cursor-pointer max-w-[14rem]"
                      title={`Back to ${previousNode.title}`}
                    >
                      <ChevronLeft className="w-3 h-3 shrink-0" />
                      <span className="truncate">{previousNode.title}</span>
                    </button>
                  ) : (
                    <span className={`inline-flex items-center gap-1.5 text-[11px] font-sans truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] ${selectedCatStyle.textClass}`}>
                      <CategoryGlyph style={selectedCatStyle} />
                      <span className="truncate">
                        {selectedCatStyle.label}
                        {selectedEntry.parentClass ? ` · ${selectedEntry.parentClass}` : ''}
                      </span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      selectNodeWithHistory(null, false);
                      setGraphMode('global');
                    }}
                    className="p-1 rounded-xs bg-[#0b0908]/65 hover:bg-stone-800 text-stone-300 hover:text-stone-50 transition-colors cursor-pointer shrink-0"
                    aria-label="Close inspector"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="relative z-10 drop-shadow-[0_2px_8px_rgba(0,0,0,0.92)]">
                  {previousNode && (
                    <div className={`inline-flex items-center gap-1.5 text-[11px] font-sans mb-0.5 ${selectedCatStyle.textClass}`}>
                      <CategoryGlyph style={selectedCatStyle} />
                      <span>
                        {selectedCatStyle.label}
                        {selectedEntry.parentClass ? ` · ${selectedEntry.parentClass}` : ''}
                      </span>
                    </div>
                  )}
                  <h3 className="font-fantasy text-[1.18rem] font-medium text-stone-50 leading-snug text-balance">
                    {selectedEntry.title}
                  </h3>
                  {selectedEntryAtmosphere?.disciplineLabel && (
                    <p className="font-serif italic text-xs text-stone-300/90 mt-0.5">
                      {selectedEntryAtmosphere.disciplineLabel}
                      {selectedEntry.campaign_id ? ` · ${getCampaignDisplayName(selectedEntry.campaign_id)}` : ''}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Unified Hairline Action Bar */}
            <div className="grid grid-cols-3 gap-px bg-stone-800/80 border-b border-stone-800/90 text-[11px] font-sans">
              <button
                type="button"
                onClick={() => {
                  if (graphMode === 'local') {
                    setGraphMode('global');
                  } else {
                    setGraphMode('local');
                    setLayers(prev => ({ ...prev, spells: true }));
                  }
                }}
                className={`py-2 px-2 flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  graphMode === 'local'
                    ? 'bg-amber-950/60 text-amber-200 font-medium'
                    : 'bg-[#0b0908] text-stone-300 hover:bg-stone-900 hover:text-amber-200'
                }`}
              >
                <GitBranch className="w-3 h-3 shrink-0" />
                <span>{graphMode === 'local' ? 'Global' : 'Local orbit'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPathPanel(v => !v)}
                className={`py-2 px-2 flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  showPathPanel || pathTargetId
                    ? 'bg-amber-950/60 text-amber-200 font-medium'
                    : 'bg-[#0b0908] text-stone-300 hover:bg-stone-900 hover:text-amber-200'
                }`}
              >
                <Route className="w-3 h-3 shrink-0" />
                <span>Trace path</span>
              </button>
              <button
                type="button"
                onClick={() => centerOnNode(selectedEntry.id, Math.max(1.15, zoomRef.current))}
                className="py-2 px-2 bg-[#0b0908] text-stone-300 hover:bg-stone-900 hover:text-stone-50 flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                title="Center viewport on this node"
              >
                <Crosshair className="w-3 h-3 shrink-0" />
                <span>Center</span>
              </button>
            </div>

            {/* Inline Shortest-Path Finder */}
            {showPathPanel && (
              <div className="px-3.5 py-2.5 border-b border-stone-800/90 bg-[#13100c] space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif italic text-stone-300">
                    Shortest path to another entry
                  </span>
                  {pathTargetId && (
                    <button
                      type="button"
                      onClick={() => {
                        setPathTargetId(null);
                        setPathQuery('');
                      }}
                      className="text-[11px] text-amber-300 hover:text-amber-100 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Search className="w-3 h-3 text-stone-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={pathQuery}
                    onChange={e => setPathQuery(e.target.value)}
                    placeholder="Type target entry name…"
                    className="w-full bg-[#090807] border border-stone-800 rounded-xs pl-7 pr-6 py-1.5 text-xs text-stone-200 placeholder-stone-500 focus:border-amber-500/70 focus:outline-none"
                  />
                  {pathQuery && (
                    <button
                      type="button"
                      onClick={() => setPathQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-200 cursor-pointer"
                      aria-label="Clear target query"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {pathCandidateNodes.length > 0 && (
                  <div className="border border-stone-800 rounded-xs bg-[#0b0908] divide-y divide-stone-800/75 max-h-40 overflow-y-auto">
                    {pathCandidateNodes.map(cand => {
                      const cs = getCatStyle(cand.category);
                      return (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() => {
                            setPathTargetId(cand.id);
                            setPathQuery(cand.title);
                          }}
                          className="w-full text-left px-2.5 py-1.5 hover:bg-stone-800/80 flex items-center justify-between gap-2 text-[11px] cursor-pointer"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <CategoryGlyph style={cs} />
                            <span className="truncate text-stone-100">{cand.title}</span>
                          </span>
                          <span className="text-stone-500 shrink-0">{cs.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {pathTargetId && !tracedPath && (
                  <p className="text-[11px] font-serif italic text-rose-300/90">
                    No recorded link chain connects these two entries.
                  </p>
                )}

                {tracedPath && (
                  <div className="pt-1 space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-amber-200 font-mono tabular-nums">
                      <span>
                        {tracedPath.hops.length - 1}{' '}
                        {tracedPath.hops.length - 1 === 1 ? 'step' : 'steps'} found
                      </span>
                      <button
                        type="button"
                        onClick={fitPathToViewport}
                        className="font-sans text-amber-300 hover:text-amber-100 underline underline-offset-2 cursor-pointer"
                      >
                        Fit on canvas
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Scrollable Editorial Body */}
            <div className="p-4 space-y-4 overflow-y-auto flex-1 text-xs">
              {selectedEntry.flavor ? (
                <blockquote className="font-serif italic text-[0.9rem] text-stone-200/95 leading-relaxed border-y border-stone-800/85 py-2.5">
                  <InlineContent text={cleanFlavorText(selectedEntry.flavor)} onNavigate={onSelectEntry} />
                </blockquote>
              ) : selectedEntry.summary ? (
                <p className="font-serif text-[0.9rem] text-stone-300 leading-relaxed">
                  <InlineContent text={cleanFlavorText(selectedEntry.summary)} onNavigate={onSelectEntry} />
                </p>
              ) : null}

              {/* Unboxed Accession Metadata */}
              {(selectedEntry.source ||
                selectedEntry.hit_die ||
                selectedEntry.rarity ||
                selectedEntry.cr !== null && selectedEntry.cr !== undefined ||
                (selectedEntry.domains && selectedEntry.domains.length > 0) ||
                (selectedEntry.level !== null && selectedEntry.level !== undefined)) && (
                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px] border-b border-stone-800/80 pb-3">
                  {selectedEntry.source && (
                    <div>
                      <dt className="text-stone-500 font-sans">Source</dt>
                      <dd className="text-stone-200 font-medium truncate">{selectedEntry.source}</dd>
                    </div>
                  )}
                  {selectedEntry.hit_die && (
                    <div>
                      <dt className="text-stone-500 font-sans">Hit Die</dt>
                      <dd className="text-amber-200 font-mono tabular-nums">{selectedEntry.hit_die}</dd>
                    </div>
                  )}
                  {selectedEntry.level !== null && selectedEntry.level !== undefined && (
                    <div>
                      <dt className="text-stone-500 font-sans">Circle</dt>
                      <dd className="text-violet-200 font-serif italic">
                        {selectedEntry.level === 0
                          ? `${selectedEntry.school || ''} Cantrip`.trim()
                          : `${getSpellLevelLabel(selectedEntry.level)} ${selectedEntry.school || ''}`.trim()}
                      </dd>
                    </div>
                  )}
                  {selectedEntry.rarity && (
                    <div>
                      <dt className="text-stone-500 font-sans">Rarity</dt>
                      <dd className="text-cyan-200 capitalize">{selectedEntry.rarity}</dd>
                    </div>
                  )}
                  {selectedEntry.cr !== null && selectedEntry.cr !== undefined && (
                    <div>
                      <dt className="text-stone-500 font-sans">Challenge</dt>
                      <dd className="text-rose-200 font-mono tabular-nums">CR {selectedEntry.cr}</dd>
                    </div>
                  )}
                  {selectedEntry.domains && selectedEntry.domains.length > 0 && (
                    <div className="col-span-2">
                      <dt className="text-stone-500 font-sans">Domains</dt>
                      <dd className="text-stone-200 font-serif italic">
                        {selectedEntry.domains.join(' · ')}
                      </dd>
                    </div>
                  )}
                </dl>
              )}

              {/* Hidden Spell List Notice */}
              {selectedConnections.hiddenSpellCount > 0 && (
                <div className="flex items-center justify-between gap-2 border border-violet-500/35 bg-[#15121d] rounded-xs px-3 py-2 text-[11px] text-violet-200">
                  <span className="font-mono tabular-nums">
                    {selectedConnections.hiddenSpellCount} spell-list links hidden
                  </span>
                  <button
                    type="button"
                    onClick={() => setLayers(prev => ({ ...prev, spells: true }))}
                    className="text-violet-200 hover:text-white font-medium underline underline-offset-2 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Reveal
                  </button>
                </div>
              )}

              {/* Inline filter when inspecting a high-degree hub */}
              {selectedConnections.totalCount > 10 && (
                <div className="relative">
                  <Search className="w-3 h-3 text-stone-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={connectionFilter}
                    onChange={e => setConnectionFilter(e.target.value)}
                    placeholder={`Filter ${selectedConnections.totalCount} connections…`}
                    className="w-full bg-[#090807] border border-stone-800/90 rounded-xs pl-7 pr-6 py-1.5 text-[11px] text-stone-200 placeholder-stone-500 focus:border-amber-500/70 focus:outline-none"
                  />
                  {connectionFilter && (
                    <button
                      type="button"
                      onClick={() => setConnectionFilter('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-200 cursor-pointer"
                      aria-label="Clear connection filter"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}

              {/* Hairline Grouped Connection Ledgers */}
              <div className="space-y-4">
                {filteredConnections.structural.length > 0 && (
                  <div>
                    <div className="flex items-baseline justify-between pb-1.5 border-b border-stone-800">
                      <span className="font-fantasy text-[11px] font-medium text-stone-300 tracking-wide">
                        Structural
                      </span>
                      <span className="font-mono tabular-nums text-[10px] text-stone-500">
                        {filteredConnections.structural.length}
                      </span>
                    </div>
                    <div className="divide-y divide-stone-800/65 max-h-48 overflow-y-auto">
                      {filteredConnections.structural.map((conn, idx) => {
                        const cs = getCatStyle(conn.node.category);
                        const em = EDGE_TYPE_META[conn.edgeType] || EDGE_TYPE_META.mention;
                        return (
                          <button
                            key={`${conn.node.id}-${idx}`}
                            type="button"
                            onClick={() => selectNodeWithHistory(conn.node.id, true)}
                            className="w-full text-left py-2 px-1 hover:bg-stone-800/45 transition-colors flex items-center justify-between gap-2 group cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <CategoryGlyph style={cs} />
                                <span className="font-medium text-stone-200 group-hover:text-amber-200 truncate">
                                  {conn.node.title}
                                </span>
                              </div>
                              <div className="text-[10px] text-stone-500 pl-4 mt-0.5 truncate">
                                <span className={em.textClass}>{conn.label}</span>
                                <span aria-hidden="true" className="mx-1">·</span>
                                <span>{cs.label}</span>
                              </div>
                            </div>
                            <ArrowRight className="w-3 h-3 text-stone-600 group-hover:text-amber-300 shrink-0 transition-colors" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {filteredConnections.outgoing.length > 0 && (
                  <div>
                    <div className="flex items-baseline justify-between pb-1.5 border-b border-stone-800">
                      <span className="font-fantasy text-[11px] font-medium text-stone-300 tracking-wide">
                        Outgoing Links
                      </span>
                      <span className="font-mono tabular-nums text-[10px] text-stone-500">
                        {filteredConnections.outgoing.length}
                      </span>
                    </div>
                    <div className="divide-y divide-stone-800/65 max-h-40 overflow-y-auto">
                      {filteredConnections.outgoing.map(conn => {
                        const cs = getCatStyle(conn.node.category);
                        return (
                          <button
                            key={conn.node.id}
                            type="button"
                            onClick={() => selectNodeWithHistory(conn.node.id, true)}
                            className="w-full text-left py-1.5 px-1 hover:bg-stone-800/45 transition-colors flex items-center justify-between gap-2 group cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <CategoryGlyph style={cs} />
                                <span className="font-medium text-stone-200 group-hover:text-cyan-200 truncate">
                                  {conn.node.title}
                                </span>
                              </div>
                              <div className="text-[10px] text-stone-500 pl-4 mt-0.5 truncate">
                                {conn.mutual ? 'Mutual link · ' : ''}
                                {cs.label}
                              </div>
                            </div>
                            <ArrowRight className="w-3 h-3 text-stone-600 group-hover:text-cyan-300 shrink-0 transition-colors" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {filteredConnections.incoming.length > 0 && (
                  <div>
                    <div className="flex items-baseline justify-between pb-1.5 border-b border-stone-800">
                      <span className="font-fantasy text-[11px] font-medium text-stone-300 tracking-wide">
                        Linked Backlinks
                      </span>
                      <span className="font-mono tabular-nums text-[10px] text-stone-500">
                        {filteredConnections.incoming.length}
                      </span>
                    </div>
                    <div className="divide-y divide-stone-800/65 max-h-40 overflow-y-auto">
                      {filteredConnections.incoming.map(conn => {
                        const cs = getCatStyle(conn.node.category);
                        return (
                          <button
                            key={conn.node.id}
                            type="button"
                            onClick={() => selectNodeWithHistory(conn.node.id, true)}
                            className="w-full text-left py-1.5 px-1 hover:bg-stone-800/45 transition-colors flex items-center justify-between gap-2 group cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <CategoryGlyph style={cs} />
                                <span className="font-medium text-stone-200 group-hover:text-amber-200 truncate">
                                  {conn.node.title}
                                </span>
                              </div>
                              <div className="text-[10px] text-stone-500 pl-4 mt-0.5 truncate">
                                {cs.label}
                              </div>
                            </div>
                            <ArrowLeft className="w-3 h-3 text-stone-600 group-hover:text-amber-300 shrink-0 transition-colors" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {filteredConnections.structural.length === 0 &&
                  filteredConnections.outgoing.length === 0 &&
                  filteredConnections.incoming.length === 0 && (
                    <div className="text-stone-400 font-serif italic text-xs py-2">
                      {connectionFilter
                        ? 'No connections match that filter.'
                        : 'No direct cross-references recorded for this entry.'}
                    </div>
                  )}
              </div>
            </div>

            {/* Footer Primary Action */}
            <div className="p-3 border-t border-stone-800/90 bg-[#0b0908]">
              <button
                type="button"
                onClick={() => onSelectEntry(selectedEntry.id)}
                className="w-full py-2 px-4 rounded-sm bg-amber-950/75 hover:bg-amber-900/70 border border-amber-500/55 text-amber-100 font-medium text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Open Compendium Entry</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
