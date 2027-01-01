<#
.SYNOPSIS
  Stream BloodBridge realtime logs (JS + native) and save them to a file.

.DESCRIPTION
  Default mode shows React Native JS logs, React Native native logs,
  Android runtime crashes and System.err warnings. Use -All for the
  complete unfiltered device logcat (very verbose).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\watch-logs.ps1
  powershell -ExecutionPolicy Bypass -File .\scripts\watch-logs.ps1 -All

  Stop with Ctrl+C. Logs are saved under .\logs\ with a timestamp.
#>
param(
    [switch]$All
)

$ErrorActionPreference = 'Stop'

# Locate adb: PATH first, then the default Android SDK location.
$adb = $null
$adbCmd = Get-Command adb -ErrorAction SilentlyContinue
if ($adbCmd) {
    $adb = $adbCmd.Source
} else {
    $candidate = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
    if (Test-Path $candidate) { $adb = $candidate }
}
if (-not $adb) {
    Write-Host 'adb not found. Install Android Studio platform-tools or add adb to PATH.' -ForegroundColor Red
    exit 1
}

# Confirm a device/emulator is connected.
$devices = & $adb devices
if (-not ($devices | Select-String -Pattern '\tdevice$')) {
    Write-Host 'No device/emulator connected. Start the emulator first, then re-run.' -ForegroundColor Red
    Write-Host $devices
    exit 1
}

$logDir = Join-Path (Get-Location) 'logs'
if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir | Out-Null }
$stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
$logFile = Join-Path $logDir "bloodbridge-logcat-$stamp.log"

Write-Host "Saving logs to $logFile" -ForegroundColor Green
Write-Host 'Press Ctrl+C to stop.' -ForegroundColor Yellow

# Start from a clean buffer so old errors do not confuse the session.
& $adb logcat -c

if ($All) {
    & $adb logcat -v threadtime | Tee-Object -FilePath $logFile
} else {
    & $adb logcat -v threadtime ReactNativeJS:V ReactNative:V AndroidRuntime:E System.err:W '*:S' |
        Tee-Object -FilePath $logFile
}
