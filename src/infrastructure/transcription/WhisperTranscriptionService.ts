import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { runFfmpeg } from '../../../electron/ffmpeg'
import type { ITranscriptionService, TranscriptionSettings, GenerateSubtitleOptions } from '@app/domain/transcription'

/** Implementação do serviço de transcrição usando OpenAI Whisper - Camada de Infraestrutura */
export class WhisperTranscriptionService implements ITranscriptionService {
  async generateSubtitle(
    audioPath: string,
    getSettings: () => TranscriptionSettings,
    options?: GenerateSubtitleOptions
  ): Promise<string> {
    const settings = getSettings()
    const openaiKey = ((settings.openaiApiKey as string) || '').trim()

    if (!openaiKey) {
      throw new Error('Configure a chave da OpenAI em Configurações')
    }

    return this.transcribeWithWhisper(audioPath, openaiKey, options?.outputDir)
  }

  private async transcribeWithWhisper(
    audioPath: string,
    apiKey: string,
    outputDir?: string
  ): Promise<string> {
    const { default: OpenAI } = await import('openai')
    const client = new OpenAI({ apiKey })
    const audioExt = path.extname(audioPath).toLowerCase()
    const isVideo = ['.mp4', '.mkv', '.webm', '.avi', '.mov'].includes(audioExt)
    let filePath = audioPath
    let tempPath: string | null = null

    if (isVideo) {
      tempPath = path.join(os.tmpdir(), `vidwave-${Date.now()}.mp3`)
      await runFfmpeg(['-y', '-i', audioPath, '-vn', '-acodec', 'libmp3lame', '-q:a', '2', tempPath])
      filePath = tempPath
    }

    try {
      const transcription = await client.audio.transcriptions.create({
        file: fs.createReadStream(filePath),
        model: 'whisper-1',
        response_format: 'srt',
      })
      const srtContent =
        typeof transcription === 'string'
          ? transcription
          : (transcription as { text?: string }).text || ''

      const baseName = path.basename(audioPath, path.extname(audioPath))
      let outPath: string

      if (outputDir) {
        if (!fs.existsSync(outputDir)) {
          fs.mkdirSync(outputDir, { recursive: true })
        }
        outPath = path.join(outputDir, `${baseName}.srt`)
      } else {
        outPath = audioPath.replace(/\.[^.]+$/, '.srt')
      }

      fs.writeFileSync(outPath, srtContent, 'utf-8')
      return outPath
    } finally {
      if (tempPath && fs.existsSync(tempPath)) fs.unlinkSync(tempPath)
    }
  }
}
