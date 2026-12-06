import React, { useReducer, useState, useMemo, useEffect, useRef } from 'react';
import { archiveDb, getSubclassesForClass, getEntryById, getAllDeities, getDeitiesForCampaign, getCampaignDisplayName, CLASS_OPTION_POOL_META, getSubclassTerminology, isSubclassAlignedWithDeity, resolveDeityOathEntry, matchesSpellClassFilter } from '../utils/archiveUtils';
import { readViewState, writeViewState } from '../utils/viewStateUtils';
import { ArchiveEntry } from '../types/archive';
import { characterReducer } from './character-builder/characterReducer';
import { INITIAL_CHARACTER_STATE, CharacterState, AbilityKey, ABILITY_LABELS, SavedCharacterRecord, POINT_BUY_COSTS } from './character-builder/types';
import { calculateDerivedStats } from './character-builder/builderUtils';
import { getFeatMetadata } from './character-builder/rulesEngine';
import { CharacterHud } from './character-builder/CharacterHud';
import { RuleInspectorDrawer } from './character-builder/RuleInspectorDrawer';
import { AbilityScorePicker } from './character-builder/AbilityScorePicker';
import { InteractiveCharacterSheet } from './character-builder/InteractiveCharacterSheet';
import {
  ArrowRight,
  Check,
  BookOpen,
  RotateCcw,
  Search,
  Swords,
  Users,
  BookmarkPlus,
  Copy,
  Trash2,
  Plus,
  Upload,
  Download,
  Wand2,
  AlertCircle
} from 'lucide-react';
import { QuillScroll, ArcaneSigil, PantheonCrest, ForbiddenSigil } from './GothicIcons';
import { DeitySymbolCrest } from './DeitySymbolCrest';
import {
  DeityBackdropLayer,
  EngravedMotifSvg,
  resolveDeityAtmosphere
} from './DeityBackdrop';
import {
  resolveClassAtmosphere,
  resolveRaceAtmosphere,
  resolveSubclassAtmosphere,
  resolveBackgroundAtmosphere,
  resolveHeroFrontispiece
} from './character-builder/builderAtmosphere';
import confetti from 'canvas-confetti';

