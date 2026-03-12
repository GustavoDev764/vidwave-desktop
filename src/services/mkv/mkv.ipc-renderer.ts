import { MKV_CHANNELS } from './channels'
import type { MkvStatus } from '@app/domain/mkv'

export interface MkvQueueJob {
  id: string
  videoPath: string
  srtPath: string
  outputPath: string
  name: string
  language: string
  status: MkvStatus
  errorMessage: string | null
  createdAt: number
  updatedAt: number
}

function getIpc() {
  return window.ipcRenderer
}

export function addMkvJob(
  videoPath: string,
  srtPath: string,
  language: string
): Promise<MkvQueueJob> {
  return getIpc().invoke(MKV_CHANNELS.ADD_JOB, videoPath, srtPath, language) as Promise<MkvQueueJob>
}

export function getMkvQueue(): Promise<MkvQueueJob[]> {
  return getIpc().invoke(MKV_CHANNELS.GET_QUEUE) as Promise<MkvQueueJob[]>
}

export function startMkvQueue(): Promise<void> {
  return getIpc().invoke(MKV_CHANNELS.START) as Promise<void>
}

export function deleteMkvJob(jobId: string): Promise<void> {
  return getIpc().invoke(MKV_CHANNELS.DELETE_JOB, jobId) as Promise<void>
}

export function openMkvJobFolder(jobId: string): Promise<void> {
  return getIpc().invoke(MKV_CHANNELS.OPEN_FOLDER, jobId) as Promise<void>
}

export function onMkvStatusUpdate(callback: (job: MkvQueueJob) => void): () => void {
  const handler = (_: unknown, job: MkvQueueJob) => callback(job)
  getIpc().on(MKV_CHANNELS.STATUS_UPDATE, handler)
  return () => getIpc().off(MKV_CHANNELS.STATUS_UPDATE, handler)
}
