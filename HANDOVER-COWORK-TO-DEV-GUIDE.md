# EO MicroSaaS — Handover Guide: from **Cowork (planning)** to **Claude Code (building)**

> **Who this is for:** you've just finished **Phase 5 — Code Handover** in **Cowork** (Claude Desktop, the `microsaas-cowork-os` plugin): EO-Brain Phases 0–4 are done, your architecture is written, and Cowork generated your `5-CodeHandover/` bundle + bootstrap prompt. You're about to paste that prompt into **Claude Code** (the `microsaas-dev-os` plugin) and run `/1-eo-dev-start` to **build**.
>
> **What this guide does:** a **15-minute pre-flight** that confirms the four things your build depends on are actually working *before* you write a line of code. Skip it and you'll hit a wall mid-build (no starter code, no database, no GitHub). Do it and `/1`→`/8` runs smoothly.
>
> **Where you work:** Gate A is in **Claude Desktop → Code tab**; Gate B is in your **browser** (GitHub); Gates C–D run in **Claude Code** — open PowerShell (Windows) / Terminal (Mac), `cd` into your project folder, and type `claude`. (Roughly: **Claude Desktop** manages your plugins; your **browser** creates your repo; **Claude Code** builds.)

---

## The 4 gates — what we're checking and why

| Gate | What | Why it matters | If it's broken |
|---|---|---|---|
| **A** | `microsaas-dev-os` updated to **v1.5.0+** | You get the latest engine (faster, cheaper, safer builds) and bug fixes | Old commands / missing safety net |
| **B** | **SaaSfast-ar** copied via **Use this template** | Your project starts from proven auth / payment / RTL code | You rebuild boilerplate by hand |
| **C** | **GitHub** connected (login **+** MCP) | The plugin ships PRs and deploys from GitHub | Can't ship or deploy |
| **D** | **Supabase MCP** connected | Supabase Cloud is your **locked MVP database** — Claude Code builds and migrates it directly | App has nowhere to store data |

**Do them in order.** Each gate has a **Do this**, a **✅ Pass looks like**, and a **✗ If it fails**. Don't move to `/1-eo-dev-start` until all four say ✅.

---

# Gate A — Update your dev plugin to v1.5.0+

**Time:** 2 minutes. **Why:** v1.5.0 is an invisible engine upgrade — same commands, better results (cheaper model use, cleaner code, a silent secret/danger safety net). You want it before you build.

## Do this — in Claude Desktop

1. Open **Claude Desktop** and click the **Code** tab.
2. Click **Add marketplace** and paste the repo URL:
   `https://github.com/smorchestraai-code/microsaas-dev-os`
