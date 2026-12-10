import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

// ?reset=1 はローカル保存・画像・切り抜きを完全に消してから再起動する。
const resetDemoData = async () => {
  document.body.innerHTML = '<main style="min-height:100vh;display:grid;place-items:center;font-family:sans-serif"><p>本番用データをリセットしています…</p></main>'

  localStorage.clear()
  sessionStorage.clear()

  await new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase('museum-images-v1')
    request.onsuccess = () => resolve()
    request.onerror = () => resolve()
    request.onblocked = () => resolve()
  })

  if ('caches' in window) {
    const names = await caches.keys()
    await Promise.all(names.map((name) => caches.delete(name)))
  }

  const url = new URL(location.href)
  url.searchParams.delete('reset')
  location.replace(`${url.pathname}${url.search}${url.hash}`)
}

if (new URLSearchParams(location.search).has('reset')) {
  void resetDemoData()
} else {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
}
