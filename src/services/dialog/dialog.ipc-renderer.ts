/** Funções encapsuladas para diálogos nativos via IPC */
function getIpc() {
  return window.ipcRenderer
}

const CHANNELS = {
  SELECT_FOLDER: 'dialog:select-folder',
  SELECT_FILE: 'dialog:select-file',
} as const

export function selectFolder(): Promise<string | null> {
  return getIpc().invoke(CHANNELS.SELECT_FOLDER) as Promise<string | null>
}

export interface SelectFileOptions {
  filters?: { name: string; extensions: string[] }[]
  multiSelect?: boolean
}

export function selectFile(opts?: SelectFileOptions): Promise<string[]> {
  return getIpc().invoke(CHANNELS.SELECT_FILE, opts) as Promise<string[]>
}

export function selectMp3Files(): Promise<string[]> {
  return selectFile({
    filters: [{ name: 'MP3', extensions: ['mp3'] }],
    multiSelect: true,
  })
}

export function selectVideoFile(): Promise<string | null> {
  return selectFile({
    filters: [{ name: 'Vídeos', extensions: ['mp4', 'mkv', 'webm', 'avi', 'mov'] }],
    multiSelect: false,
  }).then((paths) => (paths.length > 0 ? paths[0] : null))
}

export function selectSrtFile(): Promise<string | null> {
  return selectFile({
    filters: [{ name: 'Legendas SRT', extensions: ['srt'] }],
    multiSelect: false,
  }).then((paths) => (paths.length > 0 ? paths[0] : null))
}
