#!/usr/bin/env node
// v1.5.0 Memory engine — relevance-ranked lessons recall. Given a feature (free-text and/or changed
// files), print the top-K relevant lessons instead of loading the whole lessons.md into context.
// CROSS-PROJECT by default: reads the student's GLOBAL ~/.claude/lessons.md (memory accumulated across
// all their MicroSaaS projects — /8-eo-retro promotes lessons there) + the current project's
// .claude/lessons.md. So project #2 starts smarter than project #1. Zero deps; reuses lib/cli.mjs.
//   node scripts/lessons-recall.mjs --query "arabic rtl pricing" [--k 5] [--min-score 2] [--json]
//   node scripts/lessons-recall.mjs --files "components/Pricing.tsx,api/checkout.ts" --k 3
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve, basename } from 'node:path';
import { homedir } from 'node:os';
import { parseLessons, recall } from './lib/lessons-core.mjs';
import { guardArgs } from './lib/cli.mjs';

const KNOWN_FLAGS = ['--lessons', '--query', '--files', '--k', '--min-score', '--json', '--full', '--quiet', '-h', '--help'];
const USAGE = `lessons-recall — top-K relevant lessons for a feature (cross-project; instead of the whole lessons.md)
Usage: node scripts/lessons-recall.mjs [--lessons P ...] (--query "text" | --files "a.ts,b.ts") [--k N] [--min-score N] [--json] [--full]
Defaults: --lessons ~/.claude/lessons.md (global, cross-project) + ./.claude/lessons.md (current project), --k 5, --min-score 1. Exit 2 on a missing explicit --lessons file or no query.`;

function intArg(v, fallback, min) {
  const n = Number.parseInt(v, 10);
  return Number.isInteger(n) && n >= min ? n : fallback;
}

function parseArgs(argv) {
  const a = { lessons: [], query: '', files: [], k: 5, minScore: 1, json: false, full: false, quiet: false };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--lessons') a.lessons.push(argv[++i]);
    else if (t === '--query') a.query = argv[++i] || '';
    else if (t === '--files') a.files = (argv[++i] || '').split(',').map((s) => s.trim()).filter(Boolean);
    else if (t === '--k') a.k = intArg(argv[++i], 5, 0); // 0 is respected (returns none), non-int → 5
    else if (t === '--min-score') a.minScore = intArg(argv[++i], 1, 1);
    else if (t === '--json') a.json = true;
    else if (t === '--full') a.full = true;
    else if (t === '--quiet') a.quiet = true;
  }
  return a;
}

function die(msg) {
  console.error(`✗ lessons-recall: ${msg}`);
  process.exit(2);
}

function main() {
  const argv = process.argv.slice(2);
  guardArgs(argv, { known: KNOWN_FLAGS, usage: USAGE });
  const args = parseArgs(argv);

  if (!args.query && args.files.length === 0) die('need --query "..." or --files "a,b" to rank against');

  let sources;
  if (args.lessons.length) {
    for (const p of args.lessons) if (!existsSync(resolve(p))) die(`lessons file not found: ${p}`);
    sources = args.lessons.map((p) => ({ path: resolve(p), label: basename(p).replace(/\.md$/, '') }));
  } else {
    // cross-project (global) + current project, source-labeled so duplicate L-NNN ids across files stay distinct
    sources = [
      { path: join(homedir(), '.claude', 'lessons.md'), label: 'global' },
      { path: resolve('.claude/lessons.md'), label: 'project' },
    ].filter((s) => existsSync(s.path));
    if (sources.length === 0) die('no lessons.md found (looked in ~/.claude and ./.claude) — pass --lessons');
  }

  const lessons = sources.flatMap((s) =>
    parseLessons(readFileSync(s.path, 'utf8')).map((l) => ({ ...l, source: s.label })));
  const hits = recall(lessons, { query: args.query, files: args.files, k: args.k, minScore: args.minScore });

  if (args.json) {
    process.stdout.write(JSON.stringify({
      query: args.query, files: args.files, k: args.k, sources: sources.map((s) => s.label), total: lessons.length, count: hits.length,
      lessons: hits.map((h) => ({ id: h.id, source: h.source, title: h.title, rule: h.rule, score: h.score, ...(args.full ? { body: h.body } : {}) })),
    }, null, 2) + '\n');
  } else if (!args.quiet) {
    if (hits.length === 0) {
      console.log(`(no relevant lessons among ${lessons.length})`);
    } else {
      console.log(`Top ${hits.length} of ${lessons.length} lessons for this feature:`);
      for (const h of hits) {
        console.log(`\n${h.id} [${h.source}] (score ${h.score}) — ${h.title}`);
        if (args.full) console.log(h.body.trimEnd());
        else if (h.rule) console.log(`  → ${h.rule}`);
      }
    }
  }
  process.exit(0);
}

main();
