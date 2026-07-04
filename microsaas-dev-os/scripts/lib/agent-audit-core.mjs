// v1.5.0 Silent-safety engine — security audit core (pure functions, zero deps). For eo students the
// primary value is SECRETS-IN-CODE: a pasted live Stripe/OpenAI/Anthropic/AWS key is the classic
// student mistake. Scans the project's files against mcp-policy.json (secret + dangerous patterns,
// doc-vs-executable severity). Folded silently into /4-eo-review — a net, not a student lesson.
// (Ported from smorch-dev WS-3.)
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep, extname, basename } from 'node:path';

const SEVERITY_ORDER = ['info', 'low', 'medium', 'high', 'critical'];
const SEVERITY_RANK = { info: 0, low: 1, medium: 2, high: 3, critical: 4 };
const SCANNABLE_EXT = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.vue', '.svelte', '.py', '.md', '.sh', '.bash', '.json', '.txt', '.yml', '.yaml']);
// a dangerous-command string in a .md is usually prose/example → downgrade one rank; secrets stay high everywhere.
const DOC_EXT = new Set(['.md', '.txt', '.yml', '.yaml']);
const MAX_FILE_BYTES = 1_000_000;

export function rankSeverity(sev) {
  return SEVERITY_RANK[sev] ?? 0;
}

export function downgradeSeverity(sev) {
  const i = SEVERITY_ORDER.indexOf(sev);
  return i <= 0 ? 'info' : SEVERITY_ORDER[i - 1];
}

export function loadPolicy(path) {
  const p = JSON.parse(readFileSync(path, 'utf8'));
  const compile = (list) => (list || []).map((d) => ({ ...d, _re: new RegExp(d.re, d.flags || '') }));
  Object.defineProperty(p, '_dangerous', { value: compile(p.dangerousPatterns), enumerable: false });
  Object.defineProperty(p, '_secret', { value: compile(p.secretPatterns), enumerable: false });
  Object.defineProperty(p, '_exclude', { value: new Set(p.excludePaths || []), enumerable: false });
  return p;
}

function* walk(dirAbs) {
  let entries;
  try {
    entries = readdirSync(dirAbs, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    if (e.name === '.git' || e.name === 'node_modules' || e.name === 'dist' || e.name === '.next') continue;
    const abs = join(dirAbs, e.name);
    if (e.isDirectory()) yield* walk(abs);
    else if (e.isFile()) yield abs;
  }
}

// Scan every text file under dirAbs for leaked-secret + dangerous-command patterns.
export function scanDir(dirAbs, policy, { repoRoot }) {
  const dangerous = policy._dangerous ?? (policy.dangerousPatterns || []).map((d) => ({ ...d, _re: new RegExp(d.re, d.flags || '') }));
  const secret = policy._secret ?? (policy.secretPatterns || []).map((d) => ({ ...d, _re: new RegExp(d.re, d.flags || '') }));
  const exclude = policy._exclude ?? new Set(policy.excludePaths || []);
  const findings = [];

  for (const abs of walk(dirAbs)) {
    const rel = relative(repoRoot, abs).split(sep).join('/');
    if (exclude.has(rel)) continue;
    const base = basename(abs);
    if (base === '.env' || base.startsWith('.env.')) continue; // secrets BELONG in env files — never flag them
    if (!SCANNABLE_EXT.has(extname(abs))) continue;
    let content;
    try {
      content = readFileSync(abs, 'utf8');
    } catch {
      continue;
    }
    if (content.length > MAX_FILE_BYTES) continue;
    const isDoc = DOC_EXT.has(extname(abs));
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const d of dangerous) {
        if (d._re.test(line)) {
          const severity = isDoc ? downgradeSeverity(d.severity) : d.severity;
          findings.push({ type: 'dangerous-pattern', patternId: d.id, severity, baseSeverity: d.severity, inDoc: isDoc, message: d.message, file: rel, line: i + 1, snippet: line.trim().slice(0, 200) });
        }
      }
      for (const s of secret) {
        if (s._re.test(line)) findings.push({ type: 'secret', patternId: s.id, severity: s.severity, message: s.message, file: rel, line: i + 1 });
      }
    }
  }
  return findings;
}

export function aggregate(findings) {
  const counts = { info: 0, low: 0, medium: 0, high: 0, critical: 0 };
  let worstRank = -1;
  let worst = 'none';
  for (const f of findings) {
    const sev = f.severity || 'info';
    counts[sev] = (counts[sev] || 0) + 1;
    if (rankSeverity(sev) > worstRank) {
      worstRank = rankSeverity(sev);
      worst = sev;
    }
  }
  return { worst, worstRank, counts, findings };
}
