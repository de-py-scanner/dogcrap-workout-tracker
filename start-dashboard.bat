@echo off
title DogCrap Tracker
cd /d "%~dp0"
start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" "http://localhost:5173"
npm run dev
