import fs from 'node:fs'
import { runFfmpeg } from '../../../electron/ffmpeg'

/** Mapeia nomes comuns de idiomas para código ISO 639-2 (3 letras) */
const LANGUAGE_MAP: Record<string, string> = {
  português: 'por',
  portugues: 'por',
  pt: 'por',
  por: 'por',
  inglês: 'eng',
  ingles: 'eng',
  english: 'eng',
  en: 'eng',
  eng: 'eng',
  español: 'spa',
  espanhol: 'spa',
  es: 'spa',
  spa: 'spa',
  francês: 'fra',
  frances: 'fra',
  french: 'fra',
  fr: 'fra',
  fra: 'fra',
  italiano: 'ita',
  italian: 'ita',
  it: 'ita',
  ita: 'ita',
  alemão: 'deu',
  alemao: 'deu',
  german: 'deu',
  de: 'deu',
  deu: 'deu',
}

function toLanguageCode(input: string): string {
  const normalized = input.trim().toLowerCase()
  if (normalized.length === 0) return 'por'
  return LANGUAGE_MAP[normalized] ?? (normalized.length === 3 ? normalized : 'por')
}

export interface GenerateMkvInput {
  videoPath: string
  srtPath: string
  outputPath: string
  language: string
}

/** Serviço que gera arquivos MKV com legenda embutida usando FFmpeg */
export class MkvGeneratorService {
  async generate(input: GenerateMkvInput): Promise<string> {
    if (!fs.existsSync(input.videoPath)) {
      throw new Error('Arquivo de vídeo não encontrado')
    }
    if (!fs.existsSync(input.srtPath)) {
      throw new Error('Arquivo SRT não encontrado')
    }

    const langCode = toLanguageCode(input.language)

    // ffmpeg -y -i video -i sub.srt -map 0 -map 1 -c copy -c:s srt -metadata:s:s:0 language=por output.mkv
    const args = [
      '-y',
      '-i', input.videoPath,
      '-i', input.srtPath,
      '-map', '0',
      '-map', '1',
      '-c', 'copy',
      '-c:s', 'srt',
      '-metadata:s:s:0', `language=${langCode}`,
      '-metadata:s:s:0', `title=${input.language.trim() || langCode}`,
      input.outputPath,
    ]

    await runFfmpeg(args)
    return input.outputPath
  }
}
