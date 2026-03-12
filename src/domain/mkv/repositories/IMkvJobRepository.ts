import type { MkvJob } from '../entities/MkvJob'
import type { MkvStatus } from '../value-objects/MkvStatus'

export interface IMkvJobRepository {
  save(job: MkvJob): void
  findById(id: string): MkvJob | null
  findAll(): MkvJob[]
  findPending(): MkvJob[]
  updateStatus(id: string, status: MkvStatus, errorMessage?: string | null): void
  delete(id: string): void
}
