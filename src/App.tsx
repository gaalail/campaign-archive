import { useMemo, useState, useEffect, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { EntryDetail } from './components/EntryDetail';
import { HomeHub } from './components/HomeHub';
import { CharacterBuilder } from './components/CharacterBuilder';
import { CampaignHub } from './components/CampaignHub';
import { ItemCatalogue } from './components/ItemCatalogue';
import { KnowledgeGraph } from './components/KnowledgeGraph';
import { getEntryById, getSiblingFolios, recordRecentEntryId } from './utils/archiveUtils';
import { togglePinEntry } from './utils/pinboardUtils';
import { SpellCatalogue } from './components/SpellCatalogue';
import { BestiaryCatalogue } from './components/BestiaryCatalogue';
import { PantheonCatalogue } from './components/PantheonCatalogue';
import { ChangelogModal } from './components/ChangelogModal';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { SessionPrepModal } from './components/SessionPrepModal';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { DiceProvider } from './components/DiceRoller';
import { Search, Menu, PanelLeftOpen } from 'lucide-react';
import { QuillScroll } from './components/GothicIcons';

const SIDEBAR_COLLAPSED_KEY = 'codex_sidebar_collapsed';

export type AppView = 'reader' | 'builder' | 'graph' | 'items' | 'campaigns' | 'pantheons' | 'spells' | 'monsters' | 'companions';

interface ParsedRoute {
  view: AppView;
  entryId: string;
  anchor: string | null;
  params: Record<string, string>;
}

function safeDecode(str: string): string {
  try {
    return decodeURIComponent(str);
  } catch {
    return str;
  }
}

function parseHashRoute(hashStr: string): ParsedRoute {
  const clean = hashStr.replace(/^#/, '').trim();
  if (!clean || clean === 'index' || clean === 'home') {
    return { view: 'reader', entryId: 'index', anchor: null, params: {} };
  }

  // Extract query parameters (?class=Paladin&focus=xyz&build=...==)
  const qIdx = clean.indexOf('?');
  const routePart = qIdx >= 0 ? clean.slice(0, qIdx) : clean;
  const queryPart = qIdx >= 0 ? clean.slice(qIdx + 1) : '';
  const params: Record<string, string> = {};
  if (queryPart) {
    // Strip trailing anchor if someone placed ?params#anchor
    const cleanQuery = queryPart.split('#')[0];
    cleanQuery.split('&').forEach(pair => {
      if (!pair) return;
      const eqIdx = pair.indexOf('=');
      if (eqIdx === -1) {
        params[safeDecode(pair)] = '';
      } else {
        const k = pair.slice(0, eqIdx);
        const v = pair.slice(eqIdx + 1);
        if (k) params[safeDecode(k)] = safeDecode(v);
      }
    });
  }

  // Extract anchor (#oath-smites)
  const hashIdx = routePart.indexOf('#');
  const rawBaseRoute = hashIdx >= 0 ? routePart.slice(0, hashIdx) : routePart;
  const rawAnchor = hashIdx >= 0 ? routePart.slice(hashIdx + 1) : '';

  const baseRoute = safeDecode(rawBaseRoute).trim().replace(/^\/+|\/+$/g, '');
  const anchor = rawAnchor
    ? safeDecode(rawAnchor).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    : null;

  if (!baseRoute || baseRoute === 'index' || baseRoute === 'home') {
    return { view: 'reader', entryId: 'index', anchor, params };
  }
  if (baseRoute === 'spells' || baseRoute === 'spells/index') {
    return { view: 'spells', entryId: 'spells/index', anchor: null, params };
  }
  if (baseRoute === 'monsters' || baseRoute === 'monsters/index' || baseRoute === 'bestiary') {
    const initialView: AppView = params.tab === 'companions' ? 'companions' : 'monsters';
    return { view: initialView, entryId: 'monsters/index', anchor: null, params };
  }
  if (baseRoute === 'companions' || baseRoute === 'familiars' || baseRoute === 'familiars-and-companions') {
    return { view: 'companions', entryId: 'monsters/index', anchor: null, params };
  }
  if (baseRoute === 'items' || baseRoute === 'items/index') {
    return { view: 'items', entryId: 'items/index', anchor: null, params };
  }
  if (baseRoute === 'campaigns' || baseRoute === 'campaigns/index') {
    return { view: 'campaigns', entryId: 'campaigns/index', anchor: null, params };
  }
  if (baseRoute === 'pantheons' || baseRoute === 'pantheons/index' || baseRoute === 'deities') {
    return { view: 'pantheons', entryId: 'pantheons', anchor: null, params };
  }
  if (baseRoute === 'guide/character-builder' || (baseRoute === 'character-builder' && params.mode === 'guide')) {
    return { view: 'reader', entryId: 'character-builder', anchor, params };
  }
  if (baseRoute === 'rules') {
    return { view: 'reader', entryId: 'rules/index', anchor, params };
  }
  if (baseRoute === 'builder' || baseRoute === 'character-builder') {
    return { view: 'builder', entryId: 'character-builder', anchor: null, params };
  }
  if (baseRoute === 'graph' || baseRoute === 'knowledge-graph') {
    return { view: 'graph', entryId: 'graph', anchor: null, params };
  }

  return { view: 'reader', entryId: baseRoute, anchor, params };
}

export default function App() {
  const initialRoute = useMemo(() => parseHashRoute(window.location.hash), []);
  const [view, setView] = useState<AppView>(initialRoute.view);
  const [entryId, setEntryId] = useState<string | null>(initialRoute.entryId);
  const [routeParams, setRouteParams] = useState<Record<string, string>>(initialRoute.params);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [sessionPrepOpen, setSessionPrepOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const entry = useMemo(() => entryId ? getEntryById(entryId) : undefined, [entryId]);

  useEffect(() => {
    if (view === 'reader' && entry?.id && entry.id !== 'index') {
      recordRecentEntryId(entry.id);
    }
  }, [view, entry]);

  useEffect(() => {
    const base = 'Campaign Archive';
    if (view === 'reader') {
      document.title =
        entry && entry.id !== 'index'
          ? `${entry.title} — ${base}`
          : `${base} — 5e D&D Codex & Character Hub`;
    } else if (view === 'spells') {
      document.title = `The Grimoire — ${base}`;
    } else if (view === 'monsters') {
      document.title = `Bestiary — ${base}`;
    } else if (view === 'companions') {
      document.title = `Companions — ${base}`;
    } else if (view === 'items') {
      document.title = `Armory & Relics — ${base}`;
    } else if (view === 'pantheons') {
      document.title = `Pantheons & Deities — ${base}`;
    } else if (view === 'campaigns') {
      document.title = `Campaigns — ${base}`;
    } else if (view === 'builder') {
      document.title = `Character Builder — ${base}`;
    } else if (view === 'graph') {
      document.title = `Knowledge Graph — ${base}`;
    }
  }, [view, entry]);

  // Synchronize with Browser History (Back / Forward buttons & URL Hash)
  useEffect(() => {
    const handleHashChange = () => {
      const parsed = parseHashRoute(window.location.hash);
      setView(parsed.view);
      setEntryId(parsed.entryId);
      setRouteParams(parsed.params);

      // Smooth scroll to anchor if present
      if (parsed.anchor) {
        setTimeout(() => {
          const el = document.getElementById(parsed.anchor!);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth' });
          }
        }, 120);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigate = useCallback((target: string) => {
    const cleanTarget = target.replace(/^#/, '');
    const parsed = parseHashRoute(cleanTarget);

    // Update browser URL hash
    const nextHash = '#' + cleanTarget;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }

    setView(parsed.view);
    setEntryId(parsed.entryId);
    setRouteParams(parsed.params);
    setSidebarOpen(false);

    // Scroll to top or to anchor
    if (parsed.anchor) {
      setTimeout(() => {
        const el = document.getElementById(parsed.anchor!);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 120);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  // Global keyboard shortcuts (paused automatically while typing inside fields)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(prev => !prev);
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const targetEl = e.target as HTMLElement | null;
      const tag = targetEl?.tagName?.toLowerCase();
      const isTyping =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        Boolean(targetEl?.isContentEditable);
      if (isTyping) return;

      const anyModalOpen = commandPaletteOpen || changelogOpen || sessionPrepOpen || shortcutsOpen;

      if (e.key === '/' && !anyModalOpen) {
        e.preventDefault();
        setCommandPaletteOpen(true);
      } else if (e.key === '?' && !commandPaletteOpen && !changelogOpen && !sessionPrepOpen) {
        e.preventDefault();
        setShortcutsOpen(prev => !prev);
      } else if (e.key === '\\' && !anyModalOpen) {
        e.preventDefault();
        toggleSidebarCollapsed();
      } else if (e.key === 'S' && e.shiftKey && !commandPaletteOpen && !changelogOpen && !shortcutsOpen) {
        e.preventDefault();
        setSessionPrepOpen(prev => !prev);
      } else if (e.key.toLowerCase() === 'p' && !e.shiftKey && !anyModalOpen && view === 'reader' && entry && entry.id !== 'index') {
        e.preventDefault();
        togglePinEntry(entry.id);
      } else if ((e.key === '[' || e.key === ']') && !anyModalOpen && view === 'reader' && entry && entry.id !== 'index') {
        const siblings = getSiblingFolios(entry);
        const targetSibling = e.key === '[' ? siblings?.prev : siblings?.next;
        if (targetSibling) {
          e.preventDefault();
          navigate(targetSibling.id);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    commandPaletteOpen,
    changelogOpen,
    sessionPrepOpen,
    shortcutsOpen,
    toggleSidebarCollapsed,
    view,
    entry,
    navigate,
  ]);



  const handleSetView = useCallback((nextView: AppView) => {
    if (nextView === 'reader') {
      setView('reader');
      return;
    }
    navigate(nextView);
  }, [navigate]);

  const mobileBarTitle =
    view === 'reader'
      ? (entry?.title || 'Campaign Archive')
      : view === 'builder'
        ? 'Character Builder'
        : view === 'graph'
          ? 'Knowledge Graph'
          : view === 'spells'
            ? 'Grimoire'
            : view === 'monsters'
              ? 'Bestiary'
              : view === 'items'
                ? 'Armory & Relics'
                : view === 'pantheons'
                  ? 'Pantheons & Deities'
                  : view === 'companions'
                    ? 'Companions'
                    : view.charAt(0).toUpperCase() + view.slice(1);

  return (
    <DiceProvider>
      <div className="min-h-screen text-stone-100 print:bg-white print:text-black">
        {/* Docked Sticky Mobile Top Bar */}
        <header className="sticky top-0 z-40 md:hidden print:hidden bg-[#0e0c0a]/95 backdrop-blur-md border-b border-stone-800/85 px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              className="rounded-xs border border-stone-800/90 bg-[#14110e] hover:border-amber-500/50 px-2.5 py-1.5 text-xs font-sans font-medium text-stone-200 hover:text-amber-100 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="w-3.5 h-3.5 text-amber-300" />
              <span>Index</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('index')}
              className="font-fantasy text-[13px] font-medium tracking-wide text-stone-100 hover:text-amber-200 truncate transition-colors cursor-pointer text-left"
              title="Return to Home Hub"
            >
              {mobileBarTitle}
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              className="rounded-xs border border-stone-800/90 bg-[#14110e] hover:border-amber-500/50 px-2.5 py-1.5 text-xs font-sans font-medium text-stone-200 hover:text-amber-100 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Quick search"
            >
              <Search className="w-3.5 h-3.5 text-amber-300" />
              <span>Search</span>
            </button>
            <button
              type="button"
              className="rounded-xs border border-stone-800/90 bg-[#14110e] hover:border-amber-500/50 p-1.5 text-xs font-sans font-medium text-stone-300 hover:text-amber-100 flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap shrink-0"
              onClick={() => setChangelogOpen(true)}
              aria-label="What's New"
              title="What's New"
            >
              <QuillScroll className="w-3.5 h-3.5 text-amber-300" />
            </button>
          </div>
        </header>

        {/* Quiet Floating Desktop Opener when Index Rail is Collapsed */}
        {sidebarCollapsed && (
          <div className="hidden md:flex items-center gap-1.5 fixed top-4 left-4 z-30 print:hidden">
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              aria-label="Open index rail"
              title="Open index rail"
              className="rounded-xs border border-stone-800/90 bg-[#0e0c0a]/95 hover:border-amber-500/45 px-2.5 py-1.5 text-xs font-sans font-medium text-stone-200 hover:text-amber-100 inline-flex items-center gap-1.5 backdrop-blur-md shadow-lg transition-colors cursor-pointer"
            >
              <PanelLeftOpen className="w-3.5 h-3.5 text-amber-300" />
              <span>Index</span>
            </button>
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Search codex"
              title="Search codex (Ctrl+K)"
              className="rounded-xs border border-stone-800/90 bg-[#0e0c0a]/95 hover:border-amber-500/45 p-1.5 text-stone-300 hover:text-amber-100 inline-flex items-center justify-center backdrop-blur-md shadow-lg transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-amber-300" />
            </button>
          </div>
        )}

        <Sidebar
          currentEntryId={entryId}
          currentView={view}
          onNavigateToEntry={navigate}
          onSetView={handleSetView}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onOpenChangelog={() => setChangelogOpen(true)}
          onOpenSearch={() => setCommandPaletteOpen(true)}
          onOpenSessionPrep={() => setSessionPrepOpen(true)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          isDesktopCollapsed={sidebarCollapsed}
          onToggleDesktopCollapse={toggleSidebarCollapsed}
        />

        <main
          className={`min-h-screen px-4 py-6 md:px-10 transition-[margin,padding] duration-200 ease-out print:ml-0 print:p-0 print:min-h-0 ${
            sidebarCollapsed ? 'md:ml-0 md:pt-16 md:pb-9' : 'md:ml-72 md:py-9'
          }`}
        >
          {view === 'reader' && entry && entry.id === 'index' && (
            <HomeHub
              entry={entry}
              onNavigate={navigate}
              onOpenSearch={() => setCommandPaletteOpen(true)}
            />
          )}
          {view === 'reader' && entry && entry.id !== 'index' && (
            <EntryDetail
              key={entry.id}
              entry={entry}
              onNavigate={navigate}
              onBack={() => window.history.back()}
              sidebarCollapsed={sidebarCollapsed}
            />
          )}
          {view === 'reader' && !entry && (
            <div className="folio-sheet p-8 text-center text-stone-400 border border-stone-800 rounded-sm max-w-lg mx-auto space-y-3 font-sans folio-enter">
              <h2 className="font-fantasy text-xl font-medium text-amber-200">Chronicle Page Not Found</h2>
              <p className="text-xs text-stone-400">
                The requested entry <code className="text-amber-400 font-mono">{entryId}</code> could not be found in the current codex.
              </p>
              <button
                type="button"
                onClick={() => navigate('index')}
                className="px-4 py-2 rounded-xs border border-amber-500/60 bg-amber-500 text-stone-950 font-sans font-medium text-xs hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Return to Home Hub
              </button>
            </div>
          )}
          {view === 'spells' && (
            <SpellCatalogue
              onSelectSpell={navigate}
              onAddToBuilder={(spellId) => navigate(`builder?spell=${encodeURIComponent(spellId)}`)}
              initialClass={routeParams.class || 'All Spells'}
              initialLevel={
                routeParams.level !== undefined && routeParams.level !== '' && Number.isFinite(Number(routeParams.level))
                  ? Number(routeParams.level)
                  : 'all'
              }
            />
          )}
          {(view === 'monsters' || view === 'companions') && (
            <BestiaryCatalogue
              onSelectMonster={navigate}
              initialTab={view === 'companions' ? 'companions' : 'monsters'}
              initialCampaign={routeParams.campaign || 'all'}
              initialWorkbenchOpen={routeParams.workbench === '1'}
              sidebarCollapsed={sidebarCollapsed}
            />
          )}
          {view === 'builder' && (
            <CharacterBuilder
              onNavigateToEntry={navigate}
              initialParams={routeParams}
            />
          )}
          {view === 'items' && (
            <ItemCatalogue
              onSelectItem={navigate}
              onEquipInBuilder={(itemId) => navigate(`builder?item=${encodeURIComponent(itemId)}`)}
            />
          )}
          {view === 'campaigns' && (
            <CampaignHub
              onNavigate={navigate}
              onOpenCharacterBuilder={(campaignId) =>
                navigate(campaignId ? `builder?campaign=${encodeURIComponent(campaignId)}` : 'builder')
              }
              onOpenGraph={() => navigate('graph')}
            />
          )}
          {view === 'pantheons' && (
            <PantheonCatalogue
              onSelectEntry={navigate}
              initialCampaign={routeParams.campaign || 'all'}
            />
          )}
          {view === 'graph' && (
            <KnowledgeGraph
              onSelectEntry={navigate}
              initialFocusId={routeParams.focus || null}
            />
          )}
        </main>

        <ChangelogModal
          isOpen={changelogOpen}
          onClose={() => setChangelogOpen(false)}
          onNavigate={navigate}
        />

        <CommandPaletteModal
          isOpen={commandPaletteOpen}
          onClose={() => setCommandPaletteOpen(false)}
          onNavigate={navigate}
        />

        <SessionPrepModal
          isOpen={sessionPrepOpen}
          onClose={() => setSessionPrepOpen(false)}
          onNavigate={navigate}
        />

        <KeyboardShortcutsModal
          isOpen={shortcutsOpen}
          onClose={() => setShortcutsOpen(false)}
        />
      </div>
    </DiceProvider>
  );
}
