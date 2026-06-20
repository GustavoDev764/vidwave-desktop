import { app, BrowserWindow, dialog, ipcMain, Menu, protocol, nativeImage } from 'electron'
import { createCompositionRoot } from '../src/composition-root'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import Store from 'electron-store'
import { Readable } from 'node:stream'
import { runFfmpeg, runFfprobe } from './ffmpeg'
import { registerConversionMp3Handlers } from '../src/services/conversion/conversion-mp3.ipc-main'
import { registerSubtitleHandlers } from '../src/services/transcription/subtitle.ipc-main'
import { registerSrtHandlers } from '../src/services/srt/srt.ipc-main'
import { registerMkvHandlers } from '../src/services/mkv/mkv.ipc-main'
import {
  getLogs,
  sendLog,
  setupMainConsoleCapture,
  setupMainErrorHandlers,
} from './console-logger'
import { DEV_TOOLS_ENABLED } from '../src/config/dev-tools'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Protocolo customizado para vídeos locais (necessário quando a página carrega de localhost)
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'vidwave',
    privileges: {
      bypassCSP: true,
      stream: true,
      supportFetchAPI: true,
    },
  },
])

// Corrige erro "Acesso negado" / "Unable to create cache" no Windows
if (process.platform === 'win32') {
  const appData = process.env.LOCALAPPDATA || process.env.APPDATA || process.env.USERPROFILE || ''
  if (appData) {
    app.setPath('userData', path.join(appData, 'VidWave'))
  }
  app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')
}

const store = new Store<Record<string, unknown>>()

const VIDEO_EXT = ['.mp4', '.mkv', '.webm', '.avi', '.mov']

const MIME_BY_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.mkv': 'video/x-matroska',
  '.webm': 'video/webm',
  '.avi': 'video/x-msvideo',
  '.mov': 'video/quicktime',
}

function parseRangeHeader(rangeText: string, fileSize: number): [number, number] | null {
  const parts = rangeText.split('=')
  if (parts.length !== 2 || parts[0].trim() !== 'bytes') return null
  const rangePart = parts[1].split('-').map((s) => s.trim())
  if (rangePart.length !== 2) return null
  const [startStr, endStr] = rangePart
  let start: number
  let end: number
  if (startStr === '') {
    if (endStr === '') return null
    start = Math.max(0, fileSize - parseInt(endStr, 10))
    end = fileSize - 1
  } else {
    start = parseInt(startStr, 10)
    end = endStr === '' ? fileSize - 1 : Math.min(parseInt(endStr, 10), fileSize - 1)
  }
  if (isNaN(start) || isNaN(end) || start > end) return null
  return [start, end]
}

function getVideoFilesFromDir(dirPath: string): string[] {
  const files: string[] = []
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true })
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name)
      if (entry.isDirectory()) {
        files.push(...getVideoFilesFromDir(fullPath))
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase()
        if (VIDEO_EXT.includes(ext)) files.push(fullPath)
      }
    }
  } catch {
    // ignore
  }
  return files
}

// The built directory structure
//
// ├─┬─┬ dist
// │ │ └── index.html
// │ │
// │ ├─┬ dist-electron
// │ │ ├── main.js
// │ │ └── preload.mjs
// │
process.env.APP_ROOT = path.join(__dirname, '..')

// Use ['ENV_NAME'] avoid vite:define plugin - Vite@2.x
export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL
  ? path.join(process.env.APP_ROOT, 'public')
  : RENDERER_DIST

let win: BrowserWindow | null

