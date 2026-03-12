import { SUBTITLE_CHANNELS } from './channels'

/** Funções que chamam ipcRenderer para geração de legendas com IA */
function getIpc() {
  return window.ipcRenderer
}

/**
 * Gera legenda (SRT) a partir de áudio/vídeo usando Whisper ou Google Speech-to-Text.
 * @param audioPath Caminho do arquivo de áudio ou vídeo
 * @returns Caminho do arquivo .srt gerado
 */
export function generateSubtitle(audioPath: string): Promise<string> {
  return getIpc().invoke(SUBTITLE_CHANNELS.GENERATE, audioPath) as Promise<string>
}
