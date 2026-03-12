import fs from 'node:fs'
import path from 'node:path'
import type { IMkvJobRepository } from '@app/domain/mkv'
import { MkvGeneratorService } from '@app/infrastructure/mkv/MkvGeneratorService'

export type MkvStatusBroadcaster = (job: Record<string, unknown>) => void

/** Caso de uso: Processar fila de geração MKV */
export class ProcessMkvQueueUseCase {
  private processing = false
  private readonly mkvGenerator = new MkvGeneratorService()

  constructor(
    private readonly repo: IMkvJobRepository,
    private readonly broadcastStatus: MkvStatusBroadcaster
  ) {}

  execute(): void {
    if (this.processing) return
    this.processNext()
  }

  private processNext(): void {
    if (this.processing) return
    const pending = this.repo.findPending()
    if (pending.length === 0) return

    const job = pending[0]
    this.processing = true

    const outputDir = path.dirname(job.outputPath)
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true })
    }

    this.repo.updateStatus(job.id, 'processing')
    this.broadcastJob(job.id)

    this.mkvGenerator
      .generate({
        videoPath: job.videoPath,
        srtPath: job.srtPath,
        outputPath: job.outputPath,
        language: job.language,
      })
      .then(() => {
        this.repo.updateStatus(job.id, 'done', null)
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : String(err)
        this.repo.updateStatus(job.id, 'failed', msg.slice(-500))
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
