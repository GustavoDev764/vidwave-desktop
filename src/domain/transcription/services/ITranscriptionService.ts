/** Interface do serviço de transcrição - Camada de Domínio */
export interface TranscriptionSettings {
  openaiApiKey?: string
}

export interface GenerateSubtitleOptions {
  /** Pasta de saída para o SRT. Se não informada, salva ao lado do arquivo de áudio. */
  outputDir?: string
}

export interface ITranscriptionService {
  generateSubtitle(
    audioPath: string,
    getSettings: () => TranscriptionSettings,
    options?: GenerateSubtitleOptions
  ): Promise<string>
}
