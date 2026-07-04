# ✅ Handover Checklist — Phase 5 → Start Building

> You just finished **Phase 5 (Code Handover)** in Cowork. Before you paste your bootstrap prompt into Claude Code, tick these **4 boxes**. ~10 min.
> **Where:** Step 1 → **Claude Desktop** (Code tab) · Step 2 → your **browser** (GitHub) · Steps 3–4 → **Claude Code** (Terminal → `claude`).

---

## 1 — Dev plugin installed / up to date  *(in Claude Desktop)*

1. Open **Claude Desktop** → click the **Code** tab.
2. Click **Add marketplace** and paste: `https://github.com/smorchestraai-code/microsaas-dev-os`
3. Click **Sync** (pulls the latest version).
4. Click the **＋** next to **microsaas-dev-os** to add + enable the plugin.

- [ ] `microsaas-dev-os` is **enabled** (v1.5.0+ after Sync)

---

## 2 — Create your app from the SaaSfast-ar template  *(in your browser)*

1. Sign in to **github.com**, then open: `https://github.com/smorchestraai-code/SaaSfast-ar`
2. Click **Use this template** → **Create a new repository**.
3. Set **Repository name** to: `SaaSfast-ar`
4. Click **Create repository**.

- [ ] Your own repo now exists at `github.com/<your-username>/SaaSfast-ar`
- [ ] At bootstrap you'll answer **yes** to "Use SaaSfast?"

---

## 3 — GitHub connected

```bash
claude mcp list
```
- [ ] Shows **`github: connected`**

Paste to Claude Code (replace `owner/repo` with **your** repo):

```
Tell me what GitHub tools you have available.
List the GitHub repositories I can access.
Create a test issue in owner/repo titled "Claude MCP access test" with body "Testing GitHub MCP write access."
```

- [ ] Lists tools  - [ ] Lists my repos  - [ ] Creates the issue *(close it after)*

---

## 4 — Supabase MCP connected

```bash
claude mcp list
```
- [ ] Shows **`supabase: connected`** *(not connected? see the full guide's Supabase gate for the add command)*

Paste to Claude Code:

```
Use my Supabase MCP. Run a safe access test and report what succeeded/failed:
1. Confirm project name, ref, and URL.
2. List schemas and tables.
3. Run select now() as current_time.
4. Apply a migration creating public.claude_mcp_access_test with: id uuid primary key default gen_random_uuid(); note text not null; created_at timestamptz not null default now().
5. Enable RLS on the test table.
6. Add an authenticated select policy.
7. Insert one row with note = 'Claude Supabase MCP write test'.
8. Select the row back.
9. Generate TypeScript types and show only the first 40 lines.
10. Check recent logs for errors.
11. Do not modify or delete any existing tables.
12. Do not drop the test table until I approve cleanup.
```

- [ ] All 12 steps report success  - [ ] Existing tables untouched

---

## 🚀 Cleared → build

```
/1-eo-dev-start
```
Then `/2` → `/8`. Stuck anywhere? `/eo-guide`.

**Clean up the test leftovers:**
- [ ] Close the GitHub "Claude MCP access test" issue
- [ ] Tell Claude Code: `You may now drop public.claude_mcp_access_test. Do not touch any other table.`

---
*Full step-by-step (setup commands + troubleshooting): [HANDOVER-COWORK-TO-DEV-GUIDE.md](HANDOVER-COWORK-TO-DEV-GUIDE.md)*
