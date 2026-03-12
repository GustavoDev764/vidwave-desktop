import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import {
  ConversionStatuses,
  type ConversionJob,
  type IConversionJobRepository,
  type IMediaConverter,
} from '@app/domain/conversion'

export type StatusBroadcaster = (job: Record<string, unknown>) => void

function getDefaultMp3Path(): string {
  const docs = path.join(os.homedir(), 'Documents')
  return path.join(docs, 'VidWave', 'mp3')
}

/** Caso de uso: Processar próximo job da fila de conversão */
export class ProcessConversionQueueUseCase {
  private activeJobs = new Map<string, AbortController>()

  constructor(
    private readonly repository: IConversionJobRepository,
    private readonly mediaConverter: IMediaConverter,
    private readonly broadcastStatus: StatusBroadcaster,
    private readonly getConcurrentLimit: () => number
  ) {}

  execute(): void {
    this.processNext()
  }

  /** Cancela todas as conversões em andamento */
  cancelCurrent(): void {
    for (const ctrl of this.activeJobs.values()) {
      ctrl.abort()
    }
    this.activeJobs.clear()
  }

  /** Cancela apenas o job específico (se estiver convertendo) */
  cancelJob(jobId: string): void {
    const ctrl = this.activeJobs.get(jobId)
    if (ctrl) {
      ctrl.abort()
      // O .catch da promise em startJob tratará o status FAILED e broadcast
    }
  }

  /** Reprocessa jobs com erro (reseta para pending e processa) */
  retryJobs(jobIds: string[]): void {
    for (const id of jobIds) {
      const job = this.repository.findById(id)
      if (job && job.status === ConversionStatuses.FAILED) {
        this.repository.updateStatus(id, ConversionStatuses.PENDING, null, null)
        this.broadcastJob(id)
      }
    }
    process.nextTick(() => this.processNext())
  }

  private processNext(): void {
    const limit = Math.max(1, Math.min(10, Math.floor(this.getConcurrentLimit())))
    const pending = this.repository.findPending()
    const canStart = Math.min(limit - this.activeJobs.size, pending.length)

    for (let i = 0; i < canStart; i++) {
      this.startJob(pending[i])
    }
  }

  private startJob(job: ConversionJob): void {
    if (this.activeJobs.has(job.id)) return

    if (!fs.existsSync(job.path)) {
      this.failJob(job.id, 'Arquivo não encontrado')
      process.nextTick(() => this.processNext())
      return
    }

    const outputDir = job.outputDir || getDefaultMp3Path()
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true })
    }

    const baseName = path.basename(job.path, path.extname(job.path))
    const mp3Path = path.join(outputDir, `${baseName}.mp3`)

    const controller = new AbortController()
    this.activeJobs.set(job.id, controller)

    this.repository.updateStatus(job.id, ConversionStatuses.CONVERTING)
    this.broadcastJob(job.id)

    const broadcastWithProgress = (progress: number) => {
      const jobEntity = this.repository.findById(job.id)
      if (jobEntity) {
        const dto = jobEntity.toDTO() as unknown as Record<string, unknown>
        this.broadcastStatus({ ...dto, progress })
      }
    }

    this.mediaConverter
      .convertToMp3(job.path, mp3Path, {
        onProgress: broadcastWithProgress,
        signal: controller.signal,
      })
      .then(() => {
        this.repository.updateStatus(job.id, ConversionStatuses.DONE, mp3Path)
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : String(err)
        this.repository.updateStatus(job.id, ConversionStatuses.FAILED, null, msg.slice(-500))
        // Detalhes completos apenas no console (para debugging)
        const errWithExtras = err as Error & { ffmpegStderr?: string; ffmpegExitCode?: number }
        console.error('[Conversão MP3] Erro no job:', job.id)
        console.error('  Arquivo:', job.path)
        console.error('  Saída:', mp3Path)
        if (err instanceof Error) {
          console.error('  Mensagem:', err.message)
          if (err.stack) console.error('  Stack:', err.stack)
        }
        if (errWithExtras.ffmpegExitCode != null) {
          console.error('  FFmpeg exit code:', errWithExtras.ffmpegExitCode)
        }
        if (errWithExtras.ffmpegStderr) {
          console.error('  FFmpeg stderr (completo):\n', errWithExtras.ffmpegStderr)
        }
      })
      .finally(() => {
        this.activeJobs.delete(job.id)
        this.broadcastJob(job.id)
        process.nextTick(() => this.processNext())
      })
  }

  private failJob(id: string, errorMessage: string): void {
    this.repository.updateStatus(id, ConversionStatuses.FAILED, null, errorMessage)
    this.broadcastJob(id)
    process.nextTick(() => this.processNext())
  }

  private broadcastJob(id: string): void {
    const job = this.repository.findById(id)
    if (job) {
      this.broadcastStatus(job.toDTO() as unknown as Record<string, unknown>)
    }
  }
}
