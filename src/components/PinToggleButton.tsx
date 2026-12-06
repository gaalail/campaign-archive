import React from 'react';
import { Bookmark } from 'lucide-react';
import { usePinnedEntries } from '../utils/pinboardUtils';

interface PinToggleButtonProps {
  entryId: string;
  entryTitle?: string;
  compact?: boolean;
  className?: string;
}

export const PinToggleButton: React.FC<PinToggleButtonProps> = ({
  entryId,
  entryTitle,
  compact = false,
  className = ''
}) => {
  const { isPinned, togglePin } = usePinnedEntries();
  const pinned = isPinned(entryId);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        togglePin(entryId);
      }}
      aria-pressed={pinned}
      aria-label={pinned ? `Unpin ${entryTitle || 'entry'} from Session Prep` : `Pin ${entryTitle || 'entry'} to Session Prep`}
      title={pinned ? 'Pinned to Session Prep (click to unpin)' : 'Pin to Session Prep tray'}
      className={`inline-flex items-center gap-1.5 rounded-xs border text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
        compact ? 'px-2.5 py-1' : 'px-3 py-1.5'
      } ${
        pinned
          ? 'bg-amber-500/18 border-amber-500/55 text-amber-200 hover:bg-amber-500/25'
          : 'bg-[#14110e] border-stone-800 text-stone-300 hover:border-amber-500/50 hover:text-amber-200'
      } ${className}`}
    >
      <Bookmark className={`w-3.5 h-3.5 ${pinned ? 'text-amber-400 fill-amber-400' : 'text-stone-400'}`} />
      {!compact && <span>{pinned ? 'Pinned' : 'Pin'}</span>}
    </button>
  );
};