function setupApplicationMenu() {
  const sendShortcut = (action: string) => {
    const w = BrowserWindow.getFocusedWindow()
    w?.webContents.send('media-player:shortcut', action)
  }

  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'Reprodução',
      submenu: [
        { label: 'Play/Pause', accelerator: 'Space', click: () => sendShortcut('playPause') },
        { label: 'Anterior (Q)', accelerator: 'Q', click: () => sendShortcut('prev') },
        { label: 'Próximo (E)', accelerator: 'E', click: () => sendShortcut('next') },
        { label: 'Voltar 5s', accelerator: 'Left', click: () => sendShortcut('skipBack') },
        { label: 'Avançar 15s', accelerator: 'Right', click: () => sendShortcut('skipForward') },
      ],
    },
    {
      label: 'Áudio',
      submenu: [
        { label: 'Volume +', accelerator: 'Up', click: () => sendShortcut('volumeUp') },
        { label: 'Volume -', accelerator: 'Down', click: () => sendShortcut('volumeDown') },
      ],
    },
    {
      label: 'Legendas',
      submenu: [
        { label: 'Ligar/Desligar (K)', accelerator: 'K', click: () => sendShortcut('toggleSubtitles') },
        { label: 'Tamanho -', accelerator: '1', click: () => sendShortcut('fontMinus') },
        { label: 'Tamanho +', accelerator: '2', click: () => sendShortcut('fontPlus') },
      ],
    },
    {
      label: 'Tela',
      submenu: [
        { label: 'Tela cheia (F)', accelerator: 'F', click: () => sendShortcut('fullscreen') },
      ],
    },
    ...(DEV_TOOLS_ENABLED
      ? [
          {
            label: 'Ferramentas',
            submenu: [
              {
                label: 'Console',
                click: () => {
                  const w = BrowserWindow.getFocusedWindow() ?? win
                  w?.webContents?.send('console:open-page')
                },
              },
              {
                label: 'Abrir DevTools (F12)',
                accelerator: 'F12',
                click: () => {
                  const w = BrowserWindow.getFocusedWindow() ?? win
                  w?.webContents?.openDevTools()
                },
              },
            ],
          } as Electron.MenuItemConstructorOptions,
        ]
      : []),
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function getAppIcon() {
  const roots = [
    process.env.APP_ROOT,
    path.join(__dirname, '..'),
    process.cwd(),
  ].filter(Boolean)
  const iconName = process.platform === 'win32' ? 'icon.ico' : 'icon.png'
  const paths: string[] = []
  for (const root of roots) {
    paths.push(
      path.join(root, 'public', 'assets', iconName),
      path.join(root, 'public', 'assets', 'icon.png'),
      path.join(root, 'public', 'assets', 'icon.ico'),
      path.join(root, 'public', iconName),
      path.join(root, 'public', 'icon.png'),
      path.join(root, 'public', 'icon.ico'),
      path.join(root, 'assets', iconName),
      path.join(root, 'assets', 'icon.png'),
      path.join(root, 'assets', 'icon.ico'),
    )
  }
  for (const p of paths) {
    if (p && fs.existsSync(p)) {
      const img = nativeImage.createFromPath(p)
      if (img && !img.isEmpty()) return img
    }
  }
  return null
}

function createWindow() {
  const icon = getAppIcon()
  win = new BrowserWindow({
    title: 'VidWave',
    ...(icon && !icon.isEmpty() ? { icon } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
    },
  })
  win.maximize()

  // Test active push message to Renderer-process.
  win.webContents.on('did-finish-load', () => {
    win?.webContents.send('main-process-message', new Date().toLocaleString())
  })

  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL)
  } else {
    // win.loadFile('dist/index.html')
    win.loadFile(path.join(RENDERER_DIST, 'index.html'))
  }

  //win.webContents.openDevTools()
}

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
    win = null
  }
})

