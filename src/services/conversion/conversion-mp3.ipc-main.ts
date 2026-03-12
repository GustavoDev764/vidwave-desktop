import { ipcMain } from 'electron'
import type { CompositionRoot } from '@app/composition-root'
import type { SubtitleStatus } from '@app/domain/conversion'
import { CONVERSION_CHANNELS } from './channels'

/** Registra os handlers IPC para conversão MP3 (chamar no main process) */
export function registerConversionMp3Handlers(root: CompositionRoot): void {
  ipcMain.handle(CONVERSION_CHANNELS.ADD_JOBS, async (_e, paths: string[], outputDir?: string) => {
    const result = await root.createAddJobsUseCase().execute({ paths, outputDir })
    return {
      jobs: result.jobs.map((j) => j.toDTO()),
      skippedAlreadyConverted: result.skippedAlreadyConverted,
    }
  })

  ipcMain.handle(CONVERSION_CHANNELS.GET_QUEUE, async () => {
    const jobs = root.createGetQueueUseCase().execute()
    return jobs.map((j) => j.toDTO())
  })

  ipcMain.handle(CONVERSION_CHANNELS.START, async () => {
    root.getProcessConversionQueueUseCase().execute()
  })

  ipcMain.handle(
    CONVERSION_CHANNELS.UPDATE_SUBTITLE_STATUS,
    async (_e, jobId: string, status: SubtitleStatus) => {
      root.createUpdateSubtitleStatusUseCase().execute(jobId, status)
    }
  )

  ipcMain.handle(CONVERSION_CHANNELS.DELETE_JOB, async (_e, jobId: string) => {
    root.conversionRepo.delete(jobId)
  })

  ipcMain.handle(CONVERSION_CHANNELS.CANCEL_CONVERSION, async () => {
    root.getProcessConversionQueueUseCase().cancelCurrent()
  })

  ipcMain.handle(CONVERSION_CHANNELS.CANCEL_JOB, async (_e, jobId: string) => {
    root.getProcessConversionQueueUseCase().cancelJob(jobId)
  })

  ipcMain.handle(CONVERSION_CHANNELS.RETRY_JOBS, async (_e, jobIds: string[]) => {
    root.getProcessConversionQueueUseCase().retryJobs(jobIds)
  })
}
