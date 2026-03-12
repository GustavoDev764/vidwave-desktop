/** Funções encapsuladas para configurações via IPC */
function getIpc() {
  return window.ipcRenderer
}

const CHANNELS = {
  GET: 'settings:get',
  SET: 'settings:set',
} as const

export function getSettings(): Promise<Record<string, unknown>> {
  return getIpc().invoke(CHANNELS.GET) as Promise<Record<string, unknown>>
}

export function saveSettings(settings: Record<string, unknown>): Promise<void> {
  return getIpc().invoke(CHANNELS.SET, settings) as Promise<void>
}
