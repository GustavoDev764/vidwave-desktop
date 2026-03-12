import fs from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
let { ffmpegPath, ffprobePath } = require('ffmpeg-ffprobe-static') as {
  ffmpegPath: string | null
  ffprobePath: string | null
}

function resolveBin(name: string): string | null {
  const binName = process.platform === 'win32' ? `${name}.exe` : name
  const resourcesPath = (process as NodeJS.Process & { resourcesPath?: string }).resourcesPath
  // 1. extraFiles coloca em resources/ffmpeg/ (build de produção)
  if (resourcesPath) {
    const extraPath = path.join(resourcesPath, 'ffmpeg', binName)
    if (fs.existsSync(extraPath)) return extraPath
    const unpackedPath = path.join(resourcesPath, 'app.asar.unpacked', 'node_modules', 'ffmpeg-ffprobe-static', binName)
    if (fs.existsSync(unpackedPath)) return unpackedPath
  }
  const p = name === 'ffmpeg' ? ffmpegPath : ffprobePath
  if (p && fs.existsSync(p)) return p
  if (p?.includes('app.asar') && !p.includes('app.asar.unpacked')) {
    const unpacked = p.replace('app.asar', 'app.asar.unpacked')
    if (fs.existsSync(unpacked)) return unpacked
  }
  return p
}
ffmpegPath = resolveBin('ffmpeg')
ffprobePath = resolveBin('ffprobe')

const execFileAsync = promisify(execFile)

export async function runFfprobe(args: string[]): Promise<string> {
  if (!ffprobePath || !fs.existsSync(ffprobePath)) {
    throw new Error('ffprobe não encontrado. Reinstale as dependências: npm install')
  }
  const { stdout } = await execFileAsync(ffprobePath, args, {
    maxBuffer: 10 * 1024 * 1024,
    windowsHide: true,
  })
  return stdout
}

export async function runFfmpeg(args: string[]): Promise<string> {
  if (!ffmpegPath || !fs.existsSync(ffmpegPath)) {
    throw new Error('ffmpeg não encontrado. Reinstale as dependências: npm install')
  }
  const { stdout } = await execFileAsync(ffmpegPath, args, {
    maxBuffer: 50 * 1024 * 1024,
    windowsHide: true,
  })
  return stdout
}
