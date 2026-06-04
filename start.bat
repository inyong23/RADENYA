@echo off
echo ================================
echo   RADENNYA TAICHAN SERVER
echo ================================
echo.
echo Menjalankan Backend...
start cmd /k "npx tsx server.ts"
timeout /t 3 /nobreak > nul
echo Menjalankan Ngrok...
start cmd /k "ngrok http 3000 --domain=creative-rewire-ongoing.ngrok-free.dev"
echo.
echo ================================
echo Server sudah jalan!
echo Backend : http://localhost:3000
echo Public  : https://creative-rewire-ongoing.ngrok-free.dev
echo ================================
pause