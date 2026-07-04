# EO MicroSaaS Student — Claude Code install script (Windows PowerShell)
# Standalone setup, Windows-native (no WSL required).
# Usage:   iwr -useb <gist-raw-url> | iex
# Source:  github.com/smorchestraai-code/microsaas-dev-os (private repo) —
#          this script embeds every file it needs so a Gist copy works
#          standalone without fetching anything from the private repo.
#
# Tested matrix:
#   - Windows 10 22H2+ / Windows 11 — both PowerShell 5.1 (default) and 7+
#   - winget required (App Installer ≥ 1.11)
#
# Failure policy: fail-loud, fail-late. Each phase tolerates winget warnings
# and stderr-emitting native commands, but a missing prereq or a broken hook
# file is surfaced clearly at the end so the student knows what to fix.

# IMPORTANT: do NOT set $ErrorActionPreference = 'Stop' globally.
# Native commands (git, npm, winget) commonly write to stderr without failing;
# combined with `2>&1` that would halt the install mid-flight. We use
# try/catch and explicit $LASTEXITCODE checks where it matters.
$ErrorActionPreference = 'Continue'

# Track installer health — surfaced in the verification block at the end.
$script:Issues = @()
function Note-Issue([string]$msg) { $script:Issues += $msg; Write-Warning $msg }

# ──────────────────────────────────────────────────────────────────
# Banner
# ──────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "================================================================"
Write-Host "  EO MicroSaaS Student - Claude Code Bootstrap (Windows)"
Write-Host "  Version: 1.2 - 2026-06-02"
Write-Host "================================================================"
Write-Host ""

# ──────────────────────────────────────────────────────────────────
# Phase 1: OS + PowerShell check
# ──────────────────────────────────────────────────────────────────
# Detect Windows across PS 5.1 (no $IsWindows) and PS 7+. Use Get-Variable
# to avoid StrictMode errors on undefined $IsWindows.
$isWin = $false
$isWindowsVar = Get-Variable -Name IsWindows -ErrorAction SilentlyContinue
if ($isWindowsVar -and $isWindowsVar.Value -eq $true) { $isWin = $true }
elseif ($env:OS -eq 'Windows_NT') { $isWin = $true }
if (-not $isWin) {
    Write-Host "ERROR: this installer is Windows-only. On macOS / Linux use install.sh instead." -ForegroundColor Red
    exit 1
}
Write-Host "[1/7] Windows detected." -ForegroundColor Green

# Recommend PowerShell 7+ but don't hard-fail on 5.1 (Windows default).
$psMajor = $PSVersionTable.PSVersion.Major
if ($psMajor -lt 7) {
    Write-Warning "You are on PowerShell $($PSVersionTable.PSVersion). PowerShell 7+ is strongly recommended."
    Write-Warning "After this install, run:  winget install Microsoft.PowerShell"
    Write-Warning "Then re-run installs from 'pwsh' (not 'powershell') for the cleanest experience."
}

# ──────────────────────────────────────────────────────────────────
# Phase 2: Prerequisites via winget
# ──────────────────────────────────────────────────────────────────
function Test-Cmd($name) { return [bool](Get-Command $name -ErrorAction SilentlyContinue) }

function Install-WithWinget($pkgId, $friendlyName, $allowUserScope = $true) {
    Write-Host "    installing $friendlyName via winget ($pkgId)..."
    # --scope user forces a per-user install so the MSI does NOT need
    # administrator elevation. Without this, winget's default per-machine
    # scope triggers a UAC prompt that hangs the install if PowerShell
    # isn't elevated (the user can't see the prompt and the script waits).
    # BUT some packages are machine-only MSIs (e.g. Node.js LTS) and winget
    # ERRORS on --scope user for them rather than falling back — which would
    # silently no-op the install. For those, pass $allowUserScope=$false, and
    # we also retry without --scope user if a scoped install throws.
    $scopeArgs = if ($allowUserScope) { @('--scope', 'user') } else { @() }
    try {
        & winget install --exact --id $pkgId --silent @scopeArgs `
            --accept-source-agreements --accept-package-agreements
    } catch {
        if ($allowUserScope) {
            Write-Host "    retrying $friendlyName without --scope user..."
            try {
                & winget install --exact --id $pkgId --silent `
                    --accept-source-agreements --accept-package-agreements
            } catch {
                Note-Issue "winget threw during $friendlyName install: $($_.Exception.Message)"
            }
        } else {
            Note-Issue "winget threw during $friendlyName install: $($_.Exception.Message)"
        }
    }
    # Refresh $env:PATH after each install — winget AND the bun installer
    # both mutate the User-scope Path in the registry, but our current
    # process inherited PATH at launch and won't see new entries (or, in
    # bun's case, the installer can clobber the inherited $env:PATH and
    # drop System32 entries, making git/powershell/npm "disappear" mid-
    # script). Refresh-Path rebuilds from registry so subsequent steps
    # see the canonical Machine + User PATH.
    Refresh-Path
    # Don't trust $LASTEXITCODE — re-verify by checking the command exists.
}

# Rebuild $env:PATH from registry (Machine + User scope). Call after any
# installer that touches PATH (winget, bun, npm postinstall). Safe to call
# repeatedly — idempotent.
function Refresh-Path {
    $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $user    = [Environment]::GetEnvironmentVariable('Path', 'User')
    if ($machine -and $user) { $env:PATH = "$machine;$user" }
    elseif ($machine)        { $env:PATH = $machine }
    elseif ($user)           { $env:PATH = $user }
}

