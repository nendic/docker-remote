import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/error-boundary'
import { PreferencesProvider } from './preferences-context'
import { applyPreferences, loadPreferences } from './preferences'
import './styles.css'

applyPreferences(loadPreferences())

if ('__TAURI_INTERNALS__' in window) {
  document.documentElement.classList.add('tauri-shell')
  if (navigator.userAgent.includes('Linux')) document.documentElement.classList.add('linux-csd')
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <PreferencesProvider>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </PreferencesProvider>
  </React.StrictMode>,
)
