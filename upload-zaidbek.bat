@echo off
cd /d "%~dp0"
echo ============================================
echo   Upload to github.com/zaidbek/ustara-barbershop
echo.
echo   A login window may appear. Sign in as: zaidbek
echo   If it asks Username/Password in this window:
echo     Username: zaidbek
echo     Password: paste your token (ghp_...)
echo ============================================
echo.
cmdkey /delete:git:https://github.com 1>/dev/null 2>nul
cmdkey /delete:LegacyGeneric:target=git:https://github.com 1>/dev/null 2>nul
if not exist ".git" git init
git add .
git commit -m "USTARA Barbershop" 1>/dev/null 2>nul
git branch -M main
git remote remove origin 1>/dev/null 2>nul
git remote add origin https://github.com/zaidbek/ustara-barbershop.git
git push -u origin main
echo.
echo DONE. Open https://github.com/zaidbek/ustara-barbershop
pause
