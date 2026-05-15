@echo off
title أكاديمية عزيز الذكية - Desktop App
chcp 65001 >nul

echo ============================================
echo   أكاديمية عزيز الذكية
echo   Aziz Smart Academy - Desktop App
echo ============================================
echo.

cd /d "%~dp0"

:: Check if server EXE exists
if not exist "app\backend\AzizAcademyServer.exe" (
    echo [خطأ] لم يتم العثور على ملف الخادم
    echo يرجى تشغيل: npm run build:exe
    pause
    exit /b 1
)

:: Start Electron (desktop window)
echo [✓] جاري تشغيل التطبيق...
start "" /B npx electron .

echo.
echo ============================================
echo   تم تشغيل التطبيق بنجاح!
echo   سيتم فتح نافذة سطح المكتب تلقائياً.
echo ============================================
echo.
pause
