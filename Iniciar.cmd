@echo off
cd /d "%~dp0"
start "" "http://localhost:3000"
node --env-file-if-exists=.env server.js
pause
