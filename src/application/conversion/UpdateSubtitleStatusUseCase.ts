import type { IConversionJobRepository } from '@app/domain/conversion'
import type { SubtitleStatus } from '@app/domain/conversion'

/** Caso de uso: Atualizar status da legenda de um job */
export class UpdateSubtitleStatusUseCase {
  constructor(private readonly repository: IConversionJobRepository) {}

  execute(jobId: string, status: SubtitleStatus): void {
    this.repository.updateSubtitleStatus(jobId, status)
  }
}
