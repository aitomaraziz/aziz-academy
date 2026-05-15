@echo off
title أكاديمية عزيز الذكية - Desktop App
chcp 65001 >nul

echo ============================================
echo   أكاديمية عزيز الذكية
echo   Aziz Smart Academy - Desktop App
echo ============================================
echo.

cd /d "%~dp0"

:: Kill any old server
taskkill /f /im AzizAcademyServer.exe >nul 2>&1

:: Check requirements
if not exist "app\backend\AzizAcademyServer.exe" (
    echo [1/2] جاري بناء الخادم...
    cd app\backend
    call npx pkg . --targets node18-win-x64 --output AzizAcademyServer.exe --public-packages "*" --public >nul 2>&1
    cd "%~dp0"
)

if not exist "app\frontend\build\index.html" (
    echo [1/2] جاري بناء واجهة المستخدم...
    cd app\frontend
    call npm run build >nul 2>&1
    cd "%~dp0"
)

:: Start server
echo [✓] جاري تشغيل الخادم...
start "" /B "app\backend\AzizAcademyServer.exe"

:: Wait for server to start
timeout /t 3 /nobreak >nul

:: Launch Electron (opens native desktop window)
echo [✓] جاري تشغيل نافذة سطح المكتب...
npx electron .

echo.
echo ============================================
echo   تم إغلاق التطبيق
echo ============================================
pause
