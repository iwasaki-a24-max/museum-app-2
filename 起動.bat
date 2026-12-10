@echo off
chcp 65001 > nul
cd /d "%~dp0"
if not exist node_modules (
  echo 初回のみ: 部品をインストールします（数分かかります）
  call npm install
)
set PORT=5173
set FIGMA_DEV_SERVER_HOST=127.0.0.1
start "" http://127.0.0.1:5173
call npx vite
