# EO MicroSaaS — Windows Student Setup Guide (Zero → Ready to Build)

> **Audience:** new EO MicroSaaS student on a **Windows 10 (22H2+) or Windows 11** machine, no Claude or developer tooling installed yet.
>
> **What you'll have when done:**
>
> - Claude Desktop ("Cowork") with the EO planning plugin
> - Claude Code CLI in PowerShell with the EO dev plugin
> - Claude for Chrome extension
> - GitHub MCP + Firecrawl MCP wired into Claude Code
> - All 3 paid repos (microsaas-dev-os, microsaas-cowork-os, SaaSfast-ar) cloned + plugin-installed
>
> **Time:** about 90 minutes active + 30 minutes of background downloads.
>
> **Cost beyond the training fee:** Claude Pro or Max subscription (required for Cowork plugins and Claude for Chrome), Firecrawl free tier (sufficient to start), everything else is free.

---

## Read this section first — the order matters

Each phase depends on the previous one. **Do not skip ahead.** Specifically:

- Claude Desktop needs your Anthropic account (Phase 2) before plugins (Phase 5).
- Claude Code needs your GitHub auth (Phase 4) before the EO dev plugin (Phase 4) and Cowork plugin install via UI (Phase 5).
- MCP setups (Phases 7-8) need Claude Code working (Phase 4).
- Claude for Chrome (Phase 6) needs a paid Claude plan (so do Phases 2 and 5 — same plan).

If anything in a phase fails, stop and fix it before continuing. Each phase has a **Verify** block — if Verify fails, do not continue.

---

## Prerequisites checklist

Before starting, confirm:

- [ ] **Windows 10 22H2** or **Windows 11**. Open the built-in Windows PowerShell and run `winver` — earlier Windows versions don't have winget pre-installed.
- [ ] **PowerShell 7** will be installed in Phase 3 (Step 3.1). Don't install it manually beforehand — the guide walks you through it from the default Windows PowerShell 5.1.
- [ ] **Internet connection** that won't drop for 2 hours.
- [ ] **Admin access** on the laptop (or someone who can approve UAC prompts when they appear).
- [ ] **An email address** you'll use across all the accounts below.
- [ ] **A credit/debit card** ready for: Claude Pro/Max ($20/mo or $100/mo), Firecrawl (free tier first — card only if you upgrade later).
- [ ] **2GB of free disk space** (Node, Bun, Claude Code, the 3 repos).

---

# Phase 1 — GitHub account + accept your repo invitations

**Time:** 10 minutes
**Goal:** you become a GitHub collaborator on the 3 private repos that ship with the training.

## Step 1.1 — Create your GitHub account (skip if you have one)

