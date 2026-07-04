// v1.5.0 Cost/Speed engine — node:test suite.
// Run: node --test "microsaas-dev-os/tests/tier-hint/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { recommendTier, summarize } from '../../scripts/lib/tier-hint-core.mjs';

const CLI = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'scripts', 'tier-hint.mjs');
function runCli(args = []) {
  const r = spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: { ...process.env, CI: '' } });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

test('mechanical task → haiku', () => {
  assert.equal(recommendTier({ task: 'fix a typo in the README', files: ['README.md'] }).tier, 'haiku');
  assert.equal(recommendTier({ task: 'bump the version string' }).tier, 'haiku');
});

test('hard reasoning task → opus', () => {
  const r = recommendTier({ task: 'design a distributed consensus protocol' });
  assert.equal(r.tier, 'opus');
});

test('structural transform → codemod ($0)', () => {
  const r = recommendTier({ task: 'remove all console.log statements', files: ['src/x.ts'] });
  assert.equal(r.tier, 'codemod');
  assert.match(r.cost, /\$0/);
});

test('moderate task → sonnet', () => {
  assert.equal(recommendTier({ task: 'add a unit test for the login form' }).tier, 'sonnet');
});

// MENA / payment risk: the bugs that fail the 90+ gate must NOT be routed to a weak model
test('quality-floor: payment/webhook + Arabic RTL work escalates above haiku', () => {
  assert.notEqual(recommendTier({ task: 'implement the stripe payment webhook handler' }).tier, 'haiku');
  assert.notEqual(recommendTier({ task: 'fix the arabic rtl pricing layout', files: ['components/Pricing.tsx'] }).tier, 'haiku');
});

test('quality-floor: a SINGLE risk keyword goes straight to opus (not sonnet)', () => {
  assert.equal(recommendTier({ task: 'validate the payment' }).tier, 'opus');
  assert.equal(recommendTier({ task: 'handle the auth session' }).tier, 'opus');
  // a non-risk moderate task stays sonnet
  assert.equal(recommendTier({ task: 'add a unit test for the login form' }).tier, 'sonnet');
});

test('scope signal: many code files push the recommendation up', () => {
  const many = recommendTier({ task: 'update handlers', files: Array.from({ length: 12 }, (_, i) => `src/h${i}.ts`) });
  const one = recommendTier({ task: 'update handler', files: ['docs/x.md'] });
  assert.ok(['sonnet', 'opus'].includes(many.tier));
  assert.equal(one.tier, 'haiku');
});

test('summarize computes offload %', () => {
  const recs = [
    recommendTier({ task: 'fix typo' }),
    recommendTier({ task: 'remove console.log', files: ['src/a.ts'] }),
    recommendTier({ task: 'design distributed consensus' }),
    recommendTier({ task: 'add a test' }),
  ];
  const s = summarize(recs);
  assert.equal(s.offloadable, 2); // haiku(typo) + codemod(console)
  assert.equal(s.offloadPct, 50);
});

test('CLI --json shape; --help exit 0; unknown flag exit 2; no input exit 2', () => {
  const out = JSON.parse(runCli(['--task', 'fix a typo', '--json']).stdout);
  assert.ok(['codemod', 'haiku', 'sonnet', 'opus'].includes(out.tier));
  assert.ok('score' in out && 'reason' in out);
  assert.equal(runCli(['--help']).status, 0);
  assert.match(runCli(['--help']).stdout, /Usage:/);
  assert.equal(runCli(['--bogus']).status, 2);
  assert.equal(runCli([]).status, 2);
});
