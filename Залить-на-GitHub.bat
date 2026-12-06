@echo off
chcp 65001 >nul
title Залить USTARA Barbershop на GitHub
cd /d "%~dp0"
echo ============================================
echo   Заливаю проект на GitHub
echo   github.com/zaidbek/ustara-barbershop
echo ============================================
if not exist ".git" git init
git add .
git commit -m "USTARA Barbershop"
git branch -M main
git remote remove origin 1>nul 2>nul
git remote add origin https://github.com/zaidbek/ustara-barbershop.git
echo.
echo   Пушу в GitHub. Если откроется окно входа — войди в свой GitHub.
echo.
git push -u origin main
echo.
echo   Готово. Проверь: https://github.com/zaidbek/ustara-barbershop
pause