app.on('activate', () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

function setupIpcHandlers(root: ReturnType<typeof createCompositionRoot>) {
  ipcMain.handle('media-player:select-videos', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Vídeos', extensions: ['mp4', 'mkv', 'webm', 'avi', 'mov'] }],
    })
    return result.canceled ? [] : result.filePaths
  })

  ipcMain.handle('media-player:select-folder', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory'],
    })
    if (result.canceled || result.filePaths.length === 0) return []
    return getVideoFilesFromDir(result.filePaths[0])
  })

  ipcMain.handle('media-player:select-subtitles', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Legendas', extensions: ['srt', 'vtt'] }],
    })
    return result.canceled ? [] : result.filePaths
  })

  ipcMain.handle('media-player:read-file', async (_e, filePath: string) => {
    return fs.readFileSync(filePath, 'utf-8')
  })

  ipcMain.handle('media-player:write-file', async (_e, filePath: string, content: string) => {
    fs.writeFileSync(filePath, content, 'utf-8')
  })

  ipcMain.handle('media-player:get-file-stats', async (_e, filePath: string) => {
    if (!filePath || !fs.existsSync(filePath)) return null
    const stat = fs.statSync(filePath)
    return { size: stat.size }
  })

  /** Retorna o codec do stream de vídeo (ex: h264, hevc) para diagnóstico de playback */
  ipcMain.handle('media-player:get-video-codec', async (_e, filePath: string) => {
    if (!filePath || !fs.existsSync(filePath)) return null
    try {
      const stdout = await runFfprobe([
        '-v',
        'quiet',
        '-print_format',
        'json',
        '-show_streams',
        '-select_streams',
        'v:0',
        filePath,
      ])
      const data = JSON.parse(stdout) as {
        streams?: Array<{ codec_name?: string; codec_long_name?: string }>
      }
      const stream = data.streams?.[0]
      return stream?.codec_name ?? null
    } catch {
      return null
    }
  })

  // Settings
  ipcMain.handle('settings:get', async () => {
    return root.createGetSettingsUseCase().execute()
  })

  ipcMain.handle('settings:set', async (_e, settings: Record<string, unknown>) => {
    await root.createSetSettingsUseCase().execute(settings)
  })

  // Dialogs
  ipcMain.handle('dialog:select-folder', async () => {
    const result = await dialog.showOpenDialog({ properties: ['openDirectory'] })
    if (result.canceled || !result.filePaths.length) return null
    return result.filePaths[0]
  })

  ipcMain.handle(
    'dialog:select-file',
    async (
      _e,
      opts?: {
        filters?: { name: string; extensions: string[] }[]
        multiSelect?: boolean
      }
    ) => {
      const props: ('openFile' | 'multiSelections')[] = opts?.multiSelect
        ? ['openFile', 'multiSelections']
        : ['openFile']
      const result = await dialog.showOpenDialog({
        properties: props,
        filters: opts?.filters ?? [{ name: 'Arquivos', extensions: ['*'] }],
      })
      if (result.canceled) return []
      return result.filePaths
    }
  )

  // Console (erros e logs)
  ipcMain.handle('console:get-logs', () => getLogs())
  ipcMain.on('console:log', (_e, level: 'log' | 'info' | 'warn' | 'error', ...args: unknown[]) => {
    sendLog(level, 'renderer', args)
  })
  ipcMain.on('console:open-devtools', () => {
    const w = BrowserWindow.getFocusedWindow() ?? win
    w?.webContents?.openDevTools()
  })

  // Handlers modulares (conversão MP3, transcrição, MP3→SRT)
  registerConversionMp3Handlers(root)
  registerSubtitleHandlers(root)
  registerSrtHandlers(root)
  registerMkvHandlers(root)

  ipcMain.handle('media-player:get-playlist', async () => {
    const raw = store.get('playlist') as { name: string; path: string }[] | undefined
    return Array.isArray(raw) ? raw : []
  })

  ipcMain.handle('media-player:save-playlist', async (_e, items: { name: string; path: string }[]) => {
    store.set('playlist', Array.isArray(items) ? items : [])
  })

  ipcMain.handle('media-player:extract-embedded-subtitles', async (_e, filePath: string) => {
    const ext = path.extname(filePath).toLowerCase()
    const supported = ['.mkv', '.mp4', '.webm', '.m4v']
    if (!supported.includes(ext) || !fs.existsSync(filePath)) return []
    try {
      const stdout = await runFfprobe([
        '-v',
        'quiet',
        '-print_format',
        'json',
        '-show_streams',
        '-select_streams',
        's',
        filePath,
      ])
      const data = JSON.parse(stdout) as {
        streams?: Array<{ index: number; tags?: { language?: string; title?: string } }>
      }
      const streams = data.streams ?? []
      if (streams.length === 0) return []
      const results: Array<{ index: number; language: string; title: string; vtt: string }> = []
      for (let i = 0; i < streams.length; i++) {
        try {
          const s = streams[i]
          const lang = (s.tags?.language ?? '').trim()
          const title = (s.tags?.title ?? '').trim()
          const label = [title, lang].filter(Boolean).join(' - ') || `Legenda ${i + 1}`
          const vttOut = await runFfmpeg([
            '-loglevel',
            'error',
            '-i',
            filePath,
            '-map',
            `0:${s.index}`,
            '-c:s',
            'webvtt',
            '-f',
            'webvtt',
            '-',
          ])
          results.push({ index: s.index, language: lang, title: label, vtt: vttOut })
        } catch {
          // ignora streams que falharem
        }
      }
      return results
    } catch (errors) {
      return []
    }
  })
}

function setupVideoProtocol() {
  protocol.handle('vidwave', (request) => {
    try {
      const url = new URL(request.url)
      const p = url.searchParams.get('p')
      if (!p) return new Response('Bad request', { status: 400 })
      const filePath = decodeURIComponent(p)
      if (!filePath || !fs.existsSync(filePath)) return new Response('Not found', { status: 404 })

      const ext = path.extname(filePath).toLowerCase()
      const contentType = MIME_BY_EXT[ext] ?? 'application/octet-stream'
      const stats = fs.statSync(filePath)
      const fileSize = stats.size

      const headers = new Headers()
      headers.set('Accept-Ranges', 'bytes')
      headers.set('Content-Type', contentType)

      const rangeText = request.headers.get('range')
      if (rangeText) {
        const range = parseRangeHeader(rangeText, fileSize)
        if (range) {
          const [start, end] = range
          const contentLength = end - start + 1
          headers.set('Content-Length', String(contentLength))
          headers.set('Content-Range', `bytes ${start}-${end}/${fileSize}`)
          const stream = fs.createReadStream(filePath, { start, end })
          return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, {
            status: 206,
            headers,
          })
        }
      }

      headers.set('Content-Length', String(fileSize))
      const stream = fs.createReadStream(filePath)
      return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, {
        status: 200,
        headers,
      })
    } catch {
      return new Response('Error', { status: 500 })
    }
  })
}

app.whenReady().then(() => {
  setupMainConsoleCapture()
  setupMainErrorHandlers()

  const root = createCompositionRoot(store, () => win ?? null)
  root.initConversionRepository()
  root.initSrtRepository()
  root.initMkvRepository()

  setupApplicationMenu()
  setupVideoProtocol()
  createWindow()
  setupIpcHandlers(root)

  // Retoma conversões e transcrições pendentes de sessões anteriores
  root.getProcessConversionQueueUseCase().execute()
  root.getProcessSrtQueueUseCase().execute()
  root.getProcessMkvQueueUseCase().execute()
})