3. Click **Sync** — this pulls the latest version from the marketplace.
4. Click the **＋** next to **`microsaas-dev-os`** to add + enable the plugin. (Already added? Step 3's **Sync** brings it up to date.)

> **Prefer the terminal?** Same result from Claude Code's shell, then restart Claude Code:
> ```bash
> claude plugin marketplace update
> claude plugin update microsaas-dev-os@microsaas-dev-os
> ```

## ✅ Pass looks like

- In the **Code** tab, **`microsaas-dev-os`** shows as **enabled** at **v1.5.0** or higher.
- In a Claude Code session, type `/` and you see the full chain:
  `/1-eo-dev-start` `/2-eo-dev-plan` `/3-eo-code` `/4-eo-review` `/5-eo-score` `/6-eo-bridge-gaps` `/7-eo-ship` `/8-eo-retro`.
  *(Terminal check: `claude plugin list` shows `microsaas-dev-os` v1.5.0+.)*

## ✗ If it fails

- **Marketplace won't add / "not found":** you don't have access to the private repo yet. Open https://github.com/smorchestraai-code/microsaas-dev-os in a browser — if you see **404**, send EO your GitHub username to get added, then retry **Add marketplace**.
- **Added but the `/eo-*` commands don't show:** click **Sync** again, then fully **quit and reopen Claude Desktop** (and restart any Claude Code session) — plugins load on startup.
- **Still on an old version:** click **Sync** in the Code tab and reopen. *(Terminal equivalent: `claude plugin update microsaas-dev-os@microsaas-dev-os`.)*
- **First time and nothing's installed yet:** you're on the wrong guide — do the [Windows Student Setup Guide](WINDOWS-STUDENT-GUIDE.md) first, then come back here.

---

# Gate B — Create your app from the SaaSfast-ar template

**Time:** 2 minutes. **Why:** SaaSfast-ar is the proven Arabic/English SaaS boilerplate (auth, payments, RTL, i18n). Rather than clone it, you make **your own copy** with GitHub's *Use this template* — a clean repo that's yours to build in.

## Do this — in your browser

1. Sign in to **github.com**, then open **https://github.com/smorchestraai-code/SaaSfast-ar**.
2. Click the green **Use this template** button → **Create a new repository**.
3. **Owner:** your own account. **Repository name:** `SaaSfast-ar`.
4. Click **Create repository**.

## ✅ Pass looks like

- You land on **`github.com/<your-username>/SaaSfast-ar`** — your own repo, seeded with the SaaSfast files.
- You understand the rule: at `/1-eo-dev-start` you'll be asked **"Will this project use SaaSfast — yes or no?"** — answer **yes** for a normal web-app MicroSaaS, and the plugin picks the right mode (backend-only, gate, or full stack) from your BRD.

## ✗ If it fails

- **No "Use this template" button, or the repo shows 404:** you don't have access to `smorchestraai-code/SaaSfast-ar` yet. Reply to your EO onboarding email with your GitHub username to get added, then retry.
- **Not sure if this project should use SaaSfast:** default to **yes** for anything that's a web app with users. Only answer **no** for a CLI, an API-only service, or a non-web tool.

---

# Gate C — GitHub connected (login + MCP)

**Time:** 3 minutes. **Why:** the plugin opens PRs and (via ServerFast) deploys from GitHub. Two things must be true: Claude Code is **logged in** to GitHub, and the **GitHub MCP** is connected so Claude can read/write issues and PRs directly.

## Do this

1. Confirm login — in a `claude` session type `/login`; if GitHub isn't already authorized, pick **GitHub** and authorize in the browser.
2. Confirm the MCP — in the shell:
   ```bash
   claude mcp list
   ```
   You should see **`github: connected`**. (If it's missing, jump to *If it fails* below.)

## Test (paste each line to Claude Code, one at a time)

**Test the tool map:**
```
Tell me what GitHub tools you have available.
```

**Test read access:**
```
List the GitHub repositories I can access.
```

**Test write access** — replace `owner/repo` with **your project repo** (e.g. `your-username/SaaSfast-ar`):
```
Create a test issue in owner/repo titled "Claude MCP access test" with body "Testing GitHub MCP write access."
```

Then ask Claude: **"Report what works and what does not."**

## ✅ Pass looks like

- Claude lists real GitHub tools (create_issue, list_repos, pull requests, etc.).
- It lists your repositories — including your new `SaaSfast-ar`, plus `microsaas-dev-os` and `microsaas-cowork-os`.
- The test issue is **created** and Claude gives you the issue URL. Open it in the browser to confirm — then **close the issue** (it was only a test).

## ✗ If it fails

- **No GitHub tools / `github` not in `claude mcp list`:** the MCP isn't connected. Add it (fine-grained PAT from https://github.com/settings/tokens?type=beta, with Issues + Contents + Pull requests read/write):
  ```bash
  claude mcp add-json github "{\"type\":\"http\",\"url\":\"https://api.githubcopilot.com/mcp\",\"headers\":{\"Authorization\":\"Bearer YOUR_GITHUB_PAT\"}}"
  ```
  Restart Claude Code, re-run `claude mcp list`. (Full walkthrough: Phase 7 of the Windows guide.)
- **Read works, write fails ("resource not accessible"):** your token is read-only or missing Issues write. Regenerate the PAT with **Issues: Read & write** and re-add.
- **"repository not found" on the write test:** you used `owner/repo` literally — put your real repo path (e.g. your new `your-username/SaaSfast-ar`).

---

# Gate D — Supabase MCP connected (with a full safe access test)

**Time:** 5–8 minutes. **Why:** Supabase Cloud is the **locked MVP database** for every EO MicroSaaS. The Supabase MCP lets Claude Code create tables, run migrations, set security policies, and generate types **for you** — no dashboard clicking. This is the one MCP most likely *not* set up yet, so we test it hard.

## Do this — connect it (skip if `claude mcp list` already shows `supabase: connected`)

1. Create a project at **https://supabase.com** (if you don't have one for this build yet).
2. Get a **Personal Access Token**: supabase.com → your avatar → **Account → Access Tokens → Generate new token**. Copy it (you won't see it again).
3. Add the MCP to Claude Code — **account-wide** (so it can see all your projects) and **writable** (so the test below can create a table):

   **Mac / Linux:**
   ```bash
   claude mcp add supabase -- npx -y @supabase/mcp-server-supabase@latest --access-token YOUR_SUPABASE_PAT
   ```

   **Windows (note the `cmd /c` wrapper — required so Node can find `npx`):**
   ```bash
   claude mcp add supabase -- cmd /c npx -y @supabase/mcp-server-supabase@latest --access-token YOUR_SUPABASE_PAT
   ```

   > Do **not** add `--read-only` — steps 4–8 of the test below write to the database and will fail in read-only mode. If you scope to one project with `--project-ref`, "all projects" in the test becomes "that project."
4. Verify:
   ```bash
   claude mcp list
   ```
   You should see **`supabase: connected`**.

## Test (paste to Claude Code)

First:
```
Use my Supabase MCP.
```

Then paste the whole block:
```
Run a safe Supabase MCP access test.

Test these operations:
1. Confirm project name, project ref, and project URL.
2. List schemas and tables.
3. Run select now() as current_time.
4. Apply a migration creating public.claude_mcp_access_test with:
   - id uuid primary key default gen_random_uuid()
   - note text not null
   - created_at timestamptz not null default now()
5. Enable RLS on the test table.
6. Add an authenticated select policy.
7. Insert one row with note = 'Claude Supabase MCP write test'.
8. Select the row back.
9. Generate TypeScript types and show only the first 40 lines.
10. Check recent logs for errors.
11. Do not modify or delete any existing tables.
12. Do not drop the test table until I approve cleanup.

Report exactly what succeeded and failed.
```

> **If you have more than one Supabase project:** tell Claude to run steps 4–8 (the writes) **only on your new MicroSaaS project** — steps 1–2 can list everything, but you don't want a test table created inside unrelated projects. Guardrails 11 and 12 above already protect your real tables.

## ✅ Pass looks like

Claude reports success on: project name/ref/URL (1), schema + table list (2), `now()` returns a timestamp (3), the migration creates the table (4), RLS enabled (5), policy added (6), one row inserted (7) and read back (8), TypeScript types generated with your new table in them (9), and logs checked with no blocking errors (10). Existing tables untouched (11), test table still there (12).

## ✗ If it fails

- **`supabase` not in `claude mcp list`:** the add command didn't take — re-run it, check the PAT is pasted correctly, then restart Claude Code.
- **Steps 1–3 work but step 4 (migration) fails "read-only" / "permission denied":** your MCP is in read-only mode. Remove and re-add it **without** `--read-only`:
  ```bash
  claude mcp remove supabase
  # then the add command from step 3 (no --read-only)
  ```
- **"could not find project" on write steps:** you have multiple projects and none was chosen. Tell Claude which project (by name or ref) to run the writes on.
- **Types generated but your table isn't in them (step 9):** the migration didn't actually apply — re-check step 4's output for an error.

---

# ✅ Cleared to build

All four gates green? You're ready. In your **project folder**, run:

```
/1-eo-dev-start
```

- It reads your Cowork BRD + architecture from the `EO-Brain` folder.
- It asks the one SaaSfast question — answer **yes/no** (Gate B).
- It shows you a plan-mode preview — approve it, and the build begins.
- Then follow the chain: `/2-eo-dev-plan` → `/3-eo-code` → `/4-eo-review` → `/5-eo-score` (90+ to ship) → `/6-eo-bridge-gaps` (only if 80–89) → `/7-eo-ship` → `/8-eo-retro`. Lost at any point? Type `/eo-guide`.

## Clean up the test leftovers

The tests above created two throwaway things. Remove them once you've confirmed the gates:

1. **GitHub:** open the "Claude MCP access test" issue and **Close** it.
2. **Supabase:** tell Claude Code:
   ```
   You may now drop public.claude_mcp_access_test. Do not touch any other table.
   ```
   (This is the "approve cleanup" from guardrail 12 — the table stayed until you said so.)

---

# Troubleshooting quick reference

| Symptom | Fix |
|---|---|
| Plugin "Sync" / marketplace add fails in the Code tab | You lack access to the private repo. Open https://github.com/smorchestraai-code/microsaas-dev-os in a browser; if 404, send EO your GitHub username. Terminal fallback: `claude plugin marketplace add smorchestraai-code/microsaas-dev-os` then `claude plugin install microsaas-dev-os@microsaas-dev-os`. |
| No **Use this template** button on SaaSfast-ar (or 404) | You don't have access to `smorchestraai-code/SaaSfast-ar` yet — send EO your GitHub username, then retry. |
| `claude mcp list` shows a server as **disconnected** (red) | Restart Claude Code. If still red: the token expired or the add command was malformed — remove and re-add that MCP. |
| GitHub write test: "resource not accessible by integration" | Your PAT is read-only for Issues. Regenerate with **Issues: Read & write**, re-add the `github` MCP. |
| Supabase migration fails "read-only transaction" | MCP added with `--read-only`. `claude mcp remove supabase` then re-add without that flag. |
| Windows: Supabase MCP won't start | Missing `cmd /c` wrapper. Re-add with `-- cmd /c npx -y @supabase/mcp-server-supabase@latest ...`. |
| `/1-eo-dev-start` says "no EO-Brain found" | Run it **inside** the project folder that holds your Cowork `EO-Brain` output, or next to it. Use `/eo-guide` to see what it expects. |

---

**Version:** 1.1 — handover pre-flight (SaaSfast via *Use this template*; dev plugin v1.5.0+)
**Maintained by:** SMOrchestra.ai / Entrepreneurs Oasis MENA
**Issues:** open in https://github.com/smorchestraai-code/microsaas-dev-os/issues with the `handover` label
