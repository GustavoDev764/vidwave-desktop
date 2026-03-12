import { Routes, Route, useNavigate, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import { SettingsProvider } from '@app/context/SettingsContext'
import { PlaylistProvider } from '@app/context/PlaylistContext'
import { MainLayout } from '@app/components/MainLayout'
import { HomePage } from '@app/pages/HomePage'
import { SettingsPage } from '@app/pages/SettingsPage'
import { ConversionPage } from '@app/pages/ConversionPage'
import { ConsolePage } from '@app/pages/ConsolePage'
import { DEV_TOOLS_ENABLED } from '@app/config/dev-tools'

function ConsoleNavListener() {
  const navigate = useNavigate()
  useEffect(() => {
    if (!DEV_TOOLS_ENABLED) return
    const unsub = window.consoleApi?.onOpenPage?.(() => navigate('/console'))
    return () => unsub?.()
  }, [navigate])
  return null
}

function App() {
  return (
    <SettingsProvider>
      <PlaylistProvider>
        <MainLayout>
          <ConsoleNavListener />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/configuracao" element={<SettingsPage />} />
            <Route path="/conversao" element={<ConversionPage />} />
            <Route
              path="/console"
              element={DEV_TOOLS_ENABLED ? <ConsolePage /> : <Navigate to="/" replace />}
            />
          </Routes>
        </MainLayout>
      </PlaylistProvider>
    </SettingsProvider>
  )
}

export default App
