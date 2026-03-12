import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { ConversionJob, ConversionStatuses, SubtitleStatuses } from '@app/domain/conversion'
import type { IConversionJobRepository } from '@app/domain/conversion'

function getDefaultMp3Path(): string {
  const docs = path.join(os.homedir(), 'Documents')
  return path.join(docs, 'VidWave', 'mp3')
}

export interface AddJobsInput {
  paths: string[]
  outputDir?: string
}

export interface AddJobsResult {
  jobs: ReturnType<IConversionJobRepository['findAll']>
  skippedAlreadyConverted: string[]
}

/** Caso de uso: Adicionar jobs de conversão à fila */
export class AddJobsUseCase {
  constructor(private readonly repository: IConversionJobRepository) {}

  async execute(input: AddJobsInput): Promise<AddJobsResult> {
    if (!input.paths?.length) return { jobs: [], skippedAlreadyConverted: [] }

    const outputDir = input.outputDir || getDefaultMp3Path()
    const allJobs = this.repository.findAll()
    const existingPaths = new Set(allJobs.map((job) => path.resolve(job.path)))
    const existingNames = new Set(
      allJobs
        .map((job) => job.name.trim().toLowerCase())
        .filter((name) => name.length > 0)
    )
    const convertedNames = new Set(
      allJobs
        .filter((job) => job.status === ConversionStatuses.DONE && job.mp3Path)
        .map((job) => job.name.trim().toLowerCase())
        .filter((name) => name.length > 0)
    )
    const skippedAlreadyConverted: string[] = []

    for (const videoPath of input.paths) {
      if (!fs.existsSync(videoPath)) continue
      const normalizedPath = path.resolve(videoPath)
      if (existingPaths.has(normalizedPath)) continue
      const name = path.basename(videoPath, path.extname(videoPath)) || 'vídeo'
      const normalizedName = name.trim().toLowerCase()
      if (normalizedName.length === 0) continue
      if (convertedNames.has(normalizedName)) {
        skippedAlreadyConverted.push(videoPath)
        continue
      }
      existingPaths.add(normalizedPath)
      if (existingNames.has(normalizedName)) continue
      existingNames.add(normalizedName)

      const id = `${videoPath}-${Date.now()}-${Math.random().toString(36).slice(2)}`
      const job = ConversionJob.create({
        id,
        path: videoPath,
        name,
        status: ConversionStatuses.PENDING,
        mp3Path: null,
        errorMessage: null,
        outputDir,
        subtitleStatus: SubtitleStatuses.IDLE,
      })

      this.repository.save(job)
    }

    return { jobs: this.repository.findAll(), skippedAlreadyConverted }
  }
}
