@echo off
setlocal
cd /d "%~dp0"
if exist "lab\server.mjs" cd /d "lab"
set "NODE=node"
if exist "..\runtime\node.exe" set "NODE=..\runtime\node.exe"
echo Metrology Lab - keep this window open while studying.
if /i "%~1"=="--verify" (
  "%NODE%" "server.mjs" --verify
  exit /b
)
"%NODE%" "server.mjs"
if errorlevel 1 pause
