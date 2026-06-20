import { ipcRenderer, contextBridge } from 'electron'

// --------- Expose some API to the Renderer process ---------
contextBridge.exposeInMainWorld('ipcRenderer', {
  on(channel: string, listener: (...args: unknown[]) => void) {
    return ipcRenderer.on(channel, listener as (event: Electron.IpcRendererEvent, ...args: unknown[]) => void)
  },
  off(channel: string, listener: (...args: unknown[]) => void) {
    return ipcRenderer.off(channel, listener as (event: Electron.IpcRendererEvent, ...args: unknown[]) => void)
  },
  send(...args: Parameters<typeof ipcRenderer.send>) {
    const [channel, ...omit] = args
    return ipcRenderer.send(channel, ...omit)
  },
  invoke(...args: Parameters<typeof ipcRenderer.invoke>) {
    const [channel, ...omit] = args
    return ipcRenderer.invoke(channel, ...omit)
  },
})

// --------- Console API (erros e logs) ---------
contextBridge.exposeInMainWorld('consoleApi', {
  getLogs: () => ipcRenderer.invoke('console:get-logs'),
  onLog: (cb: (entry: unknown) => void) => {
    const handler = (_: unknown, entry: unknown) => cb(entry)
    ipcRenderer.on('console:log-entry', handler)
    return () => ipcRenderer.off('console:log-entry', handler)
  },
  onOpenPage: (cb: () => void) => {
    const handler = () => cb()
    ipcRenderer.on('console:open-page', handler)
    return () => ipcRenderer.off('console:open-page', handler)
  },
  sendLog: (level: 'log' | 'info' | 'warn' | 'error', ...args: unknown[]) => {
    ipcRenderer.send('console:log', level, ...args)
  },
  openDevTools: () => ipcRenderer.send('console:open-devtools'),
})

// --------- Media Player API ---------
contextBridge.exposeInMainWorld('mediaPlayerApi', {
  selectVideoFiles: () => ipcRenderer.invoke('media-player:select-videos'),
  selectFolder: () => ipcRenderer.invoke('media-player:select-folder'),
  selectSubtitleFiles: () => ipcRenderer.invoke('media-player:select-subtitles'),
  readFile: (path: string) => ipcRenderer.invoke('media-player:read-file', path),
  writeFile: (path: string, content: string) =>
    ipcRenderer.invoke('media-player:write-file', path, content),
  extractEmbeddedSubtitles: (filePath: string) =>
    ipcRenderer.invoke('media-player:extract-embedded-subtitles', filePath),
  getFileStats: (filePath: string) =>
    ipcRenderer.invoke('media-player:get-file-stats', filePath),
  getVideoCodec: (filePath: string) =>
    ipcRenderer.invoke('media-player:get-video-codec', filePath),
  getPlaylist: () => ipcRenderer.invoke('media-player:get-playlist'),
  savePlaylist: (items: { name: string; path: string }[]) =>
    ipcRenderer.invoke('media-player:save-playlist', items),
})