const SafePlateImage: React.FC<{
  src: string;
  alt: string;
  className: string;
  lazy?: boolean;
}> = ({ src, alt, className, lazy = false }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  if (failed) return null;
  return (
    <img
      src={src}
      alt={alt}
      loading={lazy ? 'lazy' : undefined}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

const LOCAL_STORAGE_KEY = 'gothic_codex_character_builder_state_v2';
const ROSTER_STORAGE_KEY = 'gothic_codex_character_roster_v1';

interface CharacterBuilderProps {
  onNavigateToEntry: (id: string) => void;
  initialParams?: Record<string, string>;
}

export const CharacterBuilder: React.FC<CharacterBuilderProps> = ({ onNavigateToEntry, initialParams }) => {
  const [state, dispatch] = useReducer(characterReducer, INITIAL_CHARACTER_STATE);
  const hasHydratedRef = useRef(false);

  // Saved characters roster
  const [roster, setRoster] = useState<SavedCharacterRecord[]>(() => {
    try {
      const raw = localStorage.getItem(ROSTER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });
  const [showRoster, setShowRoster] = useState(false);
  const [rosterMessage, setRosterMessage] = useState<string | null>(null);
  const rosterImportRef = useRef<HTMLInputElement | null>(null);

  // Inspector Drawer state
  const [inspectedEntry, setInspectedEntry] = useState<ArchiveEntry | null>(null);
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);

  // Search & filter states per step
  const [raceSearch, setRaceSearch] = useState('');
  const [classSearch, setClassSearch] = useState('');
  const [subclassSearch, setSubclassSearch] = useState('');
  const [styleSearch, setStyleSearch] = useState('');
  const [backgroundSearch, setBackgroundSearch] = useState('');
  const [classOptSearch, setClassOptSearch] = useState('');
  const [classOptPoolFilter, setClassOptPoolFilter] = useState<string>('all');
  const [deitySearch, setDeitySearch] = useState('');
  const [spellSearch, setSpellSearch] = useState('');
  const [spellLevelFilter, setSpellLevelFilter] = useState<'all' | number>('all');
  const [spellClassOnly, setSpellClassOnly] = useState(true);

  useEffect(() => {
    setClassOptPoolFilter('all');
  }, [state.classId]);

  // Persist roster
  useEffect(() => {
    try {
      localStorage.setItem(ROSTER_STORAGE_KEY, JSON.stringify(roster));
    } catch {
      // Ignore quota errors
    }
  }, [roster]);

  // 1. Restore from URL Hash, LocalStorage, and initialParams on mount / param change
  useEffect(() => {
    try {
      const buildParam = initialParams?.build;
      const hash = window.location.hash;
      const buildMatch = !buildParam ? hash.match(/build=([A-Za-z0-9+/=_-]+)/) : null;
      const encodedBuild = buildParam || (buildMatch ? buildMatch[1] : null);

      if (encodedBuild) {
        const lastAppliedBuild = readViewState<string>('builder_applied_build_hash', '');
        if (encodedBuild !== lastAppliedBuild) {
          const decoded = decodeURIComponent(atob(encodedBuild));
          const parsed = JSON.parse(decoded);
          dispatch({
            type: 'LOAD_STATE',
            payload: {
              ...INITIAL_CHARACTER_STATE,
              name: parsed.name || INITIAL_CHARACTER_STATE.name,
              genderOrTitle: parsed.title || INITIAL_CHARACTER_STATE.genderOrTitle,
              alignment: parsed.alignment || INITIAL_CHARACTER_STATE.alignment,
              level: Number(parsed.level) || 1,
              raceId: parsed.race || null,
              classId: parsed.class || null,
              subclassId: parsed.subclass || null,
              backgroundId: parsed.background || null,
              featId: parsed.feat || null,
              selectedFeatIds: Array.isArray(parsed.feats) ? parsed.feats : parsed.feat ? [parsed.feat] : [],
              selectedFightingStyleId: parsed.fightingStyle || null,
              selectedClassOptionIds: Array.isArray(parsed.classOptions) ? parsed.classOptions : [],
              selectedSpellIds: Array.isArray(parsed.spells) ? parsed.spells : [],
              spellcastingAbilityOverride: parsed.spellAbility || null,
              campaignId: parsed.campaign || null,
              deityId: parsed.deity || null,
              subrace: parsed.subrace || null,
              asiSystem: parsed.asiSystem === 'flexible' ? 'flexible' : 'racial',
              racialChoiceAbilities: Array.isArray(parsed.racialChoiceAbilities) ? parsed.racialChoiceAbilities : [],
              racialSkillChoices: Array.isArray(parsed.racialSkillChoices) ? parsed.racialSkillChoices : [],
              featAbilityChoices: parsed.featAbilityChoices && typeof parsed.featAbilityChoices === 'object' ? parsed.featAbilityChoices : {},
              classSkillChoices: Array.isArray(parsed.classSkillChoices) ? parsed.classSkillChoices : [],
              backgroundSkillChoices: Array.isArray(parsed.backgroundSkillChoices) ? parsed.backgroundSkillChoices : [],
              applyBackgroundGear: typeof parsed.applyBackgroundGear === 'boolean' ? parsed.applyBackgroundGear : true,
              includeSubclassSpells: typeof parsed.includeSubclassSpells === 'boolean' ? parsed.includeSubclassSpells : true,
              baseAbilities: parsed.abilities || INITIAL_CHARACTER_STATE.baseAbilities,
              racialBonuses: parsed.racialBonuses || INITIAL_CHARACTER_STATE.racialBonuses,
              selectedSkills: Array.isArray(parsed.skills) ? parsed.skills : [],
              expertSkills: Array.isArray(parsed.expertSkills) ? parsed.expertSkills : [],
              customArmor: parsed.armor || INITIAL_CHARACTER_STATE.customArmor,
              shieldEquipped: parsed.shield ?? INITIAL_CHARACTER_STATE.shieldEquipped,
              hpModifierBonus: Number(parsed.hpBonus) || 0,
              abilityMode:
                parsed.abilityMode === 'standard' || parsed.abilityMode === 'manual'
                  ? parsed.abilityMode
                  : INITIAL_CHARACTER_STATE.abilityMode,
              equipment: Array.isArray(parsed.equipment) ? parsed.equipment : INITIAL_CHARACTER_STATE.equipment,
              equippedMagicItemIds: Array.isArray(parsed.equippedMagicItems) ? parsed.equippedMagicItems : [],
              attunedItemIds: Array.isArray(parsed.attunedItems) ? parsed.attunedItems.slice(0, 3) : [],
              usedSpellSlots: parsed.usedSpellSlots && typeof parsed.usedSpellSlots === 'object' ? parsed.usedSpellSlots : {},
              usedResources: parsed.usedResources && typeof parsed.usedResources === 'object' ? parsed.usedResources : {},
              currentHp: typeof parsed.currentHp === 'number' ? parsed.currentHp : null,
              tempHp: Number(parsed.tempHp) || 0,
              hitDiceSpent: Number(parsed.hitDiceSpent) || 0,
              customAttacks: Array.isArray(parsed.customAttacks) ? parsed.customAttacks : [],
              notes: parsed.notes || '',
              step: 6
            }
          });
          writeViewState('builder_applied_build_hash', encodedBuild);
          hasHydratedRef.current = true;
          return;
        }
      }

      // Restore draft from local storage first
      if (!hasHydratedRef.current) {
        const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (saved) {
          const parsedState = JSON.parse(saved);
          if (parsedState && typeof parsedState === 'object') {
            dispatch({ type: 'LOAD_STATE', payload: parsedState });
          }
        }
      }

      // Apply initialParams overrides if navigated via entry connectors (e.g. builder?class=...)
      const hasConnectorParams = Boolean(
        initialParams &&
          Object.keys(initialParams).some(k => k !== 'build' && Boolean(initialParams[k]))
      );
      if (hasConnectorParams && initialParams) {
        if (initialParams.campaign) {
          dispatch({ type: 'SELECT_CAMPAIGN', payload: initialParams.campaign });
        }
        if (initialParams.deity) {
          const d = getEntryById(initialParams.deity);
          if (d) {
            if (d.campaign_id && !initialParams.campaign) {
              dispatch({ type: 'SELECT_CAMPAIGN', payload: d.campaign_id });
            }
            dispatch({ type: 'SELECT_DEITY', payload: d.id });
            if (!initialParams.class && !initialParams.subclass && !initialParams.race && !initialParams.fightingStyle && !initialParams.classOption && !initialParams.item && !initialParams.spell) {
              dispatch({ type: 'SET_STEP', payload: 2 });
            }
          }
        }

        if (initialParams.subclass) {
          const sub = getEntryById(initialParams.subclass);
          if (sub) {
            const parent = sub.parentClass || sub.subcategory;
            const parentClassEntry = parent ? getEntryById(`character-options/classes/${parent}`) : null;
            if (parentClassEntry) {
              dispatch({ type: 'SELECT_CLASS', payload: parentClassEntry.id });
            }
            dispatch({ type: 'SELECT_SUBCLASS', payload: sub.id });
            dispatch({ type: 'SET_STEP', payload: 3 });
          }
        } else if (initialParams.class) {
          const cls = getEntryById(initialParams.class);
          if (cls) {
            dispatch({ type: 'SELECT_CLASS', payload: cls.id });
            dispatch({ type: 'SET_STEP', payload: 3 });
          }
        } else if (initialParams.race) {
          const r = getEntryById(initialParams.race);
          if (r) {
            dispatch({ type: 'SELECT_RACE', payload: r.id });
            dispatch({ type: 'SET_STEP', payload: 1 });
          }
        } else if (initialParams.background) {
          const bg = getEntryById(initialParams.background);
          if (bg) {
            dispatch({ type: 'SELECT_BACKGROUND', payload: bg.id });
            dispatch({ type: 'SET_STEP', payload: 4 });
          }
        } else if (initialParams.feat) {
          const f = getEntryById(initialParams.feat);
          if (f) {
            dispatch({ type: 'ENSURE_FEAT', payload: f.id });
            dispatch({ type: 'SET_STEP', payload: 5 });
          }
        } else if (initialParams.fightingStyle) {
          const fs = getEntryById(initialParams.fightingStyle);
          if (fs) {
            dispatch({ type: 'SELECT_FIGHTING_STYLE', payload: fs.id });
            dispatch({ type: 'SET_STEP', payload: 3 });
          }
        } else if (initialParams.classOption) {
          const opt = getEntryById(initialParams.classOption);
          if (opt) {
            if (opt.parentClass) {
              const parentCls = getEntryById(`character-options/classes/${opt.parentClass}`);
              if (parentCls) {
                dispatch({ type: 'SELECT_CLASS', payload: parentCls.id });
              }
            }
            const fmParent = typeof opt.frontmatter?.parent_class === 'string' ? opt.frontmatter.parent_class.trim() : '';
            if (fmParent && opt.parentClass && fmParent.toLowerCase() !== opt.parentClass.toLowerCase()) {
              const orderSub = getEntryById(`character-options/subclasses/${opt.parentClass}/${fmParent}`);
              if (orderSub) {
                dispatch({ type: 'SELECT_SUBCLASS', payload: orderSub.id });
              }
            }
            dispatch({ type: 'ENSURE_CLASS_OPTION', payload: opt.id });
            dispatch({ type: 'SET_STEP', payload: 3 });
          }
        } else if (initialParams.spell) {
          const sp = getEntryById(initialParams.spell);
          if (sp) {
            dispatch({ type: 'ENSURE_SPELL', payload: sp.id });
            dispatch({ type: 'SET_STEP', payload: 4 });
            setSpellLevelFilter('all');
            setSpellSearch('');
            setSpellClassOnly(false);
            window.setTimeout(() => {
              document.getElementById('builder-section-spells')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 80);
          }
        } else if (initialParams.item) {
          const itemEntry = getEntryById(initialParams.item);
          if (itemEntry) {
            dispatch({ type: 'ENSURE_MAGIC_ITEM', payload: itemEntry.id });
            dispatch({ type: 'SET_STEP', payload: 6 });
          }
        }

        if (initialParams.step) {
          const requestedStep = Number(initialParams.step);
          if (Number.isFinite(requestedStep) && requestedStep >= 1 && requestedStep <= 6) {
            dispatch({ type: 'SET_STEP', payload: requestedStep });
          }
        }

        // Normalize URL hash once connector params are consumed so Back navigation won't replay them
        if (!encodedBuild && window.location.hash.includes('?')) {
          try {
            window.history.replaceState(null, '', '#character-builder');
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // Storage parsing failure, fallback to initial state
    } finally {
      hasHydratedRef.current = true;
    }
  }, [initialParams]);

  // 2. Auto-save to LocalStorage on every state update after hydration
  useEffect(() => {
    if (!hasHydratedRef.current) return;
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Archive data collections
  const races = useMemo(() => {
    return archiveDb.entries
      .filter(e => e.category === 'races' && !e.id.endsWith('/index'))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, []);

  const classes = useMemo(() => {
    return archiveDb.entries
      .filter(e => e.category === 'classes' && !e.id.endsWith('/index'))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, []);

  const backgrounds = useMemo(() => {
    return archiveDb.entries
      .filter(e => e.category === 'backgrounds' && !e.id.endsWith('/index'))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, []);

  const feats = useMemo(() => {
    return archiveDb.entries
      .filter(e => (e.category === 'feats' || e.id.startsWith('character-options/feats/')) && !e.id.endsWith('/index'))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, []);

  const fightingStyles = useMemo(() => {
    return archiveDb.entries
      .filter(e => e.category === 'fighting-styles' && !e.id.endsWith('/index'))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, []);

  const allClassOptions = useMemo(() => {
    return archiveDb.entries
      .filter(e => e.category === 'class-options' && !e.id.endsWith('/index'));
  }, []);

  const allSpells = useMemo(() => {
    return archiveDb.entries
      .filter(e => e.category === 'spells' && !e.id.endsWith('/index'))
      .sort((a, b) => (a.level || 0) - (b.level || 0) || a.title.localeCompare(b.title));
  }, []);

  // Selected entry lookups
  const selectedRace = useMemo(() => {
    return races.find(r => r.id === state.raceId) || null;
  }, [races, state.raceId]);

  const selectedClass = useMemo(() => {
    return classes.find(c => c.id === state.classId) || null;
  }, [classes, state.classId]);

  const subclasses = useMemo(() => {
    if (!selectedClass) return [];
    return getSubclassesForClass(selectedClass.title).sort((a, b) => a.title.localeCompare(b.title));
  }, [selectedClass]);

  const selectedSubclass = useMemo(() => {
    return subclasses.find(s => s.id === state.subclassId) || null;
  }, [subclasses, state.subclassId]);

  const selectedBackground = useMemo(() => {
    return backgrounds.find(b => b.id === state.backgroundId) || null;
  }, [backgrounds, state.backgroundId]);

  const selectedFeats = useMemo(() => {
    return feats.filter(f => state.selectedFeatIds.includes(f.id));
  }, [feats, state.selectedFeatIds]);

  const selectedFightingStyle = useMemo(() => {
    return fightingStyles.find(s => s.id === state.selectedFightingStyleId) || null;
  }, [fightingStyles, state.selectedFightingStyleId]);

  const classOptionsForClass = useMemo(() => {
    if (!selectedClass) return [];
    const target = selectedClass.title.toLowerCase();
    return allClassOptions
      .filter(opt => (opt.parentClass || '').toLowerCase() === target)
      .sort((a, b) => {
        const lvlA = a.min_level ?? 99;
        const lvlB = b.min_level ?? 99;
        if (lvlA !== lvlB) return lvlA - lvlB;
        return a.title.localeCompare(b.title);
      });
  }, [allClassOptions, selectedClass]);

  const selectedClassOptions = useMemo(() => {
    return allClassOptions.filter(opt => state.selectedClassOptionIds.includes(opt.id));
  }, [allClassOptions, state.selectedClassOptionIds]);

  const selectedSpells = useMemo(() => {
    return allSpells.filter(sp => state.selectedSpellIds.includes(sp.id));
  }, [allSpells, state.selectedSpellIds]);

  const allDeities = useMemo(() => getAllDeities(), []);
  const availableDeities = useMemo(() => {
    return getDeitiesForCampaign(state.campaignId || 'all');
  }, [state.campaignId]);

  const selectedDeity = useMemo(() => {
    if (!state.deityId) return null;
    return allDeities.find(d => d.id === state.deityId) || getEntryById(state.deityId) || null;
  }, [allDeities, state.deityId]);

  // Derived stats live calculation (with complete rule automation)
  const derived = useMemo(() => {
    return calculateDerivedStats(
      state,
      selectedRace,
      selectedClass,
      selectedSubclass,
      selectedBackground,
      selectedFeats,
      selectedFightingStyle,
      allSpells
    );
  }, [
    state,
    selectedRace,
    selectedClass,
    selectedSubclass,
    selectedBackground,
    selectedFeats,
    selectedFightingStyle,
    allSpells
  ]);

  // Combine manually selected spells + unlocked subclass Domain/Oath/Circle/Patron spells when enabled
  const effectiveSelectedSpells = useMemo(() => {
    if (!state.includeSubclassSpells || derived.rules.subclassSpellsUnlocked.length === 0) {
      return selectedSpells;
    }
    const existingIds = new Set(selectedSpells.map(s => s.id));
    const bonusEntries = derived.rules.subclassSpellsUnlocked
      .map(b => b.entry)
      .filter((e): e is ArchiveEntry => Boolean(e) && !existingIds.has(e.id));
    return [...selectedSpells, ...bonusEntries];
  }, [selectedSpells, state.includeSubclassSpells, derived.rules.subclassSpellsUnlocked]);

  // Filtered queries
  const filteredRaces = useMemo(() => {
    if (!raceSearch.trim()) return races;
    const q = raceSearch.toLowerCase();
    return races.filter(r => r.title.toLowerCase().includes(q) || r.summary?.toLowerCase().includes(q));
  }, [races, raceSearch]);

  const filteredClasses = useMemo(() => {
    if (!classSearch.trim()) return classes;
    const q = classSearch.toLowerCase();
    return classes.filter(c => c.title.toLowerCase().includes(q) || c.summary?.toLowerCase().includes(q));
  }, [classes, classSearch]);

  const filteredDeities = useMemo(() => {
    const q = deitySearch.trim().toLowerCase();
    const list = !q
      ? availableDeities
      : availableDeities.filter(d =>
          d.title.toLowerCase().includes(q) ||
          (d.pantheon || '').toLowerCase().includes(q) ||
          (d.alignment || '').toLowerCase().includes(q) ||
          (d.domains || []).some(dom => dom.toLowerCase().includes(q)) ||
          (d.portfolios || []).some(port => port.toLowerCase().includes(q))
        );
    return [...list].sort((a, b) => {
      if (Boolean(a.worship_forbidden) !== Boolean(b.worship_forbidden)) {
        return a.worship_forbidden ? 1 : -1;
      }
      if (selectedDeity?.id === a.id) return -1;
      if (selectedDeity?.id === b.id) return 1;
      return a.title.localeCompare(b.title);
    });
  }, [availableDeities, deitySearch, selectedDeity]);

  const filteredSubclasses = useMemo(() => {
    const base = !subclassSearch.trim()
      ? subclasses
      : subclasses.filter(s => {
          const q = subclassSearch.toLowerCase();
          return s.title.toLowerCase().includes(q) || s.summary?.toLowerCase().includes(q);
        });
    if (!selectedDeity) return base;
    return [...base].sort((a, b) => {
      const aAligned = isSubclassAlignedWithDeity(a, selectedDeity) ? 0 : 1;
      const bAligned = isSubclassAlignedWithDeity(b, selectedDeity) ? 0 : 1;
      if (aAligned !== bAligned) return aAligned - bAligned;
      return a.title.localeCompare(b.title);
    });
  }, [subclasses, subclassSearch, selectedDeity]);

  const filteredStyles = useMemo(() => {
    if (!styleSearch.trim()) return fightingStyles;
    const q = styleSearch.toLowerCase();
    return fightingStyles.filter(s => s.title.toLowerCase().includes(q) || s.summary?.toLowerCase().includes(q));
  }, [fightingStyles, styleSearch]);

  const filteredBackgrounds = useMemo(() => {
    if (!backgroundSearch.trim()) return backgrounds;
    const q = backgroundSearch.toLowerCase();
    return backgrounds.filter(b => b.title.toLowerCase().includes(q) || b.summary?.toLowerCase().includes(q));
  }, [backgrounds, backgroundSearch]);

  const classOptionPools = useMemo(() => {
    const counts = new Map<string, number>();
    for (const opt of classOptionsForClass) {
      const poolKey = opt.subcategory || 'other';
      counts.set(poolKey, (counts.get(poolKey) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([key, count]) => ({
        key,
        count,
        label:
          CLASS_OPTION_POOL_META[key]?.label ||
          key
            .split('-')
            .map(w => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' '),
        order: CLASS_OPTION_POOL_META[key]?.order ?? 99,
      }))
      .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
  }, [classOptionsForClass]);

  const filteredClassOptions = useMemo(() => {
    let base = classOptionsForClass;
    if (classOptPoolFilter !== 'all') {
      base = base.filter(o => (o.subcategory || 'other') === classOptPoolFilter);
    }
    if (!classOptSearch.trim()) return base;
    const q = classOptSearch.toLowerCase();
    return base.filter(
      o =>
        o.title.toLowerCase().includes(q) ||
        o.summary?.toLowerCase().includes(q) ||
        o.prerequisite?.toLowerCase().includes(q)
    );
  }, [classOptionsForClass, classOptPoolFilter, classOptSearch]);

  const classMatchedSpellCount = useMemo(() => {
    if (!selectedClass && !selectedSubclass) return 0;
    return allSpells.filter(
      sp =>
        (selectedClass ? matchesSpellClassFilter(sp, selectedClass.title) : false) ||
        (selectedSubclass ? matchesSpellClassFilter(sp, selectedSubclass.title) : false)
    ).length;
  }, [allSpells, selectedClass, selectedSubclass]);

  const filteredSpells = useMemo(() => {
    const q = spellSearch.toLowerCase().trim();
    const enforceClass = spellClassOnly && classMatchedSpellCount > 0;

    return allSpells.filter(sp => {
      if (enforceClass) {
        const matchesClass = selectedClass ? matchesSpellClassFilter(sp, selectedClass.title) : false;
        const matchesSubclass = selectedSubclass ? matchesSpellClassFilter(sp, selectedSubclass.title) : false;
        if (!matchesClass && !matchesSubclass) return false;
      }
      if (spellLevelFilter !== 'all' && (sp.level ?? 0) !== spellLevelFilter) {
        return false;
      }
      if (q) {
        const hay = `${sp.title} ${sp.school || ''} ${sp.summary || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allSpells, selectedClass, selectedSubclass, spellClassOnly, classMatchedSpellCount, spellLevelFilter, spellSearch]);

  // Roster helpers
  const saveCurrentHeroToRoster = (asNew = false) => {
    const heroId = !asNew && state.id ? state.id : `hero_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nextState: CharacterState = { ...state, id: heroId };
    if (nextState.id !== state.id) {
      dispatch({ type: 'LOAD_STATE', payload: nextState });
    }
    const summary = `Lvl ${derived.level} ${selectedRace?.title || 'Ancestry Unset'} ${selectedClass?.title || 'Adventurer'}${selectedSubclass ? ` (${selectedSubclass.title})` : ''}`;
    const record: SavedCharacterRecord = {
      id: heroId,
      updatedAt: new Date().toISOString(),
      summary,
      state: nextState
    };
    setRoster(prev => [record, ...prev.filter(r => r.id !== heroId)]);
    setRosterMessage(`Saved "${nextState.name || 'Nameless Hero'}" to roster.`);
    setTimeout(() => setRosterMessage(null), 2600);
  };

  const clearSearchFilters = () => {
    setRaceSearch('');
    setClassSearch('');
    setSubclassSearch('');
    setStyleSearch('');
    setBackgroundSearch('');
    setClassOptSearch('');
    setClassOptPoolFilter('all');
    setDeitySearch('');
    setSpellSearch('');
    setSpellLevelFilter('all');
  };

  const jumpToStep = (step: number, sectionId?: string) => {
    dispatch({ type: 'SET_STEP', payload: step });
    if (sectionId) {
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  const loadFromRoster = (record: SavedCharacterRecord) => {
    clearSearchFilters();
    dispatch({ type: 'LOAD_STATE', payload: { ...record.state, id: record.id, step: 6 } });
    setShowRoster(false);
  };

  const deleteFromRoster = (id: string) => {
    setRoster(prev => prev.filter(r => r.id !== id));
  };

  const startNewCharacter = () => {
    clearSearchFilters();
    dispatch({ type: 'RESET' });
    setShowRoster(false);
  };

  const handleRosterImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (parsed && typeof parsed === 'object') {
          const cleanId =
            typeof parsed.id === 'string' && parsed.id.trim()
              ? parsed.id
              : `hero_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          clearSearchFilters();
          dispatch({ type: 'LOAD_STATE', payload: { ...parsed, id: cleanId, step: 6 } });
          setShowRoster(false);
          setRosterMessage(`Imported "${parsed.name || 'Hero'}" to interactive sheet.`);
          setTimeout(() => setRosterMessage(null), 2600);
        }
      } catch {
        setRosterMessage('Could not parse JSON character file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportRosterJson = (record: SavedCharacterRecord) => {
    const safeName = (record.state.name || 'hero').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const blob = new Blob([JSON.stringify(record.state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName || 'hero'}-lvl${record.state.level || 1}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const readinessIssues = useMemo(() => {
    const issues: Array<{ id: string; label: string; detail: string; step: number; sectionId?: string }> = [];
    if (!selectedRace) {
      issues.push({ id: 'race', label: 'Ancestry Unset', detail: 'Choose a player race in Step 1.', step: 1 });
    }
    if (!selectedClass) {
      issues.push({ id: 'class', label: 'Class Unset', detail: 'Choose a core class in Step 2.', step: 2 });
    } else {
      const pickedClassSkills = (state.classSkillChoices || []).filter(s =>
        derived.rules.classProg.skillChoice.from.includes(s)
      ).length;
      const neededClassSkills = derived.rules.classProg.skillChoice.count;
      if (pickedClassSkills < neededClassSkills) {
        issues.push({
          id: 'class-skills',
          label: `${neededClassSkills - pickedClassSkills} Class Skill${neededClassSkills - pickedClassSkills > 1 ? 's' : ''} Remaining`,
          detail: `${pickedClassSkills}/${neededClassSkills} selected in Step 2.`,
          step: 2,
          sectionId: 'builder-section-class-skills'
        });
      }

      const clsLower = selectedClass.title.toLowerCase();
      const subUnlockLevel =
        clsLower.includes('cleric') || clsLower.includes('druid') || clsLower.includes('warlock') || clsLower.includes('wizard')
          ? 2
          : clsLower.includes('sorcerer')
            ? 1
            : 3;
      if (subclasses.length > 0 && derived.level >= subUnlockLevel && !selectedSubclass) {
        issues.push({
          id: 'subclass',
          label: `${getSubclassTerminology(selectedClass.title).singular} Unselected`,
          detail: `Unlocked at Level ${subUnlockLevel} in Step 3.`,
          step: 3
        });
      }

      if (derived.rules.classProg.grantsFightingStyle && !selectedFightingStyle) {
        issues.push({
          id: 'fighting-style',
          label: 'Fighting Style Unselected',
          detail: 'Choose a combat style in Step 3.',
          step: 3,
          sectionId: 'builder-section-fighting-style'
        });
      }
    }

    if (!selectedBackground) {
      issues.push({ id: 'bg', label: 'Background Unset', detail: 'Select a background in Step 4.', step: 4 });
    } else if (derived.rules.bgProfile && derived.rules.bgProfile.skillChoices.length > 0) {
      const totalBgMax = derived.rules.bgProfile.skillChoices.reduce((acc, c) => acc + c.count, 0);
      const pickedBg = (state.backgroundSkillChoices || []).length;
      if (pickedBg < totalBgMax) {
        issues.push({
          id: 'bg-skills',
          label: `${totalBgMax - pickedBg} Background Skill${totalBgMax - pickedBg > 1 ? 's' : ''} Remaining`,
          detail: `${pickedBg}/${totalBgMax} selected in Step 4.`,
          step: 4,
          sectionId: 'builder-section-bg-skills'
        });
      }
    }

    if (derived.classOptionsKnown > 0 && selectedClassOptions.length < derived.classOptionsKnown) {
      const rem = derived.classOptionsKnown - selectedClassOptions.length;
      issues.push({
        id: 'class-opts',
        label: `${rem} ${derived.classOptionsLabel || 'Class Option'}${rem > 1 ? 's' : ''} Remaining`,
        detail: `${selectedClassOptions.length}/${derived.classOptionsKnown} selected in Step 4.`,
        step: 4,
        sectionId: 'builder-section-class-options'
      });
    }

    if (derived.rules.classProg.hasSpellcastingAtLevel) {
      const pickedCantrips = selectedSpells.filter(s => (s.level ?? 0) === 0).length;
      const pickedLeveled = selectedSpells.filter(s => (s.level ?? 0) > 0).length;
      if (derived.cantripsKnown > 0 && pickedCantrips < derived.cantripsKnown) {
        issues.push({
          id: 'cantrips',
          label: `${derived.cantripsKnown - pickedCantrips} Cantrip${derived.cantripsKnown - pickedCantrips > 1 ? 's' : ''} Remaining`,
          detail: `${pickedCantrips}/${derived.cantripsKnown} chosen in Step 4.`,
          step: 4,
          sectionId: 'builder-section-spells'
        });
      }
      const spellTarget = derived.spellsKnown ?? derived.preparedSpellLimit;
      if (spellTarget !== null && spellTarget > 0 && pickedLeveled < spellTarget) {
        issues.push({
          id: 'spells',
          label: `${spellTarget - pickedLeveled} Spell${spellTarget - pickedLeveled > 1 ? 's' : ''} Unselected`,
          detail: `${pickedLeveled}/${spellTarget} chosen in Step 4.`,
          step: 4,
          sectionId: 'builder-section-spells'
        });
      }
    }

    if (state.abilityMode === 'pointbuy') {
      const abilities: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
      const spent = abilities.reduce((sum, key) => sum + (POINT_BUY_COSTS[state.baseAbilities[key] || 8] ?? 0), 0);
      const remaining = 27 - spent;
      if (remaining > 0) {
        issues.push({
          id: 'point-buy',
          label: `${remaining} Point Buy Point${remaining > 1 ? 's' : ''} Unspent`,
          detail: `${spent}/27 points allocated in Step 5.`,
          step: 5,
          sectionId: 'builder-section-abilities'
        });
      }
    }

    if (state.asiSystem === 'racial' && derived.rules.raceProfile.asiChoice) {
      const spec = derived.rules.raceProfile.asiChoice;
      const pickedCount = (state.racialChoiceAbilities || []).filter(k => spec.allowed.includes(k)).length;
      if (pickedCount < spec.count) {
        issues.push({
          id: 'racial-asi',
          label: `${spec.count - pickedCount} Ancestry Ability Choice${spec.count - pickedCount > 1 ? 's' : ''} Remaining`,
          detail: `${pickedCount}/${spec.count} selected in Step 5.`,
          step: 5,
          sectionId: 'builder-section-ancestry-asi'
        });
      }
    }

    for (const feat of selectedFeats) {
      const meta = getFeatMetadata(feat);
      if (meta.asiChoice && !state.featAbilityChoices?.[feat.id]) {
        issues.push({
          id: `feat-asi-${feat.id}`,
          label: `${feat.title}: +1 Ability Unset`,
          detail: 'Pick an ability increase for this feat in Step 5.',
          step: 5,
          sectionId: 'builder-section-feats'
        });
      }
    }

    return issues;
  }, [
    selectedRace,
    selectedClass,
    selectedSubclass,
    selectedFightingStyle,
    selectedBackground,
    selectedClassOptions.length,
    selectedSpells,
    selectedFeats,
    subclasses.length,
    derived,
    state.classSkillChoices,
    state.backgroundSkillChoices,
    state.abilityMode,
    state.baseAbilities,
    state.asiSystem,
    state.racialChoiceAbilities,
    state.featAbilityChoices
  ]);

  const openInspector = (entry: ArchiveEntry) => {
    setInspectedEntry(entry);
    setIsInspectorOpen(true);
  };

  const handleFinishToSheet = () => {
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 }
    });
    dispatch({ type: 'SET_STEP', payload: 6 });
  };

  const stepsList = [
    { num: 1, label: 'Ancestry' },
    { num: 2, label: 'Class' },
    { num: 3, label: 'Archetype' },
    { num: 4, label: 'Background' },
    { num: 5, label: 'Abilities' },
    { num: 6, label: 'Sheet' }
  ];

  const isInspectedSelected = useMemo(() => {
    if (!inspectedEntry) return false;
    return (
      inspectedEntry.id === state.raceId ||
      inspectedEntry.id === state.classId ||
      inspectedEntry.id === state.subclassId ||
      inspectedEntry.id === state.backgroundId ||
      inspectedEntry.id === state.selectedFightingStyleId ||
      inspectedEntry.id === state.deityId ||
      state.selectedFeatIds.includes(inspectedEntry.id) ||
      state.selectedClassOptionIds.includes(inspectedEntry.id) ||
      state.selectedSpellIds.includes(inspectedEntry.id) ||
      (state.equippedMagicItemIds || []).includes(inspectedEntry.id)
    );
  }, [inspectedEntry, state]);

  const heroFrontispiece = resolveHeroFrontispiece({
    selectedDeity,
    selectedClass,
    selectedRace,
    selectedBackground,
    campaignId: state.campaignId
  });

  const heroBylineParts = [
    selectedRace
      ? `${selectedRace.title}${derived.rules.raceProfile.activeSubrace ? ` (${derived.rules.raceProfile.activeSubrace.name})` : ''}`
      : null,
    selectedClass
      ? `Level ${derived.level} ${selectedClass.title}${selectedSubclass ? ` · ${selectedSubclass.title}` : ''}`
      : null,
    selectedDeity ? `Sworn to ${selectedDeity.title}` : null
  ].filter(Boolean);

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16 folio-enter print:max-w-none print:pb-0 print:space-y-0">
      {/* Illustrated Live Hero Frontispiece & 6-Chapter Hairline Stepper (Hidden on Print) */}
      <section className="rounded-md border border-stone-800/90 bg-[#0e0c0a] overflow-hidden shadow-[0_18px_48px_rgba(0,0,0,0.48)] print:hidden">
        <div
          className={`relative overflow-hidden min-h-[196px] sm:min-h-[228px] flex flex-col justify-end ${heroFrontispiece.fallbackBgClass}`}
        >
          <SafePlateImage
            src={heroFrontispiece.src}
            alt={heroFrontispiece.alt}
            className={`absolute inset-0 w-full h-full object-cover opacity-80 transition-opacity duration-500 ${heroFrontispiece.objectPos}`}
          />
          <div aria-hidden="true" className={`absolute inset-0 ${heroFrontispiece.washClass}`} />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0b0908] via-[#0b0908]/86 to-[#0b0908]/18"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0d0b09] via-[#0d0b09]/28 to-[#0b0908]/45"
          />
          <div
            aria-hidden="true"
            className="hidden sm:block absolute inset-2.5 border border-amber-200/10 pointer-events-none rounded-xs"
          />

          <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="flex items-center gap-4 min-w-0 max-w-2xl">
              {selectedDeity && (
                <div className="hidden sm:flex p-1 rounded-full bg-[#0d0b09]/90 ring-1 ring-amber-400/35 shadow-[0_8px_24px_rgba(0,0,0,0.75)] shrink-0">
                  <DeitySymbolCrest deity={selectedDeity} size="md" decorative />
                </div>
              )}
              <div className="space-y-2 min-w-0">
                <p className="text-xs font-sans tracking-[0.14em] text-amber-300/90 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>Character Atelier</span>
                  <span aria-hidden="true" className="text-stone-500">·</span>
                  <span className="font-mono tabular-nums tracking-normal text-stone-300">
                    Chapter 0{state.step} / 06
                  </span>
                  <span aria-hidden="true" className="text-stone-500 hidden sm:inline">·</span>
                  <span className="font-serif italic tracking-normal text-stone-300 hidden sm:inline">
                    {heroFrontispiece.sourceLabel}
                  </span>
                </p>
                <h1 className="font-fantasy font-medium text-3xl sm:text-[2.6rem] leading-[1.06] tracking-tight text-stone-50 text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                  {state.name?.trim() ? state.name : 'Hero Creator & Armory'}
                </h1>
                <p className="font-serif italic text-sm sm:text-base text-stone-300 leading-relaxed line-clamp-2 drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
                  {heroBylineParts.length > 0
                    ? heroBylineParts.join(' · ')
                    : 'Draft lineages, classes, sacred vows, spells, and live combat ledgers directly from the archive.'}
                </p>
              </div>
            </div>

            <div className="flex flex-col lg:items-end gap-2.5 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRoster(!showRoster)}
                  className={`px-3.5 py-2 rounded-sm text-xs font-sans font-medium border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 backdrop-blur-xs ${
                    showRoster
                      ? 'bg-amber-400 text-stone-950 border-amber-300 font-semibold'
                      : 'bg-stone-950/75 text-stone-200 border-stone-700/90 hover:border-stone-500 hover:text-amber-100'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Roster</span>
                  <span className={`font-mono tabular-nums text-[11px] ${showRoster ? 'text-stone-900' : 'text-stone-400'}`}>
                    ({roster.length})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => saveCurrentHeroToRoster(false)}
                  className="px-3.5 py-2 rounded-sm text-xs font-sans font-semibold bg-amber-400 hover:bg-amber-300 text-stone-950 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Save current character to browser roster"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Save Hero</span>
                </button>

                <button
                  type="button"
                  onClick={() => dispatch({ type: 'RESET' })}
                  className="p-2 rounded-sm border border-stone-700/80 bg-stone-950/75 text-stone-300 hover:text-stone-100 hover:border-stone-500 transition-colors cursor-pointer backdrop-blur-xs"
                  title="Reset builder"
                  aria-label="Reset character builder"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <span className="hidden lg:block font-serif italic text-[11px] text-stone-400/90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                {heroFrontispiece.caption}
              </span>
            </div>
          </div>
        </div>

        {/* Collapsible Saved Heroes Roster Panel */}
        {showRoster && (
          <div className="border-t border-stone-800/85 bg-[#12100e] p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800/75 pb-3">
              <div>
                <h3 className="font-fantasy text-sm font-medium text-amber-200 tracking-wide">
                  Saved Character Roster
                </h3>
                <p className="text-xs font-serif italic text-stone-400">
                  Stored locally in your browser. Switch heroes anytime or import a JSON backup.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-sans">
                <button
                  type="button"
                  onClick={() => saveCurrentHeroToRoster(true)}
                  className="px-3 py-1.5 rounded-sm bg-amber-400 text-stone-950 hover:bg-amber-300 font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Copy className="w-3 h-3" />
                  <span>Save Copy</span>
                </button>
                <button
                  type="button"
                  onClick={startNewCharacter}
                  className="px-3 py-1.5 rounded-sm bg-[#0e0c0a] hover:bg-stone-900 border border-stone-800 hover:border-stone-700 text-stone-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  <span>New Hero</span>
                </button>
                <button
                  type="button"
                  onClick={() => rosterImportRef.current?.click()}
                  className="px-3 py-1.5 rounded-sm bg-[#0e0c0a] hover:bg-stone-900 border border-stone-800 hover:border-stone-700 text-stone-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3 h-3" />
                  <span>Import .json</span>
                </button>
                <input
                  ref={rosterImportRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleRosterImportJson}
                  className="hidden"
                />
              </div>
            </div>

            {rosterMessage && (
              <div className="text-xs font-sans text-amber-200 bg-[#1a150e] border border-amber-700/45 rounded-sm px-3 py-2">
                {rosterMessage}
              </div>
            )}

            {roster.length === 0 ? (
              <div className="text-xs font-serif italic text-stone-400 py-4 text-center">
                No saved heroes yet. Click &ldquo;Save Hero&rdquo; to bookmark your current build here.
              </div>
            ) : (
              <div className="border border-stone-800/85 rounded-md overflow-hidden bg-stone-800/55 grid grid-cols-1 sm:grid-cols-2 gap-px max-h-60 overflow-y-auto">
                {roster.map(rec => {
                  const isCurrent = state.id === rec.id;
                  return (
                    <div
                      key={rec.id}
                      className={`p-3.5 flex items-center justify-between gap-2 transition-colors ${
                        isCurrent ? 'bg-[#1c1711] ring-1 ring-inset ring-amber-400/35' : 'bg-[#0f0d0b]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-fantasy font-medium text-stone-100 text-xs truncate flex items-center gap-1.5">
                          {isCurrent && <span aria-hidden="true" className="text-[8px] text-amber-400">◆</span>}
                          <span className="truncate">{rec.state.name || 'Nameless Hero'}</span>
                        </div>
                        <div className="text-[11px] font-serif italic text-stone-400 truncate mt-0.5">
                          {rec.summary}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => loadFromRoster(rec)}
                          className="px-2.5 py-1 rounded-sm bg-[#161310] hover:bg-amber-400 hover:text-stone-950 border border-stone-700/90 text-[11px] text-amber-200 font-sans font-medium transition-colors cursor-pointer"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportRosterJson(rec)}
                          className="p-1.5 rounded-sm text-stone-400 hover:text-amber-200 hover:bg-stone-800/80 cursor-pointer"
                          title="Export character JSON"
                          aria-label={`Export ${rec.state.name || 'hero'} JSON`}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteFromRoster(rec.id)}
                          className="p-1.5 rounded-sm text-stone-400 hover:text-rose-300 hover:bg-rose-950/50 cursor-pointer"
                          title="Delete saved hero"
                          aria-label={`Delete ${rec.state.name || 'hero'}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 6-Chapter Hairline Stepper Bar */}
        <nav
          aria-label="Character builder steps"
          className="border-t border-stone-800/85 bg-stone-800/55 grid grid-cols-3 sm:grid-cols-6 gap-px"
        >
          {stepsList.map(s => {
            const isCurrent = state.step === s.num;
            const isCompleted = state.step > s.num;

            return (
              <button
                key={s.num}
                type="button"
                onClick={() => dispatch({ type: 'SET_STEP', payload: s.num })}
                aria-current={isCurrent ? 'step' : undefined}
                className={`relative py-2.5 px-2.5 text-left transition-colors flex flex-col gap-0.5 cursor-pointer ${
                  isCurrent
                    ? 'bg-[#171410] text-amber-100'
                    : isCompleted
                    ? 'bg-[#0f0d0b] text-stone-300 hover:bg-[#15120f] hover:text-stone-100'
                    : 'bg-[#0c0a08] text-stone-400 hover:bg-[#13110e] hover:text-stone-200'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono tabular-nums">
                  <span className={isCurrent ? 'text-amber-300' : 'text-stone-500'}>
                    0{s.num}
                  </span>
                  {isCurrent ? (
                    <span aria-hidden="true" className="text-[7px] text-amber-400">◆</span>
                  ) : isCompleted ? (
                    <Check className="w-3 h-3 text-amber-400/75" />
                  ) : null}
                </div>
                <span className="truncate w-full font-fantasy font-medium text-[11.5px] md:text-xs tracking-wide">
                  {s.label}
                </span>
                {isCurrent && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-amber-400"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </section>

      {/* Floating / Sticky Live-Calc HUD (Visible on Steps 1 - 5) */}
      {state.step < 6 && (
        <CharacterHud
          state={state}
          selectedRace={selectedRace}
          selectedClass={selectedClass}
          selectedSubclass={selectedSubclass}
          selectedBackground={selectedBackground}
          selectedDeity={selectedDeity}
          derived={derived}
          onJumpToStep={jumpToStep}
        />
      )}

      {/* Step 1: Ancestry & Race */}
      {state.step === 1 && (
        <div className="folio-sheet border border-stone-800/85 rounded-md p-5 md:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-stone-800/75">
            <div className="space-y-1">
              <div className="text-[11px] font-mono text-amber-300/85">01 · Lineage</div>
              <h2 className="font-fantasy text-xl sm:text-2xl font-medium text-stone-100 tracking-tight">
                Choose Ancestry / Race
              </h2>
              <p className="text-sm font-serif italic text-stone-400">
                Pick your lineage to inherit innate traits, movement speed, and physical abilities.
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search ancestry..."
                value={raceSearch}
                onChange={(e) => setRaceSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-sm bg-[#0e0c0a] border border-stone-800/90 text-xs font-sans text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-500/70"
              />
            </div>
          </div>

          {/* Illustrated Oil-Plate Ancestry Specimen Grid */}
          <div className="border border-stone-800/85 rounded-md overflow-hidden bg-stone-800/55 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px max-h-[480px] overflow-y-auto">
            {filteredRaces.map(r => {
              const isSelected = selectedRace?.id === r.id;
              const raceAtm = resolveRaceAtmosphere(r);
              return (
                <div
                  key={r.id}
                  onClick={() => dispatch({ type: 'SELECT_RACE', payload: r.id })}
                  className={`group relative overflow-hidden p-4 min-h-[144px] text-left flex flex-col justify-between gap-3 cursor-pointer transition-colors ${
                    raceAtm.fallbackBgClass
                  } ${isSelected ? `ring-1 ring-inset ${raceAtm.selectedRingClass}` : ''}`}
                >
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 ${raceAtm.flipped ? '-scale-x-100' : ''}`}
                  >
                    <SafePlateImage
                      src={raceAtm.plate.src}
                      alt=""
                      lazy
                      className={`w-full h-full object-cover ${raceAtm.objectPos} transition-all duration-500 ease-out group-hover:scale-[1.06] ${
                        isSelected
                          ? 'opacity-58'
                          : 'opacity-[0.30] group-hover:opacity-[0.48]'
                      }`}
                    />
                  </div>
                  <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${raceAtm.washClass}`} />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d0b09] via-[#0d0b09]/76 to-[#0d0b09]/68"
                  />

                  <div className="relative z-10 space-y-1 drop-shadow-[0_1px_4px_rgba(0,0,0,0.92)]">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className={`font-fantasy font-medium text-[15px] truncate transition-colors ${
                        isSelected ? 'text-amber-100' : 'text-stone-100 group-hover:text-amber-100'
                      }`}>
                        {r.title}
                      </div>
                      {isSelected && (
                        <span className="text-amber-300 text-[10px] font-mono shrink-0 flex items-center gap-1">
                          <span aria-hidden="true" className="text-[7px]">◆</span> Selected
                        </span>
                      )}
                    </div>
                    <div className={`text-[10.5px] font-serif italic ${isSelected ? raceAtm.accentTextClass : 'text-stone-300/80'}`}>
                      {raceAtm.disciplineLabel}
                    </div>
                    {r.summary && (
                      <div className="text-xs font-serif text-stone-300/90 mt-1 line-clamp-2 leading-relaxed">
                        {r.summary}
                      </div>
                    )}
                  </div>

                  <div className="relative z-10 flex items-center justify-between pt-2.5 border-t border-stone-700/45 text-[11.5px] font-sans">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        dispatch({ type: 'SELECT_RACE', payload: r.id });
                      }}
                      className={`font-medium transition-colors cursor-pointer ${
                        isSelected ? 'text-amber-300' : 'text-stone-200 hover:text-amber-200'
                      }`}
                    >
                      {isSelected ? 'Selected' : 'Choose Lineage'}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openInspector(r);
                      }}
                      className="text-stone-300/90 hover:text-amber-200 flex items-center gap-1 transition-colors cursor-pointer"
                      title="Inspect full ancestry traits in rulebook"
                    >
                      <BookOpen className="w-3 h-3" />
                      <span>Inspect</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Ancestry Configurator: ASIs, Subraces, Speeds, Resistances, Natural Weapons, Innate Spells & Traits */}
          {selectedRace && (() => {
            const rp = derived.rules.raceProfile;
            const selectedRaceAtm = resolveRaceAtmosphere(selectedRace);
            const fixedAsiParts = (['str', 'dex', 'con', 'int', 'wis', 'cha'] as AbilityKey[])
              .filter(ab => (rp.fixedAsi[ab] || 0) > 0)
              .map(ab => `+${rp.fixedAsi[ab]} ${ABILITY_LABELS[ab].abbr}`);
            const asiSummary =
              state.asiSystem === 'flexible'
                ? `+2 ${ABILITY_LABELS[state.racialBonuses.primary].abbr}, +1 ${ABILITY_LABELS[state.racialBonuses.secondary].abbr} (Flexible)`
                : [...fixedAsiParts, rp.asiChoice ? rp.asiChoice.label : ''].filter(Boolean).join(', ') || 'None';
            const allInnate = rp.innateSpells;
            const lineageFacts: Array<{ label: string; value: string; tone?: string }> = [
              { label: 'Ability Increases', value: asiSummary, tone: 'text-amber-200' },
              { label: 'Speed · Size', value: `${derived.speed} · ${rp.size}` }
            ];
            if (rp.creatureType !== 'Humanoid') {
              lineageFacts.push({ label: 'Creature Type', value: rp.creatureType });
            }
            if (rp.darkvision) {
              lineageFacts.push({ label: 'Senses', value: `Darkvision ${rp.darkvision} ft.` });
            }
            if (rp.naturalArmorBase) {
              lineageFacts.push({ label: 'Natural Armor', value: `${rp.naturalArmorBase} + DEX` });
            }
            if (rp.resistances.length > 0) {
              lineageFacts.push({ label: 'Resistances', value: rp.resistances.join(', '), tone: 'text-cyan-200' });
            }
            if (rp.fixedSkills.length > 0) {
              lineageFacts.push({ label: 'Auto Skills', value: rp.fixedSkills.join(', ') });
            }
            if (rp.weapons.length > 0) {
              lineageFacts.push({ label: 'Weapons', value: rp.weapons.join(', ') });
            }
            if (rp.tools.length > 0) {
              lineageFacts.push({ label: 'Tools', value: rp.tools.join(', ') });
            }
            if (rp.languages.length > 0) {
              lineageFacts.push({ label: 'Languages', value: rp.languages.join(', ') });
            }
            if (rp.naturalWeapons.length > 0) {
              lineageFacts.push({
                label: 'Natural Weapons',
                value: rp.naturalWeapons
                  .map(nw => `${nw.name} (${nw.damageDice} ${nw.damageType}${nw.note ? ` · ${nw.note}` : ''})`)
                  .join('; '),
                tone: 'text-rose-200'
              });
            }
            if (allInnate.length > 0) {
              lineageFacts.push({
                label: 'Innate Magic',
                value: allInnate
                  .map(s =>
                    derived.level >= s.minLevel
                      ? `${s.name}${s.note ? ` (${s.note})` : ''}`
                      : `${s.name} (Lv ${s.minLevel})`
                  )
                  .join(' · '),
                tone: 'text-violet-200'
              });
            }

            return (
            <div className="rounded-md border border-stone-800/85 bg-[#0e0c0a] overflow-hidden">
              {/* Atmospheric Dossier Header Strip */}
              <div className={`relative overflow-hidden px-4 py-4 sm:px-5 border-b border-stone-800/80 flex flex-wrap items-end justify-between gap-3 ${selectedRaceAtm.fallbackBgClass}`}>
                <SafePlateImage
                  src={selectedRaceAtm.plate.src}
                  alt=""
                  lazy
                  className={`pointer-events-none absolute inset-0 w-full h-full object-cover opacity-35 ${selectedRaceAtm.heroPos}`}
                />
                <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${selectedRaceAtm.washClass}`} />
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0e0c0a]/96 via-[#0e0c0a]/82 to-[#0e0c0a]/40" />

                <div className="relative z-10 space-y-0.5">
                  <div className="text-[10.5px] font-mono text-amber-300/85">
                    Selected Lineage · {selectedRaceAtm.disciplineLabel}
                  </div>
                  <h3 className="font-fantasy text-base sm:text-lg font-medium text-stone-100 tracking-wide">
                    {selectedRace.title}
                    {rp.activeSubrace ? ` — ${rp.activeSubrace.name}` : ''}
                  </h3>
                </div>

                {state.asiSystem === 'flexible' && (
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'SET_ASI_SYSTEM', payload: 'racial' })}
                    className="relative z-10 px-3 py-1.5 rounded-sm bg-[#1a150e]/90 hover:bg-[#241d13] border border-amber-700/60 text-[11px] font-sans font-medium text-amber-200 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Restore Archive ASIs
                  </button>
                )}
              </div>

              {/* Hairline Accession Facts Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-stone-800/55 border-b border-stone-800/80">
                {lineageFacts.map(fact => (
                  <div key={fact.label} className="px-4 py-2.5 bg-[#12100e]">
                    <div className="text-[10px] font-mono text-stone-500">{fact.label}</div>
                    <div className={`text-xs font-sans mt-0.5 leading-snug ${fact.tone || 'text-stone-200'}`}>
                      {fact.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 sm:p-5 space-y-5">
                {rp.subraces.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-fantasy font-medium text-stone-200 tracking-wide">
                        Subrace &amp; Variant
                      </span>
                      <span className="font-mono text-[10.5px] tabular-nums text-stone-400">
                        {rp.subraces.length} options
                      </span>
                    </div>
                    <div className="border border-stone-800/85 rounded-md overflow-hidden bg-stone-800/55 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-px">
                      {rp.subraces.map(sub => {
                        const active = rp.activeSubrace?.name === sub.name;
                        const subAsiParts = (['str', 'dex', 'con', 'int', 'wis', 'cha'] as AbilityKey[])
                          .filter(ab => (sub.fixedAsi[ab] || 0) > 0)
                          .map(ab => `+${sub.fixedAsi[ab]} ${ABILITY_LABELS[ab].abbr}`);
                        if (sub.asiChoice) {
                          subAsiParts.push(`+${sub.asiChoice.amount} ${sub.asiChoice.allowed.map(a => ABILITY_LABELS[a].abbr).join('/')}`);
                        }
                        return (
                          <button
                            type="button"
                            key={sub.name}
                            onClick={() => dispatch({ type: 'SELECT_SUBRACE', payload: sub.name })}
                            className={`p-3.5 text-left transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#1c1711] ring-1 ring-inset ring-amber-400/55'
                                : 'bg-[#12100e] hover:bg-[#171411]'
                            }`}
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className={`font-fantasy font-medium text-xs ${active ? 'text-amber-100' : 'text-stone-100'}`}>
                                {sub.name}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {subAsiParts.length > 0 && (
                                  <span className="font-mono text-[10px] text-amber-300 tabular-nums">
                                    {subAsiParts.join(', ')}
                                  </span>
                                )}
                                {active && <span aria-hidden="true" className="text-[7px] text-amber-400">◆</span>}
                              </div>
                            </div>
                            <p className="text-[11.5px] font-serif text-stone-400 mt-1 leading-relaxed">{sub.summary}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {state.asiSystem === 'racial' && rp.asiChoice && (
                  <div className="space-y-2.5 p-3.5 rounded-sm bg-[#13110e] border border-amber-800/40">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-fantasy font-medium text-amber-200 tracking-wide">
                        {rp.asiChoice.label}
                      </span>
                      <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                        {(state.racialChoiceAbilities || []).filter(a => rp.asiChoice!.allowed.includes(a)).length} / {rp.asiChoice.count} selected
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {rp.asiChoice.allowed.map(ab => {
                        const active = (state.racialChoiceAbilities || []).includes(ab);
                        return (
                          <button
                            type="button"
                            key={ab}
                            onClick={() => {
                              const spec = rp.asiChoice!;
                              const current = (state.racialChoiceAbilities || []).filter(k => spec.allowed.includes(k));
                              if (current.includes(ab)) {
                                dispatch({ type: 'SET_RACIAL_CHOICE_ABILITIES', payload: current.filter(k => k !== ab) });
                              } else if (current.length < spec.count) {
                                dispatch({ type: 'SET_RACIAL_CHOICE_ABILITIES', payload: [...current, ab] });
                              } else {
                                dispatch({ type: 'SET_RACIAL_CHOICE_ABILITIES', payload: [...current.slice(1), ab] });
                              }
                            }}
                            className={`px-3 py-1 rounded-sm text-[11px] font-mono tabular-nums font-semibold border transition-colors cursor-pointer ${
                              active
                                ? 'bg-amber-400 text-stone-950 border-amber-300'
                                : 'bg-[#0e0c0a] text-stone-300 border-stone-800 hover:border-amber-600/60 hover:text-amber-100'
                            }`}
                          >
                            +{rp.asiChoice.amount} {ABILITY_LABELS[ab].abbr}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {rp.skillChoice && (
                  <div className="space-y-2.5">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-fantasy font-medium text-amber-200 tracking-wide">
                        {rp.skillChoice.label}
                      </span>
                      <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                        {(state.racialSkillChoices || []).filter(s => rp.skillChoice!.from.includes(s)).length} / {rp.skillChoice.count} selected
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {rp.skillChoice.from.map(sk => {
                        const active = (state.racialSkillChoices || []).includes(sk);
                        return (
                          <button
                            type="button"
                            key={sk}
                            onClick={() =>
                              dispatch({
                                type: 'TOGGLE_RACIAL_SKILL',
                                payload: { skill: sk, max: rp.skillChoice!.count }
                              })
                            }
                            className={`px-2.5 py-1 rounded-sm text-[11px] font-sans font-medium border transition-colors cursor-pointer ${
                              active
                                ? 'bg-amber-400 text-stone-950 border-amber-300 font-semibold'
                                : 'bg-[#13110e] text-stone-300 border-stone-800 hover:border-amber-600/60 hover:text-amber-100'
                            }`}
                          >
                            {sk}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {rp.traits.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-fantasy font-medium text-stone-200 tracking-wide">
                        Active Lineage Traits
                      </span>
                      <span className="font-mono text-[10.5px] tabular-nums text-stone-400">
                        {rp.traits.length} recorded
                      </span>
                    </div>
                    <div className="border border-stone-800/80 rounded-md overflow-hidden bg-stone-800/55 grid grid-cols-1 md:grid-cols-2 gap-px">
                      {rp.traits.map(tr => (
                        <div
                          key={`${tr.source}_${tr.name}`}
                          className="p-3 bg-[#12100e] space-y-1"
                        >
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="font-fantasy font-medium text-stone-100">{tr.name}</span>
                            <span className={`font-serif italic text-[11px] shrink-0 ${
                              tr.source === 'subrace' ? 'text-cyan-200/90' : 'text-amber-300/85'
                            }`}>
                              {tr.source === 'subrace' ? (rp.activeSubrace?.name || 'Variant') : selectedRace.title}
                            </span>
                          </div>
                          <p className="text-[11.5px] font-serif text-stone-400 leading-relaxed">{tr.summary}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            );
          })()}

          <div className="flex justify-end pt-4 border-t border-stone-800/80">
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_STEP', payload: 2 })}
              disabled={!selectedRace}
              className={`px-5 py-2.5 rounded-sm text-xs font-sans font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedRace
                  ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                  : 'bg-stone-800/80 text-stone-500 cursor-not-allowed'
              }`}
            >
              <span>Continue to Class</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Class, Level & Faith */}
      {state.step === 2 && (
        <div className="folio-sheet border border-stone-800/85 rounded-md p-5 md:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-stone-800/75">
            <div className="space-y-1">
              <div className="text-[11px] font-mono text-amber-300/85">02 · Calling &amp; Vow</div>
              <h2 className="font-fantasy text-xl sm:text-2xl font-medium text-stone-100 tracking-tight">
                Choose Class, Level &amp; Faith
              </h2>
              <p className="text-sm font-serif italic text-stone-400">
                Set your character level (1–20), combat discipline, hit die, saving throws, and patron faith.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 bg-[#0e0c0a] border border-stone-800/90 rounded-sm px-3 py-1.5">
                <span className="text-[11px] font-sans text-stone-400">Level</span>
                <select
                  value={derived.level}
                  onChange={(e) => dispatch({ type: 'SET_LEVEL', payload: parseInt(e.target.value, 10) })}
                  className="bg-transparent text-xs font-mono font-semibold tabular-nums text-amber-200 focus:outline-none cursor-pointer"
                >
                  {Array.from({ length: 20 }, (_, i) => i + 1).map(lvl => (
                    <option key={lvl} value={lvl} className="bg-[#12100e] text-stone-100">
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search classes..."
                  value={classSearch}
                  onChange={(e) => setClassSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 rounded-sm bg-[#0e0c0a] border border-stone-800/90 text-xs font-sans text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-500/70"
                />
              </div>
            </div>
          </div>

          {/* Illustrated Oil-Plate Class Specimen Grid */}
          <div className="border border-stone-800/85 rounded-md overflow-hidden bg-stone-800/55 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px max-h-[500px] overflow-y-auto">
            {filteredClasses.map(c => {
              const isSelected = selectedClass?.id === c.id;
              const clsAtm = resolveClassAtmosphere(c);
              return (
                <div
                  key={c.id}
                  onClick={() => dispatch({ type: 'SELECT_CLASS', payload: c.id })}
                  className={`group relative overflow-hidden p-4 min-h-[152px] text-left flex flex-col justify-between gap-3 cursor-pointer transition-colors ${
                    clsAtm.fallbackBgClass
                  } ${isSelected ? `ring-1 ring-inset ${clsAtm.selectedRingClass}` : ''}`}
                >
                  {/* Painted atmospheric backdrop */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 ${clsAtm.flipped ? '-scale-x-100' : ''}`}
                  >
                    <SafePlateImage
                      src={clsAtm.plate.src}
                      alt=""
                      lazy
                      className={`w-full h-full object-cover ${clsAtm.objectPos} transition-all duration-500 ease-out group-hover:scale-[1.06] ${
                        isSelected
                          ? 'opacity-60'
                          : 'opacity-[0.34] group-hover:opacity-[0.52]'
                      }`}
                    />
                  </div>
                  <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${clsAtm.washClass}`} />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d0b09] via-[#0d0b09]/74 to-[#0d0b09]/68"
                  />

                  <div className="relative z-10 space-y-1.5 drop-shadow-[0_1px_4px_rgba(0,0,0,0.92)]">
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`font-fantasy font-medium text-[15px] truncate transition-colors ${
                          isSelected ? 'text-amber-100' : 'text-stone-100 group-hover:text-amber-100'
                        }`}
                      >
                        {c.title}
                      </span>
                      <span className="text-[10.5px] font-mono tabular-nums text-stone-300 shrink-0 flex items-center gap-1.5">
                        {c.hit_die && <span className={clsAtm.accentTextClass}>{c.hit_die}</span>}
                        {isSelected && <span aria-hidden="true" className="text-[7px] text-amber-400">◆</span>}
                      </span>
                    </div>
                    <div className="text-[10.5px] font-serif italic text-stone-300/85">
                      {clsAtm.disciplineLabel}
                      {c.saving_throws && c.saving_throws.length > 0 && (
                        <span className="not-italic font-mono text-[10px] text-stone-400">
                          {' '}· {c.saving_throws.join(', ')}
                        </span>
                      )}
                    </div>
                    {c.summary && (
                      <div className="text-xs font-serif text-stone-300/90 line-clamp-2 leading-relaxed">
                        {c.summary}
                      </div>
                    )}
                  </div>

                  <div className="relative z-10 flex items-center justify-between pt-2.5 border-t border-stone-700/45 text-[11.5px] font-sans">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        dispatch({ type: 'SELECT_CLASS', payload: c.id });
                      }}
                      className={`font-medium transition-colors cursor-pointer ${
                        isSelected ? 'text-amber-300' : 'text-stone-200 hover:text-amber-200'
                      }`}
                    >
                      {isSelected ? 'Selected' : 'Choose Class'}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openInspector(c);
                      }}
                      className="text-stone-300/90 hover:text-amber-200 flex items-center gap-1 transition-colors cursor-pointer"
                      title="Inspect full class features & spell progression in rulebook"
                    >
                      <BookOpen className="w-3 h-3" />
                      <span>Inspect</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Automated Class Proficiencies, Skills & Progression Preview */}
          {selectedClass && (
            <div className="rounded-md border border-stone-800/85 bg-[#0e0c0a] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-stone-800/75 pb-3">
                <div className="space-y-0.5">
                  <h3 className="font-fantasy text-sm font-medium text-amber-200 tracking-wide">
                    {selectedClass.title} · Level {derived.level} Ledger
                  </h3>
                  <p className="text-xs font-serif italic text-stone-400">
                    {[
                      derived.rules.classProg.armorProficiencies.length > 0
                        ? `Armor: ${derived.rules.classProg.armorProficiencies.join(', ')}`
                        : 'Armor: None',
                      derived.rules.classProg.weaponProficiencies.length > 0
                        ? `Weapons: ${derived.rules.classProg.weaponProficiencies.join(', ')}`
                        : '',
                      derived.rules.classProg.toolProficiencies.length > 0
                        ? `Tools: ${derived.rules.classProg.toolProficiencies.join(', ')}`
                        : ''
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-stone-300">
                  {derived.cantripsKnown > 0 && (
                    <span className="text-violet-200">{derived.cantripsKnown} Cantrips</span>
                  )}
                  {derived.spellsKnown !== null && derived.spellsKnown > 0 && (
                    <span className="text-violet-200">{derived.spellsKnown} Known</span>
                  )}
                  {derived.preparedSpellLimit !== null && (
                    <span className="text-violet-200">Prepare {derived.preparedSpellLimit}</span>
                  )}
                  {derived.classOptionsKnown > 0 && (
                    <span className="text-cyan-200">
                      {derived.classOptionsKnown} {derived.classOptionsLabel || 'Options'}
                    </span>
                  )}
                  {derived.rules.classProg.resources.map(res => (
                    <span key={res.label} className="text-stone-300">
                      {res.label}: <span className="text-amber-200">{res.value}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Class Starting Skill Picker */}
              <div id="builder-section-class-skills" className="scroll-mt-20 space-y-2.5">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-fantasy font-medium text-stone-200 tracking-wide">
                    {derived.rules.classProg.skillChoice.label}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-amber-300">
                    {(state.classSkillChoices || []).filter(s => derived.rules.classProg.skillChoice.from.includes(s)).length} / {derived.rules.classProg.skillChoice.count} selected
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {derived.rules.classProg.skillChoice.from.map(sk => {
                    const active = (state.classSkillChoices || []).includes(sk);
                    return (
                      <button
                        type="button"
                        key={sk}
                        onClick={() =>
                          dispatch({
                            type: 'TOGGLE_CLASS_SKILL',
                            payload: { skill: sk, max: derived.rules.classProg.skillChoice.count }
                          })
                        }
                        className={`px-2.5 py-1 rounded-sm text-[11px] font-sans font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-400 text-stone-950 border-amber-300 font-semibold'
                            : 'bg-[#13110e] text-stone-300 border-stone-800 hover:border-amber-600/60 hover:text-amber-100'
                        }`}
                      >
                        {sk}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Flexible Spellcasting Ability Choice (Warlock / Tamer) */}
          {selectedClass && derived.allowsSpellcastingChoice && (
            <div className="rounded-md border border-violet-800/45 bg-[#121016] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="font-fantasy text-sm font-medium text-violet-200 tracking-wide">
                  {selectedClass.title} Spellcasting Ability
                </h3>
                <p className="text-xs font-serif italic text-stone-400">
                  Select Intelligence, Wisdom, or Charisma as your primary spellcasting modifier.
                </p>
              </div>
              <div className="inline-flex items-center p-0.5 rounded-sm bg-[#0c0a0e] border border-stone-800/90 shrink-0">
                {(['int', 'wis', 'cha'] as AbilityKey[]).map(ab => {
                  const active = (derived.spellcastingAbility || 'cha') === ab;
                  return (
                    <button
                      type="button"
                      key={ab}
                      onClick={() => dispatch({ type: 'SET_SPELLCASTING_ABILITY', payload: ab })}
                      className={`px-3.5 py-1.5 rounded-xs text-xs font-mono font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-violet-400 text-stone-950'
                          : 'text-stone-400 hover:text-violet-100'
                      }`}
                    >
                      {ab.toUpperCase()}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional Campaign & Patron Deity Selector */}
          <div id="builder-section-deity" className="scroll-mt-20 rounded-md border border-stone-800/85 bg-[#0e0c0a] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <PantheonCrest className="w-4 h-4 text-amber-300/85 shrink-0" />
                <div>
                  <h3 className="font-fantasy text-sm font-medium text-stone-100 tracking-wide">
                    Campaign Setting &amp; Patron Deity (Optional)
                  </h3>
                  <p className="text-xs font-serif italic text-stone-400">
                    {selectedClass?.title.toLowerCase() === 'warlock'
                      ? 'Optional divine allegiance by realm. Your mechanical Warlock Otherworldly Patron is selected in Step 3.'
                      : 'Select a campaign realm and patron deity to surface aligned Cleric Domains and Paladin Oaths in Step 3.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 self-start sm:self-auto">
                {selectedDeity && (
                  <>
                    <button
                      type="button"
                      onClick={() => openInspector(selectedDeity)}
                      className="text-xs font-sans text-amber-300 hover:text-amber-100 underline underline-offset-4 decoration-amber-500/35 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Inspect {selectedDeity.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'SELECT_DEITY', payload: null })}
                      className="text-xs font-sans text-stone-400 hover:text-stone-200 underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Clear
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5 space-y-1">
                <label className="text-[11px] font-sans text-stone-400 block">Campaign World</label>
                <select
                  value={state.campaignId || ''}
                  onChange={e => dispatch({ type: 'SELECT_CAMPAIGN', payload: e.target.value || null })}
                  className="w-full bg-[#13110e] border border-stone-800/90 rounded-sm px-3 py-2 text-xs font-sans text-stone-200 focus:border-amber-500/70 focus:outline-none cursor-pointer"
                >
                  <option value="">Any / Unspecified Realm ({allDeities.length})</option>
                  <option value="curse-of-strahd">Curse of Strahd (Barovia)</option>
                  <option value="ra-golvek">Ra Gol&apos;vek</option>
                  <option value="vyrun">Vyrun</option>
                </select>
              </div>

              <div className="sm:col-span-7 space-y-1">
                <label className="text-[11px] font-sans text-stone-400 block">
                  Search Patron Deity or Domain{' '}
                  <span className="font-mono tabular-nums text-stone-500">({filteredDeities.length})</span>
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={deitySearch}
                    onChange={e => setDeitySearch(e.target.value)}
                    placeholder="Filter by deity name, pantheon, or domain (e.g. Dawn, Grave)..."
                    className="w-full bg-[#13110e] border border-stone-800/90 rounded-sm pl-8 pr-3 py-2 text-xs font-sans text-stone-200 placeholder-stone-500 focus:border-amber-500/70 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="max-h-56 overflow-y-auto rounded-md border border-stone-800/85 bg-[#100e0c] divide-y divide-stone-800/55">
              {filteredDeities.length === 0 ? (
                <div className="p-4 text-center text-xs font-serif italic text-stone-400">
                  No deities match &ldquo;{deitySearch}&rdquo;.
                </div>
              ) : (
                filteredDeities.map(d => {
                  const isChosen = selectedDeity?.id === d.id;
                  const forbidden = Boolean(d.worship_forbidden);
                  const dAtm = isChosen ? resolveDeityAtmosphere(d) : null;
                  return (
                    <div
                      key={d.id}
                      className={`px-3.5 py-2 flex items-center justify-between gap-3 text-xs transition-colors ${
                        isChosen && dAtm
                          ? `${dAtm.palette.activeRowClass} ring-1 ring-inset`
                          : forbidden
                          ? 'opacity-65 bg-[#0c090a]'
                          : 'hover:bg-[#171411]'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={forbidden}
                        onClick={() => dispatch({ type: 'SELECT_DEITY', payload: isChosen ? null : d.id })}
                        className={`flex-1 min-w-0 text-left flex items-center justify-between gap-2 ${
                          forbidden ? 'cursor-not-allowed' : 'cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <DeitySymbolCrest deity={d} size="xs" decorative />
                          <div className="min-w-0">
                            <div className="flex items-baseline gap-1.5">
                              {forbidden && <ForbiddenSigil className="w-3.5 h-3.5 text-rose-400 shrink-0 self-center" />}
                              <span
                                className={`font-fantasy font-medium truncate ${
                                  isChosen ? 'text-amber-100' : forbidden ? 'text-rose-300' : 'text-stone-100'
                                }`}
                              >
                                {d.title}
                              </span>
                              <span className="text-[11px] font-serif italic text-stone-400 truncate">
                                · {d.pantheon || getCampaignDisplayName(d.campaign_id)}
                              </span>
                            </div>
                            <div className="text-[11px] font-sans text-stone-400 truncate mt-0.5">
                              {d.alignment || 'Unaligned'}
                              {d.domains && d.domains.length > 0 ? ` · ${d.domains.join(', ')}` : ''}
                              {forbidden ? ' · Worship Forbidden' : ''}
                            </div>
                          </div>
                        </div>
                        {isChosen && (
                          <span className="text-amber-300 font-mono text-[10.5px] shrink-0 flex items-center gap-1">
                            <Check className="w-3 h-3" /> Sworn
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openInspector(d)}
                        title={`Inspect ${d.title}`}
                        className="p-1.5 rounded-sm text-stone-400 hover:text-amber-200 hover:bg-stone-800/80 transition-colors cursor-pointer shrink-0"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {selectedDeity && (() => {
              const chosenAtm = resolveDeityAtmosphere(selectedDeity);
              return (
                <div className="relative overflow-hidden rounded-md border border-stone-800/90 p-4 sm:p-5">
                  <DeityBackdropLayer
                    key={selectedDeity.id}
                    atmosphere={chosenAtm}
                    variant="profile"
                  />
                  <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-4 drop-shadow-[0_1px_5px_rgba(0,0,0,0.92)]">
                    <div className="relative flex items-center justify-center shrink-0 self-start sm:self-center">
                      <EngravedMotifSvg
                        motif={chosenAtm.motif}
                        accent={chosenAtm.palette.accentHex}
                        secondary={chosenAtm.palette.secondaryHex}
                        className="pointer-events-none absolute w-24 h-24 opacity-65"
                      />
                      <div className={`relative z-10 p-1 rounded-full bg-[#0d0b09]/92 ring-1 ${chosenAtm.palette.collarRingClass}`}>
                        <DeitySymbolCrest deity={selectedDeity} size="md" decorative />
                      </div>
                    </div>

                    <div className="min-w-0 space-y-1 text-xs font-sans">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="font-fantasy text-base font-medium text-stone-50">
                          {selectedDeity.title}
                        </span>
                        {selectedDeity.pantheon && (
                          <>
                            <span aria-hidden="true" className="text-stone-500">·</span>
                            <span className="text-stone-200">{selectedDeity.pantheon}</span>
                          </>
                        )}
                        <span aria-hidden="true" className="text-stone-500">·</span>
                        <span className={`font-serif italic ${chosenAtm.palette.labelClass}`}>
                          {chosenAtm.atmosphereLabel}
                        </span>
                      </div>

                      {selectedDeity.symbol && (
                        <p className="font-serif italic text-stone-200/95">
                          Holy Symbol: {selectedDeity.symbol}
                        </p>
                      )}

                      <div className="text-[11.5px] text-stone-300 flex flex-wrap gap-x-2 gap-y-0.5">
                        {selectedDeity.domains && selectedDeity.domains.length > 0 && (
                          <span>
                            Domains: <strong className="text-amber-200 font-medium">{selectedDeity.domains.join(', ')}</strong>
                          </span>
                        )}
                        {selectedDeity.recommended_oaths && selectedDeity.recommended_oaths.length > 0 && (
                          <>
                            {selectedDeity.domains && selectedDeity.domains.length > 0 && (
                              <span aria-hidden="true" className="text-stone-500">·</span>
                            )}
                            <span>
                              Aligned Paths:{' '}
                              <span className="text-stone-100">
                                {selectedDeity.recommended_oaths
                                  .map(o => resolveDeityOathEntry(o, selectedClass?.title)?.title || o)
                                  .join(', ')}
                              </span>
                            </span>
                          </>
                        )}
                      </div>

                      {state.alignment && selectedDeity.alignment &&
                        ((state.alignment.includes('Good') && selectedDeity.alignment.includes('Evil')) ||
                          (state.alignment.includes('Evil') && selectedDeity.alignment.includes('Good'))) && (
                        <div className="mt-1.5 text-[11px] text-amber-200 bg-[#1a140c]/90 border border-amber-700/50 rounded-sm px-2.5 py-1.5">
                          Alignment Note: Your hero is <strong>{state.alignment}</strong> while {selectedDeity.title} is <strong>{selectedDeity.alignment}</strong>—confirm with your DM how your vows reconcile this tension.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="flex justify-between pt-4 border-t border-stone-800/80">
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_STEP', payload: 1 })}
              className="px-4 py-2 rounded-sm text-xs font-sans text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
            >
              ← Back
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_STEP', payload: 3 })}
              disabled={!selectedClass}
              className={`px-5 py-2.5 rounded-sm text-xs font-sans font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedClass
                  ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                  : 'bg-stone-800/80 text-stone-500 cursor-not-allowed'
              }`}
            >
              <span>{selectedClass?.title.toLowerCase() === 'warlock' ? 'Continue to Patron' : selectedClass?.title.toLowerCase() === 'cleric' ? 'Continue to Domain' : 'Continue to Archetype'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Archetype / Otherworldly Patron & Fighting Style */}
      {state.step === 3 && (
        <div className="folio-sheet border border-stone-800/85 rounded-md p-5 md:p-7 space-y-6">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-stone-800/75">
              <div className="space-y-1">
                <div className="text-[11px] font-mono text-amber-300/85">03 · Specialization</div>
                <h2 className="font-fantasy text-xl sm:text-2xl font-medium text-stone-100 tracking-tight">
                  {`${getSubclassTerminology(selectedClass?.title).singular} & Fighting Style`}
                </h2>
                <p className="text-sm font-serif italic text-stone-400">
                  {getSubclassTerminology(selectedClass?.title).unlockHint || `Specializations for ${selectedClass?.title || 'your class'}.`}
                </p>
              </div>

              {subclasses.length > 4 && (
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder={getSubclassTerminology(selectedClass?.title).filterPlaceholder}
                    value={subclassSearch}
                    onChange={(e) => setSubclassSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 rounded-sm bg-[#0e0c0a] border border-stone-800/90 text-xs font-sans text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-500/70"
                  />
                </div>
              )}
            </div>

            {subclasses.length > 0 ? (
              <div className="border border-stone-800/85 rounded-md overflow-hidden bg-stone-800/55 grid grid-cols-1 sm:grid-cols-2 gap-px max-h-[440px] overflow-y-auto">
                {filteredSubclasses.map(sub => {
                  const isSelected = selectedSubclass?.id === sub.id;
                  const isDeityAligned = isSubclassAlignedWithDeity(sub, selectedDeity);
                  const subAtm = resolveSubclassAtmosphere(sub, selectedClass);
                  return (
                    <div
                      key={sub.id}
                      onClick={() => dispatch({ type: 'SELECT_SUBCLASS', payload: isSelected ? null : sub.id })}
                      className={`group relative overflow-hidden p-4 min-h-[138px] text-left flex flex-col justify-between gap-3 cursor-pointer transition-colors ${
                        subAtm.fallbackBgClass
                      } ${
                        isSelected
                          ? `ring-1 ring-inset ${subAtm.selectedRingClass}`
                          : isDeityAligned
                          ? 'ring-1 ring-inset ring-amber-500/35'
                          : ''
                      }`}
                    >
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-0 ${subAtm.flipped ? '-scale-x-100' : ''}`}
                      >
                        <SafePlateImage
                          src={subAtm.plate.src}
                          alt=""
                          lazy
                          className={`w-full h-full object-cover ${subAtm.objectPos} transition-all duration-500 ease-out group-hover:scale-[1.05] ${
                            isSelected
                              ? 'opacity-54'
                              : isDeityAligned
                              ? 'opacity-[0.34] group-hover:opacity-[0.48]'
                              : 'opacity-[0.24] group-hover:opacity-[0.42]'
                          }`}
                        />
                      </div>
                      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${subAtm.washClass}`} />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d0b09] via-[#0d0b09]/78 to-[#0d0b09]/70"
                      />

                      <div className="relative z-10 space-y-1 drop-shadow-[0_1px_4px_rgba(0,0,0,0.92)]">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className={`font-fantasy font-medium text-[14.5px] transition-colors ${
                            isSelected ? 'text-amber-100' : 'text-stone-100 group-hover:text-amber-100'
                          }`}>
                            {sub.title}
                          </div>
                          {isSelected ? (
                            <span className="text-amber-300 text-[10px] font-mono shrink-0 flex items-center gap-1">
                              <span aria-hidden="true" className="text-[7px]">◆</span> Selected
                            </span>
                          ) : isDeityAligned ? (
                            <span className="text-amber-300/95 text-[11px] font-serif italic shrink-0">
                              ◆ {selectedDeity?.title}
                            </span>
                          ) : null}
                        </div>
                        <div className={`text-[10.5px] font-serif italic ${isSelected ? subAtm.accentTextClass : 'text-stone-300/80'}`}>
                          {subAtm.disciplineLabel}
                        </div>
                        {sub.summary && (
                          <div className="text-xs font-serif text-stone-300/90 mt-1 line-clamp-2 leading-relaxed">
                            {sub.summary}
                          </div>
                        )}
                      </div>

                      <div className="relative z-10 flex items-center justify-between pt-2.5 border-t border-stone-700/45 text-[11.5px] font-sans">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch({ type: 'SELECT_SUBCLASS', payload: isSelected ? null : sub.id });
                          }}
                          className={`font-medium transition-colors cursor-pointer ${
                            isSelected ? 'text-amber-300' : 'text-stone-200 hover:text-amber-100'
                          }`}
                        >
                          {isSelected
                            ? 'Selected'
                            : selectedClass?.title.toLowerCase() === 'warlock'
                            ? 'Choose Patron'
                            : selectedClass?.title.toLowerCase() === 'cleric'
                            ? 'Choose Domain'
                            : 'Choose Archetype'}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openInspector(sub);
                          }}
                          className="text-stone-300/90 hover:text-amber-200 flex items-center gap-1 transition-colors cursor-pointer"
                          title="Read tenets, archetype spells, and mechanics in rulebook"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>Inspect</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-6 text-center text-stone-400 rounded-md bg-[#0e0c0a] border border-stone-800/85 text-xs font-serif italic">
                No specific archetype required at 1st level for {selectedClass?.title || 'this class'}. You can choose a Fighting Style below or proceed to Background.
              </div>
            )}
          </div>

          {/* Unlocked Subclass Domain / Oath / Patron Spells Preview */}
          {selectedSubclass && derived.rules.subclassSpellsUnlocked.length > 0 && (
            <div className="rounded-md border border-violet-800/45 bg-[#121016] p-4 space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs border-b border-violet-900/35 pb-2">
                <span className="font-fantasy font-medium text-violet-200 tracking-wide">
                  {selectedSubclass.title} · Bonus Spells (Lv {derived.level})
                </span>
                <span className="text-[10.5px] font-serif italic text-violet-300/85">Always prepared on sheet</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {derived.rules.subclassSpellsUnlocked.map(sp =>
                  sp.entry ? (
                    <button
                      key={sp.name}
                      type="button"
                      onClick={() => openInspector(sp.entry!)}
                      className="px-2.5 py-1 rounded-xs bg-[#0d0b10] hover:bg-[#191522] border border-violet-800/50 hover:border-violet-400/70 text-[11.5px] font-serif text-violet-200 hover:text-stone-50 transition-colors cursor-pointer"
                      title={`Inspect ${sp.entry.title}`}
                    >
                      {sp.name}
                    </button>
                  ) : (
                    <span
                      key={sp.name}
                      className="px-2.5 py-1 rounded-xs bg-[#0d0b10] border border-violet-800/40 text-[11.5px] font-serif text-violet-200/90"
                    >
                      {sp.name}
                    </span>
                  )
                )}
              </div>
            </div>
          )}

          {/* Fighting Styles Picker (30 archive styles) */}
          <div id="builder-section-fighting-style" className="scroll-mt-20 rounded-md border border-stone-800/85 bg-[#0e0c0a] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-stone-800/75 pb-3">
              <div className="flex items-start gap-2.5">
                <Swords className="w-4 h-4 text-amber-300/90 mt-0.5 shrink-0" />
                <div className="space-y-0.5">
                  <h3 className="font-fantasy text-sm font-medium text-stone-100 tracking-wide">
                    Fighting Style ·{' '}
                    <span className="font-mono text-xs tabular-nums text-amber-300">
                      {derived.rules.grantsFightingStyleCount > 0 ? `${derived.rules.grantsFightingStyleCount} Granted` : 'Optional'}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-stone-500"> · {fightingStyles.length} styles</span>
                  </h3>
                  <p className="text-xs font-serif italic text-stone-400">
                    {derived.rules.grantsFightingStyleCount > 0
                      ? 'Active Fighting Style combat & AC modifiers apply automatically to your sheet.'
                      : 'Granted at Fighter Lv1, Paladin Lv1, Ranger/Warden Lv2, or via Fighting Initiate feat.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {selectedFightingStyle && (
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'SELECT_FIGHTING_STYLE', payload: null })}
                    className="text-xs font-sans text-rose-300 hover:text-rose-100 underline underline-offset-4 decoration-rose-500/40 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Clear Style
                  </button>
                )}
                <div className="relative w-full sm:w-52">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Filter styles..."
                    value={styleSearch}
                    onChange={(e) => setStyleSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 rounded-sm bg-[#13110e] border border-stone-800/90 text-xs font-sans text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-500/70"
                  />
                </div>
              </div>
            </div>

            <div className="border border-stone-800/85 rounded-md overflow-hidden bg-stone-800/55 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px max-h-64 overflow-y-auto">
              {filteredStyles.map(style => {
                const isSelected = state.selectedFightingStyleId === style.id;
                return (
                  <div
                    key={style.id}
                    onClick={() =>
                      dispatch({ type: 'SELECT_FIGHTING_STYLE', payload: isSelected ? null : style.id })
                    }
                    className={`p-3.5 transition-colors flex flex-col justify-between gap-2.5 cursor-pointer group ${
                      isSelected
                        ? 'bg-[#1c1711] ring-1 ring-inset ring-amber-400/55'
                        : 'bg-[#12100e] hover:bg-[#171411]'
                    }`}
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <div className={`font-fantasy font-medium text-xs truncate ${
                          isSelected ? 'text-amber-100' : 'text-stone-100 group-hover:text-amber-200'
                        }`}>
                          {style.title}
                        </div>
                        {isSelected && <span aria-hidden="true" className="text-[7px] text-amber-400 shrink-0">◆</span>}
                      </div>
                      {style.summary && (
                        <p className="text-[11.5px] font-serif text-stone-400 line-clamp-2 mt-1 leading-relaxed">{style.summary}</p>
                      )}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-stone-800/65 text-[11px] font-sans">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          dispatch({ type: 'SELECT_FIGHTING_STYLE', payload: isSelected ? null : style.id });
                        }}
                        className={`font-medium cursor-pointer ${
                          isSelected ? 'text-amber-300' : 'text-stone-300 hover:text-amber-100'
                        }`}
                      >
                        {isSelected ? 'Selected' : 'Choose Style'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openInspector(style);
                        }}
                        className="text-stone-400 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
                      >
                        <BookOpen className="w-3 h-3" />
                        <span>Inspect</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-between pt-4 border-t border-stone-800/80">
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_STEP', payload: 2 })}
              className="px-4 py-2 rounded-sm text-xs font-sans text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
            >
              ← Back
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_STEP', payload: 4 })}
              className="px-5 py-2.5 rounded-sm text-xs font-sans font-semibold bg-amber-400 text-stone-950 hover:bg-amber-300 flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Continue to Background &amp; Options</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Background, Class Options & Spellbook */}
      {state.step === 4 && (
        <div className="folio-sheet border border-stone-800/85 rounded-md p-5 md:p-7 space-y-6">
          {/* Backgrounds */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-stone-800/75">
              <div className="space-y-1">
                <div className="text-[11px] font-mono text-amber-300/85">04 · History &amp; Grimoire</div>
                <h2 className="font-fantasy text-xl sm:text-2xl font-medium text-stone-100 tracking-tight">
                  Background, Class Options &amp; Spells
                </h2>
                <p className="text-sm font-serif italic text-stone-400">
                  Choose your background, plus class invocations, exploits, and spells for your build.
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search backgrounds..."
                  value={backgroundSearch}
                  onChange={(e) => setBackgroundSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-sm bg-[#0e0c0a] border border-stone-800/90 text-xs font-sans text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-500/70"
                />
              </div>
            </div>

            {/* Illustrated Oil-Plate Background Specimen Grid */}
            <div className="border border-stone-800/85 rounded-md overflow-hidden bg-stone-800/55 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px max-h-[420px] overflow-y-auto">
              {filteredBackgrounds.map(b => {
                const isSelected = selectedBackground?.id === b.id;
                const bgAtm = resolveBackgroundAtmosphere(b);
                return (
                  <div
                    key={b.id}
                    onClick={() => dispatch({ type: 'SELECT_BACKGROUND', payload: b.id })}
                    className={`group relative overflow-hidden p-4 min-h-[138px] text-left flex flex-col justify-between gap-3 cursor-pointer transition-colors ${
                      bgAtm.fallbackBgClass
                    } ${isSelected ? `ring-1 ring-inset ${bgAtm.selectedRingClass}` : ''}`}
                  >
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 ${bgAtm.flipped ? '-scale-x-100' : ''}`}
                    >
                      <SafePlateImage
                        src={bgAtm.plate.src}
                        alt=""
                        lazy
                        className={`w-full h-full object-cover ${bgAtm.objectPos} transition-all duration-500 ease-out group-hover:scale-[1.06] ${
                          isSelected
                            ? 'opacity-56'
                            : 'opacity-[0.28] group-hover:opacity-[0.46]'
                        }`}
                      />
                    </div>
                    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${bgAtm.washClass}`} />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d0b09] via-[#0d0b09]/76 to-[#0d0b09]/68"
                    />

                    <div className="relative z-10 space-y-1 drop-shadow-[0_1px_4px_rgba(0,0,0,0.92)]">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className={`font-fantasy font-medium text-[14.5px] truncate transition-colors ${
                          isSelected ? 'text-amber-100' : 'text-stone-100 group-hover:text-amber-100'
                        }`}>
                          {b.title}
                        </div>
                        {isSelected && (
                          <span className="text-amber-300 text-[10px] font-mono shrink-0 flex items-center gap-1">
                            <span aria-hidden="true" className="text-[7px]">◆</span> Selected
                          </span>
                        )}
                      </div>
                      <div className={`text-[10.5px] font-serif italic ${isSelected ? bgAtm.accentTextClass : 'text-stone-300/80'}`}>
                        {bgAtm.disciplineLabel}
                      </div>
                      {b.summary && (
                        <div className="text-xs font-serif text-stone-300/90 mt-1 line-clamp-2 leading-relaxed">
                          {b.summary}
                        </div>
                      )}
                    </div>

                    <div className="relative z-10 flex items-center justify-between pt-2.5 border-t border-stone-700/45 text-[11.5px] font-sans">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          dispatch({ type: 'SELECT_BACKGROUND', payload: b.id });
                        }}
                        className={`font-medium transition-colors cursor-pointer ${
                          isSelected ? 'text-amber-300' : 'text-stone-200 hover:text-amber-100'
                        }`}
                      >
                        {isSelected ? 'Selected' : 'Choose Origin'}
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openInspector(b);
                        }}
                        className="text-stone-300/90 hover:text-amber-200 flex items-center gap-1 transition-colors cursor-pointer"
                        title="Inspect background narrative features"
                      >
                        <BookOpen className="w-3 h-3" />
                        <span>Inspect</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Automated Background Benefits & Choices */}
            {derived.rules.bgProfile && (
              <div id="builder-section-bg-skills" className="scroll-mt-20 rounded-md border border-stone-800/85 bg-[#0e0c0a] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-stone-800/75 pb-3">
                  <div className="space-y-0.5">
                    <h3 className="font-fantasy text-sm font-medium text-amber-200 tracking-wide">
                      {derived.rules.bgProfile.title} · Background Benefits
                    </h3>
                    <p className="text-xs font-serif italic text-stone-400">
                      {[
                        derived.rules.bgProfile.fixedSkills.length > 0
                          ? `Auto Skills: ${derived.rules.bgProfile.fixedSkills.join(', ')}`
                          : '',
                        derived.rules.bgProfile.tools.length > 0
                          ? `Tools: ${derived.rules.bgProfile.tools.join(', ')}`
                          : '',
                        derived.rules.bgProfile.languages.length > 0
                          ? `Languages: ${derived.rules.bgProfile.languages.join(', ')}`
                          : ''
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Choose your background skill proficiencies below.'}
                    </p>
                  </div>

                  {derived.rules.bgProfile.equipment.length > 0 && (
                    <label className="inline-flex items-center gap-2 text-xs font-sans text-stone-300 hover:text-amber-100 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={state.applyBackgroundGear}
                        onChange={() => dispatch({ type: 'TOGGLE_APPLY_BACKGROUND_GEAR' })}
                        className="rounded-xs border-stone-700 text-amber-400 bg-[#14120f] focus:ring-0 cursor-pointer"
                      />
                      <span>Include Starting Gear ({derived.rules.bgProfile.equipment.length})</span>
                    </label>
                  )}
                </div>

                {derived.rules.bgProfile.skillChoices.map(pool => {
                  const pickedInPool = (state.backgroundSkillChoices || []).filter(s =>
                    pool.from.includes(s)
                  );
                  const totalBgMax = derived.rules.bgProfile!.skillChoices.reduce(
                    (acc, c) => acc + c.count,
                    0
                  );
                  return (
                    <div key={pool.id} className="space-y-2">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-fantasy font-medium text-stone-200 tracking-wide">{pool.label}</span>
                        <span className="font-mono tabular-nums text-[11px] text-amber-300">
                          {Math.min(pickedInPool.length, pool.count)} / {pool.count} selected
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {pool.from.map(sk => {
                          const active = (state.backgroundSkillChoices || []).includes(sk);
                          return (
                            <button
                              type="button"
                              key={sk}
                              onClick={() =>
                                dispatch({
                                  type: 'TOGGLE_BACKGROUND_SKILL',
                                  payload: {
                                    skill: sk,
                                    max: totalBgMax,
                                    groupPool: pool.from,
                                    groupMax: pool.count
                                  }
                                })
                              }
                              className={`px-2.5 py-1 rounded-sm text-[11px] font-sans font-medium border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-amber-400 text-stone-950 border-amber-300 font-semibold'
                                  : 'bg-[#13110e] text-stone-300 border-stone-800 hover:border-amber-600/60 hover:text-amber-100'
                              }`}
                            >
                              {sk}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Class Options Pool (Invocations, Maneuvers, Metamagic, Disciplines, etc.) */}
          {classOptionsForClass.length > 0 && (
            <div id="builder-section-class-options" className="scroll-mt-20 rounded-md border border-stone-800/85 bg-[#0e0c0a] p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-stone-800/75 pb-3">
                <div className="flex items-start gap-2.5">
                  <ArcaneSigil className="w-4 h-4 text-cyan-300/90 mt-0.5 shrink-0" />
                  <div className="space-y-0.5">
                    <h3 className="font-fantasy text-sm font-medium text-stone-100 tracking-wide">
                      {selectedClass?.title} {derived.classOptionsLabel || 'Class Options'}{' '}
                      <span className="font-mono text-xs tabular-nums text-cyan-300">
                        · {selectedClassOptions.length}
                        {derived.classOptionsKnown > 0 ? `/${derived.classOptionsKnown}` : ''} selected
                      </span>
                      <span className="font-mono text-xs tabular-nums text-stone-500"> · {classOptionsForClass.length} available</span>
                    </h3>
                    <p className="text-xs font-serif italic text-stone-400">
                      {derived.classOptionsKnown > 0
                        ? `At Level ${derived.level}, your build knows ${derived.classOptionsKnown} ${derived.classOptionsLabel || 'options'}.`
                        : `Sorted by level prerequisite. Options above Level ${derived.level} remain dimmed until unlocked.`}
                    </p>
                  </div>
                </div>

                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Filter class options..."
                    value={classOptSearch}
                    onChange={(e) => setClassOptSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 rounded-sm bg-[#13110e] border border-stone-800/90 text-xs font-sans text-stone-200 placeholder-stone-500 focus:outline-none focus:border-cyan-500/70"
                  />
                </div>
              </div>

              {classOptionPools.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5 pb-1">
                  <button
                    type="button"
                    onClick={() => setClassOptPoolFilter('all')}
                    className={`px-2.5 py-1 rounded-sm text-[11px] font-sans font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      classOptPoolFilter === 'all'
                        ? 'bg-[#121d21] border-cyan-500/60 text-cyan-200'
                        : 'bg-[#13110e] border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
                    }`}
                  >
                    All Pools <span className="font-mono tabular-nums text-[10px] opacity-80 ml-1">{classOptionsForClass.length}</span>
                  </button>
                  {classOptionPools.map(pool => (
                    <button
                      key={pool.key}
                      type="button"
                      onClick={() => setClassOptPoolFilter(pool.key)}
                      className={`px-2.5 py-1 rounded-sm text-[11px] font-sans font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        classOptPoolFilter === pool.key
                          ? 'bg-[#121d21] border-cyan-500/60 text-cyan-200'
                          : 'bg-[#13110e] border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
                      }`}
                    >
                      {pool.label} <span className="font-mono tabular-nums text-[10px] opacity-80 ml-1">{pool.count}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="border border-stone-800/85 rounded-md overflow-hidden bg-stone-800/55 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px max-h-68 overflow-y-auto">
                {filteredClassOptions.map(opt => {
                  const isSelected = state.selectedClassOptionIds.includes(opt.id);
                  const minLvl = opt.min_level ?? 1;
                  const isUnlocked = derived.level >= minLvl;
                  return (
                    <div
                      key={opt.id}
                      className={`p-3 transition-colors flex flex-col justify-between gap-2 ${
                        isSelected
                          ? 'bg-[#121c20] ring-1 ring-inset ring-cyan-400/55'
                          : isUnlocked
                          ? 'bg-[#12100e] hover:bg-[#171411]'
                          : 'bg-[#0e0c0a] opacity-60'
                      }`}
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className={`font-fantasy font-medium text-xs truncate ${
                            isSelected ? 'text-cyan-100' : 'text-stone-100'
                          }`}>
                            {opt.title}
                          </span>
                          {opt.min_level && (
                            <span className={`text-[10px] font-mono tabular-nums shrink-0 ${
                              isUnlocked ? 'text-cyan-300' : 'text-stone-500'
                            }`}>
                              Lv {opt.min_level}
                            </span>
                          )}
                        </div>
                        {opt.prerequisite && (
                          <div className="text-[10.5px] text-amber-300/80 font-serif italic truncate mt-0.5">
                            {opt.prerequisite}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-stone-800/65 text-[11px] font-sans">
                        <button
                          type="button"
                          onClick={() => dispatch({ type: 'TOGGLE_CLASS_OPTION', payload: opt.id })}
                          className={`font-medium cursor-pointer ${
                            isSelected ? 'text-cyan-300' : 'text-stone-300 hover:text-cyan-100'
                          }`}
                        >
                          {isSelected ? 'Remove' : 'Add Option'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openInspector(opt)}
                          className="text-stone-400 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>Inspect</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Spellbook Picker */}
          <div id="builder-section-spells" className="scroll-mt-20 rounded-md border border-stone-800/85 bg-[#0e0c0a] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 border-b border-stone-800/75 pb-3">
              <div className="flex items-start gap-2.5">
                <Wand2 className="w-4 h-4 text-violet-300/90 mt-0.5 shrink-0" />
                <div className="space-y-0.5">
                  <h3 className="font-fantasy text-sm font-medium text-stone-100 tracking-wide">
                    Known &amp; Prepared Grimoire{' '}
                    <span className="font-mono text-xs tabular-nums text-violet-300">
                      · {selectedSpells.filter(s => (s.level ?? 0) === 0).length}
                      {derived.cantripsKnown > 0 ? `/${derived.cantripsKnown}` : ''} cantrips ·{' '}
                      {selectedSpells.filter(s => (s.level ?? 0) > 0).length}
                      {derived.spellsKnown !== null
                        ? `/${derived.spellsKnown} known`
                        : derived.preparedSpellLimit !== null
                        ? `/${derived.preparedSpellLimit} prep`
                        : ' leveled'}
                    </span>
                  </h3>
                  <p className="text-xs font-serif italic text-stone-400">
                    {derived.rules.classProg.hasSpellcastingAtLevel
                      ? 'Budgets read dynamically from your archive class table at Level ' + derived.level + '.'
                      : selectedClass
                      ? `${selectedClass.title} has no class spell slots at Level ${derived.level}${derived.rules.innateSpells.length > 0 ? ' (innate spells still apply).' : '.'}`
                      : 'Add cantrips and leveled spells to your interactive sheet grimoire.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {derived.rules.subclassSpellsUnlocked.length > 0 && (
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm bg-[#14111a] border border-violet-800/45 text-[11px] font-sans text-violet-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={state.includeSubclassSpells}
                      onChange={() => dispatch({ type: 'TOGGLE_INCLUDE_SUBCLASS_SPELLS' })}
                      className="rounded-xs border-violet-700 text-violet-400 bg-[#0d0b10] focus:ring-0 cursor-pointer"
                    />
                    <span>Subclass ({derived.rules.subclassSpellsUnlocked.length})</span>
                  </label>
                )}

                {selectedClass && classMatchedSpellCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setSpellClassOnly(!spellClassOnly)}
                    className={`px-2.5 py-1.5 rounded-sm text-[11px] font-sans font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      spellClassOnly
                        ? 'bg-violet-400 text-stone-950 border-violet-300 font-semibold'
                        : 'bg-[#13110e] text-stone-300 border-stone-800 hover:border-stone-700'
                    }`}
                  >
                    {spellClassOnly ? `${selectedClass.title} (${classMatchedSpellCount})` : 'All Codex Spells'}
                  </button>
                )}

                <select
                  value={spellLevelFilter}
                  onChange={(e) => setSpellLevelFilter(e.target.value === 'all' ? 'all' : parseInt(e.target.value, 10))}
                  className="bg-[#13110e] border border-stone-800/90 rounded-sm px-2.5 py-1.5 text-[11px] font-mono text-stone-200 focus:outline-none focus:border-violet-400/70 cursor-pointer"
                >
                  <option value="all">All Levels</option>
                  <option value={0}>Cantrips (0)</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(l => (
                    <option key={l} value={l}>Level {l}</option>
                  ))}
                </select>

                <div className="relative w-44">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search spells..."
                    value={spellSearch}
                    onChange={(e) => setSpellSearch(e.target.value)}
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-sm bg-[#13110e] border border-stone-800/90 text-xs font-sans text-stone-200 placeholder-stone-500 focus:outline-none focus:border-violet-400/70"
                  />
                </div>
              </div>
            </div>

            {derived.rules.innateSpells.length > 0 && (
              <div className="rounded-sm bg-[#121016] border border-violet-800/40 px-3.5 py-2.5 text-xs text-violet-200 flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10.5px] text-violet-300/90">Innate Magic:</span>
                {derived.rules.innateSpells.map((sp, i) => {
                  const cleanName = sp.name.toLowerCase().replace(/`[^`]*`/g, '').replace(/\([^)]*\)/g, '').replace(/&/g, 'and').replace(/\s+/g, ' ').trim();
                  const spellEntry = allSpells.find(
                    s => s.title.toLowerCase().replace(/&/g, 'and').replace(/\s+/g, ' ').trim() === cleanName
                  );
                  return spellEntry ? (
                    <button
                      key={`${sp.name}_${i}`}
                      type="button"
                      onClick={() => openInspector(spellEntry)}
                      className="font-serif text-violet-200 hover:text-stone-50 underline underline-offset-4 decoration-violet-500/40 transition-colors cursor-pointer"
                      title={`Inspect ${spellEntry.title}`}
                    >
                      {sp.name} <span className="text-[10.5px] text-stone-400">({sp.source})</span>
                    </button>
                  ) : (
                    <span key={`${sp.name}_${i}`} className="font-serif text-violet-200/90">
                      {sp.name} <span className="text-[10.5px] text-stone-400">({sp.source})</span>
                    </span>
                  );
                })}
              </div>
            )}

            <div className="border border-stone-800/85 rounded-md overflow-hidden bg-stone-800/55 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px max-h-72 overflow-y-auto">
              {filteredSpells.map(sp => {
                const isSelected = state.selectedSpellIds.includes(sp.id);
                const isSubclassAuto =
                  state.includeSubclassSpells &&
                  derived.rules.subclassSpellsUnlocked.some(b => b.entry?.id === sp.id);
                const lvlLabel = (sp.level ?? 0) === 0 ? 'Cantrip' : `Lv ${sp.level}`;
                return (
                  <div
                    key={sp.id}
                    className={`p-3 transition-colors flex flex-col justify-between gap-2 ${
                      isSelected || isSubclassAuto
                        ? 'bg-[#171320] ring-1 ring-inset ring-violet-400/55'
                        : 'bg-[#12100e] hover:bg-[#171411]'
                    }`}
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className={`font-fantasy font-medium text-xs truncate ${
                          isSelected || isSubclassAuto ? 'text-violet-100' : 'text-stone-100'
                        }`}>
                          {sp.title}
                        </span>
                        <span className="text-[10px] font-mono tabular-nums text-violet-300/90 shrink-0">
                          {lvlLabel}
                        </span>
                      </div>
                      <div className="text-[11px] font-serif italic text-stone-400 truncate mt-0.5">
                        {sp.school || 'Arcane'}{sp.concentration ? ' · Conc.' : ''}{sp.ritual ? ' · Ritual' : ''}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-stone-800/65 text-[11px] font-sans">
                      {isSubclassAuto && !isSelected ? (
                        <span className="text-violet-300/90 font-serif italic">Always prepared</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => dispatch({ type: 'TOGGLE_SPELL', payload: sp.id })}
                          className={`font-medium cursor-pointer ${
                            isSelected ? 'text-violet-300' : 'text-stone-300 hover:text-violet-100'
                          }`}
                        >
                          {isSelected ? 'Remove' : 'Prepare / Learn'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openInspector(sp)}
                        className="text-stone-400 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
                      >
                        <BookOpen className="w-3 h-3" />
                        <span>Inspect</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-between pt-4 border-t border-stone-800/80">
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_STEP', payload: 3 })}
              className="px-4 py-2 rounded-sm text-xs font-sans text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
            >
              ← Back
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_STEP', payload: 5 })}
              disabled={!selectedBackground}
              className={`px-5 py-2.5 rounded-sm text-xs font-sans font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedBackground
                  ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                  : 'bg-stone-800/80 text-stone-500 cursor-not-allowed'
              }`}
            >
              <span>Continue to Abilities &amp; Feats</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Step 5: Ability Scores & Feats */}
      {state.step === 5 && (
        <div className="folio-sheet border border-stone-800/85 rounded-md p-5 md:p-7 space-y-6">
          <AbilityScorePicker
            state={state}
            derived={derived}
            selectedRace={selectedRace}
            selectedClass={selectedClass}
            onSetMode={(mode) => dispatch({ type: 'SET_ABILITY_MODE', payload: mode })}
            onSetAsiSystem={(sys) => dispatch({ type: 'SET_ASI_SYSTEM', payload: sys })}
            onSetAbility={(ability, score) => dispatch({ type: 'SET_BASE_ABILITY', payload: { ability, score } })}
            onSetAllAbilities={(scores) => dispatch({ type: 'SET_ALL_BASE_ABILITIES', payload: scores })}
            onSetRacialBonus={(type, ability) => dispatch({ type: 'SET_RACIAL_BONUS', payload: { type, ability } })}
            onSetRacialChoiceAbilities={(abs) => dispatch({ type: 'SET_RACIAL_CHOICE_ABILITIES', payload: abs })}
            onSetFeatAbilityChoice={(featId, ability) =>
              dispatch({ type: 'SET_FEAT_ABILITY_CHOICE', payload: { featId, ability } })
            }
            onToggleFeat={(featId) => dispatch({ type: 'TOGGLE_FEAT', payload: featId })}
            onClearFeats={() => dispatch({ type: 'SELECT_FEAT', payload: null })}
            onInspectEntry={openInspector}
            feats={feats}
          />

          {/* Build Readiness Checklist */}
          <div className={`rounded-md border p-4 sm:p-5 space-y-3 ${
            readinessIssues.length === 0
              ? 'border-amber-700/50 bg-[#17130d]'
              : 'border-stone-800/85 bg-[#0e0c0a]'
          }`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs font-sans">
              <div className="flex items-center gap-2 font-medium">
                {readinessIssues.length === 0 ? (
                  <>
                    <Check className="w-4 h-4 text-amber-300" />
                    <span className="font-fantasy text-amber-200 tracking-wide">
                      Build Readiness · All core choices complete
                    </span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4 text-amber-300" />
                    <span className="font-fantasy text-amber-200 tracking-wide">
                      Build Readiness ({readinessIssues.length} open item{readinessIssues.length > 1 ? 's' : ''})
                    </span>
                  </>
                )}
              </div>
              <span className="text-[11px] font-serif italic text-stone-400">
                Optional · You can finalize anytime
              </span>
            </div>

            {readinessIssues.length > 0 && (
              <div className="border border-stone-800/80 rounded-md overflow-hidden bg-stone-800/55 grid grid-cols-1 sm:grid-cols-2 gap-px">
                {readinessIssues.map(issue => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => jumpToStep(issue.step, issue.sectionId)}
                    className="p-3 bg-[#13110e] hover:bg-[#191612] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer group"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-amber-200 group-hover:text-amber-100 truncate">
                        {issue.label}
                      </div>
                      <div className="text-[11px] font-serif italic text-stone-400 truncate">
                        {issue.detail}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-amber-300 shrink-0">
                      0{issue.step} →
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-between pt-4 border-t border-stone-800/80">
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_STEP', payload: 4 })}
              className="px-4 py-2 rounded-sm text-xs font-sans text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
            >
              ← Back to Background
            </button>
            <button
              type="button"
              onClick={handleFinishToSheet}
              className="px-6 py-2.5 rounded-sm text-xs font-sans font-semibold bg-amber-400 text-stone-950 hover:bg-amber-300 flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Open Character Sheet</span>
              <QuillScroll className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Step 6: Final Interactive Sheet & Armory */}
      {state.step === 6 && (
        <InteractiveCharacterSheet
          state={state}
          selectedRace={selectedRace}
          selectedClass={selectedClass}
          selectedSubclass={selectedSubclass}
          selectedBackground={selectedBackground}
          selectedFeats={selectedFeats}
          selectedFightingStyle={selectedFightingStyle}
          selectedClassOptions={selectedClassOptions}
          selectedSpells={effectiveSelectedSpells}
          selectedDeity={selectedDeity}
          derived={derived}
          onSetName={(name) => dispatch({ type: 'SET_NAME', payload: name })}
          onSetGenderOrTitle={(title) => dispatch({ type: 'SET_GENDER_OR_TITLE', payload: title })}
          onSetAlignment={(align) => dispatch({ type: 'SET_ALIGNMENT', payload: align })}
          onSetLevel={(lvl) => dispatch({ type: 'SET_LEVEL', payload: lvl })}
          onSetSpellcastingAbility={(ab) => dispatch({ type: 'SET_SPELLCASTING_ABILITY', payload: ab })}
          onToggleSkill={(skill) => dispatch({ type: 'TOGGLE_SKILL', payload: skill })}
          onToggleSkillExpertise={(skill) => dispatch({ type: 'TOGGLE_SKILL_EXPERTISE', payload: skill })}
          onSetArmor={(armor) => dispatch({ type: 'SET_ARMOR', payload: armor })}
          onToggleShield={() => dispatch({ type: 'TOGGLE_SHIELD' })}
          onSetHpBonus={(bonus) => dispatch({ type: 'SET_HP_BONUS', payload: bonus })}
          onSetCurrentHp={(hp) => dispatch({ type: 'SET_CURRENT_HP', payload: hp })}
          onSetTempHp={(hp) => dispatch({ type: 'SET_TEMP_HP', payload: hp })}
          onToggleSpellSlot={(level, slotIndex) =>
            dispatch({ type: 'TOGGLE_SPELL_SLOT', payload: { level, slotIndex } })
          }
          onSetResourceUsed={(label, used) =>
            dispatch({ type: 'SET_RESOURCE_USED', payload: { label, used } })
          }
          onShortRest={(isPactCaster, shortRestResourceLabels) =>
            dispatch({ type: 'SHORT_REST', payload: { isPactCaster, shortRestResourceLabels } })
          }
          onSpendHitDie={(nextHp) => dispatch({ type: 'SPEND_HIT_DIE', payload: { nextHp } })}
          onLongRest={() => dispatch({ type: 'LONG_REST' })}
          onAddEquipment={(item) => dispatch({ type: 'ADD_EQUIPMENT', payload: item })}
          onRemoveEquipment={(index) => dispatch({ type: 'REMOVE_EQUIPMENT', payload: index })}
          onToggleMagicItem={(itemId) => dispatch({ type: 'TOGGLE_MAGIC_ITEM', payload: itemId })}
          onToggleAttunement={(itemId) => dispatch({ type: 'TOGGLE_ATTUNEMENT', payload: itemId })}
          onRemoveClassOption={(id) => dispatch({ type: 'TOGGLE_CLASS_OPTION', payload: id })}
          onRemoveSpell={(id) => dispatch({ type: 'TOGGLE_SPELL', payload: id })}
          onRemoveFeat={(id) => dispatch({ type: 'TOGGLE_FEAT', payload: id })}
          onClearFightingStyle={() => dispatch({ type: 'SELECT_FIGHTING_STYLE', payload: null })}
          onSetNotes={(notes) => dispatch({ type: 'SET_NOTES', payload: notes })}
          onAddAttack={(atk) => dispatch({ type: 'ADD_ATTACK', payload: atk })}
          onRemoveAttack={(id) => dispatch({ type: 'REMOVE_ATTACK', payload: id })}
          onImportState={(raw) => dispatch({ type: 'LOAD_STATE', payload: raw })}
          onSaveToRoster={() => saveCurrentHeroToRoster(false)}
          onInspectEntry={openInspector}
          onReset={() => dispatch({ type: 'RESET' })}
        />
      )}

      {/* Rulebook Side Drawer Inspector */}
      <RuleInspectorDrawer
        entry={inspectedEntry}
        isOpen={isInspectorOpen}
        onClose={() => setIsInspectorOpen(false)}
        characterLevel={derived.level}
        onSelectOption={(entry) => {
          if (entry.category === 'races') dispatch({ type: 'SELECT_RACE', payload: entry.id });
          else if (entry.category === 'classes') dispatch({ type: 'SELECT_CLASS', payload: entry.id });
          else if (entry.category === 'subclasses') dispatch({ type: 'SELECT_SUBCLASS', payload: entry.id });
          else if (entry.category === 'backgrounds') dispatch({ type: 'SELECT_BACKGROUND', payload: entry.id });
          else if (entry.category === 'fighting-styles') dispatch({ type: 'SELECT_FIGHTING_STYLE', payload: entry.id });
          else if (entry.category === 'class-options') dispatch({ type: 'TOGGLE_CLASS_OPTION', payload: entry.id });
          else if (entry.category === 'spells') dispatch({ type: 'TOGGLE_SPELL', payload: entry.id });
          else if (entry.category === 'feats') dispatch({ type: 'TOGGLE_FEAT', payload: entry.id });
          else if (entry.category === 'items') dispatch({ type: 'TOGGLE_MAGIC_ITEM', payload: entry.id });
          else if (entry.category === 'pantheons') {
            if (entry.campaign_id && entry.campaign_id !== state.campaignId) {
              dispatch({ type: 'SELECT_CAMPAIGN', payload: entry.campaign_id });
            }
            dispatch({ type: 'SELECT_DEITY', payload: entry.id });
          }
          setIsInspectorOpen(false);
        }}
        isSelected={isInspectedSelected}
        onNavigateToEntry={onNavigateToEntry}
      />

    </div>
  );
};
