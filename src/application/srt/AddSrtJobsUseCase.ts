import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import type { ISrtJobRepository } from '@app/domain/srt'
import { SrtJob, SrtStatuses } from '@app/domain/srt'

const FILE_SIZE_LIMIT_BYTES = 25 * 1024 * 1024 // 25MB

export interface AddSrtJobsResult {
  jobs: SrtJob[]
  rejectedPaths: string[]
}

export class AddSrtJobsUseCase {
  constructor(private readonly repo: ISrtJobRepository) {}

  execute(input: { paths: string[] }): AddSrtJobsResult {
    const jobs: SrtJob[] = []
    const rejectedPaths: string[] = []
    for (const mp3Path of input.paths) {
      const ext = path.extname(mp3Path).toLowerCase()
      if (ext !== '.mp3') continue
      if (!fs.existsSync(mp3Path)) continue
      const stat = fs.statSync(mp3Path)
      if (stat.size > FILE_SIZE_LIMIT_BYTES) {
        rejectedPaths.push(mp3Path)
        continue
      }
      const name = path.basename(mp3Path, '.mp3')
      const id = randomUUID()
      const job = SrtJob.create({
        id,
        mp3Path,
        name,
        status: SrtStatuses.PENDING,
        srtPath: null,
        errorMessage: null,
      })
      this.repo.save(job)
      jobs.push(job)
    }
    return { jobs, rejectedPaths }
  }
}
