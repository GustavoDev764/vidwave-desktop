export {}

declare global {
  interface Window {
    ipcRenderer: {
      on: (channel: string, listener: (...args: any[]) => void) => void
      off: (channel: string, listener: (...args: any[]) => void) => void
      send: (channel: string, ...args: any[]) => void
      invoke: (channel: string, ...args: any[]) => Promise<any>
    }

    mediaPlayerApi: {
      selectVideoFiles: () => Promise<string[]>
      selectFolder: () => Promise<string[]>
      selectSubtitleFiles: () => Promise<string[]>
      readFile: (path: string) => Promise<string>
      writeFile: (path: string, content: string) => Promise<void>
      extractEmbeddedSubtitles: (filePath: string) => Promise<unknown[]>
      getFileStats: (filePath: string) => Promise<{ size: number } | null>
      getVideoCodec: (filePath: string) => Promise<string | null>
      getPlaylist: () => Promise<{ name: string; path: string }[]>
      savePlaylist: (items: { name: string; path: string }[]) => Promise<void>
    }

    consoleApi?: {
      getLogs: () => Promise<unknown[]>
      onLog: (cb: (entry: unknown) => void) => () => void
      onOpenPage: (cb: () => void) => () => void
      sendLog: (level: 'log' | 'info' | 'warn' | 'error', ...args: unknown[]) => void
      openDevTools: () => void
    }
  }
}
