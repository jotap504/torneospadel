@echo off
cd /d "%~dp0"
if not exist node_modules\.bin\vite.cmd call npm ci
if errorlevel 1 goto error
if not exist dist\index.html call npm run build
if errorlevel 1 goto error
start "" "http://127.0.0.1:4180"
call npm start
exit /b
:error
echo No se pudo iniciar el servidor.
pause
