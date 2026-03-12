/** Opções para conversão com progresso e cancelamento */
export interface ConvertToMp3Options {
  /** Callback de progresso (0-100) */
  onProgress?: (percent: number) => void
  /** Sinal para cancelar a conversão */
  signal?: AbortSignal
}

/** Interface do conversor de mídia - Camada de Domínio */
export interface IMediaConverter {
  /** Converte arquivo de vídeo/áudio para MP3. Retorna o caminho do MP3 ou lança erro. */
  convertToMp3(
    sourcePath: string,
    outputPath: string,
    options?: ConvertToMp3Options
  ): Promise<string>
}
