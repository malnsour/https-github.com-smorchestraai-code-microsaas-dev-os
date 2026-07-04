// v1.5.0 Elegant engine — node:test suite.
// Run: node --test "microsaas-dev-os/tests/simplify/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { scanContent, aggregate } from '../../scripts/lib/simplify-core.mjs';

const CLI = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'scripts', 'simplify-scan.mjs');
function runCli(args = []) {
  const r = spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: { ...process.env, CI: '' } });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

test('oversized file flagged', () => {
  const big = Array.from({ length: 420 }, (_, i) => `const x${i} = ${i};`).join('\n');
  const f = scanContent(big, 'src/big.ts');
  assert.ok(f.some((x) => x.type === 'oversized-file'));
  // and not flagged under a higher threshold
  assert.ok(!scanContent(big, 'src/big.ts', { maxFileLines: 500 }).some((x) => x.type === 'oversized-file'));
});

test('commented-out code block flagged; prose comments are not', () => {
  const commentedCode = '// const a = 1;\n// if (a) return a;\n// export default a;\nconst real = 1;\n';
  assert.ok(scanContent(commentedCode, 'a.ts').some((x) => x.type === 'commented-out-code'));
  const prose = '// This explains the pricing logic\n// for MENA customers in AED\n// see the BRD\nconst real = 1;\n';
  assert.ok(!scanContent(prose, 'a.ts').some((x) => x.type === 'commented-out-code'));
});

test('debt markers flagged (only inside comments)', () => {
  const f = scanContent('const a = 1; // TODO: handle the empty state\nconst b = 2; // FIXME later\n', 'a.ts');
  assert.equal(f.filter((x) => x.type === 'debt-marker').length, 2);
  // a TODO inside a string literal is NOT a debt marker
  assert.equal(scanContent('const label = "TODO list";\n', 'a.ts').filter((x) => x.type === 'debt-marker').length, 0);
});

test('keyword-initial PROSE comments are NOT flagged as code (the noise-FP guard)', () => {
  const prose = [
    '// return early if the list is empty',
    '// for each customer we compute VAT',
    '// switch to Arabic when the locale is ar',
    '// if you change this, update the test',
    'const real = 1;',
  ].join('\n');
  assert.ok(!scanContent(prose, 'a.ts').some((x) => x.type === 'commented-out-code'), 'prose must not flag');
  // …but real commented-out code still does
  const code = '// if (x) { return x; }\n// for (const c of list) total += c;\n// foo.bar();\nconst real = 1;\n';
  assert.ok(scanContent(code, 'a.ts').some((x) => x.type === 'commented-out-code'), 'real code must flag');
});

test('/* */ block of commented-out code is flagged', () => {
  const block = '/*\nconst a = 1;\nif (b) { return a; }\nfoo.bar(a);\n*/\nconst real = 1;\n';
  assert.ok(scanContent(block, 'a.tsx').some((x) => x.type === 'commented-out-code'));
  // a /* */ prose block is not
  const prose = '/*\n This component renders the pricing table\n for MENA customers in AED.\n See the BRD.\n*/\nconst real = 1;\n';
  assert.ok(!scanContent(prose, 'a.tsx').some((x) => x.type === 'commented-out-code'));
});

test('oversized off-by-one: exactly maxFileLines is OK, +1 is flagged', () => {
  const exact = Array.from({ length: 400 }, (_, i) => `const x${i} = ${i};`).join('\n') + '\n'; // trailing newline
  assert.ok(!scanContent(exact, 'a.ts', { maxFileLines: 400 }).some((x) => x.type === 'oversized-file'));
  const over = Array.from({ length: 401 }, (_, i) => `const x${i} = ${i};`).join('\n') + '\n';
  assert.ok(scanContent(over, 'a.ts', { maxFileLines: 400 }).some((x) => x.type === 'oversized-file'));
});

test('clean code → no findings', () => {
  assert.deepEqual(scanContent('export const add = (a, b) => a + b;\n', 'a.ts'), []);
});

test('aggregate counts by type', () => {
  const agg = aggregate([{ type: 'debt-marker' }, { type: 'debt-marker' }, { type: 'oversized-file' }]);
  assert.equal(agg.total, 3);
  assert.equal(agg.counts['debt-marker'], 2);
});

// ---------- CLI ----------

test('CLI --files --json reports findings', () => {
  const dir = mkdtempSync(join(tmpdir(), 'eo-simplify-'));
  try {
    const p = join(dir, 'x.ts');
    writeFileSync(p, '// const dead = 1;\n// const dead2 = 2;\n// return dead;\nconst real = 1; // TODO clean this\n');
    const out = JSON.parse(runCli(['--files', p, '--json']).stdout);
    assert.ok(out.total >= 2);
    assert.ok(out.findings.some((f) => f.type === 'commented-out-code'));
    assert.ok(out.findings.some((f) => f.type === 'debt-marker'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('CLI advisory exit 0; --help exit 0; unknown flag exit 2; no files → exit 0 clean', () => {
  assert.equal(runCli(['--files', '/no/such.ts']).status, 0); // advisory, never blocks
  assert.equal(runCli(['--help']).status, 0);
  assert.match(runCli(['--help']).stdout, /Usage:/);
  assert.equal(runCli(['--bogus']).status, 2);
});
