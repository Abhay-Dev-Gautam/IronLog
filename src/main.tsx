import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { ErrorBoundary } from './app/ErrorBoundary'
import { registerServiceWorker } from './app/serviceWorker'
import { startTheme } from './app/theme'
import { connectSessionRepository, connectSettingsRepository } from './data/storage'
import { startRestAlerts } from './services/restAlert'
import { sessionStore } from './services/sessionStore'
import { settingsStore } from './services/settingsStore'
import './styles/tokens.css'
import './styles/global.css'

// iOS Safari only applies :active (press feedback) styles when a touch listener exists.
document.addEventListener('touchstart', () => {}, { passive: true })

// Load saved workouts (including any unfinished one) and settings before the first screen shows.
void sessionStore.init(connectSessionRepository)
void settingsStore.init(connectSettingsRepository)

startTheme()

// Ring and vibrate when a rest ends, on whichever screen is open.
startRestAlerts()

const container = document.getElementById('root')
if (!container) throw new Error('IronLog: #root element is missing from index.html')

// Cache the app shell so it opens without a network connection.
registerServiceWorker()

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
