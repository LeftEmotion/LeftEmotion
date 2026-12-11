param(
    [string]$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path,
    [string]$TaskName = 'CodexTokenActivityProfileUpdate',
    [string]$At = '17:00',
    [switch]$Migrate
)
$ErrorActionPreference = 'Stop'
$runner = (Resolve-Path (Join-Path $RepoRoot 'scripts\run-codex-token-activity-update.cmd')).Path
$clock = [datetime]::ParseExact($At,'HH:mm',[cultureinfo]::InvariantCulture)
$task = Get-ScheduledTask -TaskPath '\' -ErrorAction Stop | Where-Object TaskName -eq $TaskName
if ($task) {
    if ($task.Actions.Count -ne 1 -or $task.Actions[0].Execute.Trim('"') -ne $runner) {
        throw 'Task name is already in use by another program.'
    }
    if ($Migrate) {
        if ($task.Triggers.Count -ne 1 -or $task.Triggers[0].DaysInterval -ne 1) { return }
        if (-not $task.Settings.Enabled -or -not $task.Triggers[0].Enabled) { return }
    }
} elseif ($Migrate) { return }
$start = [datetime]::Today.AddDays(3).Add($clock.TimeOfDay)
$trigger = New-ScheduledTaskTrigger -Daily -DaysInterval 3 -At $start
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 15) -RestartCount 2 -RestartInterval (New-TimeSpan -Minutes 30)
if ($task) {
    Set-ScheduledTask -TaskName $TaskName -TaskPath '\' -Trigger $trigger -Settings $settings | Out-Null
} else {
    $action = New-ScheduledTaskAction -Execute $runner
    Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings | Out-Null
}
$actual = Get-ScheduledTask -TaskName $TaskName -TaskPath '\'
if ($actual.Triggers[0].DaysInterval -ne 3 -or !$actual.Settings.StartWhenAvailable) {
    throw 'Could not verify the new schedule.'
}
Write-Host "Verified: every 3 days at $At local time. Next run:" (Get-ScheduledTaskInfo -InputObject $actual).NextRunTime
