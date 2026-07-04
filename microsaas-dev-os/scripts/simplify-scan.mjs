#!/usr/bin/env node
// v1.5.0 Elegant engine — flag concrete simplify targets for the elegance-pause. Advisory (exit 0).
//   node scripts/simplify-scan.mjs --files "src/a.ts,src/b.tsx" [--max-lines 400] [--json]
//   node scripts/simplify-scan.mjs --scan-dir src [--json]
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { scanContent, aggregate, SCANNABLE_EXT } from './lib/simplify-core.mjs';
import { guardArgs } from './lib/cli.mjs';

const KNOWN_FLAGS = ['--files', '--scan-dir', '--max-lines', '--json', '--quiet', '-h', '--help'];
const USAGE = `simplify-scan — flag concrete simplify targets (oversized files, commented-out code, debt) for the elegance-pause
Usage: node scripts/simplify-scan.mjs (--files "a.ts,b.tsx" | --scan-dir src) [--max-lines 400] [--json]
Advisory — exit 0 always; it feeds the elegance-pause, it does not replace it.`;

function parseArgs(argv) {
  const a = { files: [], scanDir: '', maxFileLines: 400, json: false, quiet: false };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--files') a.files = (argv[++i] || '').split(',').map((s) => s.trim()).filter(Boolean);
    else if (t === '--scan-dir') a.scanDir = argv[++i] || '';
    else if (t === '--max-lines') { const n = Number.parseInt(argv[++i], 10); if (Number.isInteger(n) && n > 0) a.maxFileLines = n; }
    else if (t === '--json') a.json = true;
    else if (t === '--quiet') a.quiet = true;
  }
  return a;
}

function* walk(dir) {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === 'dist' || e.name === '.next') continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (e.isFile()) yield p;
  }
}

function main() {
  const argv = process.argv.slice(2);
  guardArgs(argv, { known: KNOWN_FLAGS, usage: USAGE });
  const args = parseArgs(argv);

  let targets = args.files.map((f) => resolve(f));
  if (args.scanDir) targets = targets.concat([...walk(resolve(args.scanDir))]);
  targets = [...new Set(targets)].filter((f) => existsSync(f) && SCANNABLE_EXT.has(extname(f)) && statSync(f).isFile());

  if (targets.length === 0) {
    if (args.json) process.stdout.write(JSON.stringify({ total: 0, counts: {}, findings: [] }, null, 2) + '\n');
    else if (!args.quiet) console.log('simplify-scan: no scannable files given (pass --files or --scan-dir)');
    process.exit(0);
  }

  const findings = targets.flatMap((f) => {
    try { return scanContent(readFileSync(f, 'utf8'), f); } catch { return []; }
  });
  const agg = aggregate(findings);

  if (args.json) {
    process.stdout.write(JSON.stringify(agg, null, 2) + '\n');
  } else if (!args.quiet) {
    if (agg.total === 0) {
      console.log(`✓ simplify-scan: clean (${targets.length} files) — nothing obvious to simplify`);
    } else {
      console.log(`simplify-scan — ${agg.total} target(s) for the elegance-pause:`);
      for (const f of agg.findings) console.log(`  [${f.type}] ${f.file}:${f.line} — ${f.message}`);
    }
  }
  process.exit(0); // advisory
}

main();
