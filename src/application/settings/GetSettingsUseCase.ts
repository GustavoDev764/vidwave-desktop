import type { ISettingsRepository } from '@app/domain/settings'

/** Caso de uso: Obter configurações */
export class GetSettingsUseCase {
  constructor(private readonly repository: ISettingsRepository) {}

  async execute() {
    return this.repository.get()
  }
}
