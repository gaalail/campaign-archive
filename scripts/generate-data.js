import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const contentDir = path.join(rootDir, 'content');
const outDir = path.join(rootDir, 'src', 'data');

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

function parseFrontmatter(fileText) {
  const match = fileText.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    return { frontmatter: {}, body: fileText };
  }
  const rawYml = match[1];
  const body = match[2];
  const frontmatter = {};

  const lines = rawYml.split(/\r?\n/);
  let currentKey = null;
  let isList = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) continue;

    const listMatch = line.match(/^\s*-\s+(.*)$/);
    if (listMatch && currentKey && isList) {
      let val = listMatch[1].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      frontmatter[currentKey].push(val);
      continue;
    }

    const continuationMatch = line.match(/^\s+([^:].*)$/);
    if (continuationMatch && currentKey && !isList && typeof frontmatter[currentKey] === 'string') {
      let extra = continuationMatch[1].trim();
      if ((extra.startsWith('"') && extra.endsWith('"')) || (extra.startsWith("'") && extra.endsWith("'"))) {
        extra = extra.slice(1, -1);
      }
      frontmatter[currentKey] = (frontmatter[currentKey] + ' ' + extra).trim();
      continue;
    }

    const keyValMatch = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (keyValMatch) {
      currentKey = keyValMatch[1].trim();
      let val = keyValMatch[2].trim();

      if (val === '') {
        isList = true;
        frontmatter[currentKey] = [];
      } else if (val.startsWith('[') && val.endsWith(']')) {
        isList = false;
        const items = val.slice(1, -1).split(',').map(s => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
        frontmatter[currentKey] = items;
      } else {
        isList = false;
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        } else if (val === 'true') {
          val = true;
        } else if (val === 'false') {
          val = false;
        } else if (!isNaN(Number(val)) && val !== '') {
          val = Number(val);
        }
        frontmatter[currentKey] = val;
      }
    }
  }

  return { frontmatter, body };
}