1. Go to **https://github.com/signup**.
2. Use the same email you registered with for the training.
3. Pick a clear username (you'll use it in code commits forever — `firstname-lastname` is fine).
4. Verify your email — GitHub sends a code; paste it.

## Step 1.2 — Reply to your EO onboarding email with your GitHub username

You received a "Welcome to EO MicroSaaS — one step to unlock your access" email from `mamoun@entrepreneursoasis.me`. **Reply** to that email with one line:

> My GitHub username is: `your-username-here`

Wait for confirmation that you've been added as a collaborator (usually within a few hours).

## Step 1.3 — Accept the 3 GitHub invitations

When the provisioning runs, GitHub sends you 3 separate emails with subject:

> `smorchestraai-code invited you to ... — accept the invitation`

You'll get one for each of:

- `microsaas-dev-os` — your Claude Code dev environment plugin
- `microsaas-cowork-os` — your Claude Desktop planning plugin
- `SaaSfast-ar` — the bilingual Arabic/English SaaS boilerplate

**Click "View invitation" → "Accept invitation" on each one.** You can also accept them from https://github.com/notifications.

### ✅ Verify Phase 1

Visit each of these in your browser — you should see the repo (not a 404):

- https://github.com/smorchestraai-code/microsaas-dev-os
- https://github.com/smorchestraai-code/microsaas-cowork-os
- https://github.com/smorchestraai-code/SaaSfast-ar

If any returns 404, the invitation isn't accepted yet. Re-check your email, including spam.

---

# Phase 2 — Install Claude Desktop ("Cowork")

**Time:** 10 minutes
**Goal:** Anthropic's desktop app installed and signed in. Throughout EO training we call this "Cowork" — it's the same app.

## Step 2.1 — Download

1. Open Chrome (or Edge) and go to **https://claude.ai/download**.
2. Click **Download for Windows**. You'll get a `.exe` file (~150 MB).

## Step 2.2 — Install

1. Double-click the `.exe`. Approve the UAC prompt.
2. Wait for the installer to finish (~2 min).
3. Claude opens automatically. If not, find **Claude** in the Start menu.

## Step 2.3 — Sign in + subscribe

1. Click **Sign in with email** (or Google).
2. Use the same email as your GitHub.
3. After sign-in, go to **Settings → Subscription**.
4. Subscribe to **Pro** ($20/mo) at a minimum. **Max** ($100/mo) is recommended if you want Claude for Chrome and bigger context windows.
   - Pro is the floor for installing plugins and using Claude for Chrome.
   - Max unlocks Claude Opus / 4.7-level models with much larger context.

### ✅ Verify Phase 2

Claude Desktop opens to a new chat. Type "hello" and press Enter — Claude responds. You see your name in the top-right corner with a Pro/Max badge.

If sign-in fails: clear cookies for claude.ai in your browser, try again. If subscription fails: contact `support@anthropic.com`.

---

# Phase 3 — Install the dev environment (one PowerShell command)

**Time:** 20-25 minutes (mostly background downloads)
**Goal:** PowerShell 7, Node.js 22, Bun, Claude Code CLI, gh, git, hooks, and the microsaas-dev-os plugin all installed.

## Step 3.1 — Install PowerShell 7

Windows ships with **Windows PowerShell 5.1**, which is from 2016 and has known issues with UTF-8 encoding, modern Node/npm output, and some MCP commands. Before running anything else in this phase, install **PowerShell 7** (the modern cross-platform PowerShell — runs side-by-side with 5.1, doesn't replace it).

1. Press the **Windows key**, type **PowerShell**, click **Windows PowerShell** (this is the built-in 5.1 you're replacing).
2. In that window, run:

   ```powershell
   winget install --exact --id Microsoft.PowerShell --silent --scope user --accept-source-agreements --accept-package-agreements
   ```

3. Wait for the install to finish (~2 min). If a UAC prompt appears, click **Yes**.
4. **Close that Windows PowerShell window.** You're done with 5.1 — never use it again for EO work.

## Step 3.2 — Open PowerShell 7

1. Press the **Windows key**, type **PowerShell** again, and look for the entry that says simply **PowerShell** (no "Windows" prefix, often with a different icon). Click it. This is PS 7.
2. Confirm by running:

   ```powershell
   $PSVersionTable.PSVersion
   ```

   You should see `Major : 7` (or higher). If you still see `Major : 5`, you opened the wrong shell — close it and look for the entry called just **PowerShell**.

3. The window opens at `C:\Users\you>` or `C:\Windows\System32>` — both are fine, you don't need to `cd` anywhere.
4. **Do NOT run as Administrator** unless the installer specifically says so. We use `--scope user` everywhere so UAC stays out of your way.

## Step 3.3 — Paste the install command

Copy this exact line, paste into PowerShell, press Enter:

```powershell
iwr -useb https://gist.githubusercontent.com/smorchestraai-code/6bc5921d54a8695576ee0d72485fbc95/raw/install.ps1 | iex
```

You'll see progress for ~15 minutes. The script:

- Installs git, Node.js 22 LTS, GitHub CLI, and Python 3 via winget (per-user, no admin needed)
- Installs Bun via its official installer
- Installs Claude Code via npm
- Writes the EO security hooks to `~\.claude\hooks\` (destructive-blocker + secret-scanner)
- Writes a Windows-compatible `~\.claude\settings.json` that wires those hooks
- Writes the student playbook to `~\.claude\CLAUDE.md`
- Clones `gstack` and `superpowers` skill suites
- Registers the `microsaas-dev-os` plugin marketplace and installs the plugin
- Sets your PowerShell profile to UTF-8 so Claude Code's Unicode renders cleanly
- Runs a smoke test — pipes a known-bad command to the destructive-blocker hook and confirms it returns `permissionDecision=deny`

If it finishes with **"All checks passed"** — you're done with Phase 3.

If it ends with **"PARTIAL INSTALL — N issue(s) to address"** — read the bullets. Most of the time the fix is: **close PowerShell, reopen a fresh window, run the same command again.** New binaries land on `$PATH` only in shells launched after they were installed. The script is idempotent — it skips anything already installed.

### ✅ Verify Phase 3

In a **fresh** PowerShell window:

```powershell
node --version    # v22.x or higher
claude --version  # 2.x or higher
git --version     # any 2.4x+
gh --version      # 2.9x+
bun --version     # 1.3+
python3 --version # 3.11+  (needed by /1-eo-dev-start)
```

If any returns "not recognized": close PowerShell, reopen, re-run. If still failing, see Troubleshooting at the bottom.

---

# Phase 4 — First Claude Code launch + GitHub auth

**Time:** 5 minutes
**Goal:** Claude Code is authed to your Anthropic account AND your GitHub account, and `/eo-guide` works.

## Step 4.1 — Launch Claude Code

In a fresh PowerShell window:

```powershell
cd ~
claude
```

Claude Code starts a session. The session-banner hook prints a one-line EO context message at startup.

## Step 4.2 — Authenticate Anthropic

The first time you launch, Claude Code opens a browser tab asking you to authenticate. Sign in with the same Anthropic account you used in Phase 2. The browser shows "Authentication successful" — close the tab.

## Step 4.3 — Authenticate GitHub (for plugin installs)

In the Claude Code session, type `/login` and pick **GitHub** if it isn't already authed. A browser opens. Authorize Claude Code's GitHub app. Close the tab when you see "Successful".

## Step 4.4 — Verify the EO dev plugin is loaded

Inside the Claude Code session, type `/` and you should see (among others):

- `/1-eo-dev-start` `/2-eo-dev-plan` `/3-eo-code` `/4-eo-review` `/5-eo-score` `/6-eo-bridge-gaps` `/7-eo-ship` `/8-eo-retro`
- `/eo-debug` `/eo-dev-repair` `/eo-freeze` `/eo-github` `/eo-guide` `/eo-status` `/eo-unfreeze`

Type `/eo-guide` and press Enter. It should tell you what to do next based on the current folder's state. (In a fresh `cd ~` folder it'll say "no project here yet — run `/1-eo-dev-start` to bootstrap one.")

### ✅ Verify Phase 4

`/eo-guide` produced a sensible response, and you saw the EO commands in the slash-command menu. Type `/quit` to exit Claude Code.

If the EO commands don't appear: re-run `claude plugin install microsaas-dev-os@microsaas-dev-os` then exit + relaunch `claude`.

---

# Phase 5 — Install the Cowork (Claude Desktop) planning plugin

**Time:** 5 minutes
**Goal:** the `microsaas-cowork-os` plugin loaded in Claude Desktop, so you can run `/eo-start`, `/eo-guide`, `/eo-status` inside the desktop chat.

This is a **separate plugin** from the Claude Code one in Phase 4. Cowork-os is for **planning** (idea → business brain → GTM → architecture). Dev-os is for **building** (the actual code). You'll bounce between them.

## Step 5.1 — Open Claude Desktop

If it's not already open, launch Claude from the Start menu.

## Step 5.2 — Add the marketplace

1. In Claude Desktop's left sidebar, click **Customize** (near the top).
2. In the **Plugins** section, click the **+** button.
3. Choose **Add marketplace**.
4. In the GitHub field, paste this exact URL:

   ```
   https://github.com/smorchestraai-code/microsaas-cowork-os
   ```

5. Confirm. Claude registers the marketplace. (If it says "marketplace not found", check that you accepted the GitHub invitation in Phase 1.3.)

## Step 5.3 — Install BOTH plugins from the marketplace

The `microsaas-cowork-os` marketplace ships **two plugins** — install both. They work together: brainstorm-factory generates the idea, cowork-os walks you through turning it into a product.

| Plugin | What it does | When you use it |
|---|---|---|
| `eo-brainstorm-factory` | Phase 00-Pre — bilingual (Arabic/English) brainstorming engine. Recommends a MicroSaaS idea from a 131-entry MENA vault, sources real US/EU references, adapts to MENA, runs adversarial red-team review, pre-loads ScoreFast. | Your first session — to pick an idea worth building. |
| `microsaas-cowork-os` | 6-phase training workflow: idea validation → business brain → GTM assets → custom skills → architecture → Claude Code handover. | Every session after brainstorming — to actually build the thing. |

Install both:

1. Click the **+** button again.
2. Choose **Browse plugins**.
3. Open the **Personal plugins** tab.
4. You'll see a tab labeled **microsaas-cowork-os** — click it. You should see **two** plugin cards: `eo-brainstorm-factory` and `microsaas-cowork-os`.
5. Click **Install** on **`eo-brainstorm-factory`** → click **Enable** when prompted.
6. Click **Install** on **`microsaas-cowork-os`** → click **Enable** when prompted.

If only one plugin appears in the tab: close + reopen Claude Desktop (system tray → Quit, then relaunch) and check again. Plugins sometimes need a marketplace refresh on first add.

### ✅ Verify Phase 5

1. **Close Claude Desktop completely** (right-click the system-tray icon → Quit). Plugins load on startup, not mid-session.
2. Reopen Claude Desktop and start a new chat.
3. Type `/` — you should see `/eo-start`, `/eo-guide`, `/eo-status` in the menu (from cowork-os). The brainstorm-factory runs primarily through skills triggered by conversation; you don't need to memorize commands for it.
4. Type `/eo-guide` and press Enter. It should respond with a phase-aware map.
5. Go to **Customize → Plugins → Personal plugins → microsaas-cowork-os tab**. You should see **two** plugin entries, both showing **Enabled**: `eo-brainstorm-factory` and `microsaas-cowork-os`.

If only one plugin appears or one shows Disabled: toggle Enable on the missing one, or repeat Step 5.3 — sometimes the first Install click on a newly-added marketplace lands silently.

---

# Phase 6 — Enable Claude for Chrome

**Time:** 5 minutes
**Goal:** Anthropic's Chrome extension installed and authed, so Claude can read pages, click buttons, and act inside your browser.

> **Requires Claude Pro / Max / Team / Enterprise** — same subscription as Phase 2. Free accounts can't use Claude for Chrome.

## Step 6.1 — Install from Chrome Web Store

1. Open **Google Chrome** (not Edge — extension only supports Chrome).
2. Go to **https://chromewebstore.google.com/publisher/anthropic** — this is Anthropic's verified publisher page.
3. Click **Claude for Chrome** (look for the official Anthropic logo).
4. Click **Add to Chrome** → confirm **Add extension**.

If you don't see it in the Chrome Web Store, you may not be on the wave yet. Go to **https://claude.ai/chrome** and join the waitlist; access is rolling out to all paid plans.

## Step 6.2 — Sign in and pin

1. After install, the extension icon appears top-right. Click it.
2. Sign in with your Anthropic account (same email as Phase 2).
3. Pin the extension to the toolbar: click the puzzle-piece icon → pin Claude.

## Step 6.3 — Authorize and try it

1. Click the Claude extension icon. The side panel opens.
2. Navigate to any webpage (e.g. https://news.ycombinator.com).
3. In the side panel, ask: **"Summarize this page in 3 bullets."**
4. Claude reads the page and answers.

### ✅ Verify Phase 6

The side panel responded with a summary of the actual page content. The extension icon is pinned to your toolbar.

---

# Phase 7 — Add GitHub MCP to Claude Code

**Time:** 5 minutes
**Goal:** Claude Code can read issues / PRs / commits / files across all your repos via the official GitHub MCP server. Beats opening a browser every time you ask Claude about a PR.

## Step 7.1 — Generate a GitHub Personal Access Token (PAT)

1. Go to **https://github.com/settings/tokens?type=beta** (fine-grained tokens — preferred).
2. Click **Generate new token**.
3. Token name: `Claude Code MCP — <your machine name>`
4. Expiration: **90 days** (refresh quarterly).
5. **Repository access** → **All repositories** (or pick the 3 EO repos + your own work repos).
6. **Repository permissions** — grant **Read** on: Actions, Contents, Issues, Metadata, Pull requests. **Read & write** on: Issues, Pull requests, Contents (if you want Claude to file / merge PRs from the terminal).
7. Click **Generate token**. **Copy it now** — you won't see it again. Store it in a password manager.

## Step 7.2 — Add the MCP to Claude Code

In PowerShell, replace `YOUR_GITHUB_PAT` with the token you just copied:

```powershell
claude mcp add-json github "{\"type\":\"http\",\"url\":\"https://api.githubcopilot.com/mcp\",\"headers\":{\"Authorization\":\"Bearer YOUR_GITHUB_PAT\"}}"
```

This uses GitHub's official MCP server over HTTP — no Node child-process issues that plagued the older stdio version on Windows.

> If `claude mcp add-json` complains about JSON parsing, the issue is PowerShell's quoting of `"`. Workaround: write the JSON to a file and pass the path with `claude mcp add-from-file github mcp.json`. Or run the command from `cmd.exe` (Command Prompt) where double-quote escaping behaves differently.

## Step 7.3 — Verify the MCP loaded

In PowerShell:

```powershell
claude mcp list
```

You should see `github` in the list with `connected` status.

Now launch `claude` and ask: **"Use the GitHub MCP to list my last 3 commits on the microsaas-dev-os repo."** Claude should call the MCP and return real commits.

### ✅ Verify Phase 7

`claude mcp list` shows `github: connected`, and Claude can answer questions about your real GitHub state (commits, issues, PRs).

If `connected` shows red / disconnected: re-check your PAT hasn't expired, and that the token has at least Repository Metadata read access.

---

# Phase 8 — Register Firecrawl + add as a Claude Code MCP

**Time:** 10 minutes
**Goal:** Claude Code can scrape and crawl any webpage, and the planning plugins (especially `eo-brainstorm-factory`) can pull real competitor / market data on demand.

## Step 8.1 — Create a Firecrawl account

1. Go to **https://www.firecrawl.dev/**.
2. Click **Sign up**. Use your training email.
3. Verify your email.
4. You're on the free tier — 500 free credits/month, enough to start. You can upgrade later from inside the dashboard.

## Step 8.2 — Get your API key

1. Go to **https://www.firecrawl.dev/app/api-keys**.
2. Click **Create API Key**. Name it `Claude Code — <your machine>`.
3. Copy the key (starts with `fc-`). Store it in your password manager.

## Step 8.3 — Add Firecrawl as an MCP

In PowerShell, replace `fc-YOUR_KEY` with your actual key:

```powershell
claude mcp add firecrawl --env FIRECRAWL_API_KEY=fc-YOUR_KEY -- cmd /c npx -y firecrawl-mcp
```

Notes about this command:

- `--env FIRECRAWL_API_KEY=...` passes the key as an environment variable to the MCP process (cleaner than hardcoding in JSON).
- `cmd /c npx ...` is the Windows-native wrapper. Without `cmd /c`, Node's `spawn()` can't find `npx` on Windows and the MCP errors out at startup. This is the single most-cited Windows MCP gotcha.

## Step 8.4 — Verify

```powershell
claude mcp list
```

You should now see `firecrawl: connected` next to `github: connected`.

Launch `claude` and try: **"Use Firecrawl to scrape https://www.firecrawl.dev and summarize what they do."** Claude should call Firecrawl and respond with content from the page.

### ✅ Verify Phase 8

`claude mcp list` shows both `github: connected` AND `firecrawl: connected`. A test scrape returned real page content.

---

# End-to-end smoke test (do this last)

Now that everything is installed, run this 60-second test to confirm the whole stack works together.

1. **Open Claude Desktop ("Cowork").** Start a new chat. Type `/eo-start`. The plugin should walk you into Phase 00-Pre (brainstorming).
2. **Open PowerShell.** `cd` to a brand-new folder, e.g.:
   ```powershell
   mkdir ~\Desktop\eo-test-project
   cd ~\Desktop\eo-test-project
   claude
   ```
3. Inside Claude Code, type `/eo-guide`. It should detect an empty folder and route you to `/1-eo-dev-start`.
4. Type `/quit` to exit Claude Code.
5. Then in PowerShell still:
   ```powershell
   echo "test" | claude --print "Summarize what you just received"
   ```
   Confirms Claude Code can be invoked non-interactively too.
6. **Open Chrome.** Click the pinned Claude icon. Side panel opens. Navigate to https://github.com/smorchestraai-code/microsaas-dev-os and ask **"What does this repo do?"** — the Chrome extension should read the README and answer.

If all 6 work, **you're done**. Welcome to the program.

---

# Troubleshooting quick reference

| Symptom | Fix |
|---|---|
| `iwr ... \| iex` returns 404 | Wrong URL — the Gist URL is `https://gist.githubusercontent.com/smorchestraai-code/6bc5921d54a8695576ee0d72485fbc95/raw/install.ps1`. Copy exactly. |
| Install script "hangs" at winget install for 10+ minutes | A UAC prompt is hidden behind another window. Alt-Tab or check the taskbar for a shield icon. If still stuck: Ctrl+C, then close + reopen PowerShell and re-run — the script now uses `--scope user` to avoid UAC. |
| Install script ends with "PARTIAL INSTALL — N issues" | Close PowerShell, open a fresh one (PATH refresh), re-run the same command. It's idempotent and skips already-installed pieces. |
| `claude` says "command not found" after install | `npm config get prefix` — usually `C:\Users\<you>\AppData\Roaming\npm`. Add that path to your User PATH via System Properties → Environment Variables → User → Path → Edit → New. Restart PowerShell. |
| "marketplace not found" when adding cowork in Claude Desktop | You haven't accepted the GitHub invitation for `microsaas-cowork-os` yet (Phase 1.3). Check your email, click Accept, retry. |
| Cowork slash commands don't appear after install | Close Claude Desktop **completely** (right-click tray icon → Quit, not just minimize). Reopen — plugins load on startup only. |
| `claude mcp add-json github` fails with JSON parse error | PowerShell's quoting is mangling the JSON. Write the JSON to `github-mcp.json` and use `claude mcp add-from-file github github-mcp.json`. Or paste the same command in `cmd.exe` instead of PowerShell. |
| `firecrawl: disconnected` in `claude mcp list` | Most common cause: `cmd /c` wrapper missing — re-run with the exact syntax in Phase 8.3. Second cause: API key expired or out of credits — visit https://www.firecrawl.dev/app to check. |
| Claude for Chrome extension not in the Web Store | Join the waitlist at https://claude.ai/chrome. Access rolls out to paid subscribers in waves. |
| Unicode characters in Claude Code render as `ΓÇª` or `ΓêÜ` | Your PowerShell profile didn't get the UTF-8 patch. Run: `Add-Content -Path $PROFILE -Value "`n[Console]::OutputEncoding = [System.Text.Encoding]::UTF8`n`$OutputEncoding = [System.Text.Encoding]::UTF8"` — then restart PowerShell. |

---

# What's next

Now that your environment is fully set up:

1. **In Cowork (Claude Desktop):** type `/eo-start`. The plugin walks you through Phase 00-Pre brainstorming → Phase 01 idea validation → Phase 02 niche → Phase 03 business brain → Phase 04 GTM → Phase 05 custom skills → Phase 06 architecture handover.
2. **When you reach Phase 06 (architecture handover):** the cowork plugin emits a BRD that the Claude Code dev plugin reads. You switch from Cowork to PowerShell, `cd` into a new project folder, and run `/1-eo-dev-start`. The dev plugin builds your MicroSaaS over Friday eve → Sunday night (`/1` through `/8`).
3. **As you build:** use `/eo-guide` in either environment any time you're stuck — both plugins know where you are in the journey.

Bookmarks worth saving:
- This guide (live): https://github.com/smorchestraai-code/microsaas-dev-os/blob/main/WINDOWS-STUDENT-GUIDE.md
- Dev plugin install script (Gist): https://gist.github.com/smorchestraai-code/6bc5921d54a8695576ee0d72485fbc95
- Cowork install docs: https://github.com/smorchestraai-code/microsaas-cowork-os/blob/main/INSTALL.md
- Anthropic Chrome extension: https://chromewebstore.google.com/publisher/anthropic
- Firecrawl dashboard: https://www.firecrawl.dev/app

---

**Version:** 1.0 — 2026-05-31
**Maintained by:** SMOrchestra.ai / Entrepreneurs Oasis MENA
**Issues:** open in https://github.com/smorchestraai-code/microsaas-dev-os/issues with the `windows-setup` label
