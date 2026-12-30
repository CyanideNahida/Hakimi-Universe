param(
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'

$pluginsRoot = Join-Path $env:USERPROFILE '.gemini\config\plugins'
$configPath  = Join-Path $env:USERPROFILE '.gemini\config\config.json'
$customTheme = Join-Path $env:USERPROFILE '.gemini\antigravity\custom_theme'
$patchScript = Join-Path $customTheme 'injector\patch_asar_stable.py'

$retirePlugins = @(
  'gemini-pulse',
  'theme-canvas',
  'antigravity-orbital-terminal',
  'input-stats-bar'
)

Write-Host '=== Hakimi Universe Legacy Cleanup ===' -ForegroundColor Cyan
if ($DryRun) { Write-Host '[DRY RUN] No files will be modified.' -ForegroundColor Yellow }

if (Test-Path -LiteralPath $patchScript) {
  Write-Warning 'Legacy ASAR patcher found. Check the host installation manually. No ASAR changes will be made.'
}

# 1. Clean retired entries from config.json
if (Test-Path $configPath) {
  Write-Host '[1/3] Cleaning config.json...' -ForegroundColor Green
  $cfg = Get-Content -Path $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
  if ($cfg -isnot [PSCustomObject]) { throw 'Invalid config.json' }
  foreach ($key in @('plugins', 'sidecars')) {
    if ($null -ne $cfg.$key -and $cfg.$key -isnot [PSCustomObject]) { throw "Invalid config section $key" }
  }
  if ($cfg.plugins) {
    foreach ($id in $retirePlugins) {
      if ($cfg.plugins.PSObject.Properties.Name -contains $id) {
        if ($DryRun) {
          Write-Host "  [DRY RUN] Would remove plugins.$id"
        } else {
          $cfg.plugins.PSObject.Properties.Remove($id)
        }
      }
    }
  }
  if ($cfg.sidecars) {
    $retireSidecars = @(
      'gemini-pulse/pulse',
      'antigravity-orbital-terminal/orbital-daemon',
      'input-stats-bar/stats-bar'
    )
    foreach ($sc in $retireSidecars) {
      if ($cfg.sidecars.PSObject.Properties.Name -contains $sc) {
        if ($DryRun) {
          Write-Host "  [DRY RUN] Would remove sidecars.$sc"
        } else {
          $cfg.sidecars.PSObject.Properties.Remove($sc)
        }
      }
    }
  }
  if (-not $DryRun) {
    $jsonOut = $cfg | ConvertTo-Json -Depth 32 -WarningAction Stop
    $suffix = [Guid]::NewGuid().ToString('N')
    $temp = "$configPath.$suffix.tmp"
    try {
      [System.IO.File]::WriteAllText($temp, $jsonOut, [System.Text.UTF8Encoding]::new($false))
      [System.IO.File]::Replace($temp, $configPath, "$configPath.$suffix.bak")
    } finally {
      if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp }
    }
    Write-Host '  Updated config.json cleanly.'
  }
}

# 2. Remove retired plugin directories
Write-Host '[2/3] Removing retired plugins...' -ForegroundColor Green
foreach ($id in $retirePlugins) {
  $dir = Join-Path $pluginsRoot $id
  if (Test-Path $dir) {
    if ($DryRun) {
      Write-Host "  [DRY RUN] Would remove $dir"
    } else {
      Remove-Item -Path $dir -Recurse -Force
      Write-Host "  Removed $id"
    }
  }
}

# 3. Archive custom_theme folder cleanly
if (Test-Path $customTheme) {
  $backupDir = "${customTheme}_retired_$(Get-Date -Format 'yyyyMMdd_HHmmss')"
  if ($DryRun) {
    Write-Host "[DRY RUN] Would archive $customTheme -> $backupDir"
  } else {
    Write-Host "[3/3] Archiving custom_theme -> $backupDir" -ForegroundColor Green
    Move-Item -Path $customTheme -Destination $backupDir -Force
  }
}

Write-Host 'Done! You can now relaunch Antigravity with Hakimi Plugin + Hakimi Universe.' -ForegroundColor Cyan
