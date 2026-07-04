---
description: Execute a planned feature via TDD. Writes test first, then minimal impl, then refactors.
---

# /3-eo-code

**Pillar:** Boris #2 (Subagent) + #5 (Elegance) — via superpowers TDD
**When to run:** After `/2-eo-dev-plan` is approved.

## What it does

1. For each AC in the plan:
   - Un-skip the placeholder test (from handover-bridge)
   - Write the test properly (red)
   - Implement minimal code to pass (green)
   - Refactor with elegance pause (blue)
2. Dispatch subagents for independent work in parallel — and **cost-route each** (Cost/Speed engine, v1.5.0):
   consult `scripts/tier-hint.mjs --task "<subtask>" --files "<files>"` to set the dispatched subagent's model —
   mechanical edits → Haiku (or a `$0` codemod = do it deterministically, skip the model), hard logic
   (payment / auth / RTL / schema) → Opus. Conservative: hard work never goes to a weak model; the 90+ gate
   is unchanged. This is what makes the weekend cheaper + faster.
3. After implementation: run `scripts/simplify-scan.mjs --files "<changed files>"` (Elegant engine, v1.5.0)
   to surface concrete simplify targets — oversized files, blocks of commented-out code, debt markers — then
   run the elegance-pause skill **on those targets**. Turns "is there a simpler way?" from vibes into a punch list.
4. Append any corrections to `.claude/lessons.md` via lessons-manager

## Workflow

```
1. Verify plan exists (from /2-eo-dev-plan)
2. Read architecture/tech-stack-decision.md → respect SaaSfast mode
3. For each AC:
   a. Red → green → blue via superpowers:test-driven-development
      (fallback: internal TDD loop — red test first, minimal impl, refactor)
   b. If >1 independent file → superpowers:subagent-driven-development
      (fallback: sequential edits)
4. Run elegance-pause before final commit
5. Stage + commit with conventional message + @AC-N.N refs
```

## Hidden plumbing (graceful degrade)

| Step | First choice | Fallback |
|------|--------------|----------|
| Cost-route a subtask | `scripts/tier-hint.mjs` (mechanical→Haiku/$0, hard→Opus) | dispatch at the session's default model |
| Simplify targets | `scripts/simplify-scan.mjs` (feeds the elegance-pause) | elegance-pause from memory (always present) |
| TDD loop | `superpowers:test-driven-development` | Internal red→green→blue loop |
| Parallel file edits | `superpowers:subagent-driven-development` | Sequential edits |
| Elegance review | `elegance-pause` (ships with this plugin) | — (always present) |

## Arguments

`$ARGUMENTS` — optional: specific AC to focus on (e.g., "AC-1.2")

## Exit criteria

- All targeted ACs have passing tests
- Elegance pause block in commit message
- No `.skip` tests in the committed range

## After green — update tracker

Update `_dev-progress.md` row for this story:
- `Status` stays `🔨 coding`. **`/3-eo-code` does NOT flip status to `🧪 scoring`.** That happens only when `/4-eo-review` runs cleanly.
- `Tests` = `{passing}/{total} passing`
- `Last updated` = today; `Last command` = `/3-eo-code {arg}`

**Linear next: `/4-eo-review`** (NOT `/5-eo-score` — never skip review). Print to founder:
```
✅ All ACs green. Status stays 🔨 coding until review passes.
   Next: /4-eo-review (catches bugs, security, RTL, mobile issues before scoring)
```