function extractWikilinks(text) {
  // Ignore fenced code blocks and inline code literals (e.g. `[[like this]]`)
  const stripped = text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]+`/g, '');
  const regex = /\[\[(.*?)\]\]/g;
  const links = new Set();
  let match;
  while ((match = regex.exec(stripped)) !== null) {
    const raw = match[1];
    const parts = raw.split('|');
    const target = parts[0].replace(/\\+$/, '').split('#')[0].trim();
    if (target && !target.endsWith('.base')) {
      links.add(target);
    }
  }
  return Array.from(links);
}

function cleanFlavorString(str) {
  if (!str) return '';
  let s = str.trim();
  while (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'")) ||
    (s.startsWith('_') && s.endsWith('_')) ||
    (s.startsWith('*') && s.endsWith('*'))
  ) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

const FLAVOR_CATEGORIES = new Set([
  'classes',
  'subclasses',
  'races',
  'backgrounds'
]);

const DEGREE_LEVEL_MAP = {
  '1st-degree': 2,
  '2nd-degree': 5,
  '3rd-degree': 9,
  '4th-degree': 13,
  '5th-degree': 17
};

function deriveMinLevel(frontmatter, bodyText, category, subcategory) {
  if (frontmatter.min_level !== undefined && frontmatter.min_level !== null && frontmatter.min_level !== '') {
    const n = Number(frontmatter.min_level);
    if (!Number.isNaN(n)) return n;
  }

  const prereqStr = frontmatter.prerequisite ? String(frontmatter.prerequisite) : '';
  const lvlMatch =
    prereqStr.match(/\b([0-9]+)(?:st|nd|rd|th)[-\s]+level\b/i) ||
    bodyText.match(/\*\*Minimum level:\*\*\s*([0-9]+)/i);
  if (lvlMatch) {
    return Number(lvlMatch[1]);
  }

  const degreeStr = frontmatter.degree ? String(frontmatter.degree).toLowerCase().trim() : '';
  if (degreeStr && DEGREE_LEVEL_MAP[degreeStr] !== undefined) {
    return DEGREE_LEVEL_MAP[degreeStr];
  }

  if (category === 'class-options') {
    if (subcategory === 'monk-techniques') return 2;
    if (subcategory === 'eldritch-invocations') return 1;
  }

  return null;
}

function normalizeFeatureLevel(rawLevel) {
  const match = String(rawLevel || '').match(/\b([0-9]+)(?:st|nd|rd|th)?\b/i);
  if (!match) return { num: null, label: '' };
  const num = parseInt(match[1], 10);
  return { num, label: `Lv ${num}` };
}

function isNonFeatureSection(rawTitle) {
  return /^(features|how to choose|all .* options|credits|bibliography|source|witchmark|resurrection and undeath|darklords?\s*&.*|optional rule:.*|choose your .*)$/i.test(
    String(rawTitle || '').trim()
  );
}

function extractFlavorAndFeatures(bodyText, category = '') {
  if (!bodyText || category === 'monsters') return { flavor: '', features: [] };

  let flavor = '';
  if (category === 'pantheons') {
    const quoteMatch = bodyText.match(/^#\s+[^\n]+\r?\n+(?:>\s*([^\n]+(?:\r?\n>\s*[^\n]+)*))/m);
    if (quoteMatch) {
      flavor = cleanFlavorString(
        quoteMatch[1]
          .split(/\r?\n/)
          .map(l => l.replace(/^>\s?/, '').trim())
          .join(' ')
          .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
      );
    }
    return { flavor, features: [] };
  }

  if (FLAVOR_CATEGORIES.has(category)) {
    const lines = bodyText.split(/\r?\n/);
    const flavorLines = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) {
        if (flavorLines.length > 0) {
          break;
        }
        continue;
      }
      if (line.startsWith('# ') && !line.startsWith('## ') && !line.startsWith('### ')) continue;
      if (
        flavorLines.length === 0 &&
        (/^_[^_\n]*\bsubclass\)_$/i.test(line) ||
          /^_(?:Divine Domain|Otherworldly Patron|Sacred Calling|Monastic Tradition|Sacred Oath|Arcane Tradition|Roguish Archetype|Martial Archetype|Primal Path|Druid Circle|Bard College|Sorcerous Origin|Ranger Archetype|Artificer Specialist|Primal Bond|Thanatology Path|Champion's Call)[^_]*_$/i.test(line))
      ) continue;
      if (line.startsWith('**') && line.endsWith('**') && (line.includes('subclasses available') || line.includes('Choose at'))) continue;
      if (line.startsWith('## ') || line.startsWith('### ') || line.startsWith('> [!info') || line.startsWith('![[')) {
        break;
      }
      // Stop flavor parsing before lists, tables, stat lines, bold key-values, or metadata footers
      if (
        line.startsWith('|') ||
        /^(?:[-*+]|\d+\.)\s+/.test(line) ||
        /^\*\*[^*\n]+:\*\*|^\*\*[^*\n]+\*\*:/.test(line)
      ) {
        break;
      }
      if (line === '---') continue;
      flavorLines.push(line.replace(/^>\s?/, ''));
    }

    flavor = flavorLines.join(' ').replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1').trim();
    flavor = cleanFlavorString(flavor);

    if (category === 'races') {
      if (
        flavor.toLowerCase().includes('ability score increase') ||
        flavor.toLowerCase().includes('speed:') ||
        flavor.toLowerCase().includes('size:')
      ) {
        flavor = '';
      }
    }
  }

  const collected = [];
  const seenFeatureNames = new Set();

  // 1. Obsidian callouts: > [!info]- Name (level X)
  const calloutRegex = />\s*\[!info\]-?\s*([^(>\n]+)(?:\(([^)]+)\))?\r?\n((?:>(?!\[!)[^\n]*\r?\n?)+)/g;
  let match;
  while ((match = calloutRegex.exec(bodyText)) !== null) {
    const rawName = match[1].trim();
    if (isNonFeatureSection(rawName)) continue;

    const rawLevel = match[2]?.trim() || '';
    const levelInfo = normalizeFeatureLevel(rawLevel);
    if (category === 'subclasses' && levelInfo.num === null && !/spell list|domain spells|expanded spells|magic/i.test(rawName)) {
      continue;
    }

    const rawContent = match[3]
      .split('\n')
      .map(l => l.replace(/^>\s?/, '').trim())
      .filter(Boolean)
      .join(' ')
      .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1');

    if (!seenFeatureNames.has(rawName.toLowerCase())) {
      seenFeatureNames.add(rawName.toLowerCase());
      collected.push({
        pos: match.index,
        lvlNum: levelInfo.num,
        name: rawName,
        level: levelInfo.label,
        description: rawContent
      });
    }
  }

  // 2. Headings: ## or ### (use $(?![\s\S]) so /m does not match end-of-first-line!)
  const headingRegex = /^(?:##|###)\s+([^\n]+)\r?\n+([\s\S]*?)(?=(?:^##\s+|^###\s+|^---\s*$|$(?![\s\S])))/gm;
  let hMatch;
  while ((hMatch = headingRegex.exec(bodyText)) !== null) {
    const rawTitle = hMatch[1].trim();
    if (isNonFeatureSection(rawTitle)) continue;
    if (seenFeatureNames.has(rawTitle.toLowerCase())) continue;

    const rawSection = hMatch[2].trim();
    const sectionBody = rawSection.replace(/^>\s*\[![^\n]+(?:\r?\n>(?!\[!)[^\n]*)*/gm, '').trim();
    if (!sectionBody) continue;

    let rawLevel = '';
    let levelMatch = sectionBody.match(/(?:^|\n)(?:\*\*|_|\*)([0-9]+(?:st|nd|rd|th)[^._*\n]+)(?:\*\*|_|\*)/i);
    if (!levelMatch) levelMatch = sectionBody.match(/([0-9]+(?:st|nd|rd|th)-level[^\n.]*)/i);
    if (levelMatch) rawLevel = levelMatch[1].trim();

    let levelInfo = normalizeFeatureLevel(rawLevel);

    let tableSummary = '';
    if (sectionBody.includes('|')) {
      const tableLines = sectionBody.split('\n').filter(l => l.trim().startsWith('|'));
      if (tableLines.length >= 3) {
        if (levelInfo.num === null && /spell list|domain spells|expanded spells|magic/i.test(rawTitle)) {
          const firstRowFirstCell = (tableLines[2].split('|').map(c => c.trim()).filter(Boolean)[0] || '');
          const inferred = normalizeFeatureLevel(firstRowFirstCell);
          if (inferred.num !== null) levelInfo = inferred;
        }
        const rowItems = tableLines.slice(2).map(r => {
          const cells = r.split('|').map(c => c.trim()).filter(Boolean);
          return cells.join(': ');
        }).join('; ');
        if (rowItems) {
          tableSummary = '[' + rowItems.replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1') + ']';
        }
      }
    }

    if (category === 'subclasses' && levelInfo.num === null) {
      const isTableSpellList = /spell list|domain spells|expanded spells|bonus spells|magic/i.test(rawTitle) && sectionBody.includes('|');
      if (!isTableSpellList) continue;
    }

    let cleanDesc = sectionBody
      .replace(/^(?:_|\*)([0-9]+(?:st|nd|rd|th)[^_*\n]+)(?:_|\*)\.?\s*/i, '')
      .replace(/^\|[^\n]+\|(?:\r?\n\|[^\n]+\|)*/gm, '')
      .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
      .replace(/\r?\n+/g, ' ')
      .trim();

    const finalDesc = (cleanDesc + (tableSummary ? (cleanDesc ? ' ' : '') + tableSummary : '')).trim();

    if (finalDesc || levelInfo.label) {
      seenFeatureNames.add(rawTitle.toLowerCase());
      collected.push({
        pos: hMatch.index,
        lvlNum: levelInfo.num,
        name: rawTitle,
        level: levelInfo.label,
        description: finalDesc
      });
    }
  }

  collected.sort((a, b) => {
    const la = a.lvlNum ?? 99;
    const lb = b.lvlNum ?? 99;
    if (la !== lb) return la - lb;
    return a.pos - b.pos;
  });

  const features = collected.map(({ name, level, description }) => ({
    name,
    level,
    description
  }));

  return { flavor, features };
}

function getAllFiles(dir, fileList = []) {
  if (!fs.existsSync(dir)) return fileList;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      getAllFiles(fullPath, fileList);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      fileList.push(fullPath);
    }
  }
  return fileList;
}

const files = getAllFiles(contentDir);
const entries = [];
const linkIndex = new Map();
const titleToId = new Map();
const aliasToId = new Map();
const slugToId = new Map();

for (const filePath of files) {
  const relPath = path.relative(contentDir, filePath).replace(/\\/g, '/');
  const cleanId = relPath.replace(/\.md$/, '');
  const rawText = fs.readFileSync(filePath, 'utf-8');
  const { frontmatter, body } = parseFrontmatter(rawText);

  const fileNameWithoutExt = path.basename(filePath, '.md');
  const title = frontmatter.title || fileNameWithoutExt;

  const parts = relPath.split('/');
  let category = 'other';
  let subcategory = null;
  let parentClass = null;

  if (parts[0] === 'character-options') {
    if (parts[1] === 'classes') {
      category = 'classes';
    } else if (parts[1] === 'subclasses') {
      category = 'subclasses';
      parentClass = parts[2] || frontmatter.parent_class || null;
      subcategory = parentClass;
    } else if (parts[1] === 'races') {
      category = 'races';
    } else if (parts[1] === 'backgrounds') {
      category = 'backgrounds';
    } else if (parts[1] === 'feats') {
      category = 'feats';
    } else if (parts[1] === 'fighting-styles') {
      category = 'fighting-styles';
    } else if (parts[1] === 'class-options') {
      category = 'class-options';
      subcategory = (parts[2] && parts[2] !== 'index.md') ? parts[2] : null;
      const CLASS_OPTION_PARENT_MAP = {
        'eldritch-invocations': 'Warlock',
        'pact-foci': 'Warlock',
        'familiars': 'Warlock',
        'elder-arcana': 'Warlock',
        'sacred-callings': 'Cleric',
        'martial-exploits': 'Fighter',
        'savage-exploits': 'Barbarian',
        'metamagic': 'Sorcerer',
        'monk-techniques': 'Monk',
        'avatar-features': 'Paragon',
        'smite-paths': 'Paladin',
        'primal-manifestations': 'Primal',
        'veil-techniques': 'Thanatomancer',
        'warden-alternate-features': 'Warden'
      };
      parentClass = (subcategory ? CLASS_OPTION_PARENT_MAP[subcategory] : null) || frontmatter.parent_class || null;
    } else if (parts[1] === 'templates') {
      category = 'templates';
    } else {
      category = 'character-options';
    }
  } else if (parts[0] === 'spells') {
    category = 'spells';
    subcategory = parts[1] === 'index.md' ? null : (parts[1] || null);
  } else if (parts[0] === 'monsters') {
    category = 'monsters';
    subcategory = parts[1] || null;
  } else if (parts[0] === 'items') {
    category = 'items';
    if (parts.length > 2) {
      subcategory = parts[1];
    }
  } else if (parts[0] === 'campaigns') {
    if (parts[2] === 'pantheon') {
      category = 'pantheons';
      subcategory = parts[1] || null;
    } else {
      category = 'campaigns';
      subcategory = parts[1] || null;
    }
  } else if (parts[0] === 'rules') {
    category = 'rules';
  } else if (cleanId === 'index') {
    category = 'home';
  } else if (cleanId === 'character-builder') {
    category = 'builder';
  } else if (cleanId === 'discovery-features' || cleanId === 'getting-started') {
    category = 'guide';
  }

  const grantedByRaw = Array.isArray(frontmatter.granted_by)
    ? frontmatter.granted_by
    : (frontmatter.granted_by ? [frontmatter.granted_by] : []);
  const grantedBy = grantedByRaw
    .map(item => String(item).trim())
    .filter(Boolean);

  const inferredCreatureRole = frontmatter.creature_role
    ? String(frontmatter.creature_role).trim().toLowerCase()
    : (category === 'class-options' && subcategory === 'familiars' && !cleanId.endsWith('/index'))
      ? 'familiar'
      : (category === 'monsters' && !cleanId.endsWith('/index'))
        ? 'monster'
        : null;

  const isCreatureStatblock = Boolean(
    !cleanId.endsWith('/index') &&
    (category === 'monsters' || ['monster', 'familiar', 'companion', 'summon'].includes(inferredCreatureRole || ''))
  );

  // Extract body vitals as fallback when frontmatter omits them (e.g. scaling familiars)
  let parsedAc = frontmatter.ac !== undefined ? String(frontmatter.ac) : null;
  let parsedHp = frontmatter.hp !== undefined ? String(frontmatter.hp) : null;
  let parsedSpeed = frontmatter.speed ? String(frontmatter.speed) : null;
  let parsedSize = frontmatter.size ? String(frontmatter.size) : null;
  let parsedType = frontmatter.type ? String(frontmatter.type) : null;
  let parsedAlignment = frontmatter.alignment ? String(frontmatter.alignment) : null;

  if (isCreatureStatblock) {
    if (!parsedAc) {
      const m = body.match(/-\s*\*\*Armor Class:\*\*\s*([^\n\r]+)/i);
      if (m) parsedAc = m[1].trim();
    }
    if (!parsedHp) {
      const m = body.match(/-\s*\*\*Hit Points:\*\*\s*([^\n\r]+)/i);
      if (m) parsedHp = m[1].trim();
    }
    if (!parsedSpeed) {
      const m = body.match(/-\s*\*\*Speed:\*\*\s*([^\n\r]+)/i);
      if (m) parsedSpeed = m[1].trim();
    }
    if (!parsedSize || !parsedType || !parsedAlignment) {
      const sizeTypeMatch =
        body.match(/^\*([^*\n]+)\*$/m) ||
        body.match(/^\*\*([^*:\n]+,\s*[^*\n]+)\*\*$/m);
      if (sizeTypeMatch) {
        const rawLine = sizeTypeMatch[1].trim();
        const [leftPart, ...alignParts] = rawLine.split(',');
        if (!parsedAlignment && alignParts.length > 0) {
          parsedAlignment = alignParts.join(',').trim();
        }
        if (leftPart) {
          const sizeMatch = leftPart.match(/^((?:Tiny|Small|Medium|Large|Huge|Gargantuan)(?:\s+or\s+(?:Tiny|Small|Medium|Large|Huge|Gargantuan))?)\s+(.+)$/i);
          if (sizeMatch) {
            if (!parsedSize) parsedSize = sizeMatch[1].trim();
            if (!parsedType) parsedType = sizeMatch[2].trim();
          }
        }
      }
    }
  }

  const allWikilinks = new Set(extractWikilinks(body));
  for (const gb of grantedBy) {
    const wlMatch = gb.match(/^\[\[([^|\]]+)/);
    const target = (wlMatch ? wlMatch[1] : gb).replace(/\\+$/, '').split('#')[0].trim();
    if (target) allWikilinks.add(target);
  }
  const wikilinks = Array.from(allWikilinks);

  const rawPrereq = frontmatter.prerequisite ? String(frontmatter.prerequisite).trim() : '';
  const prerequisite = rawPrereq && rawPrereq.toLowerCase() !== 'none' ? rawPrereq : null;
  const degree = frontmatter.degree ? String(frontmatter.degree).trim() : null;
  const minLevel = deriveMinLevel(frontmatter, body, category, subcategory);

  const resolvedSource =
    frontmatter.source ||
    (frontmatter.source_type === 'SRD'
      ? 'SRD 5.1'
      : category === 'campaigns' || category === 'pantheons' || category === 'builder' || category === 'guide'
        ? 'Campaign Archive'
        : category === 'subclasses' && parentClass === 'Fighter'
          ? 'Alternate Fighter'
          : category === 'class-options' && subcategory === 'savage-exploits'
            ? 'Alternate Barbarian Expanded'
            : cleanId.endsWith('/index') || cleanId === 'index' || category === 'subclasses' || category === 'class-options'
              ? 'Campaign Archive'
              : '');

  const resolvedSummary =
    frontmatter.summary ||
    (cleanId === 'character-builder'
      ? 'Step-by-step tabletop walkthrough for choosing a race, class, subclass, and feats in 5e.'
      : cleanId === 'index'
        ? 'Campaign Archive compendium root covering campaigns, pantheons, character options, spells, equipment, and rules.'
        : cleanId.endsWith('/index')
          ? `Complete index and browse directory for ${title}.`
          : '');

  const entry = {
    id: cleanId,
    title,
    path: relPath,
    category,
    subcategory,
    parentClass,
    summary: resolvedSummary,
    min_level: minLevel,
    prerequisite,
    degree,
    source: resolvedSource,
    source_type: frontmatter.source_type || (resolvedSource === 'SRD 5.1' ? 'SRD' : 'homebrew'),
    entity_type: frontmatter.entity_type || '',
    tags: Array.isArray(frontmatter.tags) ? frontmatter.tags : (frontmatter.tags ? [frontmatter.tags] : []),
    aliases: Array.isArray(frontmatter.aliases) ? frontmatter.aliases : (frontmatter.aliases ? [frontmatter.aliases] : []),
    rarity: frontmatter.rarity || null,
    item_type: frontmatter.item_type || null,
    attunement: frontmatter.attunement || false,
    hit_die: frontmatter.hit_die || null,
    saving_throws: frontmatter.saving_throws || [],
    campaign_id: frontmatter.campaign_id || frontmatter.campaign || (parts[0] === 'campaigns' ? parts[1] : null),
    content_status: frontmatter.content_status || 'complete',
    level: frontmatter.level !== undefined ? Number(frontmatter.level) : null,
    school: frontmatter.school || null,
    classes: Array.isArray(frontmatter.classes) ? frontmatter.classes : (frontmatter.classes ? [frontmatter.classes] : []),
    subclass_spell_lists: Array.isArray(frontmatter.subclass_spell_lists) ? frontmatter.subclass_spell_lists : (frontmatter.subclass_spell_lists ? [frontmatter.subclass_spell_lists] : []),
    casting_time: frontmatter.casting_time || null,
    range: frontmatter.range || null,
    duration: frontmatter.duration || null,
    components: frontmatter.components || null,
    ritual: Boolean(frontmatter.ritual),
    concentration: Boolean(frontmatter.concentration),
    cr: frontmatter.cr !== undefined ? String(frontmatter.cr) : null,
    ac: parsedAc,
    hp: parsedHp,
    monster_type: parsedType,
    size: parsedSize,
    speed: parsedSpeed,
    alignment: parsedAlignment,
    creature_role: inferredCreatureRole,
    granted_by: grantedBy,
    pantheon: frontmatter.pantheon || null,
    divine_rank: frontmatter.divine_rank || null,
    primary_title: frontmatter.primary_title || null,
    dominion: frontmatter.dominion || null,
    sin: frontmatter.sin || null,
    virtue: frontmatter.virtue || null,
    harbinger: frontmatter.harbinger || null,
    element: frontmatter.element || null,
    binding_condition: frontmatter.binding_condition || null,
    portfolios: Array.isArray(frontmatter.portfolios) ? frontmatter.portfolios : (frontmatter.portfolios ? [frontmatter.portfolios] : []),
    worship_forbidden: Boolean(frontmatter.worship_forbidden),
    domains: Array.isArray(frontmatter.domains) ? frontmatter.domains : (frontmatter.domains ? [frontmatter.domains] : []),
    symbol: frontmatter.symbol || null,
    favored_weapon: frontmatter.favored_weapon || null,
    worshippers: frontmatter.worshippers || null,
    recommended_oaths: Array.isArray(frontmatter.recommended_oaths) ? frontmatter.recommended_oaths : (frontmatter.recommended_oaths ? [frontmatter.recommended_oaths] : []),
    frontmatter,
    body,
    wikilinks
  };

  const { flavor, features } = extractFlavorAndFeatures(body, category);
  const resolvedFlavor = frontmatter.flavor ? cleanFlavorString(String(frontmatter.flavor)) : flavor;
  if (resolvedFlavor) {
    entry.flavor = resolvedFlavor;
  }
  if (features && features.length > 0) {
    entry.features = features;
  }

  if (category === 'races' && !cleanId.endsWith('/index')) {
    let asi = '';
    const asiMatch = body.match(/\*\*Ability [Ss]core [Ii]ncrease:?\*\*?\s*:?\s*([^\n\r]+)/i) ||
                     body.match(/>\s*\[!info\]-?\s*Ability Score Increase\r?\n>([^\n\r]+)/i);
    if (asiMatch) {
      asi = asiMatch[1].trim()
        .replace(/^Your\s+/i, '')
        .replace(/^score increases by\s*/i, '')
        .replace(/^score increases\s*/i, '')
        .replace(/\.$/, '');
    } else {
      const sumAsi = (frontmatter.summary || '').match(/((\+[0-9]|STR|DEX|CON|INT|WIS|CHA)[^;\n\r"]+)/i);
      if (sumAsi) asi = sumAsi[1].trim();
    }
    entry.asi = asi || null;

    let raceSize = frontmatter.size || null;
    if (!raceSize) {
      const sizeMatch = body.match(/\*\*Size:?\*\*?\s*:?\s*([^\n\r]+)/i) ||
                        body.match(/>\s*\[!info\]-?\s*Size[^\r\n]*\r?\n>([^\n\r]+)/i);
      if (sizeMatch) {
        const sStr = sizeMatch[1];
        if (sStr.includes('Larva')) raceSize = 'Small (Larva) / Medium (Adult)';
        else if (/medium.*?or.*?small|small.*?or.*?medium/i.test(sStr)) raceSize = 'Medium or Small';
        else if (/\bsmall\b/i.test(sStr)) raceSize = 'Small';
        else if (/\blarge\b/i.test(sStr)) raceSize = 'Large';
        else raceSize = 'Medium';
      } else if (frontmatter.summary) {
        if (frontmatter.summary.includes('Larva')) raceSize = 'Small (Larva) / Medium (Adult)';
        else if (/medium.*?or.*?small|small.*?or.*?medium/i.test(frontmatter.summary)) raceSize = 'Medium or Small';
        else if (/\bsmall\b/i.test(frontmatter.summary)) raceSize = 'Small';
        else raceSize = 'Medium';
      }
    }
    entry.size = raceSize || 'Medium';

    let raceSpeed = frontmatter.speed || null;
    if (!raceSpeed) {
      const speedMatch = body.match(/\*\*Speed:?\*\*?\s*:?\s*([^\n\r]+)/i) ||
                         body.match(/>\s*\[!info\]-?\s*Speed\r?\n>([^\n\r]+)/i);
      if (speedMatch) {
        const sp = speedMatch[1].trim();
        const spNum = sp.match(/([0-9]+\s*(?:feet|ft)[^\n\r.;]*)/i);
        if (spNum) raceSpeed = spNum[1].replace(/feet/gi, 'ft.');
      } else if (frontmatter.summary) {
        const sumSp = frontmatter.summary.match(/speed\s+([0-9]+\s*(?:ft|feet)[^\n\r;"]*)/i);
        if (sumSp) raceSpeed = sumSp[1].replace(/feet/gi, 'ft.');
      }
    }
    entry.speed = raceSpeed || '30 ft.';

    const raceTraits = [];
    const tRegex = />\s*\[!info\]-?\s*([^(>\n]+)/g;
    let tMatch;
    while ((tMatch = tRegex.exec(body)) !== null) {
      const tName = tMatch[1].trim();
      if (!/ability score increase|age|alignment|size|speed|languages|creature type|subrace/i.test(tName)) {
        if (!raceTraits.includes(tName)) {
          raceTraits.push(tName);
        }
      }
    }
    entry.traits = raceTraits;

    const subraces = [];
    const subHeadingRegex = /^##\s+([^\n]+)/gm;
    let shMatch;
    while ((shMatch = subHeadingRegex.exec(body)) !== null) {
      const shTitle = shMatch[1].trim();
      if (!/traits|looks of|life without|society|names|statblock|brave cowards|avian ascendency|disperse and deploy|living coral|redemption|fiendish bloodline|a secluded life|nameless and cursed|lost eternity|different but the same/i.test(shTitle) && !shTitle.toLowerCase().includes(title.toLowerCase())) {
        subraces.push(shTitle);
      }
    }
    entry.subraces = subraces;
  }

  entries.push(entry);

  const toSlug = (str) => String(str).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  if (!titleToId.has(title.toLowerCase())) {
    titleToId.set(title.toLowerCase(), cleanId);
  }
  titleToId.set(cleanId.toLowerCase(), cleanId);
  const titleSlug = toSlug(title);
  if (titleSlug && !slugToId.has(titleSlug)) {
    slugToId.set(titleSlug, cleanId);
  }
  if (cleanId.endsWith('/index')) {
    const folderName = cleanId.replace(/\/index$/, '').toLowerCase();
    if (!titleToId.has(folderName)) {
      titleToId.set(folderName, cleanId);
    }
  }
  if (fileNameWithoutExt.toLowerCase() !== 'index') {
    const stemLower = fileNameWithoutExt.toLowerCase();
    if (!titleToId.has(stemLower)) {
      titleToId.set(stemLower, cleanId);
    }
    const stemSlug = toSlug(fileNameWithoutExt);
    if (stemSlug && !slugToId.has(stemSlug)) {
      slugToId.set(stemSlug, cleanId);
    }
  }

  if (entry.aliases) {
    for (const alias of entry.aliases) {
      const aliasLower = String(alias).toLowerCase();
      aliasToId.set(aliasLower, cleanId);
      const aliasSlug = toSlug(alias);
      if (aliasSlug && !slugToId.has(aliasSlug)) {
        slugToId.set(aliasSlug, cleanId);
      }
    }
  }
}

// Ensure root index points strictly to 'index'
titleToId.set('index', 'index');
titleToId.set('home', 'index');
titleToId.set('campaign archive', 'index');

function resolveWikilinkId(rawLink) {
  const clean = String(rawLink).replace(/^\.\//, '').replace(/^\/+|\/+$/g, '').replace(/\.md$/, '').toLowerCase().trim();
  if (!clean) return undefined;
  return (
    aliasToId.get(clean) ||
    titleToId.get(clean) ||
    slugToId.get(clean) ||
    titleToId.get(clean.replace(/-/g, ' ')) ||
    slugToId.get(clean.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))
  );
}

// Build incoming links
for (const entry of entries) {
  for (const link of entry.wikilinks) {
    const resolvedId = resolveWikilinkId(link);
    if (resolvedId) {
      if (!linkIndex.has(resolvedId)) {
        linkIndex.set(resolvedId, new Set());
      }
      linkIndex.get(resolvedId).add(entry.id);
    }
  }
}

for (const entry of entries) {
  const incoming = linkIndex.get(entry.id);
  entry.incomingLinks = incoming ? Array.from(incoming) : [];
}

// Build graph nodes and links
const graphNodes = [];
const graphEdges = [];

const isCampaignHub = (e) => e.category === 'campaigns' && /^campaigns\/[^/]+\/index$/.test(e.id);
const validEntities = entries.filter(e => (!e.id.endsWith('/index') && e.id !== 'index') || isCampaignHub(e));

for (const e of validEntities) {
  graphNodes.push({
    id: e.id,
    title: e.title,
    category: e.category,
    subcategory: e.subcategory,
    parentClass: e.parentClass,
    source: e.source,
    source_type: e.source_type,
    campaign: e.campaign_id,
    linkCount: 0
  });
}

const validNodeIds = new Set(graphNodes.map(n => n.id));
const classEntriesByLower = new Map();
for (const e of validEntities) {
  if (e.category === 'classes') {
    classEntriesByLower.set(e.title.toLowerCase(), e.id);
    classEntriesByLower.set(path.basename(e.id).toLowerCase(), e.id);
  }
}

const SUBCLASS_SPELL_ALIAS_TARGETS = {
  'arcane knight': 'character-options/subclasses/Fighter/Arcane Knight',
  'witchblade': 'character-options/subclasses/Fighter/Witchblade',
  'wu jen': 'character-options/subclasses/Monk/Way of the Wu Jen',
  'way of the wu jen': 'character-options/subclasses/Monk/Way of the Wu Jen',
  'path of the warden': 'character-options/subclasses/Barbarian/Path of the Warden',
  'fiend patron': 'character-options/subclasses/Warlock/Fiend',
  'fiend': 'character-options/subclasses/Warlock/Fiend',
  'archfey patron': 'character-options/subclasses/Warlock/Archfey',
  'archfey': 'character-options/subclasses/Warlock/Archfey',
  'archangel': 'character-options/subclasses/Warlock/Archangel',
  'darklord': 'character-options/subclasses/Warlock/Darklord',
  'deep one': 'character-options/subclasses/Warlock/Deep One',
  'ancient oath': 'character-options/subclasses/Paladin/Ancients',
  'oath of the ancients': 'character-options/subclasses/Paladin/Ancients',
  'devotion oath': 'character-options/subclasses/Paladin/Devotion',
  'oath of devotion': 'character-options/subclasses/Paladin/Devotion',
  'vengeance oath': 'character-options/subclasses/Paladin/Vengeance',
  'oath of vengeance': 'character-options/subclasses/Paladin/Vengeance',
  'coast land': 'character-options/subclasses/Druid/Land',
  'life domain': 'character-options/subclasses/Cleric/Life',
  'light domain': 'character-options/subclasses/Cleric/Light Domain',
  'tempest domain': 'character-options/subclasses/Cleric/Tempest Domain',
  'domain of mythology': 'character-options/subclasses/Cleric/Domain of Mythology',
  'infuser': 'character-options/subclasses/Tamer/Infuser',
  'necromancer': 'character-options/subclasses/Tamer/Necromancer',
  'splicer': 'character-options/subclasses/Tamer/Splicer',
  'hunter': 'character-options/subclasses/Ranger/Hunter',
  'mystic': 'character-options/subclasses/Fighter/Mystic'
};

const EDGE_PRIORITY = {
  subclass_of: 7,
  option_of: 6,
  campaign_content: 5,
  domain_synergy: 4,
  spell_list: 3,
  deity_of: 2,
  mention: 1
};

const edgeByPair = new Map();
const directedMentions = new Set();

function upsertEdge(source, target, type, weight) {
  if (!source || !target || source === target) return;
  if (!validNodeIds.has(source) || !validNodeIds.has(target)) return;

  if (type === 'mention') {
    directedMentions.add(`${source}->${target}`);
  }

  const pairKey = [source, target].sort().join('---');
  const existing = edgeByPair.get(pairKey);
  if (!existing) {
    edgeByPair.set(pairKey, { source, target, type, weight });
    return;
  }

  const nextPrio = EDGE_PRIORITY[type] ?? 0;
  const prevPrio = EDGE_PRIORITY[existing.type] ?? 0;
  if (nextPrio > prevPrio) {
    edgeByPair.set(pairKey, { source, target, type, weight });
  }
}

function resolveClassTarget(name) {
  if (!name) return undefined;
  const lower = String(name).trim().toLowerCase();
  return classEntriesByLower.get(lower) || resolveWikilinkId(`character-options/classes/${name}`) || resolveWikilinkId(name);
}

// 1. Track explicit wikilink mentions (also records mutual directionality)
for (const e of validEntities) {
  for (const link of (e.wikilinks || [])) {
    const resolvedId = resolveWikilinkId(link);
    if (resolvedId && validNodeIds.has(resolvedId) && resolvedId !== e.id) {
      upsertEdge(e.id, resolvedId, 'mention', 1);
    }
  }
}

// 2. Layer authoritative structural edges (higher priority upgrades/overrides plain mentions)
for (const e of validEntities) {
  // Structural: Subclass -> Class
  if (e.category === 'subclasses' && e.parentClass) {
    const classId = resolveClassTarget(e.parentClass);
    upsertEdge(e.id, classId, 'subclass_of', 4);
  }

  // Structural: Class-option -> Class
  if (e.category === 'class-options' && e.parentClass) {
    const classId = resolveClassTarget(e.parentClass);
    upsertEdge(e.id, classId, 'option_of', 3);
  }

  // Structural: Fighting Style / Feat prerequisites matching a Class, Fighting Style, Feat, or Race
  if ((e.category === 'fighting-styles' || e.category === 'feats') && e.prerequisite) {
    const prereqLower = String(e.prerequisite).toLowerCase();
    for (const [clsLower, clsId] of classEntriesByLower.entries()) {
      if (new RegExp(`\\b${clsLower}\\b`, 'i').test(prereqLower)) {
        upsertEdge(e.id, clsId, e.category === 'fighting-styles' ? 'option_of' : 'mention', 2);
      }
    }
    // Check exact prerequisite links to other fighting styles, feats, or races
    for (const candidate of validEntities) {
      if (candidate.id === e.id) continue;
      if (candidate.category === 'fighting-styles' || candidate.category === 'feats' || candidate.category === 'races') {
        const titleLower = candidate.title.toLowerCase();
        if (titleLower.length >= 4 && new RegExp(`\\b${titleLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(prereqLower)) {
          upsertEdge(e.id, candidate.id, 'mention', 1.8);
        }
      }
    }
  }

  // Structural: Spell -> Class & Subclass spell lists
  if (e.category === 'spells') {
    if (Array.isArray(e.classes)) {
      for (const cls of e.classes) {
        const resolved = resolveClassTarget(cls);
        upsertEdge(e.id, resolved, 'spell_list', 2);
      }
    }
    if (Array.isArray(e.subclass_spell_lists)) {
      for (const subName of e.subclass_spell_lists) {
        const key = String(subName).trim().toLowerCase();
        const aliasTarget = SUBCLASS_SPELL_ALIAS_TARGETS[key];
        const resolved = (aliasTarget && validNodeIds.has(aliasTarget)) ? aliasTarget : resolveWikilinkId(subName);
        if (resolved && validNodeIds.has(resolved)) {
          upsertEdge(e.id, resolved, 'spell_list', 2.2);
        }
      }
    }
  }

  // Structural: Item attunement class restrictions
  if (e.category === 'items' && e.attunement && e.body) {
    const attuneMatch = e.body.match(/requires attunement by (?:a |an )?([^)\n.]+)/i);
    if (attuneMatch) {
      const clause = attuneMatch[1].toLowerCase();
      for (const [clsLower, clsId] of classEntriesByLower.entries()) {
        if (new RegExp(`\\b${clsLower}\\b`, 'i').test(clause)) {
          upsertEdge(e.id, clsId, 'mention', 1.5);
        }
      }
    }
  }

  // Structural: Campaign-scoped lore, deities & campaign monsters -> Campaign Hub
  if (e.campaign_id && !isCampaignHub(e)) {
    const hubId = `campaigns/${e.campaign_id}/index`;
    if (validNodeIds.has(hubId)) {
      upsertEdge(e.id, hubId, 'campaign_content', 3);
    }
  }

  // Structural: Deity -> Recommended subclasses, Cleric Domains & Divine Patronage
  if (e.category === 'pantheons') {
    if (Array.isArray(e.recommended_oaths)) {
      for (const oath of e.recommended_oaths) {
        const resolved = resolveWikilinkId(oath);
        if (resolved && validNodeIds.has(resolved)) {
          upsertEdge(e.id, resolved, 'domain_synergy', 2.5);
        }
      }
    }
    if (Array.isArray(e.domains)) {
      for (const dom of e.domains) {
        const dClean = String(dom).trim();
        const domainCandidates = [
          `character-options/subclasses/Cleric/${dClean}`,
          `character-options/subclasses/Cleric/${dClean} Domain`,
          `character-options/subclasses/Cleric/Domain of ${dClean}`,
          `${dClean} Domain`,
          dClean
        ];
        for (const cand of domainCandidates) {
          const resolved = resolveWikilinkId(cand);
          if (resolved && validNodeIds.has(resolved) && resolved.startsWith('character-options/subclasses/Cleric/')) {
            upsertEdge(e.id, resolved, 'domain_synergy', 2.0);
            break;
          }
        }
      }
    }
    if (!e.worship_forbidden) {
      const clericId = classEntriesByLower.get('cleric');
      upsertEdge(e.id, clericId, 'deity_of', 1.5);
    }
  }
}

