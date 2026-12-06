@echo off
chcp 65001 >nul
title USTARA Barbershop - сервер
cd /d "%~dp0server"
echo ============================================
echo   USTARA Barbershop
echo   Устанавливаю зависимости (только в первый раз)...
echo ============================================
call npm install
echo.
echo   Запускаю сервер...
echo   Сайт:    http://localhost:3000
echo   Админка: http://localhost:3000/admin
echo.
call npm start
pause
