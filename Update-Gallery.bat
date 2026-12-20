@echo off
echo Refreshing Two Souls gallery manifest...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Update-Gallery.ps1"
echo.
pause
