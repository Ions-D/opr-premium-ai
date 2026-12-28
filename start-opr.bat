@echo off
title OPR PREMIUM AI — Pelayan Web Tempatan
cd /d "%~dp0"
start "" "http://127.0.0.1:8790/"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-server.ps1" -Port 8790
pause
