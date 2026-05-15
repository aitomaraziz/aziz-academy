@echo off
title أكاديمية عزيز الذكية - Aziz Smart Academy
chcp 65001 >nul

echo.
echo ============================================
echo   أكاديمية عزيز الذكية
echo   Aziz Smart Academy Platform
echo ============================================
echo.

:: تحديد مسار المجلد الحالي
set "APP_DIR=%~dp0"
cd /d "%APP_DIR%"

:: التحقق من وجود Node.js
where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [خطأ] لم يتم العثور على Node.js
    echo يرجى تثبيت Node.js من: https://nodejs.org
    echo.
    pause
    exit /b 1
)

:: تثبيت الاعتماديات إذا لزم الأمر
if not exist "app\backend\node_modules" (
    echo جاري تثبيت الاعتماديات...
    cd app\backend
    call npm install --no-optional
    cd "%APP_DIR%"
)

:: تشغيل الخادم الخلفي
echo [✓] جاري تشغيل الخادم...
start /B "" "node" "app/backend/src/server.js"

:: انتظار بدء الخادم
timeout /t 3 /nobreak >nul

:: فتح المتصفح
echo [✓] جاري فتح المتصفح...
start http://localhost:5000

echo.
echo ============================================
echo   تم تشغيل الخادم بنجاح
echo   افتح المتصفح على: http://localhost:5000
echo.
echo   لإيقاف الخادم: اضغط Ctrl+C هنا
echo ============================================
echo.

:: البقاء مفتوحاً لإيقاف الخادم عند الإغلاق
pause >nul

:: إيقاف الخادم
echo جاري إيقاف الخادم...
for /f "tokens=2" %%a in ('tasklist /fi "imagename eq node.exe" /nh ^| find /i "node.exe"') do (
    taskkill /pid %%a /f >nul 2>&1
)
echo [✓] تم إيقاف الخادم
pause
