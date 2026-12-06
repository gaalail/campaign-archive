import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Pin,
  Copy,
  Check,
  Trash2,
  ArrowUp,
  ArrowDown,
  ChevronRight,
  FileText,
  NotebookPen,
} from 'lucide-react';
import {
  usePinnedEntries,
  getPinnedEntryQuickStat,
  buildSessionPacketMarkdown,
} from '../utils/pinboardUtils';
import { ArchiveEntry } from '../types/archive';

interface SessionPrepModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (id: string) => void;
}

const GROUP_LABELS: Array<{ key: string; label: string; match: (e: ArchiveEntry) => boolean }> = [
  { key: 'all', label: 'All Pinned', match: () => true },
  {
    key: 'creatures',
    label: 'Creatures',
    match: e => e.category === 'monsters' || e.subcategory === 'familiars',
  },
  { key: 'spells', label: 'Spells', match: e => e.category === 'spells' },
  { key: 'items', label: 'Relics & Items', match: e => e.category === 'items' },
  {
    key: 'lore',
    label: 'Lore & Deities',
    match: e => e.category === 'pantheons' || e.entity_type === 'deity' || e.category === 'campaigns',
  },
  {
    key: 'options',
    label: 'Character Options',
    match: e =>
      ['classes', 'subclasses', 'races', 'backgrounds', 'feats', 'fighting-styles', 'class-options', 'templates'].includes(
        e.category
      ),
  },
  {
    key: 'rules',
    label: 'Rules & Guides',
    match: e => e.category === 'rules' || e.category === 'guide' || e.category === 'builder',
  },
];

