@echo off
rem Starts Loons Santa with Node 24, without changing the machine's global nvm version.
set "PATH=%LOCALAPPDATA%\nvm\v24.15.0;%PATH%"
cd /d "%~dp0"
echo Using Node:
node -v
npm run dev %*
