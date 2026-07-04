// v1.5.0 Cost/Speed engine — cost-aware tier hint. Given a task + changed files, recommend which model
// a DISPATCHED subagent should use: mechanical work → a cheap tier (or a $0 codemod = do it
// deterministically, skip the model), hard reasoning → the top tier. Borrows ruflo's complexity→bucket
// idea WITHOUT its Thompson-bandit/neural-router stack — a transparent heuristic. Zero deps.
//
// QUALITY-FLOOR GUARD: routing is CONSERVATIVE (it under-offloads rather than risk a weak model on hard
// work). The 90+ ship gate is unchanged — cheaper/faster must never lower the outcome.
// Output is a TIER NAME + qualitative cost band only — never hardcoded $ (the claude-api skill owns rates).
// (Ported from smorch-dev WS-2.)

const HIGH = [
  'architect', 'architecture', 'design', 'redesign', 'refactor', 'security', 'secure', 'crypto',
  'cryptographic', 'auth', 'authentication', 'migrate', 'migration', 'concurrency', 'concurrent',
  'race', 'algorithm', 'distributed', 'consensus', 'schema', 'optimize', 'optimization',
  'performance', 'scalability', 'incident', 'root-cause', 'debug', 'threat', 'protocol', 'payment',
  'stripe', 'webhook', 'rtl', 'arabic',
];
const LOW = [
  'typo', 'rename', 'format', 'formatting', 'whitespace', 'indent', 'prettier', 'lint',
  'comment', 'comments', 'bump', 'version', 'copy', 'wording', 'spelling', 'readme', 'changelog',
  'docs', 'doc', 'rephrase', 'capitalize',
];
// Purely structural transforms that need no model (the $0 path, à la ruflo ADR-143).
const CODEMOD = [
  'remove console', 'remove-console', 'console.log', 'var to const', 'var-to-const',
  'add logging', 'add-logging', 'strip console', 'let to const',
];

const W = 0.15;
const DOC_EXT = new Set(['.md', '.txt', '.mdx']);
const CODE_HINT = /(^|\/)(src|lib|api|app|server|components|scripts)\//i;

export function analyzeComplexity({ task = '', files = [] } = {}) {
  const text = String(task).toLowerCase();
  const high = HIGH.filter((k) => new RegExp(`\\b${k}`).test(text));
  const low = LOW.filter((k) => new RegExp(`\\b${k}\\b`).test(text));
  const codemod = CODEMOD.filter((k) => text.includes(k));

  let score = 0.5 + high.length * W - low.length * W;

  // scope signals
  const n = files.length;
  if (n === 1) score -= 0.1;
  else if (n > 15) score += 0.25;
  else if (n > 5) score += 0.15;

  if (n > 0) {
    const ext = (f) => (f.includes('.') ? f.slice(f.lastIndexOf('.')) : '');
    const allDocs = files.every((f) => DOC_EXT.has(ext(f)));
    const anyCore = files.some((f) => CODE_HINT.test(f));
    if (allDocs) score -= 0.2;
    if (anyCore) score += 0.1;
  }

  score = Math.max(0, Math.min(1, score));
  return { score: Number(score.toFixed(3)), high, low, codemod, fileCount: n };
}

export function recommendTier(input) {
  const a = analyzeComplexity(input);
  let tier, cost, reason;
  // A recognized structural transform with NO hard-reasoning signal is a $0 codemod regardless of where
  // it lives. "refactor the console.log architecture" keeps a HIGH hit → not a codemod.
  if (a.codemod.length && a.high.length === 0) {
    tier = 'codemod'; cost = 'none ($0 — no model)';
    reason = `structural transform (${a.codemod.join(', ')}) — deterministic, skip the model`;
  } else if (a.score < 0.4) {
    tier = 'haiku'; cost = 'low';
    reason = `mechanical / low-complexity${a.low.length ? ` (${a.low.join(', ')})` : ''} — cheapest model suffices`;
  } else if (a.score < 0.65) {
    // a SINGLE hard/risk keyword (payment/auth/rtl/schema… → 0.65) already escalates to opus, so the
    // bugs that fail the eo 90+ gate never sit on a mid model. The 0.65 boundary is inclusive-to-opus.
    tier = 'sonnet'; cost = 'medium';
    reason = `moderate complexity — mid tier`;
  } else {
    tier = 'opus'; cost = 'high';
    reason = a.high.length
      ? `hard reasoning (${a.high.join(', ')}) — top tier warranted`
      : `large scope (${a.fileCount} files) — top tier warranted`;
  }
  return { tier, cost, score: a.score, reason, factors: { high: a.high, low: a.low, codemod: a.codemod, fileCount: a.fileCount } };
}

// Total a batch of dispatched tasks by recommended tier — the "how much could this weekend offload" view.
export function summarize(recs) {
  const byTier = { codemod: 0, haiku: 0, sonnet: 0, opus: 0 };
  for (const r of recs) byTier[r.tier] = (byTier[r.tier] || 0) + 1;
  const offloadable = byTier.codemod + byTier.haiku;
  return { byTier, total: recs.length, offloadable, offloadPct: recs.length ? Math.round((100 * offloadable) / recs.length) : 0 };
}
