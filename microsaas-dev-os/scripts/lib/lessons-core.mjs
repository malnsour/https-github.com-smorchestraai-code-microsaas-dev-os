// v1.5.0 Memory engine — relevance-ranked lessons recall (pure functions, zero deps).
// Parses lessons.md (### L-NNN — title + **Trigger/Rule/Check** fields, the eo lessons-manager format)
// and returns the top-K lessons relevant to a feature — instead of loading the whole file into context.
// (Ported from smorch-dev WS-1.) Cross-project: recall reads the student's GLOBAL ~/.claude/lessons.md
// (memory accumulated across all their MicroSaaS projects) plus the current project's .claude/lessons.md.

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'at', 'by', 'as', 'be',
  'is', 'are', 'was', 'were', 'it', 'its', 'this', 'that', 'these', 'those', 'any', 'all', 'must',
  'not', 'no', 'do', 'does', 'did', 'has', 'have', 'had', 'will', 'would', 'can', 'if', 'then',
  'than', 'but', 'so', 'from', 'into', 'out', 'up', 'down', 'over', 'per', 'via', 'you', 'your',
]);

export function tokenize(text) {
  if (!text) return [];
  return [...new Set(
    String(text).toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !STOPWORDS.has(t)),
  )];
}

// Derive search tokens from changed file paths: split on path/word separators + camelCase.
export function filesToTokens(files = []) {
  const out = new Set();
  for (const f of files) {
    const spaced = String(f)
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2') // APIKeyManager → API KeyManager
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2'); // ArabicDashboard → Arabic Dashboard
    for (const t of spaced.toLowerCase().split(/[^a-z0-9]+/)) {
      if (t.length >= 3) out.add(t);
    }
  }
  return [...out];
}

function fieldValue(block, label) {
  // matches a line like:  - **Trigger:** some text...
  const re = new RegExp(`\\*\\*${label}:?\\*\\*:?\\s*([^\\n]*)`, 'i');
  const m = block.match(re);
  return m ? m[1].trim() : '';
}

export function parseLessons(md) {
  if (!md) return [];
  const lines = md.split('\n');
  const lessons = [];
  let cur = null;
  for (const line of lines) {
    const h = line.match(/^###\s+(L-[0-9A-Za-z]+)\s*[—-]\s*(.*)$/);
    if (h) {
      if (cur) lessons.push(cur);
      cur = { id: h[1], title: h[2].trim(), body: line + '\n' };
    } else if (cur) {
      cur.body += line + '\n';
    }
  }
  if (cur) lessons.push(cur);
  for (const l of lessons) {
    l.trigger = fieldValue(l.body, 'Trigger');
    l.rule = fieldValue(l.body, 'Rule');
    l.check = fieldValue(l.body, 'Check');
    l.captured = fieldValue(l.body, 'Captured');
    l.lastTriggered = fieldValue(l.body, 'Last triggered');
  }
  return lessons;
}

// Weighted, single-count-per-token relevance: title ×3, trigger/rule ×2, anywhere-in-body ×1.
export function scoreLesson(lesson, queryTokens) {
  const titleSet = new Set(tokenize(lesson.title));
  const triggerSet = new Set(tokenize(lesson.trigger));
  const ruleSet = new Set(tokenize(lesson.rule));
  const bodySet = new Set(tokenize(lesson.body));
  let score = 0;
  for (const t of queryTokens) {
    if (titleSet.has(t)) score += 3;
    else if (triggerSet.has(t) || ruleSet.has(t)) score += 2;
    else if (bodySet.has(t)) score += 1;
  }
  return score;
}

function recencyKey(l) {
  // lastTriggered like "2026-04-29"; fall back to captured; missing → epoch.
  const d = (l.lastTriggered || l.captured || '').match(/\d{4}-\d{2}-\d{2}/);
  return d ? d[0] : '0000-00-00';
}

export function recall(lessons, { query = '', files = [], k = 5, minScore = 1 } = {}) {
  const queryTokens = [...new Set([...tokenize(query), ...filesToTokens(files)])];
  if (queryTokens.length === 0) return [];
  const floor = Math.max(1, minScore);
  return lessons
    .map((l) => ({ ...l, score: scoreLesson(l, queryTokens) }))
    .filter((l) => l.score >= floor)
    .sort((a, b) => b.score - a.score || recencyKey(b).localeCompare(recencyKey(a)) || a.id.localeCompare(b.id))
    .slice(0, k);
}
