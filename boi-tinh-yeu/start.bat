@echo off
rem Bam dup de mo Boi Tinh Yeu: cua so server va cua so game 9:16 cho LIVE Studio/OBS.
cd /d "%~dp0"
set "NODE_DIR=d:\laragon\bin\nodejs\node-v26.3.1-win-x64"
if not exist "%NODE_DIR%\node.exe" (
  echo Khong tim thay Node tai %NODE_DIR%
  pause
  exit /b 1
)
set "PATH=%NODE_DIR%;%PATH%"
if not exist node_modules call npm.cmd install --cache D:\tiktok-cache\npm-cache
start "Boi Tinh Yeu - server" cmd /k node server.js
timeout /t 2 /nobreak >nul
call npm.cmd run window
call npm.cmd run printer-window
