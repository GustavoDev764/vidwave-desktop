import type {
  ITranscriptionService,
  TranscriptionSettings,
  GenerateSubtitleOptions,
} from '@app/domain/transcription'

/** Caso de uso: Gerar legenda SRT via IA */
export class GenerateSubtitleUseCase {
  constructor(
    private readonly transcriptionService: ITranscriptionService,
    private readonly getSettings: () => TranscriptionSettings
  ) {}

  async execute(audioPath: string, options?: GenerateSubtitleOptions): Promise<string> {
    return this.transcriptionService.generateSubtitle(audioPath, this.getSettings, options)
  }
}