// 3. Semantic cross-linking for orphan-prone categories (Fighting Styles, Items, Feats, Backgrounds, Races, Templates, Rules)
const spellTitleMap = new Map();
for (const e of validEntities) {
  if (e.category === 'spells') {
    spellTitleMap.set(e.title.toLowerCase(), e.id);
  }
}

const featTitleList = validEntities
  .filter(e => e.category === 'feats')
  .map(e => ({ id: e.id, lower: e.title.toLowerCase() }));

function extractMentionedSpellIds(text) {
  if (!text) return [];
  const found = new Set();

  // 1. Italicized spell citations: *fireball*, *detect magic*, etc.
  const italicRegex = /\*([^*`\n]{3,48})\*/g;
  let m;
  while ((m = italicRegex.exec(text)) !== null) {
    const candidate = m[1].trim().toLowerCase().replace(/[.,;:!?]+$/, '');
    const sid = spellTitleMap.get(candidate);
    if (sid) found.add(sid);
  }

  // 2. Explicit "cast [the] X [spell]", "the X spell", or "scroll of X"
  const castRegex = /\b(?:cast(?:ing)?\s+(?:the\s+)?|the\s+|spell scroll of\s+|scroll of\s+)([a-z][a-z'/\s-]{3,42}?)(?:\s+spell|\s+at\s+\d|\s+without|\s+once|\s+using|[.,;\n])/gi;
  while ((m = castRegex.exec(text)) !== null) {
    const candidate = m[1].trim().toLowerCase();
    const sid = spellTitleMap.get(candidate);
    if (sid) found.add(sid);
  }

  return Array.from(found);
}

for (const e of validEntities) {
  const bodyLower = String(e.body || '').toLowerCase();

  // Spell cross-mentions inside items, feats, races, class-options, backgrounds
  if (['items', 'feats', 'races', 'class-options', 'backgrounds'].includes(e.category)) {
    for (const sid of extractMentionedSpellIds(e.body)) {
      upsertEdge(e.id, sid, 'mention', 1.4);
    }
  }

  // Fighting Styles -> Martial Classes (Fighter/Paladin/Ranger + body mentions)
  if (e.category === 'fighting-styles') {
    const isAlternateFighter = String(e.source || '').toLowerCase().includes('alternate fighter');
    if (isAlternateFighter || /\bfighter\b/i.test(bodyLower)) {
      upsertEdge(e.id, classEntriesByLower.get('fighter'), 'option_of', 2.2);
    }
    if (/\bpaladin\b/i.test(bodyLower)) {
      upsertEdge(e.id, classEntriesByLower.get('paladin'), 'option_of', 2.0);
    }
    if (/\branger\b/i.test(bodyLower)) {
      upsertEdge(e.id, classEntriesByLower.get('ranger'), 'option_of', 2.0);
    }
    if (!/\bpaladin\b|\branger\b/i.test(bodyLower) && !e.prerequisite) {
      upsertEdge(e.id, classEntriesByLower.get('paladin'), 'option_of', 1.8);
      upsertEdge(e.id, classEntriesByLower.get('ranger'), 'option_of', 1.8);
    }
    if (/unarmed|ki|monk/i.test(bodyLower)) {
      upsertEdge(e.id, classEntriesByLower.get('monk'), 'mention', 1.5);
    }
  }

  // Feats -> Classes, Races, Templates, and Combat/Resting rules
  if (e.category === 'feats') {
    for (const [clsLower, clsId] of classEntriesByLower.entries()) {
      if (clsLower.length >= 4 && new RegExp(`\\b${clsLower}\\b`, 'i').test(bodyLower)) {
        upsertEdge(e.id, clsId, 'mention', 1.4);
      }
    }
    if (/fighting style/i.test(bodyLower) || /alternate fighting initiate/i.test(e.title)) {
      upsertEdge(e.id, classEntriesByLower.get('fighter'), 'mention', 1.6);
      upsertEdge(e.id, classEntriesByLower.get('paladin'), 'mention', 1.4);
    }
    if (/weapon|armor|shield|attack roll|opportunity attack|melee|ranged|hit points/i.test(bodyLower)) {
      upsertEdge(e.id, 'rules/combat', 'mention', 1.2);
    }
    if (/short rest|long rest/i.test(bodyLower)) {
      upsertEdge(e.id, 'rules/resting', 'mention', 1.2);
    }
    if (/angelic|heavenly|deity|corpus angelus/i.test(e.title + ' ' + bodyLower + ' ' + (e.source || ''))) {
      upsertEdge(e.id, 'character-options/templates/Angelic', 'mention', 1.6);
    }
    if (/spellcasting/i.test((e.prerequisite || '') + ' ' + bodyLower)) {
      upsertEdge(e.id, classEntriesByLower.get('wizard'), 'mention', 1.3);
      upsertEdge(e.id, classEntriesByLower.get('sorcerer'), 'mention', 1.3);
    }
  }

  // Items -> Attunement rule, Class restrictions, Resting, Combat, Campaign hubs
  if (e.category === 'items') {
    if (e.attunement) {
      upsertEdge(e.id, 'rules/attunement', 'mention', 1.4);
    }
    for (const [clsLower, clsId] of classEntriesByLower.entries()) {
      if (clsLower.length >= 4 && new RegExp(`\\b${clsLower}\\b`, 'i').test(bodyLower)) {
        upsertEdge(e.id, clsId, 'mention', 1.5);
      }
    }
    if (/strahd|barovia|ravenloft/i.test(bodyLower)) {
      upsertEdge(e.id, 'campaigns/curse-of-strahd/index', 'campaign_content', 2.2);
    }
    if (/ra gol'vek|exoria|omathu/i.test(bodyLower)) {
      upsertEdge(e.id, 'campaigns/ra-golvek/index', 'campaign_content', 2.2);
    }
    if (/vyrun/i.test(bodyLower)) {
      upsertEdge(e.id, 'campaigns/vyrun/index', 'campaign_content', 2.2);
    }
    if (['Weapon', 'Armor', 'Ammunition'].includes(e.subcategory || '') || /\barmor class\b|\battack(?:s| roll)?\b|\bdamage roll\b|\bresistance to\b|\bability score\b/i.test(bodyLower)) {
      upsertEdge(e.id, 'rules/combat', 'mention', 1.2);
    }
    if (e.subcategory === 'Potion') {
      upsertEdge(e.id, classEntriesByLower.get('artificer'), 'mention', 1.2);
    }
    if (e.subcategory === 'Scroll') {
      upsertEdge(e.id, classEntriesByLower.get('wizard'), 'mention', 1.2);
    }
    if (/\b(?:short|long) rest\b|\bdawn\b|\bcharges?\b/i.test(bodyLower)) {
      upsertEdge(e.id, 'rules/resting', 'mention', 1.1);
    }
  }

  // Backgrounds -> Classes, Rules & Supplements
  if (e.category === 'backgrounds') {
    if (String(e.source || '').toLowerCase().includes('hexbound')) {
      upsertEdge(e.id, 'character-options/subclasses/Warlock/The Witch Patron', 'mention', 1.5);
      upsertEdge(e.id, 'character-options/subclasses/Wizard/School of Witchcraft', 'mention', 1.5);
    }
    if (String(e.source || '').toLowerCase().includes('corpus angelus')) {
      upsertEdge(e.id, 'character-options/classes/Paragon', 'mention', 1.5);
    }
    if (/\bdeit(?:y|ies)|temple|cleric|priest|divine|faith|prayer|oath/i.test(bodyLower)) {
      upsertEdge(e.id, classEntriesByLower.get('cleric'), 'mention', 1.3);
      upsertEdge(e.id, classEntriesByLower.get('paladin'), 'mention', 1.2);
    }
    if (/\barcane|wizard|ley line|grimoire|spellbook|sorcery|magick?\b/i.test(bodyLower)) {
      upsertEdge(e.id, classEntriesByLower.get('wizard'), 'mention', 1.3);
    }
    if (/\bwilderness|forest|herb|alchemy|beast|ranger|druid/i.test(bodyLower)) {
      upsertEdge(e.id, classEntriesByLower.get('ranger'), 'mention', 1.2);
      upsertEdge(e.id, classEntriesByLower.get('druid'), 'mention', 1.2);
    }
    if (/\bthiev|crime|smuggl|bandit|outlaw|sneak|guild|gambl/i.test(bodyLower)) {
      upsertEdge(e.id, classEntriesByLower.get('rogue'), 'mention', 1.2);
    }
    if (/\bweapon|battle|soldier|war|combat|guard/i.test(bodyLower)) {
      upsertEdge(e.id, 'rules/combat', 'mention', 1.1);
    }
    if (/\b(?:short|long) rest\b/i.test(bodyLower)) {
      upsertEdge(e.id, 'rules/resting', 'mention', 1.1);
    }
  }

  // Races -> Subclasses / Classes / Rules / Templates / Builder Guide
  if (e.category === 'races') {
    if (/aengel|angelic/i.test(e.title + ' ' + bodyLower)) {
      upsertEdge(e.id, 'character-options/templates/Angelic', 'mention', 1.7);
    }
    if (/trance|short rest|long rest/i.test(bodyLower)) {
      upsertEdge(e.id, 'rules/resting', 'mention', 1.2);
    }
    if (/unarmed strike|natural weapon|weapon proficiency|combat training|armor/i.test(bodyLower)) {
      upsertEdge(e.id, 'rules/combat', 'mention', 1.2);
    }
    for (const ft of featTitleList) {
      if (ft.lower.length >= 6 && new RegExp(`\\b${ft.lower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(bodyLower)) {
        upsertEdge(e.id, ft.id, 'mention', 1.4);
      }
    }
    if (e.source === 'SRD 5.1') {
      upsertEdge(e.id, 'character-builder', 'mention', 1.2);
    }
  }

  // Templates -> Races, Feats & Paladin/Cleric
  if (e.category === 'templates') {
    upsertEdge(e.id, classEntriesByLower.get('cleric'), 'mention', 1.4);
    upsertEdge(e.id, classEntriesByLower.get('paladin'), 'mention', 1.4);
  }

  // Spells assigned to Psion / Shaman pools -> thematic archetypes
  if (e.category === 'spells' && Array.isArray(e.classes)) {
    if (e.classes.includes('Psion')) {
      upsertEdge(e.id, 'character-options/subclasses/Fighter/Mystic', 'spell_list', 1.8);
      upsertEdge(e.id, classEntriesByLower.get('wizard'), 'spell_list', 1.4);
    }
    if (e.classes.includes('Shaman')) {
      upsertEdge(e.id, 'character-options/subclasses/Warden/Soulblood Shaman', 'spell_list', 1.8);
      upsertEdge(e.id, classEntriesByLower.get('druid'), 'spell_list', 1.4);
    }
  }
}

