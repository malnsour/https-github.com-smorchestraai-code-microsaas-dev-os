#!/usr/bin/env node
// v1.5.0 Cost/Speed engine — recommend a model tier for a dispatched subtask. Advisory; the 90+ gate
// is unchanged. node scripts/tier-hint.mjs --task "..." [--files "a.ts,b.md"] [--json]
import { recommendTier } from './lib/tier-hint-core.mjs';
import { guardArgs } from './lib/cli.mjs';

const KNOWN_FLAGS = ['--task', '--files', '--json', '--quiet', '-h', '--help'];
const USAGE = `tier-hint — recommend a model tier for a dispatched subtask: codemod($0) / haiku / sonnet / opus
Usage: node scripts/tier-hint.mjs --task "..." [--files "a.ts,b.md"] [--json]
Advisory only — a tier NAME + qualitative cost band (never hardcoded prices). Conservative: hard work never goes to a weak model.`;

function parseArgs(argv) {
  const a = { task: '', files: [], json: false, quiet: false };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--task') a.task = argv[++i] || '';
    else if (t === '--files') a.files = (argv[++i] || '').split(',').map((s) => s.trim()).filter(Boolean);
    else if (t === '--json') a.json = true;
    else if (t === '--quiet') a.quiet = true;
  }
  return a;
}

function main() {
  const argv = process.argv.slice(2);
  guardArgs(argv, { known: KNOWN_FLAGS, usage: USAGE });
  const args = parseArgs(argv);
  if (!args.task && args.files.length === 0) {
    console.error('✗ tier-hint: need --task "..." or --files "a,b"');
    process.exit(2);
  }
  const rec = recommendTier({ task: args.task, files: args.files });
  if (args.json) {
    process.stdout.write(JSON.stringify(rec, null, 2) + '\n');
  } else if (!args.quiet) {
    console.log(`tier: ${rec.tier}  (cost: ${rec.cost}, complexity ${rec.score})`);
    console.log(`  why: ${rec.reason}`);
    console.log(`  note: advisory — set a DISPATCHED subagent's model to this tier; mechanical work need not hit Opus. The 90+ gate is unchanged.`);
  }
  process.exit(0);
}

main();
