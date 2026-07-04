// v1.5.0 engine — tiny shared CLI guards so every backend script handles --help and rejects
// unknown flags identically. (Ported from smorch-dev; zero deps.)
export function wantsHelp(argv) {
  return argv.includes('-h') || argv.includes('--help');
}

// Returns flag-shaped tokens (start with '-') that aren't in `known`. Value tokens
// (paths etc.) don't start with '-', so they're ignored.
export function unknownFlags(argv, known) {
  const set = new Set(known);
  return argv.filter((a) => a.startsWith('-') && !set.has(a));
}

// Print usage + exit 0 on --help; print error + exit 2 on any unknown flag.
// Call at the very top of main(), before any side effects.
export function guardArgs(argv, { known, usage }) {
  if (wantsHelp(argv)) {
    process.stdout.write(usage.endsWith('\n') ? usage : usage + '\n');
    process.exit(0);
  }
  const unknown = unknownFlags(argv, known);
  if (unknown.length) {
    process.stderr.write(`✗ unknown flag(s): ${unknown.join(' ')} (see --help)\n`);
    process.exit(2);
  }
}
