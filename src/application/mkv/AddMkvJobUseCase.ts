import path from 'node:path'
import fs from 'node:fs'
import { MkvJob } from '@app/domain/mkv'
import type { IMkvJobRepository } from '@app/domain/mkv'

export interface AddMkvJobInput {
  videoPath: string
  srtPath: string
  language: string
  outputDir: string
}

/** Caso de uso: Adicionar job de geração MKV à fila */
export class AddMkvJobUseCase {
  constructor(private readonly repository: IMkvJobRepository) {}

  execute(input: AddMkvJobInput): MkvJob {
    if (!fs.existsSync(input.videoPath)) {
      throw new Error('Arquivo de vídeo não encontrado')
    }
    if (!fs.existsSync(input.srtPath)) {
      throw new Error('Arquivo SRT não encontrado')
    }

    const baseName = path.basename(input.videoPath, path.extname(input.videoPath)) || 'video'
    const outputPath = path.join(input.outputDir, `${baseName}.mkv`)
    const id = `mkv-${input.videoPath}-${Date.now()}-${Math.random().toString(36).slice(2)}`

    const job = MkvJob.create({
      id,
      videoPath: input.videoPath,
      srtPath: input.srtPath,
      outputPath,
      name: `${baseName}.mkv`,
      language: input.language.trim() || 'Português',
    })

    this.repository.save(job)
    return job
  }
}
