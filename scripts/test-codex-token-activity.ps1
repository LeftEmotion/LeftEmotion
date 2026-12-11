$ErrorActionPreference = 'Stop'
Get-ChildItem -Path "$PSScriptRoot\*.ps1" | ForEach-Object {
    $errors = $null
    $tokens = $null
    [void][Management.Automation.Language.Parser]::ParseFile($_.FullName, [ref]$tokens, [ref]$errors)
    if ($errors.Count) {throw ($errors | Out-String)}
}
& node --test "$PSScriptRoot\activity.test.cjs"
if ($LASTEXITCODE) { throw 'Activity tests failed.' }
