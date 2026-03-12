import Store from 'electron-store'
import type { ISettingsRepository, AppSettings } from '@app/domain/settings'

/** Implementação do repositório usando electron-store - Camada de Infraestrutura */
export class ElectronStoreSettingsRepository implements ISettingsRepository {
  constructor(
    private readonly store: Store<Record<string, unknown>>,
    private readonly getDefaultMp3Path: () => string
  ) {}

  async get(): Promise<AppSettings> {
    const s = this.store.get('settings') as Record<string, unknown> | undefined
    const mp3Path = (s?.mp3OutputPath as string) || this.getDefaultMp3Path()
    const raw = s?.concurrentConversions
    const concurrentConversions = typeof raw === 'number' && raw >= 1 && raw <= 10
      ? Math.floor(raw)
      : 1
    return { ...s, mp3OutputPath: s?.mp3OutputPath || mp3Path, concurrentConversions } as AppSettings
  }

  async set(settings: AppSettings): Promise<void> {
    this.store.set('settings', settings)
  }
}
