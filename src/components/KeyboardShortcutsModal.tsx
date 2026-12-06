import React, { useEffect } from 'react';
import { X, Keyboard } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS: Array<{
  title: string;
  items: Array<{ keys: string[]; label: string }>;
}> = [
  {
    title: 'Navigation & Search',
    items: [
      { keys: ['⌘/Ctrl', 'K'], label: 'Open Command Palette search' },
      { keys: ['/'], label: 'Quick-open Command Palette' },
      { keys: ['['], label: 'Previous folio in current chapter' },
      { keys: [']'], label: 'Next folio in current chapter' },
      { keys: ['\\'], label: 'Collapse or expand desktop Table of Contents rail' },
    ],
  },
  {
    title: 'Reading & Session Desk',
    items: [
      { keys: ['P'], label: 'Pin or unpin current folio to Session Prep' },
      { keys: ['Shift', 'S'], label: 'Open Session Prep Desk workspace' },
      { keys: ['?'], label: 'Show this keyboard reference' },
      { keys: ['Esc'], label: 'Close active modal or search dialog' },
    ],
  },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 print:hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts"
    >
      <div
        className="w-full max-w-lg rounded-sm border border-stone-800 bg-[#0f0d0b] shadow-2xl overflow-hidden font-sans"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-stone-800/90 bg-[#13100d] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-4 h-4 text-amber-400" />
            <h2 className="font-fantasy text-lg font-medium text-stone-100 tracking-wide">
              Codex Keybindings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className="p-1.5 rounded-xs border border-stone-800 bg-[#0b0908] text-stone-400 hover:text-stone-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 bg-[#0e0c0a]">
          {SHORTCUT_GROUPS.map(group => (
            <div key={group.title} className="space-y-2">
              <h3 className="text-[10px] font-mono uppercase tracking-[0.16em] text-amber-300/80">
                {group.title}
              </h3>
              <dl className="divide-y divide-stone-800/70 border border-stone-800/85 bg-[#110f0d]">
                {group.items.map(item => (
                  <div
                    key={item.label}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-4 text-xs"
                  >
                    <dt className="text-stone-300">{item.label}</dt>
                    <dd className="flex items-center gap-1 shrink-0">
                      {item.keys.map((k, idx) => (
                        <React.Fragment key={k}>
                          {idx > 0 && <span className="text-stone-600 text-[10px]">+</span>}
                          <kbd className="px-1.5 py-0.5 rounded-xs border border-stone-700 bg-[#090807] font-mono text-[10px] text-amber-200">
                            {k}
                          </kbd>
                        </React.Fragment>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>

        <div className="px-5 py-2.5 border-t border-stone-800/90 bg-[#120f0c] text-[11px] text-stone-500">
          Shortcuts pause automatically while typing in inputs, filters, or notes.
        </div>
      </div>
    </div>
  );
};
