import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import { ipcMain, shell } from 'electron'
import type { CompositionRoot } from '@app/composition-root'
import { MKV_CHANNELS } from './channels'

function getMkvOutputDir(): string {
  const docs = path.join(os.homedir(), 'Documents')
  return path.join(docs, 'VidWave', 'mkv')
}

export function registerMkvHandlers(root: CompositionRoot): void {
  ipcMain.handle(
    MKV_CHANNELS.ADD_JOB,
    async (_e, videoPath: string, srtPath: string, language: string) => {
      const outputDir = getMkvOutputDir()
      const job = root.createAddMkvJobUseCase().execute({
        videoPath,
        srtPath,
        language: language || 'Português',
        outputDir,
      })
      return job.toDTO()
    }
  )

  ipcMain.handle(MKV_CHANNELS.GET_QUEUE, async () => {
    const jobs = root.createGetMkvQueueUseCase().execute()
    return jobs.map((j) => j.toDTO())
  })

  ipcMain.handle(MKV_CHANNELS.START, async () => {
    root.getProcessMkvQueueUseCase().execute()
  })

  ipcMain.handle(MKV_CHANNELS.DELETE_JOB, async (_e, jobId: string) => {
    root.mkvRepo.delete(jobId)
  })

  ipcMain.handle(MKV_CHANNELS.OPEN_FOLDER, async (_e, jobId: string) => {
    const job = root.mkvRepo.findById(jobId)
    if (!job?.outputPath) return
    const dir = path.dirname(job.outputPath)
    if (fs.existsSync(dir)) {
      shell.openPath(dir)
    }
  })
}
