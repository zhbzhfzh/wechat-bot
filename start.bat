@echo off
title ????? (RPG+??)
cd /d "E:\codex work\unified-wechat-bot_2026-06-18"
echo ================================
echo   ????? ???...
echo ================================
echo.
set WX_TOKEN=unibot2024
start "UniBot-Server" /min node server.js
timeout /t 3 /nobreak >nul
echo [?] ????? (?? 3002)
echo [?] ?? ngrok ??...
echo.
tools\ngrok.exe http 3002
