@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Запуск Dracula Engine...
if exist "node_modules\.bin\electron.cmd" (
  call "node_modules\.bin\electron.cmd" .
) else if exist "..\VIZUALIZATOR\node_modules\.bin\electron.cmd" (
  call "..\VIZUALIZATOR\node_modules\.bin\electron.cmd" .
) else (
  echo Встановлюю Electron, це один раз...
  call npm install
  call npm start
)
if errorlevel 1 pause
