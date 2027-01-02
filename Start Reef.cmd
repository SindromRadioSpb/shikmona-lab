@echo off
setlocal
cd /d "%~dp0"
set "NODE=node"
if exist "runtime\node.exe" set "NODE=runtime\node.exe"
echo Shikmona - Closer to the shore - 0.14.0. Leave this window open during your visit.
"%NODE%" "lab\server.mjs" --reef
if errorlevel 1 pause
