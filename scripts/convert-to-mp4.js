/**
 * Converte vídeos da pasta video/ para MP4 real (com moov no início)
 * e salva na pasta mp4/
 *
 * Execute: node scripts/convert-to-mp4.js
 *
 * Configuração:
 * - CONCURRENT_CONVERSIONS: quantos vídeos converter em paralelo (padrão: 5)
 * - INPUT_DIR: pasta de entrada (padrão: video)
 * - OUTPUT_DIR: pasta de saída (padrão: mp4)
 */

import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')

// ============ CONFIGURAÇÃO ============
const CONCURRENT_CONVERSIONS = 5
const INPUT_DIR = path.join(root, 'video')
const OUTPUT_DIR = path.join(root, 'mp4')
const VIDEO_EXTENSIONS = ['.mp4', '.mkv', '.webm', '.avi', '.mov', '.ts', '.mts']

// ============ FFMPEG ============
function getFfmpegPath() {
  const resourcesPath = process.resourcesPath
  const binName = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'

  if (resourcesPath) {
    const extraPath = path.join(resourcesPath, 'ffmpeg', binName)
    if (fs.existsSync(extraPath)) return extraPath
    const unpackedPath = path.join(
      resourcesPath,
      'app.asar.unpacked',
      'node_modules',
      'ffmpeg-ffprobe-static',
      binName
    )
    if (fs.existsSync(unpackedPath)) return unpackedPath
  }

  const staticPath = path.join(root, 'node_modules', 'ffmpeg-ffprobe-static', binName)
  if (fs.existsSync(staticPath)) return staticPath

  // Fallback: usa ffmpeg do PATH
  return 'ffmpeg'
}

function convertToMp4(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    const ffmpegPath = getFfmpegPath()
    const args = [
      '-i',
      inputPath,
      '-c',
      'copy',
      '-movflags',
      '+faststart',
      '-y',
      outputPath,
    ]

    const proc = spawn(ffmpegPath, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })

    let stderr = ''
    proc.stderr?.on('data', (chunk) => {
      stderr += chunk.toString()
    })

    proc.on('close', (code) => {
      if (code === 0) {
        resolve(outputPath)
      } else {
        reject(new Error(`ffmpeg saiu com código ${code}\n${stderr.slice(-500)}`))
      }
    })

    proc.on('error', reject)
  })
}

async function runWithConcurrency(tasks, maxConcurrent) {
  const results = []
  const executing = new Set()

  for (const [index, task] of tasks.entries()) {
    const promise = Promise.resolve().then(() => task())
    results[index] = promise

    const executingTask = promise.finally(() => {
      executing.delete(executingTask)
    })
    executing.add(executingTask)

    if (executing.size >= maxConcurrent) {
      await Promise.race(executing)
    }
  }

  return Promise.all(results)
}

async function main() {
  if (!fs.existsSync(INPUT_DIR)) {
    console.error(`Pasta de entrada não encontrada: ${INPUT_DIR}`)
    process.exit(1)
  }

  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true })
    console.log(`Pasta criada: ${OUTPUT_DIR}`)
  }

  const files = fs.readdirSync(INPUT_DIR)
  const videoFiles = files.filter((f) => {
    const ext = path.extname(f).toLowerCase()
    return VIDEO_EXTENSIONS.includes(ext) && fs.statSync(path.join(INPUT_DIR, f)).isFile()
  })

  if (videoFiles.length === 0) {
    console.log('Nenhum vídeo encontrado na pasta', INPUT_DIR)
    return
  }

  console.log(`Encontrados ${videoFiles.length} vídeos. Convertendo com ${CONCURRENT_CONVERSIONS} em paralelo...\n`)

  const tasks = videoFiles.map((filename) => {
    const inputPath = path.join(INPUT_DIR, filename)
    const baseName = path.basename(filename, path.extname(filename))
    const outputPath = path.join(OUTPUT_DIR, `${baseName}.mp4`)

    return () => {
      const start = Date.now()
      console.log(`[Iniciando] ${filename}`)
      return convertToMp4(inputPath, outputPath)
        .then(() => {
          const elapsed = ((Date.now() - start) / 1000).toFixed(1)
          console.log(`[OK ${elapsed}s] ${filename} -> ${baseName}.mp4`)
        })
        .catch((err) => {
          console.error(`[ERRO] ${filename}:`, err.message)
          throw err
        })
    }
  })

  try {
    await runWithConcurrency(tasks, CONCURRENT_CONVERSIONS)
    console.log(`\nConcluído! ${videoFiles.length} vídeos convertidos em ${OUTPUT_DIR}`)
  } catch {
    process.exit(1)
  }
}

main()