# Write text to disk as UTF-8 WITHOUT BOM. Set-Content -Encoding UTF8 on
# Windows PowerShell 5.1 writes a BOM that breaks JSON parsing and confuses
# pwsh -File when reading .ps1 hook files. The [System.IO.File] API is
# consistent across PS 5.1 and PS 7.
function Write-NoBom([string]$path, [string]$content) {
    $utf8NoBom = New-Object System.Text.UTF8Encoding $false
    [System.IO.File]::WriteAllText($path, $content, $utf8NoBom)
}

# The EO skills (eo-brain-ingester/parse.py, called by /1-eo-dev-start) invoke
# `python3` explicitly. The winget python.org installer ships python.exe / py.exe
# but NO python3.exe — so `python3` is "not recognized" on Windows even after a
# successful Python install. If python3 doesn't resolve but python (or py) does,
# drop a python3.cmd forwarder next to python.exe (already on PATH). Idempotent.
function Ensure-Python3Shim {
    if (Test-Cmd 'python3') { return }
    $forward = $null; $shimDir = $null
    $pyCmd = Get-Command python -ErrorAction SilentlyContinue
    if ($pyCmd -and $pyCmd.Source) {
        $shimDir = Split-Path $pyCmd.Source -Parent
        $forward = 'python %*'
    } elseif (Test-Cmd 'py') {
        # `py` is the launcher; resolve a dir on PATH to host the shim.
        $shimDir = (Split-Path (Get-Command py -ErrorAction SilentlyContinue).Source -Parent)
        $forward = 'py -3 %*'
    }
    if ($shimDir -and (Test-Path $shimDir)) {
        try {
            Write-NoBom (Join-Path $shimDir 'python3.cmd') "@echo off`r`n$forward`r`n"
            Refresh-Path
        } catch {
            Note-Issue "Could not create a python3 shim in $shimDir : $($_.Exception.Message)"
        }
    }
}

Write-Host "[2/7] Checking prerequisites..." -ForegroundColor Green

if (-not (Test-Cmd 'winget')) {
    Write-Host "ERROR: winget not found." -ForegroundColor Red
    Write-Host "Install 'App Installer' from the Microsoft Store first:"
    Write-Host "  ms-windows-store://pdp/?productid=9NBLGGH4NNS1"
    Write-Host "Then re-run this installer."
    exit 1
}

# git
if (-not (Test-Cmd 'git')) { Install-WithWinget 'Git.Git' 'git' }
if (Test-Cmd 'git') {
    Write-Host "    git: $((& git --version) | Select-Object -First 1)"
} else {
    Note-Issue "git still not on PATH. Close + reopen PowerShell and re-run, or install manually: winget install Git.Git"
}

# Node.js 22 LTS
$needNode = -not (Test-Cmd 'node')
if (-not $needNode) {
    try {
        $nodeV = ((& node --version) -replace 'v','').Trim()
        $major = [int]($nodeV.Split('.')[0])
        if ($major -lt 22) { $needNode = $true }
    } catch {
        $needNode = $true
    }
}
# Node.js LTS is a machine-scoped MSI — winget rejects --scope user for it,
# so pass $false (otherwise a pre-existing old Node is never upgraded and the
# scoped install silently no-ops).
if ($needNode) { Install-WithWinget 'OpenJS.NodeJS.LTS' 'Node.js 22 LTS' $false }
# Post-install gate on the ACTUAL major version, not mere existence — a failed
# upgrade (or an old Node still first on PATH) must not pass silently.
if (Test-Cmd 'node') {
    $nodeVer = (& node --version)
    try { $nodeMajor = [int](($nodeVer -replace 'v','').Trim().Split('.')[0]) } catch { $nodeMajor = 0 }
    if ($nodeMajor -ge 22) {
        Write-Host "    node: $nodeVer"
    } else {
        Note-Issue "Node $nodeVer is still first on PATH (need v22+). An older Node is shadowing the new one. Fix: 'winget uninstall OpenJS.NodeJS' (or Settings -> Apps -> uninstall Node.js), then close + reopen PowerShell and re-run this installer."
    }
} else {
    Note-Issue "Node was installed but isn't on PATH in this shell yet. Close + reopen PowerShell, then re-run the installer."
}

# GitHub CLI
if (-not (Test-Cmd 'gh')) { Install-WithWinget 'GitHub.cli' 'GitHub CLI' }
if (Test-Cmd 'gh') {
    Write-Host "    gh: $((& gh --version) | Select-Object -First 1)"
} else {
    Note-Issue "gh CLI not on PATH yet. Restart PowerShell or install manually: winget install GitHub.cli"
}

# Python 3 — required by /1-eo-dev-start (eo-brain-ingester/parse.py). The
# parser is stdlib-only (no pip deps). Python supports user scope, so leave the
# default. After install, ensure a `python3` command exists (Windows ships
# python.exe but not python3.exe — see Ensure-Python3Shim).
$needPy = -not ((Test-Cmd 'python') -or (Test-Cmd 'python3') -or (Test-Cmd 'py'))
if ($needPy) { Install-WithWinget 'Python.Python.3.12' 'Python 3.12' }
Refresh-Path
Ensure-Python3Shim
if (Test-Cmd 'python3') {
    Write-Host "    python3: $(& python3 --version)"
} else {
    Note-Issue "Python installed but 'python3' is not callable yet. Close + reopen PowerShell and re-run the installer; /1-eo-dev-start needs python3."
}

