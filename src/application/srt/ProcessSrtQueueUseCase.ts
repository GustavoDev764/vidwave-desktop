import fs from 'node:fs'
import type { ISrtJobRepository } from '@app/domain/srt'
import { SrtStatuses } from '@app/domain/srt'
import type { ITranscriptionService } from '@app/domain/transcription'
import type { TranscriptionSettings } from '@app/domain/transcription'

export type SrtStatusBroadcaster = (job: Record<string, unknown>) => void

const FILE_SIZE_LIMIT_BYTES = 25 * 1024 * 1024 // 25MB
const SIZE_LIMIT_ERROR_MSG =
  'Não é possível gerar arquivo SRT porque o limite de tamanho do arquivo é 25MB'

/** Caso de uso: Processar fila MP3 → SRT */
export class ProcessSrtQueueUseCase {
  private processing = false

  constructor(
    private readonly repo: ISrtJobRepository,
    private readonly transcriptionService: ITranscriptionService,
    private readonly getSettings: () => TranscriptionSettings,
    private readonly broadcastStatus: SrtStatusBroadcaster,
    private readonly getOutputDir: () => string
  ) {}

  execute(): void {
    if (this.processing) return
    this.processNext()
  }

  retryJob(jobId: string): void {
    const job = this.repo.findById(jobId)
    if (job && job.status === SrtStatuses.FAILED) {
      this.repo.updateStatus(jobId, SrtStatuses.PENDING, null, null)
      this.broadcastJob(jobId)
      process.nextTick(() => this.processNext())
    }
  }

  private processNext(): void {
    if (this.processing) return
    const pending = this.repo.findPending()
    if (pending.length === 0) return

    const job = pending[0]
    this.processing = true

    const outputDir = this.getOutputDir()
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true })
    }

    if (!fs.existsSync(job.mp3Path)) {
      this.repo.updateStatus(job.id, SrtStatuses.FAILED, null, 'Arquivo não encontrado')
      this.broadcastJob(job.id)
      this.processing = false
      process.nextTick(() => this.processNext())
      return
    }

    const stat = fs.statSync(job.mp3Path)
    if (stat.size > FILE_SIZE_LIMIT_BYTES) {
      this.repo.updateStatus(job.id, SrtStatuses.FAILED, null, SIZE_LIMIT_ERROR_MSG)
      this.broadcastJob(job.id)
      this.processing = false
      process.nextTick(() => this.processNext())
      return
    }

    this.repo.updateStatus(job.id, SrtStatuses.PROCESSING)
    this.broadcastJob(job.id)

    this.transcriptionService
      .generateSubtitle(job.mp3Path, this.getSettings, { outputDir })
      .then((srtPath) => {
        this.repo.updateStatus(job.id, SrtStatuses.DONE, srtPath, null)
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : String(err)
        this.repo.updateStatus(job.id, SrtStatuses.FAILED, null, msg.slice(-500))
      })
      .finally(() => {
        this.processing = false
        this.broadcastJob(job.id)
        process.nextTick(() => this.processNext())
      })
  }

  private broadcastJob(id: string): void {
    const job = this.repo.findById(id)
    if (job) {
      this.broadcastStatus(job.toDTO() as unknown as Record<string, unknown>)
    }
  }
}
