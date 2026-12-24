import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import Setup from './Setup.jsx'

const env = import.meta.env
const REQUIRED = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
  'VITE_GOOGLE_MAPS_API_KEY',
]

function loadMaps() {
  return new Promise((resolve) => {
    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?key=${env.VITE_GOOGLE_MAPS_API_KEY}&libraries=places,geometry`
    script.onload = script.onerror = resolve
    document.head.append(script)
  })
}

const root = createRoot(document.getElementById('root'))
const missing = REQUIRED.filter((name) => !env[name])

if (missing.length > 0) {
  root.render(<Setup missing={missing} />)
} else {
  // Firebase reads its keys on import, so load the app only once they exist.
  const [{ default: App }] = await Promise.all([import('./App.jsx'), loadMaps()])
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
