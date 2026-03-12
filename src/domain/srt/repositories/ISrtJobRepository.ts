import type { SrtJob } from '../entities/SrtJob'
import type { SrtStatus } from '../value-objects/SrtStatus'

export interface ISrtJobRepository {
  init(): void
  save(job: SrtJob): void
  findById(id: string): SrtJob | null
  findAll(): SrtJob[]
  findPending(): SrtJob[]
  updateStatus(id: string, status: SrtStatus, srtPath?: string | null, errorMessage?: string | null): void
  delete(id: string): void
}
