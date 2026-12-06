import { useEffect, useMemo, useState } from 'react';
import { ArchiveEntry } from '../types/archive';
import { getEntryById, getSpellLevelLabel } from './archiveUtils';

const PINNED_ENTRIES_KEY = 'codex_pinned_entries';
const PINNED_NOTES_KEY = 'codex_pinned_notes_v1';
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

export function getPinnedNotes(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PINNED_NOTES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && v.length > 0) {
        out[k] = v.slice(0, 600);
      }
    }
    return out;
  } catch {
    return {};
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

function savePinnedNotes(notes: Record<string, string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PINNED_NOTES_KEY, JSON.stringify(notes));
    window.dispatchEvent(new CustomEvent(PINBOARD_EVENT));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function setPinnedEntryNote(id: string, note: string): void {
  const trimmedId = id.trim();
  if (!trimmedId) return;
  const current = getPinnedNotes();
  const nextVal = note.slice(0, 600);
  if (!nextVal.trim()) {
    delete current[trimmedId];
  } else {
    current[trimmedId] = nextVal;
  }
  savePinnedNotes(current);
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
  savePinnedNotes({});
}

export function getPinnedEntryQuickStat(entry: ArchiveEntry): string {
  if (entry.category === 'monsters' || entry.cr || entry.ac) {
    return [
      entry.cr ? `CR ${entry.cr}` : null,
      entry.ac ? `AC ${entry.ac}` : null,
      entry.hp ? `HP ${entry.hp}` : null,
    ].filter(Boolean).join(' · ');
  }
  if (entry.category === 'spells') {
    const lvl = typeof entry.level === 'number' ? entry.level : (Number(entry.frontmatter?.level) || 0);
    const school = entry.school || String(entry.frontmatter?.school || '');
    return [
      lvl === 0 ? 'Cantrip' : getSpellLevelLabel(lvl),
      school || null,
      entry.concentration ? 'Conc.' : null,
      entry.ritual ? 'Ritual' : null,
    ].filter(Boolean).join(' · ');
  }
  if (entry.category === 'items') {
    return [
      entry.rarity || null,
      entry.item_type || entry.subcategory || null,
      entry.attunement ? 'Attunement' : null,
    ].filter(Boolean).join(' · ');
  }
  if (entry.category === 'pantheons' || entry.entity_type === 'deity') {
    return [entry.pantheon || null, entry.alignment || null, entry.divine_rank || null]
      .filter(Boolean)
      .join(' · ');
  }
  if (entry.category === 'subclasses' && entry.parentClass) {
    return `${entry.parentClass} Subclass`;
  }
  if (entry.category === 'class-options') {
    return [
      entry.parentClass || null,
      typeof entry.min_level === 'number' ? `Lv ${entry.min_level}` : null,
      entry.prerequisite ? `Req: ${entry.prerequisite}` : null,
    ].filter(Boolean).join(' · ');
  }
  if (entry.category === 'classes' && entry.hit_die) {
    return `Hit Die ${entry.hit_die}`;
  }
  return entry.category.replace(/-/g, ' ');
}

export function buildSessionPacketMarkdown(
  entries: ArchiveEntry[],
  notes: Record<string, string>,
  sessionTitle = 'Session Prep Packet'
): string {
  const dateStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '';

  const lines: string[] = [
    `# ${sessionTitle}`,
    `_Prepared ${dateStr} · ${entries.length} pinned ${entries.length === 1 ? 'folio' : 'folios'}_`,
    '',
  ];

  for (const entry of entries) {
    const stat = getPinnedEntryQuickStat(entry);
    const note = notes[entry.id]?.trim();
    lines.push(`## ${entry.title}${stat ? ` — *${stat}*` : ''}`);
    lines.push(`- **Wikilink:** \`[[${entry.id}|${entry.title}]]\``);
    if (baseUrl) {
      lines.push(`- **Link:** ${baseUrl}#${encodeURIComponent(entry.id).replace(/%2F/g, '/')}`);
    }
    if (entry.summary) {
      lines.push(`- **Summary:** ${entry.summary.trim()}`);
    }
    if (note) {
      lines.push(`- **GM Note:** ${note.replace(/\n+/g, ' ')}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

export function usePinnedEntries() {
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => getPinnedEntryIds());
  const [pinnedNotes, setPinnedNotes] = useState<Record<string, string>>(() => getPinnedNotes());

  useEffect(() => {
    const sync = () => {
      setPinnedIds(getPinnedEntryIds());
      setPinnedNotes(getPinnedNotes());
    };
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
    pinnedNotes,
    isPinned: (id: string) => pinnedIds.includes(id),
    togglePin: (id: string) => togglePinEntry(id),
    unpin: (id: string) => unpinEntry(id),
    movePin: (id: string, dir: 'up' | 'down') => movePinnedEntry(id, dir),
    setNote: (id: string, note: string) => setPinnedEntryNote(id, note),
    clearPins: () => clearPinnedEntries()
  };
}
