import type { ConversionJob } from '../entities/ConversionJob'
import type { ConversionStatus } from '../value-objects/ConversionStatus'
import type { SubtitleStatus } from '../value-objects/SubtitleStatus'

/** Interface do repositório - Camada de Domínio */
export interface IConversionJobRepository {
  save(job: ConversionJob): void
  findById(id: string): ConversionJob | null
  findAll(): ConversionJob[]
  findPending(): ConversionJob[]
  updateStatus(
    id: string,
    status: ConversionStatus,
    mp3Path?: string | null,
    errorMessage?: string | null
  ): void
  updateSubtitleStatus(id: string, subtitleStatus: SubtitleStatus): void
  delete(id: string): void
  clearCompleted(): void
}
