@echo off
setlocal
cd /d "%~dp0"
set "NODE=node"
if exist "runtime\node.exe" set "NODE=runtime\node.exe"
echo Shikmona - Living Coast Preview. Leave this window open during your visit.
"%NODE%" "lab\server.mjs" --coast
if errorlevel 1 pause
