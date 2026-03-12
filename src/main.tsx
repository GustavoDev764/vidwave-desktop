import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { ToastContainer } from 'react-toastify'
import App from './App.tsx'
import './index.css'
import 'react-toastify/dist/ReactToastify.css'

// Captura erros e avisos do renderer para a aba Console (funciona após o build)
if (typeof window !== 'undefined' && window.consoleApi) {
  const orig = { error: console.error, warn: console.warn }
  console.error = (...args: unknown[]) => {
    orig.error.apply(console, args)
    window.consoleApi?.sendLog('error', ...args)
  }
  console.warn = (...args: unknown[]) => {
    orig.warn.apply(console, args)
    window.consoleApi?.sendLog('warn', ...args)
  }
  window.addEventListener('error', (e) => {
    window.consoleApi?.sendLog('error', e.message, e.filename, e.lineno, e.colno, e.error)
  })
  window.addEventListener('unhandledrejection', (e) => {
    window.consoleApi?.sendLog('error', 'Unhandled promise rejection:', e.reason)
  })
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <App />
      <ToastContainer
        position="bottom-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="dark"
      />
    </HashRouter>
  </React.StrictMode>,
)

// Use contextBridge
window.ipcRenderer.on('main-process-message', (_event, message) => {
  console.log(message)
})