// Link OGL licensing rule with Getting Started guide
upsertEdge('rules/licensing', 'getting-started', 'mention', 1.2);

const degreeCounter = new Map();
for (const edge of edgeByPair.values()) {
  const isMutual =
    edge.type === 'mention' &&
    directedMentions.has(`${edge.source}->${edge.target}`) &&
    directedMentions.has(`${edge.target}->${edge.source}`);

  graphEdges.push(isMutual ? { ...edge, bidirectional: true } : edge);
  degreeCounter.set(edge.source, (degreeCounter.get(edge.source) || 0) + 1);
  degreeCounter.set(edge.target, (degreeCounter.get(edge.target) || 0) + 1);
}

for (const node of graphNodes) {
  node.linkCount = degreeCounter.get(node.id) || 0;
}

const outputData = {
  generatedAt: new Date().toISOString(),
  stats: {
    totalEntries: entries.length,
    classes: entries.filter(e => e.category === 'classes' && !e.id.endsWith('/index')).length,
    subclasses: entries.filter(e => e.category === 'subclasses' && !e.id.endsWith('/index')).length,
    races: entries.filter(e => e.category === 'races' && !e.id.endsWith('/index')).length,
    backgrounds: entries.filter(e => e.category === 'backgrounds' && !e.id.endsWith('/index')).length,
    feats: entries.filter(e => e.category === 'feats' && !e.id.endsWith('/index')).length,
    fightingStyles: entries.filter(e => e.category === 'fighting-styles' && !e.id.endsWith('/index')).length,
    classOptions: entries.filter(e => e.category === 'class-options' && !e.id.endsWith('/index')).length,
    spells: entries.filter(e => e.category === 'spells' && !e.id.endsWith('/index')).length,
    monsters: entries.filter(e => e.category === 'monsters' && !e.id.endsWith('/index')).length,
    items: entries.filter(e => e.category === 'items' && !e.id.endsWith('/index')).length,
    campaigns: entries.filter(e => e.category === 'campaigns').length,
    pantheons: entries.filter(e => e.category === 'pantheons' && !e.id.endsWith('/index')).length,
    rules: entries.filter(e => e.category === 'rules' || e.id.includes('/rules/')).length
  },
  entries,
  graph: {
    nodes: graphNodes,
    edges: graphEdges
  }
};

const targetPath = path.join(outDir, 'archiveData.json');
fs.writeFileSync(targetPath, JSON.stringify(outputData), 'utf-8');
console.log(`Generated ${targetPath} with ${entries.length} entries and ${graphEdges.length} graph connections.`);