# Bun (official PowerShell installer — winget package lags).
# Known issue: bun's installer mutates $env:PATH in our process and on
# some versions drops Machine-scope entries (System32, Program Files\Git,
# Program Files\nodejs), making git/powershell/npm "disappear" for the
# rest of the script. We snapshot PATH before, and Refresh-Path after.
if (-not (Test-Cmd 'bun')) {
    Write-Host "    installing Bun via the official installer..."
    $pathBeforeBun = $env:PATH
    try {
        Invoke-RestMethod -Uri 'https://bun.sh/install.ps1' | Invoke-Expression
    } catch {
        Note-Issue "Bun installer failed: $($_.Exception.Message). Install manually: irm bun.sh/install.ps1 | iex"
    }
    # Restore PATH from registry, then make sure the bun bin we just
    # learned about is appended (in case it isn't in the registry yet).
    Refresh-Path
    $bunBin = Join-Path $HOME '.bun\bin'
    if ((Test-Path $bunBin) -and ($env:PATH -notlike "*$bunBin*")) {
        $env:PATH = "$($env:PATH);$bunBin"
    }
    # Defensive: if Refresh-Path somehow returned an empty PATH, restore
    # the pre-bun snapshot so the rest of the script can still find git etc.
    if ([string]::IsNullOrWhiteSpace($env:PATH)) { $env:PATH = $pathBeforeBun }
}
# Bun installs into $HOME\.bun\bin — may not be on PATH this shell. Try the absolute path.
$bunExe = Join-Path $HOME '.bun\bin\bun.exe'
if (Test-Path $bunExe) {
    Write-Host "    bun: $(& $bunExe --version)"
} elseif (Test-Cmd 'bun') {
    Write-Host "    bun: $(& bun --version)"
} else {
    Note-Issue "Bun installed but not detected. Close + reopen PowerShell after this installer finishes; verify with: bun --version"
}

# Claude Code (npm global). npm on Windows is a .cmd; resolve its absolute
# path defensively in case $env:PATH was clobbered earlier (e.g. by bun).
if (-not (Test-Cmd 'claude')) {
    Refresh-Path
    $npmExe = $null
    $npmCmd = Get-Command npm -ErrorAction SilentlyContinue
    if ($npmCmd) { $npmExe = $npmCmd.Source }
    if (-not $npmExe) {
        $candidates = @(
            "$env:ProgramFiles\nodejs\npm.cmd",
            "${env:ProgramFiles(x86)}\nodejs\npm.cmd",
            "$env:APPDATA\npm\npm.cmd"
        )
        foreach ($c in $candidates) { if (Test-Path $c) { $npmExe = $c; break } }
    }
    if ($npmExe) {
        Write-Host "    installing Claude Code via npm..."
        try {
            & $npmExe install -g '@anthropic-ai/claude-code'
            Refresh-Path
        } catch {
            Note-Issue "Claude Code npm install threw: $($_.Exception.Message). Try: npm install -g @anthropic-ai/claude-code"
        }
    } else {
        Note-Issue "Cannot install Claude Code: npm not found. After restarting PowerShell, run: npm install -g @anthropic-ai/claude-code"
    }
}
if (Test-Cmd 'claude') {
    Write-Host "    claude: $(& claude --version)"
} else {
    Note-Issue "Claude Code installed but not on PATH yet. Restart PowerShell and run: claude --version"
}

# ──────────────────────────────────────────────────────────────────
# Phase 3: Claude Code config dirs
# ──────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "[3/7] Setting up ~\.claude\ directories..." -ForegroundColor Green
$claudeDir = Join-Path $HOME '.claude'
$skillsDir = Join-Path $claudeDir 'skills'
$hooksDir  = Join-Path $claudeDir 'hooks'
foreach ($d in @($claudeDir, $skillsDir, $hooksDir)) {
    if (-not (Test-Path $d)) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
}
Write-Host "    created $hooksDir + $skillsDir"

# ──────────────────────────────────────────────────────────────────
# Phase 4: Write embedded hooks + rules.json (UTF-8, no BOM)
# ──────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "[4/7] Installing PowerShell hooks (destructive-blocker + secret-scanner + session-banner)..." -ForegroundColor Green

$rulesJson = @'
{
  "_comment": "Single source of truth for hook blocklists. Consumed by Windows PowerShell hooks. Patterns use character-class splits (e.g. s[k]-, A[K]IA) so this file doesn't self-trip the scanner.",
  "version": "1.1.0",
  "destructive": {
    "description": "Irreversible shell commands to block. Case-insensitive.",
    "patterns": [
      "rm [-]rf /",
      "rm [-]rf ~",
      "git push [-][-]force",
      "git push [-]f ",
      "git reset [-][-]hard",
      "drop table",
      "drop database",
      "truncate table"
    ]
  },
  "secrets": {
    "description": "Real API keys / credentials. Block write/edit unless target file is in allow-list.",
    "patterns": [
      {"name": "openai-sk",                     "regex": "s[k]-[a-zA-Z0-9]{20,}"},
      {"name": "aws-access-key",                "regex": "A[K]I[A][A-Z0-9]{16}"},
      {"name": "github-pat",                    "regex": "[g]h[p]_[a-zA-Z0-9]{36}"},
      {"name": "github-oauth",                  "regex": "[g]h[o]_[a-zA-Z0-9]{36}"},
      {"name": "slack-bot",                     "regex": "x[o]x[b]-[a-zA-Z0-9]+"},
      {"name": "supabase-service-role",         "regex": "s[u]pabase_service_role_key"},
      {"name": "supabase-service-key-envline",  "regex": "S[U]PABASE_SERVICE_KEY="},
      {"name": "openai-envline",                "regex": "O[P]ENAI_API_KEY="},
      {"name": "anthropic-envline",             "regex": "A[N]THROPIC_API_KEY="},
      {"name": "stripe-secret",                 "regex": "S[T]RIPE_SECRET"},
      {"name": "pem-private-key",               "regex": "-----BEGIN[^-]*PRIVATE KEY-----"}
    ],
    "allow_list_files": [
      ".env.example",
      ".env.template",
      "CLAUDE.md",
      "settings.json",
      "README.md"
    ]
  }
}
'@
Write-NoBom (Join-Path $hooksDir 'rules.json') $rulesJson

