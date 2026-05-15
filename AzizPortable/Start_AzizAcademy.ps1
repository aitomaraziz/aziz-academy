<#
.SYNOPSIS
    Aziz Smart Academy - منصة عزيز للتعليم عن بعد
.DESCRIPTION
    مشغل التطبيق - يقوم بتشغيل الخادم الخلفي وفتح المتصفح
#>

$AppDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $AppDir "app\backend"
$ServerJs = Join-Path $BackendDir "src\server.js"
$Port = 5000
$LogFile = Join-Path $AppDir "server.log"

function Write-Logo {
    Clear-Host
    Write-Host @"
============================================
  أكاديمية عزيز الذكية
  Aziz Smart Academy Platform
  v1.0.0
============================================
"@ -ForegroundColor Cyan
    Write-Host ""
}

function Start-Server {
    Write-Logo
    Write-Host "[*] جاري تشغيل الخادم..." -ForegroundColor Yellow

    # Check Node.js
    try {
        $nodeVersion = node --version
        Write-Host "[✓] Node.js $nodeVersion" -ForegroundColor Green
    } catch {
        Write-Host "[✗] Node.js غير مثبت! يرجى تثبيته من https://nodejs.org" -ForegroundColor Red
        Read-Host "اضغط Enter للخروج"
        exit 1
    }

    # Check if modules exist
    if (-not (Test-Path (Join-Path $BackendDir "node_modules"))) {
        Write-Host "[*] جاري تثبيت الاعتماديات..." -ForegroundColor Yellow
        Push-Location $BackendDir
        npm install --no-optional 2>&1 | Out-Null
        Pop-Location
    }

    # Kill any existing node process on our port
    Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue | ForEach-Object {
        $processId = $_.OwningProcess
        Stop-Process -Id $processId -Force -ErrorAction SilentlyContinue
    }

    # Start backend
    $env:PORT = $Port
    $env:DB_PATH = Join-Path $AppDir "data\aziz_academy.db"
    
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = "node"
    $psi.Arguments = "`"$ServerJs`""
    $psi.WorkingDirectory = $BackendDir
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.CreateNoWindow = $true

    $process = New-Object System.Diagnostics.Process
    $process.StartInfo = $psi
    $process.Start() | Out-Null

    Write-Host "[✓] تم تشغيل الخادم على المنفذ $Port" -ForegroundColor Green
    Start-Sleep -Seconds 2

    # Open browser
    Start-Process "http://localhost:$Port"
    
    Write-Host ""
    Write-Host "============================================" -ForegroundColor Cyan
    Write-Host "  افتح المتصفح على: http://localhost:$Port" -ForegroundColor White
    Write-Host "============================================" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "اضغط على أي مفتاح لإيقاف الخادم..." -ForegroundColor Gray
    
    $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
    
    # Cleanup
    if (-not $process.HasExited) {
        $process.Kill()
        Write-Host "[✓] تم إيقاف الخادم" -ForegroundColor Green
    }
}

Start-Server
