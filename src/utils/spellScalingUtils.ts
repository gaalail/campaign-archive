import { ArchiveEntry } from '../types/archive';

export interface SpellUpcastInfo {
  baseLevel: number;
  maxLevel: number;
  baseFormula: string | null;
  incrementPerLevel: string | null;
  slotStepDivisor: number;
  baseTargetCount: number | null;
  targetUnit: string | null;
  targetIncrementPerLevel: number | null;
  flatBonusPerSlot: number | null;
  flatBonusUnit: string | null;
  upcastSummary: string | null;
  canScaleSlots: boolean;
  isCantripScaling: boolean;
  cantripScalesTargetsOnly: boolean;
}

const WORD_TO_NUM: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  an: 1,
  a: 1
};

export function formatSlotOrdinal(level: number): string {
  if (level <= 0) return 'Cantrip';
  if (level === 1) return '1st';
  if (level === 2) return '2nd';
  if (level === 3) return '3rd';
  return `${level}th`;
}

function cleanDiceToken(raw: string): string {
  return raw.replace(/\s+/g, '').toLowerCase();
}

function parseSingleDice(expr: string): { count: number; sides: number; flat: number } | null {
  const clean = expr.replace(/\s+/g, '').toLowerCase();
  const m = clean.match(/^(\d*)d(\d+)([+-]\d+)?$/);
  if (!m) return null;
  return {
    count: m[1] ? parseInt(m[1], 10) : 1,
    sides: parseInt(m[2], 10),
    flat: m[3] ? parseInt(m[3], 10) : 0
  };
}

export function combineDiceWithUpcast(
  baseFormula: string | null,
  incrementPerLevel: string | null,
  slotDelta: number,
  slotStepDivisor = 1
): string | null {
  if (!baseFormula && !incrementPerLevel) return null;
  const effectiveSteps =
    slotDelta > 0 && slotStepDivisor > 0 ? Math.floor(slotDelta / slotStepDivisor) : 0;
  if (effectiveSteps <= 0 || !incrementPerLevel) return baseFormula;

  const base = baseFormula ? parseSingleDice(baseFormula) : null;
  const inc = parseSingleDice(incrementPerLevel);

  if (base && inc && base.sides === inc.sides) {
    const totalDice = base.count + inc.count * effectiveSteps;
    const totalFlat = base.flat + inc.flat * effectiveSteps;
    const flatStr = totalFlat > 0 ? `+${totalFlat}` : totalFlat < 0 ? `${totalFlat}` : '';
    return `${totalDice}d${base.sides}${flatStr}`;
  }

  if (baseFormula && inc) {
    const addedDice = inc.count * effectiveSteps;
    const addedFlat = inc.flat * effectiveSteps;
    const flatStr = addedFlat > 0 ? `+${addedFlat}` : addedFlat < 0 ? `${addedFlat}` : '';
    return `${baseFormula} + ${addedDice}d${inc.sides}${flatStr}`;
  }

  return baseFormula;
}

export function getCantripTierIndex(casterLevel: number): number {
  if (casterLevel >= 17) return 3;
  if (casterLevel >= 11) return 2;
  if (casterLevel >= 5) return 1;
  return 0;
}