# All embedded hooks use $req (NOT $input) because $input is a PowerShell
# automatic variable that can be read-only in certain invocation contexts.
$destructiveHook = @'
# destructive-blocker.ps1 - Windows PowerShell port. Blocks irreversible shell commands.
# Fail-open: any error in this script (bad JSON, missing rules, etc.) emits 'allow'
# rather than blocking the student because of an installer bug.

function Emit-Allow {
    '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow"}}' | Write-Output
    exit 0
}
function Emit-Deny([string]$reason) {
    $payload = @{ hookSpecificOutput = @{ hookEventName = 'PreToolUse'; permissionDecision = 'deny'; permissionDecisionReason = $reason } }
    $payload | ConvertTo-Json -Compress -Depth 5 | Write-Output
    exit 0
}

try {
    $raw = [Console]::In.ReadToEnd()
    if ([string]::IsNullOrWhiteSpace($raw)) { Emit-Allow }
    $req = $raw | ConvertFrom-Json
    $cmd = $req.tool_input.command
    if ([string]::IsNullOrWhiteSpace($cmd)) { Emit-Allow }

    # Locate rules.json next to THIS hook ($PSScriptRoot) — not via $HOME.
    # $HOME differs between PowerShell editions (5.1 uses HOMEDRIVE+HOMEPATH,
    # which can be an H:\ or OneDrive-redirected path; 7 uses USERPROFILE), so
    # a $HOME path written by the installer may not resolve when Claude Code
    # runs the hook under a different edition — silently failing open. rules.json
    # is always co-located with the hook, so $PSScriptRoot is edition-proof.
    $rulesPath = $null
    if ($PSScriptRoot) { $rulesPath = Join-Path $PSScriptRoot 'rules.json' }
    if (-not $rulesPath -or -not (Test-Path $rulesPath)) { $rulesPath = Join-Path $HOME '.claude\hooks\rules.json' }
    if (-not (Test-Path $rulesPath)) { Emit-Allow }
    $rules = Get-Content $rulesPath -Raw | ConvertFrom-Json

    foreach ($pattern in $rules.destructive.patterns) {
        if ($cmd -match "(?i)$pattern") {
            Emit-Deny "BLOCKED: Destructive command ($pattern). Double-check what you intend."
        }
    }
    Emit-Allow
} catch {
    Emit-Allow
}
'@
Write-NoBom (Join-Path $hooksDir 'destructive-blocker.ps1') $destructiveHook

$secretHook = @'
# secret-scanner.ps1 - Windows PowerShell port. Blocks real API keys in Write/Edit content.
# Fail-open on parse errors.

function Emit-Allow {
    '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow"}}' | Write-Output
    exit 0
}
function Emit-Deny([string]$reason) {
    $payload = @{ hookSpecificOutput = @{ hookEventName = 'PreToolUse'; permissionDecision = 'deny'; permissionDecisionReason = $reason } }
    $payload | ConvertTo-Json -Compress -Depth 5 | Write-Output
    exit 0
}

try {
    $raw = [Console]::In.ReadToEnd()
    if ([string]::IsNullOrWhiteSpace($raw)) { Emit-Allow }
    $req = $raw | ConvertFrom-Json

    $body = $req.tool_input.content
    if ([string]::IsNullOrWhiteSpace($body)) { $body = $req.tool_input.new_string }
    if ([string]::IsNullOrWhiteSpace($body)) { Emit-Allow }

    $filePath = $req.tool_input.file_path
    if ([string]::IsNullOrWhiteSpace($filePath)) { $filePath = '' }

    # Co-located rules.json via $PSScriptRoot (edition-proof) — see the
    # destructive-blocker hook for why $HOME is unreliable here.
    $rulesPath = $null
    if ($PSScriptRoot) { $rulesPath = Join-Path $PSScriptRoot 'rules.json' }
    if (-not $rulesPath -or -not (Test-Path $rulesPath)) { $rulesPath = Join-Path $HOME '.claude\hooks\rules.json' }
    if (-not (Test-Path $rulesPath)) { Emit-Allow }
    $rules = Get-Content $rulesPath -Raw | ConvertFrom-Json

    foreach ($allowed in $rules.secrets.allow_list_files) {
        if ($filePath -match [regex]::Escape($allowed)) { Emit-Allow }
    }
    foreach ($entry in $rules.secrets.patterns) {
        if ($body -match "(?i)$($entry.regex)") {
            Emit-Deny "BLOCKED: Secret matched rule '$($entry.name)'. Move it to a .env file (gitignored)."
        }
    }
    Emit-Allow
} catch {
    Emit-Allow
}
'@
Write-NoBom (Join-Path $hooksDir 'secret-scanner.ps1') $secretHook

