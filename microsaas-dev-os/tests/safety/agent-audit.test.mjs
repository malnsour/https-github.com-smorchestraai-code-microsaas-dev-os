// v1.5.0 Silent-safety engine — node:test suite.
// Run: node --test "microsaas-dev-os/tests/safety/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { loadPolicy, scanDir, aggregate } from '../../scripts/lib/agent-audit-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..'); // microsaas-dev-os/
const CLI = join(ROOT, 'scripts', 'agent-audit.mjs');
const POLICY = join(ROOT, 'mcp-policy.json');
const LIVE_KEY = 'sk_live_' + 'abcdefghij1234567890ABCDE';

function makeProject() {
  const root = mkdtempSync(join(tmpdir(), 'eo-proj-'));
  mkdirSync(join(root, 'src'), { recursive: true });
  writeFileSync(join(root, 'src/pay.ts'), `const stripe = "${LIVE_KEY}";\neval(userInput);\nexport const ok = 1;\n`);
  writeFileSync(join(root, '.env'), `STRIPE_SECRET=${LIVE_KEY}\n`); // the RIGHT place — must NOT flag
  writeFileSync(join(root, '.env.example'), 'STRIPE_SECRET=sk_live_xxx\n');
  writeFileSync(join(root, 'README.md'), 'Store your secret key in .env, never in code. Use eval responsibly.\n');
  return root;
}
function runCli(args = []) {
  const r = spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: { ...process.env, CI: '' } });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

test('loadPolicy reads the eo policy', () => {
  const p = loadPolicy(POLICY);
  assert.equal(p.schema, 'eo-safety/v1');
  assert.ok(p.secretPatterns.some((s) => s.id === 'stripe-live'));
});

test('flags a leaked LIVE key + eval in source code', () => {
  const root = makeProject();
  try {
    const findings = scanDir(join(root, 'src'), loadPolicy(POLICY), { repoRoot: root });
    assert.ok(findings.some((f) => f.type === 'secret' && f.patternId === 'stripe-live' && f.severity === 'high'));
    assert.ok(findings.some((f) => f.type === 'dangerous-pattern' && f.patternId === 'eval-call'));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('CRITICAL: a real secret in .env / .env.example is NOT flagged (secrets belong there)', () => {
  const root = makeProject();
  try {
    const findings = scanDir(root, loadPolicy(POLICY), { repoRoot: root });
    const envHits = findings.filter((f) => f.file && f.file.startsWith('.env'));
    assert.deepEqual(envHits, [], `must not flag env files: ${JSON.stringify(envHits)}`);
    // but the SAME key in src/ IS flagged
    assert.ok(findings.some((f) => f.type === 'secret' && f.file === 'src/pay.ts'));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('prose in a README is not a false positive', () => {
  const root = makeProject();
  try {
    const findings = scanDir(root, loadPolicy(POLICY), { repoRoot: root });
    // "Store your secret key in .env" has no assignment → no hardcoded-credential; eval in prose .md downgraded, not high
    assert.ok(!findings.some((f) => f.file === 'README.md' && f.severity === 'high'));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('false-positive guards: CSS token / short sk- run / hyphenated mock cred NOT flagged; a real key IS', () => {
  const root = mkdtempSync(join(tmpdir(), 'eo-fp-'));
  const shortSk = 'sk-' + 'a'.repeat(36); // < 40 → must NOT flag (the scorer's low-entropy FP)
  const realSk = 'sk-' + 'a'.repeat(44);  // >= 40 → must flag
  try {
    mkdirSync(join(root, 'src'));
    writeFileSync(join(root, 'src/ui.ts'), `const buttonToken = "rounded-lg-shadow-token-primary";\nconst x = "${shortSk}";\n`);
    writeFileSync(join(root, 'src/auth.test.ts'), 'const password = "test-password-1234567890";\n'); // hyphenated mock
    writeFileSync(join(root, 'src/real.ts'), `const openai = "${realSk}";\n`);
    const f = scanDir(join(root, 'src'), loadPolicy(POLICY), { repoRoot: root });
    assert.ok(!f.some((x) => x.file === 'src/ui.ts'), `CSS token + short sk- must be silent: ${JSON.stringify(f.filter((x) => x.file === 'src/ui.ts'))}`);
    assert.ok(!f.some((x) => x.file === 'src/auth.test.ts'), 'hyphenated mock cred must be silent');
    assert.ok(f.some((x) => x.patternId === 'openai-key' && x.file === 'src/real.ts'), 'a real OpenAI-length key IS flagged');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('aggregate worst severity', () => {
  assert.equal(aggregate([{ severity: 'low' }, { severity: 'high' }, { severity: 'medium' }]).worst, 'high');
});

// ---------- CLI ----------

test('CLI --fail-on high → exit 1 on a leaked live key; clean dir → exit 0', () => {
  const root = makeProject();
  try {
    const r = runCli(['--scan-dir', join(root, 'src'), '--repo-root', root, '--fail-on', 'high', '--json']);
    assert.equal(r.status, 1);
    const out = JSON.parse(r.stdout);
    assert.equal(out.ok, false);
    assert.equal(out.worst, 'high');
  } finally { rmSync(root, { recursive: true, force: true }); }

  const clean = mkdtempSync(join(tmpdir(), 'eo-clean-'));
  try {
    mkdirSync(join(clean, 'src'));
    writeFileSync(join(clean, 'src/app.ts'), 'export const add = (a, b) => a + b;\n');
    assert.equal(runCli(['--scan-dir', join(clean, 'src'), '--repo-root', clean, '--fail-on', 'high']).status, 0);
  } finally { rmSync(clean, { recursive: true, force: true }); }
});

test('CLI --help exit 0; unknown flag exit 2; bad --fail-on exit 2', () => {
  assert.equal(runCli(['--help']).status, 0);
  assert.match(runCli(['--help']).stdout, /Usage:/);
  assert.equal(runCli(['--bogus']).status, 2);
  assert.equal(runCli(['--fail-on', 'banana']).status, 2);
});
