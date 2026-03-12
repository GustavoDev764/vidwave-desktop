import { CONVERSION_CHANNELS } from './channels'
import {
  ConversionStatuses,
  SubtitleStatuses,
  type ConversionStatus,
  type SubtitleStatus,
} from '@app/domain/conversion'

/** Representa um job na fila de conversão */
export interface QueueJob {
  id: string
  path: string
  name: string
  status: ConversionStatus
  mp3Path?: string | null
  errorMessage?: string | null
  subtitleStatus?: SubtitleStatus
  /** Progresso da conversão 0-100 (apenas quando status é CONVERTING) */
  progress?: number
  /** Timestamp de criação para ordenação */
  createdAt?: number
}

export { ConversionStatuses, SubtitleStatuses }

/** Funções que chamam ipcRenderer para conversão MP3 (usar apenas no Renderer) */
function getIpc() {
  return window.ipcRenderer
}

export function getQueue(): Promise<QueueJob[]> {
  return getIpc().invoke(CONVERSION_CHANNELS.GET_QUEUE) as Promise<QueueJob[]>
}

export interface AddJobsResult {
  jobs: QueueJob[]
  skippedAlreadyConverted: string[]
}

export function addJobs(
  paths: string[],
  outputDir?: string
): Promise<AddJobsResult> {
  return getIpc().invoke(CONVERSION_CHANNELS.ADD_JOBS, paths, outputDir) as Promise<AddJobsResult>
}

export function startConversion(): Promise<void> {
  return getIpc().invoke(CONVERSION_CHANNELS.START) as Promise<void>
}

export function updateSubtitleStatus(
  jobId: string,
  status: SubtitleStatus
): Promise<void> {
  return getIpc().invoke(CONVERSION_CHANNELS.UPDATE_SUBTITLE_STATUS, jobId, status) as Promise<void>
}

export function deleteJob(jobId: string): Promise<void> {
  return getIpc().invoke(CONVERSION_CHANNELS.DELETE_JOB, jobId) as Promise<void>
}

export function cancelConversion(): Promise<void> {
  return getIpc().invoke(CONVERSION_CHANNELS.CANCEL_CONVERSION) as Promise<void>
}

export function cancelJob(jobId: string): Promise<void> {
  return getIpc().invoke(CONVERSION_CHANNELS.CANCEL_JOB, jobId) as Promise<void>
}

export function retryJobs(jobIds: string[]): Promise<void> {
  return getIpc().invoke(CONVERSION_CHANNELS.RETRY_JOBS, jobIds) as Promise<void>
}

/** Inscreve-se em atualizações de status (progresso em tempo real) */
export function onStatusUpdate(callback: (job: QueueJob) => void): () => void {
  const handler = (_: unknown, job: QueueJob) => callback(job)
  getIpc().on(CONVERSION_CHANNELS.STATUS_UPDATE, handler)
  return () => getIpc().off(CONVERSION_CHANNELS.STATUS_UPDATE, handler)
}