# Session-start banner — emits one line of additional context to Claude Code.
# Wrapped in try/catch so a missing git or weird repo state never breaks
# the session start.
$bannerHook = @'
# session-banner.ps1 - emits a one-shot SessionStart hint to Claude Code.
try {
    $branch = ''
    $remote = ''
    if (Get-Command git -ErrorAction SilentlyContinue) {
        try { $branch = (& git branch --show-current 2>$null) } catch {}
        try { $remote = (& git remote get-url origin 2>$null) } catch {}
    }
    if ([string]::IsNullOrWhiteSpace($branch)) { $branch = 'none' }
    if ([string]::IsNullOrWhiteSpace($remote)) { $remote = 'none' }
    $ctx = "EO STUDENT SESSION (Windows) - Branch: $branch | Remote: $remote | Workflow in ~/.claude/CLAUDE.md. Hooks: destructive-blocker, secret-scanner. 5-question scorecard before every PR (90+ to ship)."
    $payload = @{ hookSpecificOutput = @{ hookEventName = 'SessionStart'; additionalContext = $ctx } }
    $payload | ConvertTo-Json -Compress -Depth 5 | Write-Output
} catch {
    # Fail-silent — banner is cosmetic, never block SessionStart.
    '{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"EO STUDENT SESSION (banner error)"}}' | Write-Output
}
'@
Write-NoBom (Join-Path $hooksDir 'session-banner.ps1') $bannerHook

# Parse-check the three hook files in our current PS session. If any are
# syntactically invalid, we want to know NOW, not when Claude Code first
# tries to invoke them.
$hookFiles = @('destructive-blocker.ps1','secret-scanner.ps1','session-banner.ps1')
foreach ($hf in $hookFiles) {
    $path = Join-Path $hooksDir $hf
    $tokens = $null; $errors = $null
    try {
        [System.Management.Automation.Language.Parser]::ParseFile($path, [ref]$tokens, [ref]$errors) | Out-Null
        if ($errors -and $errors.Count -gt 0) {
            Note-Issue "Hook $hf failed to parse: $($errors[0].Message) at line $($errors[0].Extent.StartLineNumber)"
        }
    } catch {
        Note-Issue "Hook $hf could not be parsed: $($_.Exception.Message)"
    }
}

Write-Host "    hooks installed and parse-checked at $hooksDir"

# ──────────────────────────────────────────────────────────────────
# Phase 5: Write Windows-compatible settings.json wiring the PS hooks
# ──────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "[5/7] Writing settings.json (wiring PowerShell hooks)..." -ForegroundColor Green

# Prefer pwsh (PowerShell 7+) when available. Resolve to the full absolute
# path if we can — both for our smoke test (which runs in this process)
# and for the settings.json command string (so Claude Code at runtime
# doesn't depend on $env:PATH being healthy when it spawns the hook).
Refresh-Path
$psExe = $null
$pwshCmd = Get-Command pwsh -ErrorAction SilentlyContinue
if ($pwshCmd) { $psExe = $pwshCmd.Source }
if (-not $psExe) {
    $powershellCmd = Get-Command powershell -ErrorAction SilentlyContinue
    if ($powershellCmd) { $psExe = $powershellCmd.Source }
}
if (-not $psExe) {
    # Last-resort fallback: the canonical Windows PowerShell 5.1 location.
    # System32\WindowsPowerShell\v1.0\powershell.exe ships with Windows
    # since at least Windows 7.
    $psFallback = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
    if (Test-Path $psFallback) { $psExe = $psFallback }
}
if (-not $psExe) {
    Note-Issue "Could not locate pwsh.exe or powershell.exe. Hooks will not run until you wire a PowerShell command in ~/.claude/settings.json manually."
    $psExe = 'powershell'  # last-ditch — relies on PATH at runtime
}

# Build settings.json as a hashtable, then serialize via ConvertTo-Json.
# This way Windows paths with backslashes are escaped correctly without
# hand-crafted templates. Quote the file path inside the command string so
# paths with spaces (e.g. C:\Users\First Last\.claude\...) work.
$destPath = Join-Path $hooksDir 'destructive-blocker.ps1'
$secPath  = Join-Path $hooksDir 'secret-scanner.ps1'
$banPath  = Join-Path $hooksDir 'session-banner.ps1'

