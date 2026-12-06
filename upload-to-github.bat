@echo off
cd /d "%~dp0"
echo Uploading to GitHub: zaidbek/ustara-barbershop
if not exist ".git" git init
git add .
git commit -m "USTARA Barbershop"
git branch -M main
git remote remove origin 1>/dev/null 2>nul
git remote add origin https://github.com/zaidbek/ustara-barbershop.git
git push -u origin main
echo.
echo DONE. Open https://github.com/zaidbek/ustara-barbershop
pause
