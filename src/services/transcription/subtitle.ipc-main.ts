import { ipcMain } from 'electron'
import type { CompositionRoot } from '@app/composition-root'
import { SUBTITLE_CHANNELS } from './channels'

/** Registra os handlers IPC para transcrição/legendas (chamar no main process) */
export function registerSubtitleHandlers(root: CompositionRoot): void {
  ipcMain.handle(SUBTITLE_CHANNELS.GENERATE, async (_e, audioPath: string) => {
    return root.createGenerateSubtitleUseCase().execute(audioPath)
  })
}
