import React, { useMemo } from 'react';
import { X, CheckCircle2, Search, Network, List } from 'lucide-react';
import {
  WaxSeal,
  CrossedSwords,
  GothicBat,
  DragonShield,
  D20GothicIcon,
  QuillScroll,
  PantheonCrest
} from './GothicIcons';
import { archiveDb } from '../utils/archiveUtils';

interface ChangelogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (id: string) => void;
}

export const ChangelogModal: React.FC<ChangelogModalProps> = ({ isOpen, onClose, onNavigate }) => {
  const stats = useMemo(() => {
    const pantheonCount = archiveDb.entries.filter(
      e => (e.category === 'pantheons' || e.entity_type === 'deity') && !e.id.endsWith('/index')
    ).length;
    return {
      totalEntries: archiveDb.stats.totalEntries.toLocaleString(),
      spells: archiveDb.stats.spells.toLocaleString(),
      monsters: archiveDb.stats.monsters.toLocaleString(),
      pantheons: pantheonCount.toLocaleString(),
      connections: archiveDb.graph.edges.length.toLocaleString()
    };
  }, []);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label="Codex Chronicles and What's New"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-stone-800 bg-stone-900 shadow-2xl overflow-hidden font-sans"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-stone-800 flex items-center justify-between gap-4 shrink-0 bg-stone-950/80">
          <div className="flex items-center gap-3 min-w-0">
            <WaxSeal label="5e" className="w-6 h-6 text-[10px] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-fantasy text-xl sm:text-2xl font-bold text-amber-200 tracking-wide truncate">
                Codex Chronicles &amp; What&apos;s New
              </h2>
              <p className="text-xs text-stone-400 font-sans mt-0.5">
                <span className="font-mono tabular-nums text-amber-300">{stats.totalEntries}</span> entries ·{' '}
                <span className="font-mono tabular-nums text-stone-300">{stats.spells}</span> spells ·{' '}
                <span className="font-mono tabular-nums text-stone-300">{stats.pantheons}</span> deities ·{' '}
                <span className="font-mono tabular-nums text-stone-300">{stats.connections}</span> graph links
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close changelog"
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-200 hover:bg-stone-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Changelog Content */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto text-stone-300 text-sm leading-relaxed">
          {/* Latest Release: Interactive Statblocks, Search & Navigation */}
          <div className="space-y-3 rounded-xl border border-amber-500/50 bg-stone-950/90 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2.5">
              <div className="flex items-center gap-2">
                <D20GothicIcon className="w-5 h-5 text-amber-400 shrink-0" />
                <h3 className="font-fantasy text-lg font-bold text-amber-200">
                  Interactive Statblocks, Deep Search &amp; Reading Ergonomics
                </h3>
              </div>
              <span className="text-[10px] font-mono tabular-nums px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/40 font-semibold">
                Latest Update
              </span>
            </div>

            <ul className="space-y-2.5 text-xs font-sans">
              <li className="flex items-start gap-2.5">
                <D20GothicIcon className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-amber-300">Statblock Dice &amp; Encounter Scratchpad: </strong>
                  <span>
                    Click any creature&apos;s <strong className="text-stone-200">Initiative</strong>,{' '}
                    <strong className="text-stone-200">Saving Throws</strong>, or{' '}
                    <strong className="text-stone-200">Skills</strong> to roll immediately, and track live combat HP, temporary HP, and active conditions inside the expandable DM Encounter Scratchpad.
                  </span>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <Search className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-amber-300">Deep Command Palette (Ctrl+K) &amp; Recently Viewed: </strong>
                  <span>
                    Multi-token search across spell schools, deity domains, creature CRs, prerequisites, and prose—paired with quick access to your recently viewed codex pages.
                  </span>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <List className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-amber-300">Long-Document Section Outlines &amp; Heading Anchors: </strong>
                  <span>
                    Multi-section pages now feature a sticky desktop <em>On This Page</em> outline, a collapsible mobile <em>Jump to Section</em> bar, and click-to-copy <code className="font-mono text-amber-300">#</code> anchors.
                  </span>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <Network className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-amber-300">Curated Knowledge Graph Views: </strong>
                  <span>
                    One-click presets for <em>Curse of Strahd Web</em>, <em>Pantheons &amp; Domains</em>, <em>Class &amp; Subclass Tree</em>, and <em>Arcane Spell Ecosystem</em> across all <span className="font-mono tabular-nums text-stone-200">{stats.connections}</span> links.
                  </span>
                </div>
              </li>
            </ul>
          </div>

          {/* Release: Pantheons Showcase & Sacred Iconography */}
          <div className="space-y-3 rounded-xl border border-stone-800 bg-stone-950/70 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2.5">
              <div className="flex items-center gap-2">
                <PantheonCrest className="w-4 h-4 text-amber-400 shrink-0" />
                <h3 className="font-fantasy text-lg font-bold text-amber-300">
                  Pantheons Showcase &amp; Sacred Iconography
                </h3>
              </div>
              <span className="text-[10px] font-mono tabular-nums px-2 py-0.5 rounded bg-stone-900 text-amber-300 border border-stone-700">
                {stats.pantheons} Deities
              </span>
            </div>

            <p className="text-xs font-serif text-stone-300">
              Dedicated Pantheon compendium uniting Barovia, Ra Gol&apos;vek, and Vyrun with patron deity integration in the Character Builder:
            </p>

            <ul className="space-y-2 text-xs font-sans text-stone-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <button
                    onClick={() => { onNavigate('pantheons'); onClose(); }}
                    className="font-semibold text-amber-300 hover:underline mr-1 cursor-pointer"
                  >
                    {stats.pantheons} Bespoke Deity Crests:
                  </button>
                  <span>Historically inspired sacred iconography rendered on deity sheets, Rule Inspector drawers, Pantheon cards, and graph tooltips.</span>
                </div>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-stone-100">Master-Detail Bestiary &amp; Magic Armory: </strong>
                  <span>
                    Dedicated catalog views for <span className="font-mono tabular-nums">{stats.monsters}</span> creatures and the full magic item vault, alongside Short Rest, Hit Dice, and Armory controls in the Character Builder.
                  </span>
                </div>
              </li>
            </ul>
          </div>

          {/* Release: Interactive Tabletop & Classes */}
          <div className="space-y-3 rounded-xl border border-stone-800 bg-stone-950/70 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2.5">
              <div className="flex items-center gap-2">
                <CrossedSwords className="w-4 h-4 text-amber-400 shrink-0" />
                <h3 className="font-fantasy text-lg font-bold text-amber-300">
                  Classes, Class Hubs &amp; Universal Dice Engine
                </h3>
              </div>
              <span className="text-[10px] font-mono tabular-nums px-2 py-0.5 rounded bg-stone-900 text-stone-300 border border-stone-700">
                {stats.spells} Spells
              </span>
            </div>

            <ul className="space-y-2 text-xs font-sans">
              <li className="flex items-start gap-2">
                <QuillScroll className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-amber-300">Universal Dice Engine &amp; Wikilink Hover Cards: </strong>
                  <span>Every dice formula in spells, traits, and attacks is a clickable roll chip with Advantage/Disadvantage toggles, and every <code className="font-mono text-amber-300">[[wikilink]]</code> opens an instant attribute preview.</span>
                </div>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <button
                    onClick={() => { onNavigate('character-options/classes/Paragon'); onClose(); }}
                    className="font-semibold text-amber-300 hover:underline mr-1 cursor-pointer"
                  >
                    Paragon,
                  </button>
                  <button
                    onClick={() => { onNavigate('character-options/classes/Primal'); onClose(); }}
                    className="font-semibold text-amber-300 hover:underline mr-1 cursor-pointer"
                  >
                    Primal,
                  </button>
                  <button
                    onClick={() => { onNavigate('character-options/classes/Spirit Knight'); onClose(); }}
                    className="font-semibold text-amber-300 hover:underline mr-1 cursor-pointer"
                  >
                    Spirit Knight
                  </button>
                  <span>and Class Architecture Hubs for every class, subclass progression, and optional pool.</span>
                </div>
              </li>
            </ul>
          </div>

          {/* Release: 5e Bestiary & Gothic Horror */}
          <div className="space-y-3 rounded-xl border border-rose-900/60 bg-stone-950/70 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2.5">
              <div className="flex items-center gap-2">
                <GothicBat className="w-4 h-4 text-rose-400 shrink-0" />
                <h3 className="font-fantasy text-lg font-bold text-rose-200">
                  5e Bestiary &amp; Barovian Chronicles
                </h3>
              </div>
              <span className="text-[10px] font-mono tabular-nums px-2 py-0.5 rounded bg-rose-950/70 text-rose-200 border border-rose-900/60">
                {stats.monsters} Statblocks
              </span>
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-sans">
              <li className="flex items-center gap-2">
                <DragonShield className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <button onClick={() => { onNavigate('monsters/Strahd von Zarovich'); onClose(); }} className="hover:underline font-semibold text-rose-200 cursor-pointer text-left">
                  Count Strahd von Zarovich (<span className="font-mono tabular-nums">CR 15</span>)
                </button>
              </li>
              <li className="flex items-center gap-2">
                <DragonShield className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <button onClick={() => { onNavigate('monsters/Vampire Spawn'); onClose(); }} className="hover:underline font-semibold text-rose-200 cursor-pointer text-left">
                  Vampire Spawn (<span className="font-mono tabular-nums">CR 5</span>)
                </button>
              </li>
              <li className="flex items-center gap-2">
                <DragonShield className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <button onClick={() => { onNavigate('monsters/Ancient Treant'); onClose(); }} className="hover:underline font-semibold text-rose-200 cursor-pointer text-left">
                  Ancient Treant (<span className="font-mono tabular-nums">CR 9</span>)
                </button>
              </li>
              <li className="flex items-center gap-2">
                <DragonShield className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                <button onClick={() => { onNavigate('companions'); onClose(); }} className="hover:underline font-semibold text-violet-200 cursor-pointer text-left">
                  Familiars &amp; Companions
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-stone-800 bg-stone-950/90 flex items-center justify-between gap-3 text-xs text-stone-400">
          <span>Campaign Archive · 5e Codex &amp; Grimoire</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-sans font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
