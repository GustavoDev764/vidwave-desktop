import { useEffect, useState, useRef } from 'react'
import { Bug, Trash2, ExternalLink, Copy } from 'lucide-react'
import { toast } from 'react-toastify'

interface LogEntry {
  id: string
  time: string
  level: 'log' | 'info' | 'warn' | 'error'
  source: 'main' | 'renderer'
  message: string
  stack?: string
}

const levelColors: Record<LogEntry['level'], string> = {
  log: 'text-[#a1a1aa]',
  info: 'text-blue-400',
  warn: 'text-amber-400',
  error: 'text-red-400',
}

const levelLabels: Record<LogEntry['level'], string> = {
  log: 'log',
  info: 'info',
  warn: 'warn',
  error: 'error',
}

export function ConsolePage() {
  const [logs, setLogs] = useState<LogEntry[]>([])
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const api = window.consoleApi
    if (!api) return

    api.getLogs().then((entries) => setLogs(entries as LogEntry[]))
    const unsub = api.onLog((entry) => {
      setLogs((prev) => [...prev, entry as LogEntry])
    })
    return unsub
  }, [])

  useEffect(() => {
    listRef.current?.scrollTo(0, listRef.current.scrollHeight)
  }, [logs])

  const clearLogs = () => setLogs([])
  const openDevTools = () => window.consoleApi?.openDevTools()

  const copyLogs = async () => {
    if (logs.length === 0) {
      toast.info('Nenhum log para copiar.')
      return
    }
    const text = logs
      .map(
        (e) =>
          `${new Date(e.time).toLocaleString()} [${e.level}] [${e.source}] ${e.message}${e.stack ? `\n${e.stack}` : ''}`
      )
      .join('\n\n')
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Texto copiado!')
    } catch {
      toast.error('Não foi possível copiar.')
    }
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Bug size={22} />
          Console
        </h2>
        <div className="flex gap-2">
          <button
            onClick={copyLogs}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 text-[#a1a1aa] hover:bg-white/10 text-sm font-medium transition-colors"
          >
            <Copy size={16} />
            Copiar
          </button>
          <button
            onClick={openDevTools}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/30 text-sm font-medium transition-colors"
          >
            <ExternalLink size={16} />
            Abrir DevTools (F12)
          </button>
          <button
            onClick={clearLogs}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 text-[#a1a1aa] hover:bg-white/10 text-sm font-medium transition-colors"
          >
            <Trash2 size={16} />
            Limpar
          </button>
        </div>
      </div>

      <p className="text-sm text-[#71717a] mb-4">
        Erros e avisos internos do app. Use o menu Ferramentas → Abrir DevTools (F12) para mais detalhes.
      </p>

      <div
        ref={listRef}
        className="rounded-xl bg-[#0a0a0d] border border-white/10 font-mono text-sm overflow-auto max-h-[calc(100vh-220px)]"
      >
        {logs.length === 0 ? (
          <div className="p-6 text-center text-[#52525b]">
            Nenhum log ainda. Erros e avisos aparecerão aqui automaticamente.
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {logs.map((entry) => (
              <div
                key={entry.id}
                className="px-4 py-2 hover:bg-white/[0.02] break-all"
              >
                <div className="flex items-start gap-2">
                  <span className="text-[#52525b] shrink-0 text-xs">
                    {new Date(entry.time).toLocaleTimeString()}
                  </span>
                  <span
                    className={`shrink-0 font-semibold w-12 ${levelColors[entry.level]}`}
                  >
                    {levelLabels[entry.level]}
                  </span>
                  <span className="text-[#71717a] shrink-0 text-xs">
                    [{entry.source}]
                  </span>
                  <span className="text-[#e4e4e7]">{entry.message}</span>
                </div>
                {entry.stack && (
                  <pre className="mt-1 ml-24 text-xs text-[#71717a] overflow-x-auto whitespace-pre-wrap">
                    {entry.stack}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
