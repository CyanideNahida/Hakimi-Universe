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

# 1. Restore official pristine app.asar (requires Antigravity closed)
$agyRunning = Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue
if (Test-Path $patchScript) {
  if ($agyRunning -and -not $DryRun) {
    Write-Host '[!] Antigravity.exe is currently running.' -ForegroundColor Yellow
    Write-Host '    Please close Antigravity first, then re-run this script to restore app.asar cleanly.' -ForegroundColor Yellow
    exit 1
  }
  $py = (Get-Command python -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source)
  if (-not $py) { $py = (Get-Command py -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source) }
  if ($py) {
    if ($DryRun) {
      Write-Host "[DRY RUN] Would run: $py `"$patchScript`" --restore"
    } else {
      Write-Host "[1/4] Restoring pristine official app.asar..." -ForegroundColor Green
      & $py $patchScript --restore
      if ($LASTEXITCODE -ne 0) {
        Write-Host "[!] patch_asar_stable.py --restore exited with $LASTEXITCODE" -ForegroundColor Red
        exit $LASTEXITCODE
      }
    }
  } else {
    Write-Host '[!] Python not found on PATH; please run patch_asar_stable.py --restore manually.' -ForegroundColor Yellow
  }
} else {
  Write-Host '[1/4] No patch_asar_stable.py found; skipping ASAR restore.' -ForegroundColor DarkGray
}

# 2. Remove retired plugin directories
Write-Host '[2/4] Removing retired plugins...' -ForegroundColor Green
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

# 3. Clean retired entries from config.json
if (Test-Path $configPath) {
  Write-Host '[3/4] Cleaning config.json...' -ForegroundColor Green
  $cfg = Get-Content -Path $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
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
    $jsonOut = $cfg | ConvertTo-Json -Depth 10
    [System.IO.File]::WriteAllText($configPath, $jsonOut, [System.Text.UTF8Encoding]::new($false))
    Write-Host '  Updated config.json cleanly.'
  }
}

# 4. Archive custom_theme folder cleanly
if (Test-Path $customTheme) {
  $backupDir = "${customTheme}_retired_$(Get-Date -Format 'yyyyMMdd_HHmmss')"
  if ($DryRun) {
    Write-Host "[DRY RUN] Would archive $customTheme -> $backupDir"
  } else {
    Write-Host "[4/4] Archiving custom_theme -> $backupDir" -ForegroundColor Green
    Move-Item -Path $customTheme -Destination $backupDir -Force
  }
}

Write-Host 'Done! You can now relaunch Antigravity with Hakimi Plugin + Hakimi Universe.' -ForegroundColor Cyan
