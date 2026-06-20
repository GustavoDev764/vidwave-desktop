/**
 * Funções encapsuladas para o player de mídia via IPC.
 * Usa a API exposta pelo preload (contextBridge).
 */
const SHORTCUT_CHANNEL = 'media-player:shortcut'

export interface EmbeddedSubtitleResult {
  index: number
  language: string
  title: string
  vtt: string
}

function getApi() {
  return window.mediaPlayerApi
}

export function selectVideoFiles(): Promise<string[]> {
  return getApi().selectVideoFiles()
}

export function selectFolder(): Promise<string[]> {
  return getApi().selectFolder()
}

export function selectSubtitleFiles(): Promise<string[]> {
  return getApi().selectSubtitleFiles()
}

export function readFile(filePath: string): Promise<string> {
  return getApi().readFile(filePath)
}

export function writeFile(filePath: string, content: string): Promise<void> {
  return getApi().writeFile(filePath, content)
}

export function extractEmbeddedSubtitles(filePath: string): Promise<EmbeddedSubtitleResult[]> {
  return getApi().extractEmbeddedSubtitles(filePath) as Promise<EmbeddedSubtitleResult[]>
}

export function getFileStats(filePath: string): Promise<{ size: number } | null> {
  return getApi().getFileStats(filePath) as Promise<{ size: number } | null>
}

/** Retorna o codec do vídeo (ex: h264, hevc) para diagnóstico de playback */
export function getVideoCodec(filePath: string): Promise<string | null> {
  return getApi().getVideoCodec(filePath) as Promise<string | null>
}

export function getPlaylist(): Promise<{ name: string; path: string }[]> {
  return getApi().getPlaylist()
}

export function savePlaylist(items: { name: string; path: string }[]): Promise<void> {
  return getApi().savePlaylist(items)
}

/** Inscreve-se em atalhos do menu (Play/Pause, Voltar, etc.) */
export function onShortcut(callback: (action: string) => void): () => void {
  const handler = (_: unknown, action: string) => callback(action)
  window.ipcRenderer.on(SHORTCUT_CHANNEL, handler)
  return () => window.ipcRenderer.off(SHORTCUT_CHANNEL, handler)
}