export function parseSpellUpcastInfo(spell: ArchiveEntry): SpellUpcastInfo | null {
  const baseLevel = Number(spell.level ?? spell.frontmatter?.level ?? 0) || 0;
  const body = (spell.body || '').trim();
  if (!body) return null;

  // Separate main text and Higher-Level paragraph if present
  const higherMatch = body.match(
    /(?:\*\*|__)?(?:At Higher Levels|Using a Higher-Level Spell Slot)(?:\*\*|__)?[.:]?\s*([\s\S]*?)(?:\n#{1,4}\s|\n>\s*\[!|$)/i
  );
  const upcastParagraph = higherMatch
    ? higherMatch[1]
        .replace(/\*\*/g, '')
        .replace(/\s+---\s*$/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    : null;

  const mainText = higherMatch ? body.slice(0, higherMatch.index) : body;

  // Find primary dice expression in main spell body
  const allDiceMatches = Array.from(
    mainText.matchAll(/\b(\d+d\d+(?:\s*[+-]\s*\d+)?)\b/gi)
  ).map(m => cleanDiceToken(m[1]));

  const baseFormula = allDiceMatches[0] || null;

  let incrementPerLevel: string | null = null;
  let slotStepDivisor = 1;
  let baseTargetCount: number | null = null;
  let targetUnit: string | null = null;
  let targetIncrementPerLevel: number | null = null;
  let flatBonusPerSlot: number | null = null;
  let flatBonusUnit: string | null = null;
  let isCantripScaling = false;
  let cantripScalesTargetsOnly = false;

  if (baseLevel === 0) {
    // Check standard cantrip scaling at 5th / 11th / 17th level
    const cantripDamageScale = /increases?\s+by\s+(\d+d\d+)\s+when you reach 5th level/i.exec(body);
    const cantripBeamScale =
      /two\s+beams\s+at\s+5th\s+level.*three\s+beams\s+at\s+11th\s+level.*four\s+beams\s+at\s+17th\s+level/i.test(
        body
      );
    const cantripTargetScale =
      /(?:targets?|creatures?).*increases?\s+by\s+(\d+|one)\s+when you reach 5th level/i.exec(body);

    if (cantripDamageScale) {
      isCantripScaling = true;
      incrementPerLevel = cleanDiceToken(cantripDamageScale[1]);
    } else if (cantripBeamScale) {
      isCantripScaling = true;
      cantripScalesTargetsOnly = true;
      baseTargetCount = 1;
      targetUnit = 'beam';
      targetIncrementPerLevel = 1;
    } else if (cantripTargetScale) {
      isCantripScaling = true;
      cantripScalesTargetsOnly = true;
      baseTargetCount = 1;
      targetUnit = 'target';
      const raw = cantripTargetScale[1].toLowerCase();
      targetIncrementPerLevel = WORD_TO_NUM[raw] ?? (parseInt(raw, 10) || 1);
    }
  } else if (upcastParagraph && baseLevel >= 1) {
    if (/for\s+every\s+two\s+slot\s+levels|for\s+every\s+2\s+slot\s+levels/i.test(upcastParagraph)) {
      slotStepDivisor = 2;
    } else if (/for\s+every\s+three\s+slot\s+levels|for\s+every\s+3\s+slot\s+levels/i.test(upcastParagraph)) {
      slotStepDivisor = 3;
    }

    // Pattern A: "increases by 1d6" / "additional 1d8" / "deals an extra 1d8"
    // Pattern B: "takes 1d6 extra damage" / "1d6 additional damage"
    const diceIncMatch =
      upcastParagraph.match(
        /(?:increases?\s+by|additional|extra|deals?\s+an?\s+extra)\s+(\d+d\d+(?:\s*[+-]\s*\d+)?)/i
      ) ||
      upcastParagraph.match(
        /(\d+d\d+(?:\s*[+-]\s*\d+)?)\s+(?:extra|additional)\s+(?:[a-z]+\s+)?damage/i
      );
    if (diceIncMatch) {
      incrementPerLevel = cleanDiceToken(diceIncMatch[1]);
    }

    // Pattern: "create one more dart", "target one additional creature", "two additional rays"
    const countIncMatch = upcastParagraph.match(
      /(?:create|creates|fire|fires|hurl|hurls|target|targets|affect|affects|summon|summons|additional|more)\s+(one|two|three|\d+)\s+(?:more|additional)\s+([a-z]+)/i
    );
    if (countIncMatch) {
      const rawNum = countIncMatch[1].toLowerCase();
      targetIncrementPerLevel = WORD_TO_NUM[rawNum] ?? (parseInt(rawNum, 10) || 1);
      targetUnit = countIncMatch[2].replace(/s$/, '');
    } else {
      const altCountMatch = upcastParagraph.match(
        /(one|two|three|\d+)\s+additional\s+([a-z]+)/i
      );
      if (altCountMatch) {
        const rawNum = altCountMatch[1].toLowerCase();
        targetIncrementPerLevel = WORD_TO_NUM[rawNum] ?? (parseInt(rawNum, 10) || 1);
        targetUnit = altCountMatch[2].replace(/s$/, '');
      }
    }

    if (targetUnit) {
      const baseCountRegex = new RegExp(
        `\\b(one|two|three|four|five|six|seven|eight|nine|ten|\\d+)\\s+(?:[a-z]+\\s+)?${targetUnit}s?\\b`,
        'i'
      );
      const baseMatch = mainText.match(baseCountRegex);
      if (baseMatch) {
        const rawBase = baseMatch[1].toLowerCase();
        baseTargetCount = WORD_TO_NUM[rawBase] ?? (parseInt(rawBase, 10) || null);
      }
    }

    // Flat numeric bonus per slot (e.g. Aid +5 HP, Armor of Agathys +5 temp HP, Shield +1 AC)
    if (!incrementPerLevel) {
      const flatHpMatch = upcastParagraph.match(/increase\s+by\s+(?:an\s+additional\s+)?(\d+)\s+(hit\s+points?|temporary\s+hit\s+points?)/i)
        || upcastParagraph.match(/by\s+(\d+)\s+for\s+each\s+slot\s+level/i);
      if (flatHpMatch) {
        flatBonusPerSlot = parseInt(flatHpMatch[1], 10) || null;
        flatBonusUnit = flatHpMatch[2] || (upcastParagraph.toLowerCase().includes('hit point') ? 'HP' : null);
      }
    }
  }

  if (!baseFormula && !upcastParagraph && !isCantripScaling) return null;

  return {
    baseLevel,
    maxLevel: 9,
    baseFormula,
    incrementPerLevel,
    slotStepDivisor,
    baseTargetCount,
    targetUnit,
    targetIncrementPerLevel,
    flatBonusPerSlot,
    flatBonusUnit,
    upcastSummary: upcastParagraph,
    canScaleSlots: baseLevel >= 1 && baseLevel < 9 && Boolean(upcastParagraph),
    isCantripScaling,
    cantripScalesTargetsOnly
  };
}
