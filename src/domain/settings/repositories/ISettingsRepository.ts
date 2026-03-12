/** Interface do repositório de configurações - Camada de Domínio */
export interface AppSettings {
  mp3OutputPath?: string
  selectedAIProvider?: string
  openaiApiKey?: string
  googleServiceAccountPath?: string
  /** Quantidade de conversões simultâneas (1-10, padrão 1) */
  concurrentConversions?: number
  [key: string]: unknown
}

export interface ISettingsRepository {
  get(): Promise<AppSettings>
  set(settings: AppSettings): Promise<void>
}