export const SessionPrepModal: React.FC<SessionPrepModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
}) => {
  const { pinnedEntries, pinnedNotes, unpin, movePin, setNote, clearPins } = usePinnedEntries();
  const [activeGroup, setActiveGroup] = useState<string>('all');
  const [sessionTitle, setSessionTitle] = useState<string>('Session Prep Packet');
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) {
      setConfirmClear(false);
      setCopied(false);
    }
  }, [isOpen]);

  const groupCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const g of GROUP_LABELS) {
      map.set(g.key, pinnedEntries.filter(g.match).length);
    }
    return map;
  }, [pinnedEntries]);

  const visibleEntries = useMemo(() => {
    const group = GROUP_LABELS.find(g => g.key === activeGroup) || GROUP_LABELS[0];
    return pinnedEntries.filter(group.match);
  }, [pinnedEntries, activeGroup]);

  if (!isOpen) return null;

  const handleCopyPacket = async () => {
    const md = buildSessionPacketMarkdown(
      visibleEntries.length > 0 ? visibleEntries : pinnedEntries,
      pinnedNotes,
      sessionTitle.trim() || 'Session Prep Packet'
    );
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 sm:p-6 print:hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Session Prep Desk"
    >
      <div
        className="w-full max-w-3xl max-h-[86vh] flex flex-col rounded-sm border border-stone-800 bg-[#0f0d0b] shadow-2xl overflow-hidden font-sans"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-800/90 bg-[#13100d] flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.18em] text-amber-300/85">
              <Pin className="w-3 h-3 text-amber-400" />
              <span>Atelier · Table Desk</span>
              <span aria-hidden="true" className="text-stone-600">·</span>
              <span className="tabular-nums">{pinnedEntries.length} / 36 Folios</span>
            </div>
            <input
              type="text"
              value={sessionTitle}
              onChange={e => setSessionTitle(e.target.value)}
              aria-label="Session packet title"
              className="w-full bg-transparent font-fantasy text-xl sm:text-2xl font-medium text-stone-100 focus:outline-none focus:border-b focus:border-amber-500/60 tracking-wide"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {pinnedEntries.length > 0 && (
              <button
                type="button"
                onClick={handleCopyPacket}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xs border border-amber-500/45 bg-[#1a1510] hover:border-amber-400 text-xs font-medium text-amber-200 transition-colors cursor-pointer"
                title="Copy pinned folios and GM notes as Markdown"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-amber-300" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied Brief' : 'Copy Markdown'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Session Prep Desk"
              className="p-1.5 rounded-xs border border-stone-800 bg-[#0b0908] text-stone-400 hover:text-stone-100 hover:border-stone-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Filter Ribbon */}
        {pinnedEntries.length > 0 && (
          <div className="flex flex-wrap gap-px bg-stone-800/80 border-b border-stone-800/90">
            {GROUP_LABELS.filter(g => g.key === 'all' || (groupCounts.get(g.key) || 0) > 0).map(g => {
              const count = groupCounts.get(g.key) || 0;
              const isActive = activeGroup === g.key;
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setActiveGroup(g.key)}
                  className={`px-3 py-2 text-[11px] transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-[#1a1510] text-amber-200 font-medium'
                      : 'bg-[#0b0908] text-stone-400 hover:text-stone-200 hover:bg-[#13100d]'
                  }`}
                >
                  <span>{g.label}</span>
                  <span className="font-mono tabular-nums text-[10px] opacity-70">{count}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto divide-y divide-stone-800/75 bg-[#0e0c0a]">
          {pinnedEntries.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-3">
              <FileText className="w-7 h-7 text-stone-600 mx-auto" />
              <h3 className="font-fantasy text-lg text-stone-200">Your Session Desk Is Clear</h3>
              <p className="text-sm font-serif italic text-stone-400 max-w-md mx-auto leading-relaxed">
                Pin any monster, spell, relic, deity, rule, or subclass using its Pin button (or press{' '}
                <kbd className="font-mono not-italic text-[11px] px-1.5 py-0.5 rounded-xs border border-stone-700 bg-[#14110e] text-amber-200">
                  P
                </kbd>{' '}
                while reading) to assemble your table reference packet with inline notes.
              </p>
            </div>
          ) : visibleEntries.length === 0 ? (
            <div className="py-12 px-6 text-center text-xs font-serif italic text-stone-400">
              No pinned folios in this group.
            </div>
          ) : (
            visibleEntries.map(entry => {
              const globalIdx = pinnedEntries.findIndex(e => e.id === entry.id);
              const quickStat = getPinnedEntryQuickStat(entry);
              const noteVal = pinnedNotes[entry.id] || '';
              return (
                <div key={entry.id} className="p-4 sm:px-5 space-y-2.5 hover:bg-[#13100d]/70 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate(entry.id);
                        onClose();
                      }}
                      className="min-w-0 flex-1 text-left group cursor-pointer"
                    >
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <span className="font-fantasy text-base font-medium text-stone-100 group-hover:text-amber-200 transition-colors">
                          {entry.title}
                        </span>
                        {quickStat && (
                          <span className="text-[11px] font-mono tabular-nums text-amber-300/80 capitalize">
                            {quickStat}
                          </span>
                        )}
                      </div>
                      {entry.summary && (
                        <p className="text-xs font-serif text-stone-400 line-clamp-2 mt-0.5 leading-relaxed">
                          {entry.summary}
                        </p>
                      )}
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => movePin(entry.id, 'up')}
                        disabled={globalIdx <= 0}
                        aria-label={`Move ${entry.title} up`}
                        title="Move up"
                        className="p-1.5 rounded-xs border border-stone-800 bg-[#0b0908] text-stone-400 hover:text-stone-100 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePin(entry.id, 'down')}
                        disabled={globalIdx >= pinnedEntries.length - 1}
                        aria-label={`Move ${entry.title} down`}
                        title="Move down"
                        className="p-1.5 rounded-xs border border-stone-800 bg-[#0b0908] text-stone-400 hover:text-stone-100 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate(entry.id);
                          onClose();
                        }}
                        aria-label={`Open ${entry.title}`}
                        title="Open folio"
                        className="p-1.5 rounded-xs border border-stone-800 bg-[#0b0908] text-amber-300 hover:border-amber-500/50 cursor-pointer"
                      >
                        <ChevronRight className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => unpin(entry.id)}
                        aria-label={`Unpin ${entry.title}`}
                        title="Remove from Session Prep"
                        className="p-1.5 rounded-xs border border-stone-800 bg-[#0b0908] text-stone-500 hover:text-rose-300 hover:border-rose-800/60 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Inline GM Annotation */}
                  <div className="flex items-start gap-2 pt-0.5">
                    <NotebookPen className="w-3.5 h-3.5 text-stone-500 mt-1.5 shrink-0" />
                    <input
                      type="text"
                      value={noteVal}
                      onChange={e => setNote(entry.id, e.target.value)}
                      placeholder="Add private table note (scene hook, loot drop, DC, initiative reminder)..."
                      className="flex-1 bg-[#0b0908] border border-stone-800/80 focus:border-amber-500/55 rounded-xs px-2.5 py-1 text-xs text-stone-200 placeholder-stone-600 focus:outline-none"
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-stone-800/90 bg-[#120f0c] flex flex-wrap items-center justify-between gap-3 text-[11px] text-stone-400">
          <span>Notes &amp; pins save automatically in this browser.</span>
          {pinnedEntries.length > 0 && (
            confirmClear ? (
              <div className="flex items-center gap-2">
                <span className="text-rose-300">Clear all pins &amp; notes?</span>
                <button
                  type="button"
                  onClick={() => {
                    clearPins();
                    setConfirmClear(false);
                  }}
                  className="px-2.5 py-1 rounded-xs border border-rose-700/70 bg-rose-950/60 text-rose-200 hover:bg-rose-900/60 cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2 py-1 rounded-xs border border-stone-700 text-stone-300 hover:text-stone-100 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="text-stone-400 hover:text-rose-300 transition-colors cursor-pointer"
              >
                Clear desk
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};
