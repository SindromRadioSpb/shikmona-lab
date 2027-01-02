@echo off
setlocal
cd /d "%~dp0"
set "NODE=node"
if exist "runtime\node.exe" set "NODE=runtime\node.exe"
echo Shikmona - Light from photographs - 0.15.0. Leave this window open during your visit.
"%NODE%" "lab\server.mjs" --reef
if errorlevel 1 pause
