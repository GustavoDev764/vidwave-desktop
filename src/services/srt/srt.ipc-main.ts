import fs from 'node:fs'
import { ipcMain, shell } from 'electron'
import type { CompositionRoot } from '@app/composition-root'
import { SRT_CHANNELS } from './channels'

export function registerSrtHandlers(root: CompositionRoot): void {
  ipcMain.handle(SRT_CHANNELS.ADD_JOBS, async (_e, mp3Paths: string[]) => {
    const result = root.createAddSrtJobsUseCase().execute({ paths: mp3Paths })
    return {
      jobs: result.jobs.map((j) => j.toDTO()),
      rejectedPaths: result.rejectedPaths,
    }
  })

  ipcMain.handle(SRT_CHANNELS.GET_QUEUE, async () => {
    const jobs = root.createGetSrtQueueUseCase().execute()
    return jobs.map((j) => j.toDTO())
  })

  ipcMain.handle(SRT_CHANNELS.START, async () => {
    root.getProcessSrtQueueUseCase().execute()
  })

  ipcMain.handle(SRT_CHANNELS.DELETE_JOB, async (_e, jobId: string) => {
    root.srtRepo.delete(jobId)
  })

  ipcMain.handle(SRT_CHANNELS.RETRY_JOB, async (_e, jobId: string) => {
    root.getProcessSrtQueueUseCase().retryJob(jobId)
  })

  ipcMain.handle(SRT_CHANNELS.OPEN_FOLDER, async () => {
    const dir = root.getSrtOutputDir()
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    shell.openPath(dir)
  })

  ipcMain.handle(SRT_CHANNELS.READ_SRT_CONTENT, async (_e, jobId: string) => {
    const job = root.srtRepo.findById(jobId)
    if (!job?.srtPath) return ''
    if (!fs.existsSync(job.srtPath)) return ''
    return fs.readFileSync(job.srtPath, 'utf-8')
  })

  ipcMain.handle(SRT_CHANNELS.WRITE_SRT_CONTENT, async (_e, jobId: string, content: string) => {
    const job = root.srtRepo.findById(jobId)
    if (!job?.srtPath) return
    fs.writeFileSync(job.srtPath, content ?? '', 'utf-8')
  })
}
