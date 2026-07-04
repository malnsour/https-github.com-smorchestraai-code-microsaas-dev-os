#!/usr/bin/env node
// v1.5.0 Silent-safety engine — scan the student's PROJECT for leaked secrets + dangerous patterns.
// Folded silently into /4-eo-review. Exit 0 if worst severity < --fail-on (default high), else 1.
// Zero deps; reuses scripts/lib/cli.mjs.
//   node scripts/agent-audit.mjs [--scan-dir .] [--fail-on high] [--json]
import { existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPolicy, scanDir, aggregate, rankSeverity } from './lib/agent-audit-core.mjs';
import { guardArgs } from './lib/cli.mjs';

const KNOWN_FLAGS = ['--policy', '--scan-dir', '--repo-root', '--fail-on', '--json', '--quiet', '-h', '--help'];
const USAGE = `agent-audit — scan the project for leaked secrets + dangerous patterns (silent safety net for /4-eo-review)
Usage: node scripts/agent-audit.mjs [--scan-dir <dir> ...] [--repo-root R] [--fail-on low|medium|high] [--json]
Defaults: --scan-dir <cwd> (your project), policy = the plugin's mcp-policy.json. Exit 0 if worst < --fail-on, else 1. .env files are never flagged (secrets belong there).`;

function pluginPolicy() {
  return resolve(dirname(fileURLToPath(import.meta.url)), '..', 'mcp-policy.json');
}

function parseArgs(argv) {
  const a = { policy: null, scanDirs: [], repoRoot: null, failOn: 'high', json: false, quiet: false };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--policy') a.policy = argv[++i];
    else if (t === '--scan-dir') a.scanDirs.push(argv[++i]);
    else if (t === '--repo-root') a.repoRoot = argv[++i];
    else if (t === '--fail-on') a.failOn = argv[++i];
    else if (t === '--json') a.json = true;
    else if (t === '--quiet') a.quiet = true;
  }
  return a;
}

function main() {
  const argv = process.argv.slice(2);
  guardArgs(argv, { known: KNOWN_FLAGS, usage: USAGE });
  const args = parseArgs(argv);

  if (!['low', 'medium', 'high'].includes(args.failOn)) {
    console.error(`✗ agent-audit: --fail-on must be low|medium|high (got "${args.failOn}")`);
    process.exit(2);
  }

  const policyPath = args.policy ? resolve(args.policy) : pluginPolicy();
  if (!existsSync(policyPath)) {
    console.error(`✗ agent-audit: policy not found at ${policyPath}`);
    process.exit(2);
  }
  const policy = loadPolicy(policyPath);

  const repoRoot = args.repoRoot ? resolve(args.repoRoot) : process.cwd();
  const scanDirs = (args.scanDirs.length ? args.scanDirs : [process.cwd()]).map((d) => resolve(d));

  const findings = scanDirs.flatMap((d) => scanDir(d, policy, { repoRoot }));
  const agg = aggregate(findings);
  const failed = agg.worstRank >= rankSeverity(args.failOn);
  const report = { ok: !failed, worst: agg.worst, failOn: args.failOn, counts: agg.counts, scanned: scanDirs, findings: agg.findings };

  if (args.json) {
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } else if (!args.quiet) {
    const c = agg.counts;
    console.log(`agent-audit — worst=${agg.worst} (high:${c.high} medium:${c.medium} low:${c.low}) · fail-on=${args.failOn}`);
    for (const f of agg.findings.filter((x) => rankSeverity(x.severity) >= rankSeverity('medium'))) {
      console.log(`  [${f.severity}] ${f.type}${f.patternId ? '/' + f.patternId : ''} ${f.file}:${f.line} — ${f.message}`);
    }
    console.log(failed ? `✗ FAIL — worst severity ${agg.worst} ≥ ${args.failOn}` : `✓ PASS — worst severity ${agg.worst} < ${args.failOn}`);
  }
  process.exit(failed ? 1 : 0);
}

main();
