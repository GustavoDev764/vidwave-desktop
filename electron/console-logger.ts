import { app, BrowserWindow } from 'electron'
import fs from 'node:fs'
import path from 'node:path'

export type LogLevel = 'log' | 'info' | 'warn' | 'error'

export interface LogEntry {
  id: string
  time: string
  level: LogLevel
  source: 'main' | 'renderer'
  message: string
  stack?: string
}

const MAX_LOGS = 500
const logs: LogEntry[] = []
let idCounter = 0

function nextId(): string {
  return `log-${Date.now()}-${++idCounter}`
}

function broadcast(entry: LogEntry) {
  for (const w of BrowserWindow.getAllWindows()) {
    if (w.webContents && !w.webContents.isDestroyed()) {
      w.webContents.send('console:log-entry', entry)
    }
  }
}

function appendErrorToFile(entry: LogEntry) {
  try {
    const logPath = path.join(app.getPath('userData'), 'log.txt')
    const dateTime = new Date(entry.time).toLocaleString('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'medium',
    })
    let line = `[${dateTime}] [${entry.source}] ${entry.message}`
    if (entry.stack) line += `\n${entry.stack}`
    line += '\n---\n'
    fs.appendFileSync(logPath, line)
  } catch (e) {
    process.stderr.write(`Falha ao gravar log.txt: ${e}\n`)
  }
}

function add(level: LogLevel, source: 'main' | 'renderer', message: string, stack?: string) {
  const entry: LogEntry = {
    id: nextId(),
    time: new Date().toISOString(),
    level,
    source,
    message,
    stack,
  }
  logs.push(entry)
  if (logs.length > MAX_LOGS) logs.shift()
  broadcast(entry)
  if (level === 'error') appendErrorToFile(entry)
}

export function getLogs(): LogEntry[] {
  return [...logs]
}

export function sendLog(level: LogLevel, source: 'main' | 'renderer', args: unknown[]) {
  const parts = args.map((a) => {
    if (a instanceof Error) return a.message + (a.stack ? '\n' + a.stack : '')
    if (typeof a === 'object') try { return JSON.stringify(a, null, 0) } catch { return String(a) }
    return String(a)
  })
  add(level, source, parts.join(' '))
}

export function setupMainConsoleCapture() {
  const orig = { warn: console.warn, error: console.error }
  ;(['warn', 'error'] as const).forEach((level) => {
    console[level] = (...args: unknown[]) => {
      orig[level].apply(console, args)
      sendLog(level, 'main', args)
    }
  })
}

export function setupMainErrorHandlers() {
  process.on('uncaughtException', (err) => {
    add('error', 'main', err.message, err.stack)
    console.error('Uncaught exception:', err)
  })
  process.on('unhandledRejection', (reason, _promise) => {
    const msg = reason instanceof Error ? reason.message : String(reason)
    const stack = reason instanceof Error ? reason.stack : undefined
    add('error', 'main', `Unhandled rejection: ${msg}`, stack)
    console.error('Unhandled rejection:', reason)
  })
}
