import type { ISettingsRepository, AppSettings } from '@app/domain/settings'

/** Caso de uso: Salvar configurações */
export class SetSettingsUseCase {
  constructor(private readonly repository: ISettingsRepository) {}

  async execute(settings: AppSettings): Promise<void> {
    await this.repository.set(settings)
  }
}
