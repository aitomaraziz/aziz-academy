@echo off
title أكاديمية عزيز الذكية - Server
chcp 65001 >nul

echo ============================================
echo   أكاديمية عزيز الذكية
echo   Aziz Smart Academy
echo   Standalone Server
echo ============================================
echo.

:: Ensure the frontend build exists
if not exist "%~dp0frontend\build\index.html" (
    echo [تنبيه] لم يتم العثور على واجهة المستخدم
    echo يرجى نسخ مجلد frontend/build إلى نفس مسار البرنامج
    echo.
)

:: Start the server
echo [✓] جاري تشغيل الخادم...
start "" "%~dp0AzizAcademyServer.exe"

:: Wait and open browser
timeout /t 4 /nobreak >nul
echo [✓] جاري فتح المتصفح...
start http://localhost:5000

echo.
echo ============================================
echo   تم تشغيل الخادم بنجاح!
echo   http://localhost:5000
echo.
echo   لإيقاف الخادم:
echo   - اغلق هذه النافذة
echo   - أو استخدم مدير المهام
echo ============================================
echo.
pause
