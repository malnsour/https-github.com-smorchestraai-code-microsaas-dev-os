// v1.5.0 Elegant engine — simplify scan (pure functions, zero deps). Flags concrete structural smells
// the elegance-pause asks about ("is there a simpler way?") so the simplify is TARGETED, not vibes:
// oversized files, blocks of commented-out code (// and /* */), and debt markers. Advisory — it feeds
// the elegance-pause gate, it doesn't replace it. Distinct from the safety engine — this is clean code.
//
// Precision matters: a noisy scan trains students to ignore it. A comment is "commented-out code" only
// if it has real code STRUCTURE (declaration, call, assignment, control-flow-with-paren, closer) — not
// merely a prose line that happens to start with a word like "return" or "for".

const DEFAULT_MAX_FILE_LINES = 400;
const DEBT = /\b(TODO|FIXME|XXX|HACK)\b/;
export const SCANNABLE_EXT = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.vue', '.svelte', '.py']);

// Does this comment CONTENT (already stripped of // or *) look like real code, not prose?
export function looksLikeCode(c) {
  if (!c) return false;
  if (/^(import|export|const|let|var|function|async function|class)\b/.test(c)) return true; // declarations
  if (/^(if|for|while|switch|catch)\s*\(/.test(c)) return true;                              // control-flow with paren
  if (/^[}{)\]]+[;,)\s]*$/.test(c)) return true;                                              // lone braces/closers
  if (/[\w.$\]]\s*=[^=]/.test(c) || /=>/.test(c)) return true;                                // assignment / arrow
  if (/^[\w.$]+(\.[\w$]+)*\s*\([^)]*\)\s*;?\s*$/.test(c)) return true;                         // a call: foo.bar(...)
  if (/^return\b.*[;)\]}]\s*$/.test(c)) return true;                                          // return <expr>;
  return false;
}

function slashComment(line) {
  const m = line.match(/^\s*\/\/[!/]?\s?(.*)$/);
  return m ? m[1].trim() : null;
}

export function scanContent(content, file, { maxFileLines = DEFAULT_MAX_FILE_LINES } = {}) {
  const findings = [];
  const lineCount = content ? content.replace(/\n+$/, '').split('\n').length : 0;
  if (lineCount > maxFileLines) {
    findings.push({ type: 'oversized-file', file, line: 1, count: lineCount, message: `${lineCount} lines (> ${maxFileLines}) — consider splitting into smaller modules` });
  }

  const lines = content.split('\n');
  let run = 0;
  let runStart = 0;
  const flush = () => {
    if (run >= 3) findings.push({ type: 'commented-out-code', file, line: runStart, count: run, message: `${run} consecutive lines of commented-out code — delete it (git remembers)` });
    run = 0;
  };

  let inBlock = false;
  let blockStart = 0;
  let blockCode = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // debt markers — only inside a comment (avoids flagging strings / identifiers)
    if (DEBT.test(line) && (/\/\/|\/\*/.test(line) || /^\s*\*/.test(line))) {
      findings.push({ type: 'debt-marker', file, line: i + 1, message: line.trim().slice(0, 120) });
    }

    // /* … */ block-commented code
    if (!inBlock && /\/\*/.test(line) && !/\*\//.test(line)) {
      inBlock = true; blockStart = i + 1; blockCode = 0;
      flush();
      continue;
    }
    if (inBlock) {
      if (/\*\//.test(line)) {
        if (blockCode >= 3) findings.push({ type: 'commented-out-code', file, line: blockStart, count: blockCode, message: `${blockCode}-line /* */ block of commented-out code — delete it` });
        inBlock = false;
        continue;
      }
      if (looksLikeCode(line.replace(/^\s*\*?\s?/, '').trim())) blockCode++;
      continue;
    }

    // // commented-out code run
    const c = slashComment(line);
    if (c !== null && looksLikeCode(c)) {
      if (run === 0) runStart = i + 1;
      run++;
    } else {
      flush();
    }
  }
  flush();
  return findings;
}

export function aggregate(findings) {
  const counts = {};
  for (const f of findings) counts[f.type] = (counts[f.type] || 0) + 1;
  return { total: findings.length, counts, findings };
}
