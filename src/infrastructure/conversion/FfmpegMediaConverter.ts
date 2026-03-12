import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import type { IMediaConverter, ConvertToMp3Options } from '@app/domain/conversion'

const require = createRequire(import.meta.url)
const pkgPath = (require('ffmpeg-ffprobe-static') as { ffmpegPath: string | null }).ffmpegPath

/** Obtém o caminho do ffmpeg - prioriza extraResources (produção) e app.asar.unpacked */
function getFfmpegPath(): string | null {
  const binName = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'
  const res = (process as NodeJS.Process & { resourcesPath?: string }).resourcesPath
  // 1. extraFiles coloca em resources/ffmpeg/ (build de produção)
  if (res) {
    const extraPath = path.join(res, 'ffmpeg', binName)
    if (fs.existsSync(extraPath)) return extraPath
  }
  // 2. app.asar.unpacked (quando asarUnpack funciona)
  if (res) {
    const unpackedPath = path.join(res, 'app.asar.unpacked', 'node_modules', 'ffmpeg-ffprobe-static', binName)
    if (fs.existsSync(unpackedPath)) return unpackedPath
  }
  // 3. pkgPath direto (dev) ou substituir app.asar → app.asar.unpacked
  if (pkgPath && fs.existsSync(pkgPath)) return pkgPath
  if (pkgPath?.includes('app.asar') && !pkgPath.includes('app.asar.unpacked')) {
    const unpacked = pkgPath.replace('app.asar', 'app.asar.unpacked')
    if (fs.existsSync(unpacked)) return unpacked
  }
  // 4. fallback pelo execPath
  const exeDir = path.dirname(process.execPath)
  const fallback = path.join(exeDir, 'resources', 'ffmpeg', binName)
  if (fs.existsSync(fallback)) return fallback
  const fallbackUnpacked = path.join(exeDir, 'resources', 'app.asar.unpacked', 'node_modules', 'ffmpeg-ffprobe-static', binName)
  if (fs.existsSync(fallbackUnpacked)) return fallbackUnpacked
  return pkgPath
}

/** Converte string de tempo HH:MM:SS.ms em segundos */
function parseTimeToSeconds(match: RegExpMatchArray): number {
  const h = parseInt(match[1] ?? '0', 10)
  const m = parseInt(match[2] ?? '0', 10)
  const s = parseFloat(match[3] ?? '0')
  return h * 3600 + m * 60 + s
}

/** Implementação do conversor usando FFmpeg - Camada de Infraestrutura */
export class FfmpegMediaConverter implements IMediaConverter {
  async convertToMp3(
    sourcePath: string,
    outputPath: string,
    options?: ConvertToMp3Options
  ): Promise<string> {
    const binPath = getFfmpegPath()
    if (!binPath || !fs.existsSync(binPath)) {
      throw new Error('ffmpeg não encontrado')
    }
    if (!fs.existsSync(sourcePath)) {
      throw new Error('Arquivo não encontrado')
    }

    const { onProgress, signal } = options ?? {}

    return new Promise((resolve, reject) => {
      const args = ['-y', '-i', sourcePath, '-vn', '-acodec', 'libmp3lame', '-q:a', '2', outputPath]
      const proc = spawn(binPath, args, {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      })

      let stderr = ''
      let durationSeconds: number | null = null

      const handleAbort = () => {
        try {
          proc.kill('SIGTERM')
        } catch {
          proc.kill()
        }
        reject(new Error('Cancelado pelo usuário'))
      }

      if (signal) {
        if (signal.aborted) {
          handleAbort()
          return
        }
        signal.addEventListener('abort', handleAbort)
      }

      proc.stderr?.on('data', (chunk: Buffer) => {
        const text = chunk.toString()
        stderr += text

        if (onProgress) {
          const durationMatch = stderr.match(/Duration:\s*(\d{2}):(\d{2}):(\d{2}\.\d+)/)
          if (durationMatch) {
            durationSeconds = parseTimeToSeconds(durationMatch)
          }

          const timeMatches = [...stderr.matchAll(/time=(\d{2}):(\d{2}):(\d{2}\.\d+)/g)]
          const lastTime = timeMatches[timeMatches.length - 1]
          if (lastTime && durationSeconds != null && durationSeconds > 0) {
            const currentSeconds = parseTimeToSeconds(lastTime)
            const percent = Math.min(100, Math.round((currentSeconds / durationSeconds) * 100))
            onProgress(percent)
          }
        }
      })

      proc.on('close', (code, signalExit) => {
        if (signal) {
          signal.removeEventListener('abort', handleAbort)
        }
        if (signalExit === 'SIGTERM' || signalExit === 'SIGKILL') {
          reject(new Error('Cancelado pelo usuário'))
          return
        }
        if (code === 0) {
          resolve(outputPath)
        } else {
          const err = new Error(stderr.slice(-500) || `FFmpeg exit code: ${code}`)
          ;(err as Error & { ffmpegStderr?: string }).ffmpegStderr = stderr
          ;(err as Error & { ffmpegExitCode?: number }).ffmpegExitCode = code ?? undefined
          reject(err)
        }
      })

      proc.on('error', (err) => {
        reject(err)
      })
    })
  }
}
