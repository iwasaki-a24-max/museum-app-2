#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js が必要です。ブラウザで nodejs.org を開きます。入れたらもう一度このファイルを開いてください。"
  open https://nodejs.org
  read -n 1 -s -r -p "何かキーを押すと閉じます"
  exit 1
fi
if [ ! -d node_modules ]; then
  echo "初回のみ: 部品をインストールします（数分かかります）"
  npm install || { echo "インストールに失敗しました"; read -n 1 -s -r; exit 1; }
fi
export PORT=5173
export FIGMA_DEV_SERVER_HOST=127.0.0.1
(sleep 5; open -a "Google Chrome" "http://127.0.0.1:5173" 2>/dev/null || open "http://127.0.0.1:5173") &
echo "起動中... 終了するときは Control+C"
npx vite
