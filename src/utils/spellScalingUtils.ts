import { ArchiveEntry } from '../types/archive';

export interface SpellUpcastInfo {
  baseLevel: number;
  maxLevel: number;
  baseFormula: string | null;
  incrementPerLevel: string | null;
  baseTargetCount: number | null;
  targetUnit: string | null;
  targetIncrementPerLevel: number | null;
  upcastSummary: string | null;
  canScaleSlots: boolean;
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
  slotDelta: number
): string | null {
  if (!baseFormula && !incrementPerLevel) return null;
  if (slotDelta <= 0 || !incrementPerLevel) return baseFormula;

  const base = baseFormula ? parseSingleDice(baseFormula) : null;
  const inc = parseSingleDice(incrementPerLevel);

  if (base && inc && base.sides === inc.sides) {
    const totalDice = base.count + inc.count * slotDelta;
    const totalFlat = base.flat + inc.flat * slotDelta;
    const flatStr = totalFlat > 0 ? `+${totalFlat}` : totalFlat < 0 ? `${totalFlat}` : '';
    return `${totalDice}d${base.sides}${flatStr}`;
  }

  if (baseFormula && inc) {
    const addedDice = inc.count * slotDelta;
    const addedFlat = inc.flat * slotDelta;
    const flatStr = addedFlat > 0 ? `+${addedFlat}` : addedFlat < 0 ? `${addedFlat}` : '';
    return `${baseFormula} + ${addedDice}d${inc.sides}${flatStr}`;
  }

  return baseFormula;
}

export function parseSpellUpcastInfo(spell: ArchiveEntry): SpellUpcastInfo | null {
  const baseLevel = Number(spell.level ?? spell.frontmatter?.level ?? 0) || 0;
  const body = (spell.body || '').trim();
  if (!body) return null;

  // Separate main text and Higher-Level paragraph if present
  const higherMatch = body.match(
    /(?:\*\*|__)?(?:At Higher Levels|Using a Higher-Level Spell Slot)(?:\*\*|__)?[.:]?\s*([\s\S]*?)(?:\n#{1,4}\s|$)/i
  );
  const upcastParagraph = higherMatch
    ? higherMatch[1].replace(/\*\*/g, '').replace(/\s+/g, ' ').trim()
    : null;

  const mainText = higherMatch ? body.slice(0, higherMatch.index) : body;

  // Find primary dice expression in main spell body (avoiding duration/area like "1d4 hours" unless no combat dice)
  const allDiceMatches = Array.from(
    mainText.matchAll(/\b(\d+d\d+(?:\s*[+-]\s*\d+)?)\b/gi)
  ).map(m => cleanDiceToken(m[1]));

  const baseFormula = allDiceMatches[0] || null;

  let incrementPerLevel: string | null = null;
  let baseTargetCount: number | null = null;
  let targetUnit: string | null = null;
  let targetIncrementPerLevel: number | null = null;

  if (upcastParagraph && baseLevel >= 1) {
    // Pattern: "increases by 1d6 for each slot level above ..." or "extra 1d8 ... for each slot level"
    const diceIncMatch = upcastParagraph.match(
      /(?:increases?\s+by|additional|extra|deals?\s+an?\s+extra)\s+(\d+d\d+(?:\s*[+-]\s*\d+)?)/i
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
        `\\b(one|two|three|four|five|six|seven|eight|nine|ten|\\d+)\\s+${targetUnit}s?\\b`,
        'i'
      );
      const baseMatch = mainText.match(baseCountRegex);
      if (baseMatch) {
        const rawBase = baseMatch[1].toLowerCase();
        baseTargetCount = WORD_TO_NUM[rawBase] ?? (parseInt(rawBase, 10) || null);
      }
    }
  }

  if (!baseFormula && !upcastParagraph) return null;

  return {
    baseLevel,
    maxLevel: 9,
    baseFormula,
    incrementPerLevel,
    baseTargetCount,
    targetUnit,
    targetIncrementPerLevel,
    upcastSummary: upcastParagraph,
    canScaleSlots: baseLevel >= 1 && baseLevel < 9 && Boolean(upcastParagraph)
  };
}
