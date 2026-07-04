# Rollback path — v1.5.0 engine upgrade

The v1.5.0 engine upgrade is built so it can be undone completely, at any stage, back to the exact
current student-facing version.

## The anchor
- **Tag `pre-v1.5.0`** points at commit `e5c1cb8` — the exact last-known-good state (plugin **v1.4.6** +
  the post-tag install/Windows fixes). It is **pushed to `origin`**, so it survives a local wipe.
- `main` is **not touched** by the engine work. Each engine is built on its own `feat/v1.5.0-*` branch and
  lands only via PR. **Students are unaffected** until a new version is explicitly tagged + released
  (the installer pulls from the published release, not from a feature branch).

## How to revert

**1 — Before any engine PR is merged (nothing to undo on `main`):**
```
git worktree remove ../microsaas-dev-os-wt-memory      # discard the work tree
git branch -D feat/v1.5.0-memory-engine                # discard the branch
```

**2 — After an engine PR merged, to undo just that change (safe, preferred):**
```
git revert <merge-commit-sha>                           # creates an explicit undo commit
git push origin main
```

**3 — Full reset of `main` back to the anchor (nuclear; needs CEO approval per L-009):**
```
git checkout main
git reset --hard pre-v1.5.0                             # restore the exact pre-upgrade state
git push --force-with-lease origin main                 # ESCALATION GATE — Mamoun only
```

## Per-engine isolation
Memory → Cost/Speed → Elegant → Safety each ship as a **separate branch + PR + commit**, so any single
engine can be reverted independently with option 2 without affecting the others.

## What is NOT changed (so there's less to revert)
No telemetry, no new student commands, no curriculum/cert/bilingual. The student-facing surface
(`/1`→`/8`) is byte-identical; only the backend `scripts/` and the command-doc wiring change.
