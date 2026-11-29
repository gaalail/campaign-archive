const MEMORY_VIEW_STATE = new Map<string, unknown>();
const SESSION_STORAGE_PREFIX = 'codex_view_state_v1:';

export function readViewState<T>(key: string, fallback: T): T {
  if (MEMORY_VIEW_STATE.has(key)) {
    return MEMORY_VIEW_STATE.get(key) as T;
  }
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.sessionStorage.getItem(`${SESSION_STORAGE_PREFIX}${key}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    MEMORY_VIEW_STATE.set(key, parsed);
    return parsed;
  } catch {
    return fallback;
  }
}

export function writeViewState<T>(key: string, value: T): void {
  MEMORY_VIEW_STATE.set(key, value);
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(`${SESSION_STORAGE_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // Ignore sessionStorage quota or private mode failures
  }
}

export function scrollActiveListItemIntoView(
  container: HTMLElement | null,
  entryId: string | null | undefined
): void {
  if (!entryId || typeof document === 'undefined') return;
  try {
    const escaped =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(entryId)
        : entryId.replace(/["\\]/g, '\\$&');
    const selector = `[data-entry-id="${escaped}"]`;
    const el = container ? container.querySelector(selector) : document.querySelector(selector);
    if (el && typeof (el as HTMLElement).scrollIntoView === 'function') {
      (el as HTMLElement).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  } catch {
    // Ignore selector issues
  }
}
