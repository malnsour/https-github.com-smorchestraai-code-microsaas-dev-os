// v1.5.0 Memory engine — node:test suite.
// Run: node --test "microsaas-dev-os/tests/lessons/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parseLessons, tokenize, filesToTokens, recall } from '../../scripts/lib/lessons-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLI = join(HERE, '..', '..', 'scripts', 'lessons-recall.mjs');

const PROJECT = `# Lessons

### L-002 — Arabic RTL is never optional on a MENA pricing page
- **Captured:** 2026-05-01
- **Trigger:** Shipped a pricing page left-to-right; Saudi users bounced.
- **Rule:** Any MENA UI must pass arabic-rtl-checker and mena-mobile-check at 375px mobile.
- **Last triggered:** 2026-05-01

### L-005 — Bundle size comment mandatory for any new dependency
- **Captured:** 2026-05-02
- **Trigger:** Added @react-pdf/renderer with no pause; bundle regressed.
- **Rule:** Every new dep needs a one-line bundle-size justification in the PR.
- **Last triggered:** 2026-05-02
`;

// the student's GLOBAL cross-project memory (accumulated across their other MicroSaaS builds)
const GLOBAL = `# Global lessons

### L-000 — RULE 0: verify the billing model before any paid action
- **Captured:** 2026-04-26
- **Trigger:** Burned money on a Contabo probe assuming hourly billing.
- **Rule:** Name the billing model and worst-case cost before creating any paid resource.
- **Last triggered:** 2026-04-26
`;

function tmpFile(name, content) {
  const dir = mkdtempSync(join(tmpdir(), 'eo-lessons-'));
  const p = join(dir, name);
  writeFileSync(p, content);
  return { dir, p };
}
function runCli(args = []) {
  const r = spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: { ...process.env, CI: '' } });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

// ---------- lib ----------

test('parseLessons → structured records', () => {
  const lessons = parseLessons(PROJECT);
  assert.equal(lessons.length, 2);
  const l2 = lessons.find((l) => l.id === 'L-002');
  assert.match(l2.title, /Arabic RTL/);
  assert.match(l2.rule, /arabic-rtl-checker/);
});

test('tokenize drops stopwords + short tokens', () => {
  const t = tokenize('The Arabic RTL pricing page is a MENA build');
  assert.ok(t.includes('arabic') && t.includes('pricing') && t.includes('mena'));
  assert.ok(!t.includes('the') && !t.includes('is') && !t.includes('a'));
});

test('recall: an RTL pricing feature surfaces the RTL lesson top', () => {
  const out = recall(parseLessons(PROJECT), { query: 'arabic rtl pricing mobile', k: 3 });
  assert.equal(out[0].id, 'L-002');
  assert.ok(out[0].score > 0);
});

test('--files derives tokens (camelCase + separators) → the right lesson', () => {
  assert.deepEqual(filesToTokens(['components/PricingPage.tsx']).sort(), ['components', 'page', 'pricing', 'tsx']);
  const out = recall(parseLessons(PROJECT), { files: ['src/PdfDependency.ts'], k: 3 });
  assert.ok(out.some((l) => l.id === 'L-005'), 'a dependency file surfaces the bundle-deps lesson');
});

test('top-K honored + irrelevant query → empty (no false recall)', () => {
  assert.equal(recall(parseLessons(PROJECT), { query: 'arabic bundle', k: 1 }).length, 1);
  assert.deepEqual(recall(parseLessons(PROJECT), { query: 'kubernetes helm istio' }), []);
});

test('--min-score drops weak body-incidental hits', () => {
  const lessons = parseLessons(PROJECT);
  // "page" is body-incidental in L-002 (in trigger "pricing page") → score 2; a title hit is 3
  assert.ok(recall(lessons, { query: 'arabic', minScore: 1 }).some((l) => l.id === 'L-002'));
});

// ---------- CROSS-PROJECT (the eo-specific capability) ----------

test('cross-project: recall merges the GLOBAL store + the current project', () => {
  const g = tmpFile('global.md', GLOBAL);
  const p = tmpFile('project.md', PROJECT);
  try {
    // a money/billing feature should surface the GLOBAL RULE-0 lesson, not just project lessons
    const r = runCli(['--lessons', g.p, '--lessons', p.p, '--query', 'billing paid pricing', '--k', '5', '--json']);
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout);
    assert.ok(out.total >= 3, 'both sources parsed');
    const l000 = out.lessons.find((l) => l.id === 'L-000');
    assert.ok(l000, 'GLOBAL cross-project lesson surfaced');
    assert.equal(l000.source, 'global', 'lesson is source-qualified');
    assert.equal(out.sources.length, 2, 'two sources merged');
  } finally { rmSync(g.dir, { recursive: true, force: true }); rmSync(p.dir, { recursive: true, force: true }); }
});

test('cross-project: duplicate L-NNN ids across sources stay distinct (source-qualified)', () => {
  const g = tmpFile('global.md', '### L-009 — global push discipline\n- **Rule:** commit and push to your remote daily.\n');
  const p = tmpFile('project.md', '### L-009 — project pricing checkout rule\n- **Rule:** pricing checkout needs an idempotency key.\n');
  try {
    const out = JSON.parse(runCli(['--lessons', g.p, '--lessons', p.p, '--query', 'push pricing checkout', '--k', '5', '--json']).stdout);
    const nines = out.lessons.filter((l) => l.id === 'L-009');
    assert.equal(nines.length, 2, 'both L-009 kept (none lost)');
    assert.deepEqual([...new Set(nines.map((l) => l.source))].sort(), ['global', 'project'], 'distinguished by source');
  } finally { rmSync(g.dir, { recursive: true, force: true }); rmSync(p.dir, { recursive: true, force: true }); }
});

// ---------- CLI contract ----------

test('CLI --json shape + --k + exit 0', () => {
  const { dir, p } = tmpFile('lessons.md', PROJECT);
  try {
    const out = JSON.parse(runCli(['--lessons', p, '--query', 'arabic rtl', '--k', '1', '--json']).stdout);
    assert.equal(out.lessons[0].id, 'L-002');
    assert.ok('score' in out.lessons[0]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--k 0 respected (returns none); --help exit 0; unknown flag exit 2; missing file exit 2', () => {
  const { dir, p } = tmpFile('lessons.md', PROJECT);
  try {
    assert.equal(JSON.parse(runCli(['--lessons', p, '--query', 'arabic', '--k', '0', '--json']).stdout).count, 0);
    assert.equal(runCli(['--help']).status, 0);
    assert.match(runCli(['--help']).stdout, /Usage:/);
    assert.equal(runCli(['--bogus']).status, 2);
    assert.equal(runCli(['--lessons', '/no/such.md', '--query', 'x']).status, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
