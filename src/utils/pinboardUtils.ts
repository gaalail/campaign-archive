import { useEffect, useMemo, useState } from 'react';
import { ArchiveEntry } from '../types/archive';
import { getEntryById } from './archiveUtils';

const PINNED_ENTRIES_KEY = 'codex_pinned_entries';
const PINBOARD_EVENT = 'codex-pinboard-changed';
const MAX_PINNED_ENTRIES = 36;

export function getPinnedEntryIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PINNED_ENTRIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      if (typeof item === 'string') {
        const trimmed = item.trim();
        if (trimmed && !seen.has(trimmed)) {
          seen.add(trimmed);
          out.push(trimmed);
        }
      }
      if (out.length >= MAX_PINNED_ENTRIES) break;
    }
    return out;
  } catch {
    return [];
  }
}

function savePinnedEntryIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PINNED_ENTRIES_KEY, JSON.stringify(ids.slice(0, MAX_PINNED_ENTRIES)));
    window.dispatchEvent(new CustomEvent(PINBOARD_EVENT));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function isEntryPinned(id: string): boolean {
  if (!id) return false;
  return getPinnedEntryIds().includes(id);
}

export function togglePinEntry(id: string): boolean {
  const trimmed = id.trim();
  if (!trimmed || trimmed === 'index' || trimmed === 'home') return false;
  const current = getPinnedEntryIds();
  if (current.includes(trimmed)) {
    savePinnedEntryIds(current.filter(item => item !== trimmed));
    return false;
  }
  savePinnedEntryIds([trimmed, ...current]);
  return true;
}

export function unpinEntry(id: string): void {
  const current = getPinnedEntryIds();
  savePinnedEntryIds(current.filter(item => item !== id));
}

export function movePinnedEntry(id: string, direction: 'up' | 'down'): void {
  const current = [...getPinnedEntryIds()];
  const idx = current.indexOf(id);
  if (idx === -1) return;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= current.length) return;
  const [item] = current.splice(idx, 1);
  current.splice(targetIdx, 0, item);
  savePinnedEntryIds(current);
}

export function clearPinnedEntries(): void {
  savePinnedEntryIds([]);
}

export function usePinnedEntries() {
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => getPinnedEntryIds());

  useEffect(() => {
    const sync = () => setPinnedIds(getPinnedEntryIds());
    window.addEventListener(PINBOARD_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(PINBOARD_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const pinnedEntries = useMemo<ArchiveEntry[]>(() => {
    return pinnedIds
      .map(id => getEntryById(id))
      .filter((e): e is ArchiveEntry => Boolean(e));
  }, [pinnedIds]);

  return {
    pinnedIds,
    pinnedEntries,
    isPinned: (id: string) => pinnedIds.includes(id),
    togglePin: (id: string) => togglePinEntry(id),
    unpin: (id: string) => unpinEntry(id),
    movePin: (id: string, dir: 'up' | 'down') => movePinnedEntry(id, dir),
    clearPins: () => clearPinnedEntries()
  };
}