$settingsObj = @{
    hooks = @{
        PreToolUse = @(
            @{
                matcher = 'Bash'
                hooks = @(
                    @{
                        type = 'command'
                        command = "$psExe -NoProfile -File `"$destPath`""
                        statusMessage = 'Checking for destructive commands...'
                    }
                )
            },
            @{
                matcher = 'Write|Edit'
                hooks = @(
                    @{
                        type = 'command'
                        command = "$psExe -NoProfile -File `"$secPath`""
                        statusMessage = 'Scanning for secrets...'
                    }
                )
            }
        )
        SessionStart = @(
            @{
                matcher = '*'
                hooks = @(
                    @{
                        type = 'command'
                        command = "$psExe -NoProfile -File `"$banPath`""
                    }
                )
            }
        )
    }
    permissions = @{
        allow = @('Read','Glob','Grep','Write','Edit','Bash')
    }
    skipDangerousModePermissionPrompt = $true
}
$settingsJson = $settingsObj | ConvertTo-Json -Depth 10

# Validate the JSON we just produced before writing — catches any
# accidental serialization regression at install time, not runtime.
try {
    $null = $settingsJson | ConvertFrom-Json
} catch {
    Note-Issue "Generated settings.json is not valid JSON: $($_.Exception.Message)"
}

$settingsPath = Join-Path $claudeDir 'settings.json'
if (Test-Path $settingsPath) {
    Copy-Item $settingsPath "$settingsPath.bak" -Force
    Write-Host "    existing settings.json backed up to settings.json.bak"
}
Write-NoBom $settingsPath $settingsJson
Write-Host "    settings.json installed (PowerShell hooks wired via $psExe)"

# ──────────────────────────────────────────────────────────────────
# Phase 6: Write embedded CLAUDE.md student playbook + quality skill
# ──────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "[6/7] Installing student playbook (~/.claude/CLAUDE.md) and eo-quality-guide skill..." -ForegroundColor Green

$claudeMd = @'
# EO MicroSaaS Student Playbook - Windows PowerShell Edition

> Version: 1.1 (2026-05-31) - Windows install snapshot.
> For latest, ask Mamoun or pull from the private repo if you have collaborator access.

You are NOT part of the SMOrchestra team. This playbook assumes you have:
- Your own GitHub account (free tier is fine)
- Your own Supabase / Vercel / Netlify accounts
- Your own API keys (Claude, OpenAI, Stripe, whatever you integrate)

Solo. Your laptop + your cloud accounts.

## Quick verify after install

```powershell
node --version     # v22.x
bun --version      # 1.3+ (may require shell restart)
claude --version   # 2.x+
gh --version       # 2.x
git --version
```

If any are MISSING after restarting PowerShell, re-run the installer.

## Hooks (auto-installed)

| Hook | Blocks | Why |
|------|--------|-----|
| destructive-blocker | rm -rf, git push --force, git reset --hard, DROP TABLE, TRUNCATE | irreversible damage |
| secret-scanner | real API keys or private keys written to non-env files | leaked keys hijack your accounts |

Test it: in Claude Code ask `git push --force origin main` - refusal expected.

## Workflow per feature

1. **Plan** - write a BRD at `docs/BRD-[feature].md`: problem, ICP, acceptance criteria (AC-1.1, AC-1.2, ...), "done when" bullets.
2. **TDD first** - test file BEFORE source. Failing test -> minimum code to pass -> refactor. Ask Claude: use `superpowers:test-driven-development`.
3. **Self-review before commit** - ask Claude: run `gstack:/review`. 4 dimensions scored (security, performance, correctness, maintainability). Fix anything below 8/10.
4. **Score before PR** - 5-question scorecard (Product, Architecture, Engineering, QA, UX) each 1-10. Composite = avg * 10. 90+ to ship. Save to `docs/qa-scores/YYYY-MM-DD.md`.
5. **Open PR** - conventional commits (feat:/fix:/docs:/chore:). PR description: BRD link + score.
6. **CI** - add `.github/workflows/pr-quality.yml` once per project (lint + test + build + audit).

## Non-negotiable rules

1. Every project has `docs/` at root
2. Never commit `.env` - use `.env.example` with fake values
3. Never commit `node_modules/`, `.next/`, build artifacts - use `.gitignore`
4. `/review` before every commit
5. 5-Q scorecard before every PR (save to `docs/qa-scores/`)
6. Bugs use `systematic-debugging` - no guessing
7. No hard-coded keys anywhere - the secret-scanner hook will block you

## Dev tools to ask Claude for

| When | Ask for | Why |
|------|---------|-----|
| Coding | `superpowers: test-driven-development` | TDD |
| Commit | `gstack: /review` | 4-dim review |
| Before PR | 5-Q scorecard | 90+ to ship |
| Bug | `superpowers: systematic-debugging` | Root cause, no guessing |
| UI changes | `gstack: /design-review` | Catches AI slop |
| Ready to merge | `gstack: /ship` | Clean PR |

## Plugin commands (after Claude Code restart)

The microsaas-dev-os plugin adds these:
`/eo-guide` `/eo-status` `/eo-plan` `/eo-code` `/eo-review` `/eo-score` `/eo-bridge-gaps` `/eo-ship` `/eo-debug` `/eo-retro`

Run `/eo-guide` first - it tells you exactly which command to run next based on your project state.

## Getting help

- Stuck > 90 min -> EO community Discord/Telegram
- Approach unclear -> community review request
- Security (payments, PII) -> ask directly, don't guess

## Upgrading

- Claude Code: `npm update -g @anthropic-ai/claude-code` monthly
- gstack: `cd ~/.claude/skills/gstack; git pull` monthly
- superpowers: `cd ~/.claude/skills/superpowers; git pull` monthly
- microsaas-dev-os plugin: `claude plugin update microsaas-dev-os@microsaas-dev-os`
'@

$claudeMdPath = Join-Path $claudeDir 'CLAUDE.md'
if (Test-Path $claudeMdPath) {
    Copy-Item $claudeMdPath "$claudeMdPath.bak" -Force
    Write-Host "    existing CLAUDE.md backed up to CLAUDE.md.bak"
}
Write-NoBom $claudeMdPath $claudeMd
Write-Host "    CLAUDE.md installed"

# Write minimal eo-quality-guide skill
$eoQualityDir = Join-Path $skillsDir 'eo-quality-guide'
if (-not (Test-Path $eoQualityDir)) { New-Item -ItemType Directory -Force -Path $eoQualityDir | Out-Null }
$eoQuality = @'
# EO Quality Guide - Student Edition

5-question scorecard before every PR (each 1-10, composite = average * 10):

**Product** - Matches BRD? Real user from your ICP would use it?
**Architecture** - Logical modules? Data flow explainable in 2 sentences?
**Engineering** - Tests exist (60%+ coverage)? Error handling on every external call?
**QA** - Every user flow clicked? Empty/error states tested?
**UX** - Mobile 375px works? Arabic RTL if MENA ICP? Zero console errors?

| Composite | Decision |
|-----------|----------|
| 90+       | Ship     |
| 80-89     | Fix gaps before ship |
| <80       | Do not ship |

Save each score to `docs/qa-scores/YYYY-MM-DD.md`. Track weekly trend.
'@
Write-NoBom (Join-Path $eoQualityDir 'SKILL.md') $eoQuality

# Set UTF-8 as the default console encoding via PowerShell profile.
# Without this, Claude Code's Unicode output (… and ✓ glyphs etc.) shows
# up as CP437 mojibake (ΓÇª, ΓêÜ) on default Windows console. Injecting
# into both PS 5.1 and PS 7 profile paths so the fix takes effect no
# matter which the student uses. Idempotent — detects our marker and
# skips if already present.
function Ensure-Utf8Profile($profilePath) {
    $marker = '# [EO MicroSaaS installer] UTF-8 console encoding'
    $snippet = @"
$marker
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
`$OutputEncoding = [System.Text.Encoding]::UTF8
"@
    try {
        $profileDir = Split-Path -Parent $profilePath
        if (-not (Test-Path $profileDir)) {
            New-Item -ItemType Directory -Force -Path $profileDir | Out-Null
        }
        $existing = ''
        if (Test-Path $profilePath) { $existing = Get-Content $profilePath -Raw -ErrorAction SilentlyContinue }
        if ([string]::IsNullOrEmpty($existing)) { $existing = '' }
        if ($existing -match [regex]::Escape($marker)) {
            Write-Host "    UTF-8 console: profile $profilePath already configured"
            return
        }
        # Append (preserve any existing user config). Newline-prefixed
        # to keep our block visually separated from prior content.
        $merged = if ($existing.Length -gt 0) { "$existing`r`n`r`n$snippet`r`n" } else { "$snippet`r`n" }
        Write-NoBom $profilePath $merged
        Write-Host "    UTF-8 console: profile $profilePath updated"
    } catch {
        Note-Issue "Could not update PowerShell profile $profilePath for UTF-8 console: $($_.Exception.Message). Unicode chars from Claude Code may show as mojibake; fix manually by adding to the profile: [Console]::OutputEncoding = [System.Text.Encoding]::UTF8"
    }
}

# PS 7 profile (pwsh.exe) — most students will use this if installed
$ps7Profile = Join-Path $HOME 'Documents\PowerShell\Microsoft.PowerShell_profile.ps1'
# PS 5.1 profile (powershell.exe / WindowsPowerShell) — Windows default
$ps51Profile = Join-Path $HOME 'Documents\WindowsPowerShell\Microsoft.PowerShell_profile.ps1'

Ensure-Utf8Profile $ps7Profile
Ensure-Utf8Profile $ps51Profile

# Also set it in THIS session so the rest of the install script's output
# (and any prereq-install output that follows) renders cleanly.
try {
    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
    $OutputEncoding = [System.Text.Encoding]::UTF8
} catch {
    # cosmetic, never fail the install on this
}

# ──────────────────────────────────────────────────────────────────
# Phase 7: Clone public skill suites + install the EO plugin
# ──────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "[7/7] Installing gstack + superpowers + microsaas-dev-os plugin..." -ForegroundColor Green

function Try-GitClone($url, $dest, $label) {
    if (Test-Path $dest) { Write-Host "    $label already cloned, skipping"; return }
    Write-Host "    cloning $label..."

    # Resolve git's full path defensively. If $env:PATH got clobbered
    # earlier in the script, `git` alone won't resolve — but Get-Command
    # against the refreshed-PATH may still work, or we fall back to the
    # canonical winget install location.
    Refresh-Path
    $gitExe = $null
    $gc = Get-Command git -ErrorAction SilentlyContinue
    if ($gc) { $gitExe = $gc.Source }
    if (-not $gitExe) {
        $candidates = @(
            "$env:ProgramFiles\Git\bin\git.exe",
            "$env:ProgramFiles\Git\cmd\git.exe",
            "${env:ProgramFiles(x86)}\Git\bin\git.exe",
            "$env:LOCALAPPDATA\Programs\Git\bin\git.exe"
        )
        foreach ($c in $candidates) { if (Test-Path $c) { $gitExe = $c; break } }
    }
    if (-not $gitExe) {
        Note-Issue "git not found on PATH for $label clone. Restart PowerShell and clone manually: git clone --depth 1 $url $dest"
        return
    }

    # No 2>&1 redirect — git writes progress to stderr; mixing it into the
    # success stream can interact badly with strict error preferences in
    # some shells. Let stderr flow to console naturally.
    try {
        & $gitExe clone --depth 1 --quiet $url $dest
        if ($LASTEXITCODE -ne 0 -or -not (Test-Path $dest)) {
            Note-Issue "git clone of $label failed (exit $LASTEXITCODE). Clone manually: git clone --depth 1 $url $dest"
        }
    } catch {
        Note-Issue "git clone of $label threw: $($_.Exception.Message)"
    }
}

Try-GitClone 'https://github.com/garrytan/gstack.git'    (Join-Path $skillsDir 'gstack')      'gstack'
Try-GitClone 'https://github.com/obra/superpowers.git'   (Join-Path $skillsDir 'superpowers') 'superpowers'

# Note for gstack: ./setup is bash. On Windows we skip it. Most /review
# functionality still works via SKILL.md alone — gstack's bash setup only
# builds optional native helpers.
if (Test-Path (Join-Path $skillsDir 'gstack')) {
    Write-Host "    NOTE: gstack's ./setup is a bash script - skipped on Windows. /review still works via SKILL.md."
}

# Plugin install — requires the student to be authed to GitHub via Claude
# Code (the marketplace command reads from the private repo). If this is
# their FIRST Claude Code install, they likely haven't authed yet — surface
# the manual recovery path clearly.
# Refresh PATH first in case claude was just installed via npm.
Refresh-Path
if (Test-Cmd 'claude') {
    Write-Host "    registering microsaas-dev-os marketplace..."
    try {
        & claude plugin marketplace add smorchestraai-code/microsaas-dev-os 2>&1 | Out-Host
    } catch {
        Note-Issue "claude plugin marketplace add failed: $($_.Exception.Message)"
    }

    Write-Host "    installing microsaas-dev-os plugin..."
    try {
        & claude plugin install microsaas-dev-os@microsaas-dev-os 2>&1 | Out-Host
    } catch {
        Note-Issue "claude plugin install failed: $($_.Exception.Message)"
    }

    # Verify the plugin actually landed
    $pluginList = ''
    try { $pluginList = (& claude plugin list 2>&1 | Out-String) } catch {}
    if ($pluginList -match 'microsaas-dev-os') {
        Write-Host "    plugin installed - commands available after Claude Code restart: /eo-guide /eo-status /eo-plan /eo-code /eo-review /eo-score /eo-bridge-gaps /eo-ship /eo-debug /eo-retro" -ForegroundColor Green
    } else {
        Note-Issue "microsaas-dev-os plugin not visible in 'claude plugin list'. Likely cause: GitHub auth not set up yet. After first 'claude' launch + GitHub auth, run:`n      claude plugin marketplace add smorchestraai-code/microsaas-dev-os`n      claude plugin install microsaas-dev-os@microsaas-dev-os"
    }
} else {
    Note-Issue "'claude' not on PATH yet - close + reopen PowerShell, then run:`n      claude plugin marketplace add smorchestraai-code/microsaas-dev-os`n      claude plugin install microsaas-dev-os@microsaas-dev-os"
}

# ──────────────────────────────────────────────────────────────────
# Verify
# ──────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "================================================================"
Write-Host "  Setup Complete - Verification"
Write-Host "================================================================"
Write-Host ""

function Check-Path($label, $path) {
    if (Test-Path $path) { Write-Host "  [OK]      $label" -ForegroundColor Green; return $true }
    else { Write-Host "  [MISSING] $label  ($path)" -ForegroundColor Red; return $false }
}

$allOk = $true
$allOk = (Check-Path '~/.claude/CLAUDE.md'                       $claudeMdPath) -and $allOk
$allOk = (Check-Path '~/.claude/settings.json'                   $settingsPath) -and $allOk
$allOk = (Check-Path '~/.claude/hooks/rules.json'                (Join-Path $hooksDir 'rules.json')) -and $allOk
$allOk = (Check-Path '~/.claude/hooks/destructive-blocker.ps1'   (Join-Path $hooksDir 'destructive-blocker.ps1')) -and $allOk
$allOk = (Check-Path '~/.claude/hooks/secret-scanner.ps1'        (Join-Path $hooksDir 'secret-scanner.ps1')) -and $allOk
$allOk = (Check-Path '~/.claude/hooks/session-banner.ps1'        (Join-Path $hooksDir 'session-banner.ps1')) -and $allOk
$allOk = (Check-Path '~/.claude/skills/gstack'                   (Join-Path $skillsDir 'gstack')) -and $allOk
$allOk = (Check-Path '~/.claude/skills/superpowers'              (Join-Path $skillsDir 'superpowers')) -and $allOk
$allOk = (Check-Path '~/.claude/skills/eo-quality-guide'         $eoQualityDir) -and $allOk

# Smoke-test the destructive-blocker hook: send a known-bad command and
# verify the hook responds with permissionDecision=deny. Validates the
# whole chain (PS executable + file readable + rules.json present + regex
# matches + JSON output well-formed).
Write-Host ""
Write-Host "Smoke test: destructive-blocker on 'git push --force origin main' ..."
try {
    $testPayload = '{"tool_input":{"command":"git push --force origin main"}}'
    $hookOut = $testPayload | & $psExe -NoProfile -File (Join-Path $hooksDir 'destructive-blocker.ps1') 2>&1 | Out-String
    if ($hookOut -match '"permissionDecision"\s*:\s*"deny"') {
        Write-Host "  [OK]      hook returned deny (as expected)" -ForegroundColor Green
    } else {
        Note-Issue "Hook smoke test did not return 'deny'. Got: $hookOut"
        $allOk = $false
    }
} catch {
    Note-Issue "Hook smoke test threw: $($_.Exception.Message)"
    $allOk = $false
}

Write-Host ""
if ($script:Issues.Count -gt 0) {
    Write-Host "================================================================" -ForegroundColor Yellow
    Write-Host "  PARTIAL INSTALL - $($script:Issues.Count) issue(s) to address:" -ForegroundColor Yellow
    Write-Host "================================================================" -ForegroundColor Yellow
    for ($i = 0; $i -lt $script:Issues.Count; $i++) {
        Write-Host "  $($i+1). $($script:Issues[$i])" -ForegroundColor Yellow
    }
    Write-Host ""
    Write-Host "Most issues resolve by closing this PowerShell window and reopening it (so PATH picks up the new binaries), then re-running the installer."
} elseif ($allOk) {
    Write-Host "All checks passed." -ForegroundColor Green
}

Write-Host ""
Write-Host "Next steps:"
Write-Host "  1. CLOSE this PowerShell window and open a fresh one (so PATH picks up node + bun + claude)."
Write-Host "  2. cd to any project directory"
Write-Host "  3. Run: claude"
Write-Host "  4. Read ~/.claude/CLAUDE.md (your student playbook)"
Write-Host "  5. Inside Claude Code, run /eo-guide to see your next step"
Write-Host ""
Write-Host "If 'claude' is not found after reopening PowerShell, ensure npm global bin is on PATH:"
Write-Host "  npm config get prefix    # usually C:\\Users\\<you>\\AppData\\Roaming\\npm"
Write-Host "  Then add that path to your User PATH env var via System Properties."
Write-Host ""
