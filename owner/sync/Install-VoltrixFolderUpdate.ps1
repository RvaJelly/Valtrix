# Install-VoltrixFolderUpdate.ps1
#
# Run once on Ryan's PC. Copies "Update Voltrix folder.ps1" next to the Voltrix launcher and registers the
# scheduled task "Voltrix folder update", which runs it at sign-in and every 4 hours as the signed-in user
# (no administrator rights needed). Then runs it once.

$ErrorActionPreference = 'Stop'
$desktop = [Environment]::GetFolderPath('Desktop')
$dir = Join-Path $desktop 'Personal trainer app'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$script = Join-Path $dir 'Update Voltrix folder.ps1'
Copy-Item -Path (Join-Path $PSScriptRoot 'Update-VoltrixFolder.ps1') -Destination $script -Force

$action = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument ('-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "{0}"' -f $script)
$user = "$env:USERDOMAIN\$env:USERNAME"
$atLogon = New-ScheduledTaskTrigger -AtLogOn -User $user
$every4h = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(5) `
  -RepetitionInterval (New-TimeSpan -Hours 4) -RepetitionDuration (New-TimeSpan -Days 3650)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 20) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName 'Voltrix folder update' -Action $action -Trigger @($atLogon, $every4h) `
  -Settings $settings -User $user -RunLevel Limited -Force | Out-Null
Start-ScheduledTask -TaskName 'Voltrix folder update'
Write-Host 'Installed: "Voltrix - Everything you need" now updates itself at sign-in and every 4 hours.'
