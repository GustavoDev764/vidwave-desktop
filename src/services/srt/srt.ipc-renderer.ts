import { SRT_CHANNELS } from './channels'
import { SrtStatuses, type SrtStatus } from '@app/domain/srt'

export interface SrtQueueJob {
  id: string
  mp3Path: string
  name: string
  status: SrtStatus
  srtPath: string | null
  errorMessage: string | null
  createdAt: number
  updatedAt: number
}

export { SrtStatuses }

function getIpc() {
  return window.ipcRenderer
}

export interface AddSrtJobsResult {
  jobs: SrtQueueJob[]
  rejectedPaths: string[]
}

export function addSrtJobs(mp3Paths: string[]): Promise<AddSrtJobsResult> {
  return getIpc().invoke(SRT_CHANNELS.ADD_JOBS, mp3Paths) as Promise<AddSrtJobsResult>
}

export function getSrtQueue(): Promise<SrtQueueJob[]> {
  return getIpc().invoke(SRT_CHANNELS.GET_QUEUE) as Promise<SrtQueueJob[]>
}

export function startSrtQueue(): Promise<void> {
  return getIpc().invoke(SRT_CHANNELS.START) as Promise<void>
}

export function deleteSrtJob(jobId: string): Promise<void> {
  return getIpc().invoke(SRT_CHANNELS.DELETE_JOB, jobId) as Promise<void>
}

export function retrySrtJob(jobId: string): Promise<void> {
  return getIpc().invoke(SRT_CHANNELS.RETRY_JOB, jobId) as Promise<void>
}

export function openSrtFolder(): Promise<void> {
  return getIpc().invoke(SRT_CHANNELS.OPEN_FOLDER) as Promise<void>
}

/** Lê o conteúdo do arquivo SRT (busca pelo jobId no main para garantir path correto) */
export function readSrtContent(jobId: string): Promise<string> {
  return getIpc().invoke(SRT_CHANNELS.READ_SRT_CONTENT, jobId) as Promise<string>
}

/** Grava o conteúdo no arquivo SRT, sobrescrevendo (usa jobId para obter path no main) */
export function writeSrtContent(jobId: string, content: string): Promise<void> {
  return getIpc().invoke(SRT_CHANNELS.WRITE_SRT_CONTENT, jobId, content) as Promise<void>
}

export function onSrtStatusUpdate(callback: (job: SrtQueueJob) => void): () => void {
  const handler = (_: unknown, job: SrtQueueJob) => callback(job)
  getIpc().on(SRT_CHANNELS.STATUS_UPDATE, handler)
  return () => getIpc().off(SRT_CHANNELS.STATUS_UPDATE, handler)
}
