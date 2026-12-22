param(
    [string]$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path,
    [string]$CodexRoot = (Join-Path $env:USERPROFILE '.codex'),
    [string]$Branch = 'main',
    [switch]$Push,
    [switch]$Scheduled
)
$ErrorActionPreference = 'Stop'
if (($Scheduled -or $Push) -and (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'server-activity.cjs'))) {
    Write-Host 'Server-managed profile. Legacy scheduled publishing is disabled.'
    exit 0
}
$RepoRoot = (Resolve-Path $RepoRoot).Path
$generated = @('README.md','assets/codex-badge.svg','assets/codex-badge-dark.svg',
               'assets/codex-token-activity.svg','assets/codex-token-activity-dark.svg')
function Invoke-ProfileGit([string[]]$Arguments) {
    & git -C $RepoRoot @Arguments
    if ($LASTEXITCODE -ne 0) { throw "git $($Arguments[0]) failed." }
}
if ($Scheduled -or $Push) {
    $env:GIT_TERMINAL_PROMPT = '0'
    # Automatically migrate the existing daily job only when it runs this exact checkout.
    try { & "$PSScriptRoot\install-codex-token-activity-task.ps1" -RepoRoot $RepoRoot -Migrate }
    catch { Write-Warning "Schedule migration failed: $_"; $migrationFailed = $true }
}
if ($Push) {
    if ((Invoke-ProfileGit @('branch','--show-current')) -ne $Branch) { throw 'Unexpected branch.' }
    if ((Invoke-ProfileGit @('remote','get-url','origin')) -notmatch '^(https://github\.com/|git@github\.com:)LeftEmotion/LeftEmotion(\.git)?$') { throw 'Unexpected repository.' }
    if (Invoke-ProfileGit (@('status','--porcelain','--') + $generated)) { throw 'Uncommitted profile changes. Stopping.' }
    Invoke-ProfileGit @('pull','--ff-only','origin',$Branch)
    $ahead = @(Invoke-ProfileGit @('log','--format=%s',"origin/$Branch..HEAD"))
    if ($ahead | Where-Object { $_ -ne 'Update Codex token activity graphic' }) { throw 'Unrelated local commits. Stopping.' }
}
& node (Join-Path $PSScriptRoot 'render-activity.cjs') $RepoRoot $CodexRoot
if ($LASTEXITCODE -ne 0) { throw 'Cannot render Codex activity. Check Node.js and local logs.' }
if ($Push) {
    Invoke-ProfileGit (@('add','--') + $generated)
    if (Invoke-ProfileGit (@('diff','--cached','--name-only','--') + $generated)) {
        Invoke-ProfileGit (@('commit','-m','Update Codex token activity graphic','--') + $generated)
    }
    Invoke-ProfileGit @('push','origin',"HEAD:refs/heads/$Branch")
}
if ($migrationFailed) { throw 'Schedule migration needs attention.' }
