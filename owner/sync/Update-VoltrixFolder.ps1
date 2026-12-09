# Update Voltrix folder.ps1
#
# Keeps the Desktop folder "Voltrix - Everything you need" up to date from the owner-folder branch of the
# Voltrix code on GitHub. The scheduled task "Voltrix folder update" runs it at sign-in and every 4 hours.
#
# What it does and never does:
#   - adds and refreshes only the files it placed itself (listed in %LOCALAPPDATA%\Voltrix\folder-manifest.txt);
#   - a file Ryan put there himself with the same name is kept, and the new one lands beside it;
#   - never deletes anything: a managed file that disappears from the source moves to the "_old" subfolder;
#   - never writes into "09 Company documents".
# Log: %LOCALAPPDATA%\Voltrix\folder-update.log

$ErrorActionPreference = 'Continue'
$desktop  = [Environment]::GetFolderPath('Desktop')
$dest     = Join-Path $desktop 'Voltrix - Everything you need'
$repo     = Join-Path $desktop 'Personal trainer app\Valtrix'
$state    = Join-Path $env:LOCALAPPDATA 'Voltrix'
$log      = Join-Path $state 'folder-update.log'
$manifest = Join-Path $state 'folder-manifest.txt'
$zipUrl   = 'https://github.com/RvaJelly/Valtrix/archive/refs/heads/owner-folder.zip'

New-Item -ItemType Directory -Force -Path $state, $dest | Out-Null
function Log([string]$m) { Add-Content -Path $log -Value ("{0} {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $m) }

$tmp = Join-Path $env:TEMP ('voltrix-folder-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
$src = $null
$version = ''

try {
  # 1. Preferred: through the Voltrix code already on this PC (keeps working once the code is private).
  $git = Get-Command git -ErrorAction SilentlyContinue
  if ($git -and (Test-Path (Join-Path $repo '.git'))) {
    $zip = Join-Path $tmp 'owner.zip'
    & cmd /c "git -C ""$repo"" fetch --quiet origin owner-folder >nul 2>&1"
    if ($LASTEXITCODE -eq 0) {
      & cmd /c "git -C ""$repo"" archive --format=zip -o ""$zip"" origin/owner-folder owner >nul 2>&1"
      if ($LASTEXITCODE -eq 0 -and (Test-Path $zip)) {
        Expand-Archive -Path $zip -DestinationPath (Join-Path $tmp 'git') -Force
        $src = Join-Path $tmp 'git\owner'
        $version = (& cmd /c "git -C ""$repo"" rev-parse --short origin/owner-folder 2>nul" | Out-String).Trim()
        Log "Read the folder from the code on this PC (version $version)."
      }
    }
  }

  # 2. Otherwise: download the branch from GitHub.
  if (-not $src) {
    $zip = Join-Path $tmp 'download.zip'
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri $zipUrl -OutFile $zip -UseBasicParsing
    Expand-Archive -Path $zip -DestinationPath (Join-Path $tmp 'web') -Force
    $src = Join-Path $tmp 'web\Valtrix-owner-folder\owner'
    $version = 'downloaded ' + (Get-Date -Format 'yyyy-MM-dd')
    Log "Downloaded the folder from GitHub."
  }
  if (-not (Test-Path $src)) { throw "No folder content found at $src" }

  # 3. Copy every file into the Desktop folder, overwriting only files this script manages.
  $old = @()
  if (Test-Path $manifest) { $old = @(Get-Content $manifest) }
  $new = @()
  Get-ChildItem -Path $src -Recurse -File | ForEach-Object {
    $rel = $_.FullName.Substring($src.Length).TrimStart('\')
    if ($rel -like '09 *' -or $rel -like 'sync\*') { return }
    $target = Join-Path $dest $rel
    $dir = Split-Path $target -Parent
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
    if ((Test-Path $target) -and ($old -notcontains $rel)) {
      $name = [IO.Path]::GetFileNameWithoutExtension($rel) + ' (Voltrix update)' + [IO.Path]::GetExtension($rel)
      $target = Join-Path $dir $name
    }
    Copy-Item -Path $_.FullName -Destination $target -Force
    $new += $rel
  }

  # 4. Managed files that are gone from the source move to "_old"; nothing is deleted.
  foreach ($rel in $old) {
    if ($new -notcontains $rel) {
      $p = Join-Path $dest $rel
      if (Test-Path $p) {
        $oldDir = Join-Path $dest '_old'
        New-Item -ItemType Directory -Force -Path $oldDir | Out-Null
        Move-Item -Path $p -Destination (Join-Path $oldDir ($rel -replace '[\\/]', ' - ')) -Force
      }
    }
  }

  Set-Content -Path $manifest -Value $new
  $stamp = Get-Date -Format 'd MMMM yyyy HH:mm'
  Set-Content -Path (Join-Path $dest 'Last updated.txt') -Value @(
    "This folder updated itself on $stamp (version $version).",
    "It checks for a new version when you sign in to this PC and every 4 hours, and never deletes your own files.",
    "Your signed company papers in '09 Company documents' are yours alone; the update never writes there."
  )
  Log "Done: $($new.Count) files."
}
catch {
  Log "Failed: $($_.Exception.Message)"
}
finally {
  Remove-Item -Path $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
