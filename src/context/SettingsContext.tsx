import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { getSettings, saveSettings as saveSettingsIpc } from '@app/services/settings/settings.ipc-renderer'

export interface Settings {
  openaiApiKey: string
  mp3OutputPath: string
  /** Quantidade de conversões simultâneas (1-10) */
  concurrentConversions: number
}

const defaultSettings: Settings = {
  openaiApiKey: '',
  mp3OutputPath: '',
  concurrentConversions: 1,
}

interface SettingsContextValue extends Settings {
  hasAIConfigured: boolean
  setOpenaiApiKey: (v: string) => void
  setMp3OutputPath: (v: string) => void
  setConcurrentConversions: (v: number) => void
  loadSettings: () => Promise<void>
  saveSettings: () => Promise<void>
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(defaultSettings)

  const loadSettings = useCallback(async () => {
    try {
      const s = await getSettings()
      if (s) {
        const raw = s.concurrentConversions
        const concurrentConversions = typeof raw === 'number' && raw >= 1 && raw <= 10
          ? Math.floor(raw)
          : 1
        setSettings({ ...defaultSettings, ...s, concurrentConversions })
      }
    } catch {
      // usar defaults
    }
  }, [])

  const saveSettings = useCallback(async () => {
    await saveSettingsIpc(settings as unknown as Record<string, unknown>)
  }, [settings])

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  const hasAIConfigured = settings.openaiApiKey.trim().length > 0

  const update = (partial: Partial<Settings>) => setSettings((prev) => ({ ...prev, ...partial }))

  const value: SettingsContextValue = {
    ...settings,
    hasAIConfigured,
    setOpenaiApiKey: (v) => update({ openaiApiKey: v }),
    setMp3OutputPath: (v) => update({ mp3OutputPath: v }),
    setConcurrentConversions: (v) =>
      update({ concurrentConversions: Math.max(1, Math.min(10, Math.floor(v))) }),
    loadSettings,
    saveSettings,
  }

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings() {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider')
  return ctx
}
