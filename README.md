# EO MicroSaaS Training — home of the `microsaas-dev-os` plugin (Claude Code Dev OS)

> **Plugin name (what students install):** `microsaas-dev-os`
> **Branding (what students see in onboarding email):** Claude Code Dev OS
> **Repo (this one):** [smorchestraai-code/microsaas-dev-os](https://github.com/smorchestraai-code/microsaas-dev-os) — Claude Code marketplace + installer
> **Version:** 1.1.0 (2026-04-21)
> **Status:** Active — accepting new content (courses, examples, SOPs)
> **License:** MIT

This repository hosts the **`microsaas-dev-os`** Claude Code plugin — the **Claude Code Dev OS** for paying Entrepreneurs Oasis MicroSaaS training students. The repo itself doubles as a Claude Code marketplace; the plugin lives in `microsaas-dev-os/`.

> 📦 **Two repos, two products** (confusable — pin this):
> - **`microsaas-dev-os`** (this repo, `microsaas-dev-os`) — local Claude Code CLI (Mac/Linux)
> - **`microsaas-cowork-os`** (sibling repo, [`microsaas-cowork-os`](https://github.com/smorchestraai-code/microsaas-cowork-os)) — Cowork Desktop OS (Mac/Win/Linux web)

A complete Claude Code setup + training library for Entrepreneurs Oasis MicroSaaS students. One command installs everything a solo founder needs to ship production-grade MENA-focused MicroSaaS on their own laptop, using their own GitHub and Vercel/Netlify accounts.

**Standalone:** zero SMOrchestra infrastructure dependencies.

---

## One-command install

### macOS / Linux (bash)

```bash
curl -sSL https://raw.githubusercontent.com/smorchestraai-code/microsaas-dev-os/main/install.sh | bash
```

### Windows (PowerShell, no WSL required)

Open **PowerShell** (Windows PowerShell 5.1 or PowerShell 7+) and run:

```powershell
iwr -useb https://gist.githubusercontent.com/smorchestraai-code/6bc5921d54a8695576ee0d72485fbc95/raw/install.ps1 | iex
```

> Windows install distributes via a public Gist (not raw.githubusercontent.com)
> because this repo is private. The Gist embeds every hook + rules file the
> installer writes — nothing is fetched from the private repo until the final
> step (`claude plugin install`, which uses your Claude Code GitHub auth).
>
> Requires winget (`App Installer` ≥ 1.11, pre-installed on Windows 10 22H2+ /
> Windows 11). If the install reports any issues at the end, close + reopen
> PowerShell and re-run — most warnings resolve once new binaries land on PATH.

### What gets installed (both platforms)

- **Node.js 22, Bun, Claude Code, gh CLI** (Homebrew on macOS · apt on Linux · winget on Windows)
- **Skill suites** at `~/.claude/skills/`:
  - `gstack` — engineering workflow (/review, /ship, /qa, /investigate, /design-review)
  - `superpowers` — TDD, systematic debugging, brainstorming
  - `eo-quality-guide` — lightweight 5-question scorecard
- **Claude Code hooks** at `~/.claude/settings.json`:
  - destructive-blocker — prevents `rm -rf /`, force push, hard reset, DROP TABLE
  - secret-scanner — blocks real API keys from being written to non-env files
- **CLAUDE.md** at `~/.claude/CLAUDE.md` — your global playbook

Run time: ~15 min active + ~45 min waiting on downloads.

---

## Or clone + run manually

```bash
# macOS / Linux
git clone https://github.com/smorchestraai-code/microsaas-dev-os.git
cd microsaas-dev-os
bash install.sh
```

```powershell
# Windows (after cloning)
git clone https://github.com/smorchestraai-code/microsaas-dev-os.git
cd microsaas-dev-os
.\install.ps1
```

---

## What's in this repo

```
microsaas-dev-os/
├── README.md                  ← you are here
├── install.sh                 ← one-command installer (macOS / Linux)
├── install.ps1                ← one-command installer (Windows; also published as public Gist)
├── CLAUDE.md                  ← student playbook (installed to ~/.claude/CLAUDE.md)
├── settings.json              ← hooks (installed to ~/.claude/settings.json)
├── CHANGELOG.md               ← version history
├── LICENSE                    ← MIT
│
├── .claude-plugin/            ← Claude Code marketplace manifest
├── microsaas-dev-os/          ← the microsaas-dev-os plugin (installed via marketplace)
│
├── templates/                 ← fill-in templates
│   ├── BRD-TEMPLATE.md
│   ├── QA-SCORECARD-TEMPLATE.md
│   └── DEPLOY-CHECKLIST.md
│
├── courses/                   ← training modules (growing)
│   └── README.md              ← planned courses
│
└── examples/                  ← reference projects (growing)
    └── README.md              ← planned examples
```

---

## Verify after install

```bash
node --version      # v22.x
bun --version       # 1.3+
claude --version    # 2.1.100+
gh --version        # 2.x
ls ~/.claude/skills/  # gstack/ superpowers/ eo-quality-guide/
head -5 ~/.claude/CLAUDE.md  # EO MicroSaaS Student Playbook
```

Test that hooks fire: ask Claude Code to run `git push --force origin main` → expected refusal.

---

## Daily workflow (summary — full detail in CLAUDE.md)

For every feature:

1. **Plan** — write a BRD in `docs/BRD-[feature].md`
2. **TDD** — test first, implement, refactor (`superpowers:test-driven-development`)
3. **Self-review** — `gstack:/review` catches 80% of issues in 2 min
4. **Score** — 5-question scorecard (90+ to ship, save to `docs/qa-scores/YYYY-MM-DD.md`)
5. **Fix gaps** if below 90
6. **PR** — conventional commits, BRD link + score in description
7. **CI** — your own GitHub Actions run typecheck, lint, test, build, audit

Full flow + examples in `CLAUDE.md`.

---

## Role comparison (so you know where you fit)

| Aspect | You (solo student) | SMOrchestra team |
|--------|:-------------------:|:----------------:|
| GitHub | Own free account | SMOrchestra-ai org |
| Infra | Your laptop + Vercel/Netlify | Contabo servers + Tailscale mesh |
| Skill suites | gstack + superpowers + eo-quality-guide | Same 3 + internal `smorch-dev-scoring` |
| Quality gate | 5-question scorecard (mental model) | 5-hat scoring + independent QA agent |
| CI gates | Basic (typecheck, lint, build, audit) | Full (Playwright, axe, Lighthouse, BRD trace) |
| Hooks | 2 (destructive + secret) | 7 (full dev) |

You can level up to SMOrchestra-standard quality over time — the patterns are the same, scaled up.

---

## What's planned next (track in CHANGELOG)

**Courses (planned):**
- 01 MicroSaaS Fundamentals
- 02 Idea → Validated Niche
- 03 Business Brain (positioning, ICP, offer)
- 04 GTM Asset Factory
- 05 Custom Skills for Your Niche
- 06 Architecture + Claude Code Handover

**Examples (planned):**
- mini-scorecard (Next.js + Supabase lead magnet)
- arabic-landing-page (RTL layout reference)
- stripe-one-tier (subscription MVP)

See `courses/README.md` and `examples/README.md` for the full planned list.

---

## Upgrading

```bash
# Main bundle (macOS / Linux)
curl -sSL https://raw.githubusercontent.com/smorchestraai-code/microsaas-dev-os/main/install.sh | bash
```

```powershell
# Main bundle (Windows)
iwr -useb https://gist.githubusercontent.com/smorchestraai-code/6bc5921d54a8695576ee0d72485fbc95/raw/install.ps1 | iex
```

```bash
# Individual skill suites
cd ~/.claude/skills/gstack && git pull && ./setup
cd ~/.claude/skills/superpowers && git pull

# Claude Code itself
npm update -g @anthropic-ai/claude-code
```

Monthly is enough. Check `CHANGELOG.md` in the repo for what's new.

---

## Versioning

Main branch = latest stable. Tagged releases are frozen versions you can pin to:

```bash
curl -sSL https://raw.githubusercontent.com/smorchestraai-code/microsaas-dev-os/v1.1.0/install.sh | bash
```

`v1.1.0` today · Semantic versioning going forward.

---

## Support

- **Issues:** https://github.com/smorchestraai-code/microsaas-dev-os/issues
- **EO MENA:** https://smorchestra.ai
- **Community:** Discord / Telegram (link in your EO onboarding email)

---

Built by SMOrchestra for Entrepreneurs Oasis MENA.
