import { useState, useCallback, useEffect, useMemo } from 'react'
import { toast } from 'react-toastify'
import { useSettings } from '@app/context/SettingsContext'
import { Modal } from '@app/components/Modal'
import {
  Music,
  Plus,
  Sparkles,
  Loader2,
  CheckCircle,
  Circle,
  XCircle,
  Trash2,
  X,
  RotateCcw,
  FileText,
  FolderOpen,
  Copy,
  Save,
  Film,
} from 'lucide-react'
import {
  getQueue,
  addJobs,
  startConversion,
  onStatusUpdate,
  deleteJob,
  cancelJob,
  retryJobs,
  ConversionStatuses,
  SubtitleStatuses,
  type QueueJob,
} from '@app/services/conversion/conversion-mp3.ipc-renderer'
import {
  addSrtJobs,
  getSrtQueue,
  startSrtQueue,
  onSrtStatusUpdate,
  deleteSrtJob,
  retrySrtJob,
  openSrtFolder,
  readSrtContent,
  writeSrtContent,
  SrtStatuses,
  type SrtQueueJob,
} from '@app/services/srt/srt.ipc-renderer'

const SRT_SIZE_LIMIT_TOAST =
  'Não é possível gerar arquivo SRT porque o limite de tamanho do arquivo é 25MB'
import {
  selectVideoFiles,
  selectFolder as selectFolderDialog,
} from '@app/services/media-player/media-player.ipc-renderer'
import {
  selectMp3Files,
  selectVideoFile,
  selectSrtFile,
} from '@app/services/dialog/dialog.ipc-renderer'
import {
  addMkvJob,
  getMkvQueue,
  startMkvQueue,
  onMkvStatusUpdate,
  deleteMkvJob,
  openMkvJobFolder,
  type MkvQueueJob,
} from '@app/services/mkv/mkv.ipc-renderer'

type TabId = 'video-to-mp3' | 'mp3-to-srt' | 'gera-mkv'

const DELETABLE_STATUSES = [
  ConversionStatuses.DONE,
  ConversionStatuses.PENDING,
  ConversionStatuses.FAILED,
] as const

function normalizeJob(job: Record<string, unknown>): QueueJob {
  const j = job as Record<string, unknown>
  return {
    id: String(j.id ?? ''),
    path: String(j.path ?? ''),
    name: String(j.name ?? 'vídeo'),
    status: ((j.status as string) ?? ConversionStatuses.PENDING) as QueueJob['status'],
    mp3Path: (j.mp3Path as string | null) ?? null,
    errorMessage: (j.errorMessage as string | null) ?? null,
    subtitleStatus: ((j.subtitleStatus as string) ?? SubtitleStatuses.IDLE) as QueueJob['subtitleStatus'],
    progress: typeof j.progress === 'number' ? j.progress : undefined,
    createdAt: typeof j.createdAt === 'number' ? j.createdAt : Date.now(),
  }
}

type FilterOption = 'all' | 'done' | 'failed'

export function ConversionPage() {
  const { hasAIConfigured, mp3OutputPath } = useSettings()
  const [activeTab, setActiveTab] = useState<TabId>('video-to-mp3')

  // Video to MP3 state
  const [queue, setQueue] = useState<QueueJob[]>([])
  const [showConfigModal, setShowConfigModal] = useState(false)
  const [loading, setLoading] = useState(true)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [filter, setFilter] = useState<FilterOption>('all')

  // MP3 to SRT state
  const [srtQueue, setSrtQueue] = useState<SrtQueueJob[]>([])
  const [srtLoading, setSrtLoading] = useState(true)
  const [srtViewModal, setSrtViewModal] = useState<{
    item: SrtQueueJob
    content: string
  } | null>(null)

  // MKV state
  const [mkvQueue, setMkvQueue] = useState<MkvQueueJob[]>([])
  const [mkvLoading, setMkvLoading] = useState(true)
  const [showMkvModal, setShowMkvModal] = useState(false)
  const [mkvForm, setMkvForm] = useState({
    videoPath: '',
    srtPath: '',
    language: 'Português',
  })

  const loadQueue = useCallback(async () => {
    try {
      const jobs = await getQueue()
      setQueue(jobs.map((j) => normalizeJob(j as unknown as Record<string, unknown>)))
    } finally {
      setLoading(false)
    }
  }, [])

  const loadSrtQueue = useCallback(async () => {
    try {
      const jobs = await getSrtQueue()
      setSrtQueue(jobs)
    } finally {
      setSrtLoading(false)
    }
  }, [])

  const loadMkvQueue = useCallback(async () => {
    try {
      const jobs = await getMkvQueue()
      setMkvQueue(jobs)
    } finally {
      setMkvLoading(false)
    }
  }, [])

  useEffect(() => {
    loadQueue()
  }, [loadQueue])

  useEffect(() => {
    loadSrtQueue()
  }, [loadSrtQueue])

  useEffect(() => {
    loadMkvQueue()
  }, [loadMkvQueue])

  useEffect(() => {
    const unsub = onStatusUpdate((job) => {
      const n = normalizeJob(job as unknown as Record<string, unknown>)
      setQueue((prev) => {
        const idx = prev.findIndex((q) => q.id === n.id)
        const wasNotFailed = idx < 0 || prev[idx].status !== ConversionStatuses.FAILED
        if (n.status === ConversionStatuses.FAILED && n.errorMessage && wasNotFailed) {
          toast.error('Erro na conversão. Verifique a aba Console para detalhes.')
          console.error('Erro na conversão:', n.name, n.errorMessage)
        }
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = n
          return next
        }
        return [...prev, n]
      })
    })
    return unsub
  }, [])

  useEffect(() => {
    const unsub = onSrtStatusUpdate((job) => {
      setSrtQueue((prev) => {
        const idx = prev.findIndex((q) => q.id === job.id)
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = job
          return next
        }
        return [...prev, job]
      })
    })
    return unsub
  }, [])

  useEffect(() => {
    const unsub = onMkvStatusUpdate((job) => {
      setMkvQueue((prev) => {
        const idx = prev.findIndex((q) => q.id === job.id)
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = job
          return next
        }
        return [job, ...prev]
      })
    })
    return unsub
  }, [])

  const addVideos = useCallback(async () => {
    const paths = await selectVideoFiles()
    if (!paths?.length) return
    const outputDir = mp3OutputPath || undefined
    const { jobs, skippedAlreadyConverted } = await addJobs(paths, outputDir)
    if (skippedAlreadyConverted.length > 0) {
      toast.info('O arquivo de vídeo já está na lista de áudios convertidos')
    }
    setQueue(jobs.map((j) => normalizeJob(j as unknown as Record<string, unknown>)))
  }, [mp3OutputPath])

  const addFolder = useCallback(async () => {
    const paths = await selectFolderDialog()
    if (!paths?.length) return
    const outputDir = mp3OutputPath || undefined
    const { jobs, skippedAlreadyConverted } = await addJobs(paths, outputDir)
    if (skippedAlreadyConverted.length > 0) {
      toast.info('O arquivo de vídeo já está na lista de áudios convertidos')
    }
    setQueue(jobs.map((j) => normalizeJob(j as unknown as Record<string, unknown>)))
  }, [mp3OutputPath])

  const addMp3Files = useCallback(async () => {
    const paths = await selectMp3Files()
    if (!paths?.length) return
    const { jobs, rejectedPaths } = await addSrtJobs(paths)
    if (rejectedPaths.length > 0) {
      toast.error(SRT_SIZE_LIMIT_TOAST)
    }
    setSrtQueue((prev) => {
      const byId = new Map(prev.map((j) => [j.id, j]))
      for (const j of jobs) {
        byId.set(j.id, j as unknown as SrtQueueJob)
      }
      return [...byId.values()].sort((a, b) => a.createdAt - b.createdAt)
    })
  }, [])

  const startConversionQueue = useCallback(async () => {
    const pending = queue.filter((q) => q.status === ConversionStatuses.PENDING)
    if (pending.length === 0) return
    await startConversion()
  }, [queue])

  const startSrtQueueProcess = useCallback(async () => {
    await startSrtQueue()
  }, [])

  const handleDeleteJob = useCallback(async (item: QueueJob) => {
    await deleteJob(item.id)
    setQueue((prev) => prev.filter((q) => q.id !== item.id))
    setSelectedIds((prev) => {
      const next = new Set(prev)
      next.delete(item.id)
      return next
    })
  }, [])

  const handleDeleteSrtJob = useCallback(async (item: SrtQueueJob) => {
    await deleteSrtJob(item.id)
    setSrtQueue((prev) => prev.filter((q) => q.id !== item.id))
  }, [])

  const handleCancelJob = useCallback(async (jobId: string) => {
    await cancelJob(jobId)
  }, [])

  const handleRetryJob = useCallback(async (jobId: string) => {
    await retryJobs([jobId])
  }, [])

  const handleRetrySrtJob = useCallback(async (jobId: string) => {
    await retrySrtJob(jobId)
  }, [])

  const handleViewSrtText = useCallback(async (item: SrtQueueJob) => {
    if (!item.srtPath) return
    const content = await readSrtContent(item.id)
    setSrtViewModal({ item, content })
  }, [])

  const handleSrtViewCopy = useCallback(() => {
    if (!srtViewModal) return
    void navigator.clipboard.writeText(srtViewModal.content)
    toast.success('Conteúdo copiado.')
  }, [srtViewModal])

  const handleSrtViewSave = useCallback(async () => {
    if (!srtViewModal?.item.srtPath) return
    await writeSrtContent(srtViewModal.item.id, srtViewModal.content)
    setSrtViewModal(null)
    toast.success('Alteração salva com sucesso!')
  }, [srtViewModal])

  const handleSrtViewCancel = useCallback(() => {
    setSrtViewModal(null)
  }, [])

  const handleSrtViewContentChange = useCallback((value: string) => {
    setSrtViewModal((prev) => (prev ? { ...prev, content: value } : null))
  }, [])

  const handleOpenMkvModal = useCallback(() => {
    setMkvForm({ videoPath: '', srtPath: '', language: 'Português' })
    setShowMkvModal(true)
  }, [])

  const handleSelectVideoForMkv = useCallback(async () => {
    const path = await selectVideoFile()
    if (path) setMkvForm((f) => ({ ...f, videoPath: path }))
  }, [])

  const handleSelectSrtForMkv = useCallback(async () => {
    const path = await selectSrtFile()
    if (path) setMkvForm((f) => ({ ...f, srtPath: path }))
  }, [])

  const handleMkvModalSubmit = useCallback(async () => {
    if (!mkvForm.videoPath || !mkvForm.srtPath) {
      toast.warning('Selecione o vídeo e o arquivo SRT.')
      return
    }
    try {
      await addMkvJob(mkvForm.videoPath, mkvForm.srtPath, mkvForm.language)
      setShowMkvModal(false)
      await loadMkvQueue()
      await startMkvQueue()
      toast.success('Arquivo adicionado à fila. O MKV será gerado em breve.')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao adicionar'
      toast.error(msg)
    }
  }, [mkvForm, loadMkvQueue])

  const handleDeleteMkvJob = useCallback(async (job: MkvQueueJob) => {
    await deleteMkvJob(job.id)
    setMkvQueue((prev) => prev.filter((q) => q.id !== job.id))
    toast.success('Removido da lista.')
  }, [])

  const handleOpenMkvFolder = useCallback((job: MkvQueueJob) => {
    openMkvJobFolder(job.id)
  }, [])

  const handleStartMkvQueue = useCallback(async () => {
    await startMkvQueue()
  }, [])

  const handleDeleteSelected = useCallback(async () => {
    const ids = Array.from(selectedIds)
    for (const id of ids) await deleteJob(id)
    setQueue((prev) => prev.filter((q) => !selectedIds.has(q.id)))
    setSelectedIds(new Set())
  }, [selectedIds])

  const handleReprocessSelected = useCallback(async () => {
    const ids = Array.from(selectedIds)
    setFilter('all')
    await retryJobs(ids)
    setSelectedIds(new Set())
  }, [selectedIds])

  const toggleSelection = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const filteredQueue = useMemo(() => {
    const sorted = [...queue].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
    if (filter === 'all') return sorted
    if (filter === 'done') return sorted.filter((q) => q.status === ConversionStatuses.DONE)
    if (filter === 'failed') return sorted.filter((q) => q.status === ConversionStatuses.FAILED)
    return sorted
  }, [queue, filter])

  const sortedSrtQueue = useMemo(
    () => [...srtQueue].sort((a, b) => b.createdAt - a.createdAt),
    [srtQueue]
  )

  const allSelected =
    filteredQueue.length > 0 && filteredQueue.every((item) => selectedIds.has(item.id))

  const toggleSelectAll = useCallback(() => {
    if (allSelected) setSelectedIds(new Set())
    else setSelectedIds(new Set(filteredQueue.map((item) => item.id)))
  }, [filteredQueue, allSelected])

  const selectedItems = useMemo(
    () => queue.filter((q) => selectedIds.has(q.id)),
    [queue, selectedIds]
  )
  const canDeleteSelected =
    selectedItems.length > 0 && selectedItems.every((q) => DELETABLE_STATUSES.includes(q.status))
  const canReprocessSelected =
    selectedItems.length > 0 && selectedItems.every((q) => q.status === ConversionStatuses.FAILED)

  const handleGenerateSubtitle = useCallback(
    async (item: QueueJob) => {
      if (!hasAIConfigured) {
        setShowConfigModal(true)
        return
      }
      const mp3Path = item.mp3Path
      if (!mp3Path) return
      const { jobs, rejectedPaths } = await addSrtJobs([mp3Path])
      if (rejectedPaths.length > 0) {
        toast.error(SRT_SIZE_LIMIT_TOAST)
        return
      }
      setSrtQueue((prev) => {
        const byId = new Map(prev.map((j) => [j.id, j]))
        for (const j of jobs) byId.set(j.id, j as unknown as SrtQueueJob)
        return [...byId.values()].sort((a, b) => a.createdAt - b.createdAt)
      })
      setActiveTab('mp3-to-srt')
      await startSrtQueue()
    },
    [hasAIConfigured]
  )

  const pendingCount = queue.filter((q) => q.status === ConversionStatuses.PENDING).length
  const hasPending = pendingCount > 0
  const isConverting = queue.some((q) => q.status === ConversionStatuses.CONVERTING)

  const srtPendingCount = srtQueue.filter((q) => q.status === SrtStatuses.PENDING).length
  const hasSrtPending = srtPendingCount > 0
  const isSrtProcessing = srtQueue.some((q) => q.status === SrtStatuses.PROCESSING)

  const tabStyle =
    'px-4 py-2 rounded-lg text-sm font-medium transition-colors border-b-2 border-transparent'
  const tabActive = 'text-indigo-400 border-indigo-500'
  const tabInactive = 'text-[#a1a1aa] hover:text-white border-transparent'

  return (
    <div className="max-w-5xl mx-auto p-8 w-full">
      <h2 className="text-xl font-semibold mb-6 text-white">Conversão</h2>

      <div className="flex gap-2 mb-6 border-b border-white/10 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('video-to-mp3')}
          className={`${tabStyle} ${activeTab === 'video-to-mp3' ? tabActive : tabInactive}`}
        >
          <span className="flex items-center gap-2">
            <Music size={18} />
            Video to MP3
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('mp3-to-srt')}
          className={`${tabStyle} ${activeTab === 'mp3-to-srt' ? tabActive : tabInactive}`}
        >
          <span className="flex items-center gap-2">
            <FileText size={18} />
            MP3 to SRT
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('gera-mkv')}
          className={`${tabStyle} ${activeTab === 'gera-mkv' ? tabActive : tabInactive}`}
        >
          <span className="flex items-center gap-2">
            <Film size={18} />
            Gera arquivo MKV
          </span>
        </button>
      </div>

      {activeTab === 'video-to-mp3' && (
        <>
          <div className="mb-6 flex flex-col gap-4">
            <div className="flex gap-3">
              <button
                type="button"
                onClick={addVideos}
                className="flex items-center gap-2 px-4 py-3 rounded-xl border border-dashed border-white/30 text-white/90 hover:border-indigo-500 hover:bg-indigo-500/10 transition-colors"
              >
                <Plus size={18} />
                Adicionar vídeos
              </button>
              <button
                type="button"
                onClick={addFolder}
                className="flex items-center gap-2 px-4 py-3 rounded-xl border border-dashed border-white/30 text-white/90 hover:border-indigo-500 hover:bg-indigo-500/10 transition-colors"
              >
                <Plus size={18} />
                Adicionar pasta
              </button>
              <button
                type="button"
                onClick={startConversionQueue}
                disabled={!hasPending || isConverting}
                className="flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isConverting ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Music size={18} />
                )}
                {isConverting ? 'Convertendo...' : `Converter (${pendingCount})`}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={toggleSelectAll}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border border-white/20 text-white/90 hover:bg-white/5 transition-colors"
              >
                {allSelected ? 'Desmarcar todos' : 'Marcar todos'}
              </button>
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value as FilterOption)}
                className="pl-3 pr-9 py-2 rounded-lg text-sm font-medium bg-[#1e1e24] border border-white/20 text-[#e4e4e7] focus:outline-none focus:ring-2 focus:ring-indigo-500/50 cursor-pointer"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 12 12' fill='none' stroke='%23a1a1aa' stroke-width='2'%3E%3Cpath d='m3 4.5 3 3 3-3'/%3E%3C/svg%3E")`,
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: 'right 0.6rem center',
                }}
              >
                <option value="all">Todos</option>
                <option value="done">Concluídos</option>
                <option value="failed">Erros</option>
              </select>
              <button
                type="button"
                onClick={handleDeleteSelected}
                disabled={!canDeleteSelected}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-red-500/20 text-red-300 hover:bg-red-500/30 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Trash2 size={16} />
                Deletar selecionados
              </button>
              <button
                type="button"
                onClick={handleReprocessSelected}
                disabled={!canReprocessSelected}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <RotateCcw size={16} />
                Reprocessar selecionados
              </button>
            </div>
          </div>

          <div className="bg-[#16161d] rounded-xl border border-white/5 overflow-hidden">
            <h3 className="px-5 py-4 text-sm font-semibold text-[#a1a1aa] border-b border-white/5">
              Fila de conversão
            </h3>
            {loading ? (
              <div className="p-12 text-center text-[#71717a]">
                <Loader2 size={40} className="mx-auto mb-3 animate-spin opacity-50" />
                <p>Carregando fila...</p>
              </div>
            ) : filteredQueue.length === 0 ? (
              <div className="p-12 text-center text-[#71717a]">
                <Music className="mx-auto mb-3 opacity-50" size={40} />
                <p>
                  {queue.length === 0
                    ? 'Nenhum vídeo na fila. Adicione vídeos para converter para MP3.'
                    : 'Nenhum item corresponde ao filtro.'}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-white/5">
                {filteredQueue.map((item) => (
                  <li
                    key={item.id}
                    className={`flex flex-col gap-2 px-5 py-4 hover:bg-white/[0.02] ${
                      item.status === ConversionStatuses.CONVERTING ? 'bg-indigo-500/5' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex shrink-0 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(item.id)}
                          onChange={() => toggleSelection(item.id)}
                          className="rounded border-white/30 bg-white/5 text-indigo-500 focus:ring-indigo-500"
                        />
                      </label>
                      <span className="shrink-0">
                        {item.status === ConversionStatuses.DONE ? (
                          <CheckCircle size={20} className="text-emerald-500" />
                        ) : item.status === ConversionStatuses.FAILED ? (
                          <span title={item.errorMessage ?? ''}>
                            <XCircle size={20} className="text-red-500" />
                          </span>
                        ) : item.status === ConversionStatuses.CONVERTING ? (
                          <Loader2 size={20} className="text-indigo-400 animate-spin" />
                        ) : (
                          <Circle size={20} className="text-[#52525b]" />
                        )}
                      </span>
                      <span className="flex-1 min-w-0 truncate text-white">{item.name}</span>
                      <span className="text-xs text-[#71717a] shrink-0">
                        {item.status === ConversionStatuses.PENDING && 'Na fila'}
                        {item.status === ConversionStatuses.CONVERTING && 'Em processamento'}
                        {item.status === ConversionStatuses.DONE && 'Finalizado'}
                        {item.status === ConversionStatuses.FAILED && 'Erro'}
                      </span>
                      {item.status === ConversionStatuses.CONVERTING && (
                        <button
                          type="button"
                          onClick={() => handleCancelJob(item.id)}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-red-500/20 text-red-300 hover:bg-red-500/30 shrink-0"
                        >
                          <X size={14} />
                          Cancelar
                        </button>
                      )}
                      {item.status === ConversionStatuses.FAILED && (
                        <button
                          type="button"
                          onClick={() => handleRetryJob(item.id)}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 shrink-0"
                          title="Tentar novamente"
                        >
                          <RotateCcw size={14} />
                          Tentar novamente
                        </button>
                      )}
                      {(item.status === ConversionStatuses.PENDING ||
                        item.status === ConversionStatuses.DONE ||
                        item.status === ConversionStatuses.FAILED) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteJob(item)}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-white/5 text-[#a1a1aa] hover:bg-red-500/20 hover:text-red-300 shrink-0"
                          title="Excluir"
                        >
                          <Trash2 size={14} />
                          Deletar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleGenerateSubtitle(item)}
                        disabled={
                          item.subtitleStatus === SubtitleStatuses.GENERATING ||
                          item.status !== ConversionStatuses.DONE
                        }
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium shrink-0 ${
                          hasAIConfigured && item.status === ConversionStatuses.DONE
                            ? 'bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/30'
                            : 'bg-white/5 text-[#71717a] cursor-not-allowed'
                        }`}
                        title={
                          item.status !== ConversionStatuses.DONE
                            ? 'Conclua a conversão primeiro'
                            : hasAIConfigured
                              ? 'Gerar legenda com IA (OpenAI)'
                              : 'Configure OpenAI nas Configurações'
                        }
                      >
                        {item.subtitleStatus === SubtitleStatuses.GENERATING ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Sparkles size={14} />
                        )}
                        Gerar legenda
                      </button>
                    </div>
                    {item.status === ConversionStatuses.CONVERTING && (
                      <div className="flex items-center gap-3 pl-9">
                        <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                            style={{ width: `${item.progress ?? 0}%` }}
                          />
                        </div>
                        <span className="text-sm font-medium text-indigo-300 tabular-nums w-10">
                          {item.progress ?? 0}%
                        </span>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      {activeTab === 'mp3-to-srt' && (
        <>
          <div className="mb-6 flex flex-col gap-4">
            <p className="text-sm text-[#a1a1aa]">
              Adicione arquivos MP3 para gerar legendas SRT com OpenAI Whisper. Os arquivos serão
              salvos em <strong className="text-white">VidWave/srt</strong>.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={addMp3Files}
                disabled={!hasAIConfigured}
                className="flex items-center gap-2 px-4 py-3 rounded-xl border border-dashed border-white/30 text-white/90 hover:border-indigo-500 hover:bg-indigo-500/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus size={18} />
                Adicionar MP3
              </button>
              <button
                type="button"
                onClick={startSrtQueueProcess}
                disabled={!hasSrtPending || isSrtProcessing || !hasAIConfigured}
                className="flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isSrtProcessing ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <FileText size={18} />
                )}
                {isSrtProcessing ? 'Processando...' : `Processar (${srtPendingCount})`}
              </button>
              <button
                type="button"
                onClick={openSrtFolder}
                className="flex items-center gap-2 px-4 py-3 rounded-xl border border-white/20 text-white/90 hover:bg-white/5 transition-colors"
              >
                <FolderOpen size={18} />
                Abrir local de arquivos
              </button>
            </div>
          </div>

          <div className="bg-[#16161d] rounded-xl border border-white/5 overflow-hidden">
            <h3 className="px-5 py-4 text-sm font-semibold text-[#a1a1aa] border-b border-white/5">
              Lista de arquivos SRT
            </h3>
            {srtLoading ? (
              <div className="p-12 text-center text-[#71717a]">
                <Loader2 size={40} className="mx-auto mb-3 animate-spin opacity-50" />
                <p>Carregando...</p>
              </div>
            ) : sortedSrtQueue.length === 0 ? (
              <div className="p-12 text-center text-[#71717a]">
                <FileText className="mx-auto mb-3 opacity-50" size={40} />
                <p>
                  Nenhum arquivo MP3 na fila. Adicione arquivos MP3 para gerar legendas SRT.
                </p>
                {!hasAIConfigured && (
                  <p className="mt-2 text-amber-400/90 text-sm">
                    Configure a chave da OpenAI nas Configurações.
                  </p>
                )}
              </div>
            ) : (
              <ul className="divide-y divide-white/5">
                {sortedSrtQueue.map((item) => (
                  <li
                    key={item.id}
                    className={`flex items-center gap-3 px-5 py-4 hover:bg-white/[0.02] ${
                      item.status === SrtStatuses.PROCESSING ? 'bg-indigo-500/5' : ''
                    }`}
                  >
                    <span className="shrink-0">
                      {item.status === SrtStatuses.DONE ? (
                        <CheckCircle size={20} className="text-emerald-500" />
                      ) : item.status === SrtStatuses.FAILED ? (
                        <span title={item.errorMessage ?? ''}>
                          <XCircle size={20} className="text-red-500" />
                        </span>
                      ) : item.status === SrtStatuses.PROCESSING ? (
                        <Loader2 size={20} className="text-indigo-400 animate-spin" />
                      ) : (
                        <Circle size={20} className="text-[#52525b]" />
                      )}
                    </span>
                    <span className="flex-1 min-w-0 truncate text-white">{item.name}</span>
                    <span className="text-xs text-[#71717a] shrink-0">
                      {item.status === SrtStatuses.PENDING && 'Na fila'}
                      {item.status === SrtStatuses.PROCESSING && 'Em processamento'}
                      {item.status === SrtStatuses.DONE && 'Finalizado'}
                      {item.status === SrtStatuses.FAILED && 'Erro'}
                    </span>
                    {item.status === SrtStatuses.DONE && item.srtPath && (
                      <button
                        type="button"
                        onClick={() => handleViewSrtText(item)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/30 shrink-0"
                        title="Visualizar texto"
                      >
                        <FileText size={14} />
                        Visualizar texto
                      </button>
                    )}
                    {item.status === SrtStatuses.FAILED && (
                      <button
                        type="button"
                        onClick={() => handleRetrySrtJob(item.id)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 shrink-0"
                        title="Tentar novamente"
                      >
                        <RotateCcw size={14} />
                        Tentar novamente
                      </button>
                    )}
                    {(item.status === 'pending' ||
                      item.status === 'done' ||
                      item.status === 'failed') && (
                      <button
                        type="button"
                        onClick={() => handleDeleteSrtJob(item)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-white/5 text-[#a1a1aa] hover:bg-red-500/20 hover:text-red-300 shrink-0"
                        title="Excluir"
                      >
                        <Trash2 size={14} />
                        Deletar
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      {activeTab === 'gera-mkv' && (
        <>
          <div className="mb-6 flex flex-col gap-4">
            <p className="text-sm text-[#a1a1aa]">
              Gere arquivos MKV com legenda embutida. Selecione um vídeo, um arquivo SRT e informe
              o idioma da legenda.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={handleOpenMkvModal}
                className="flex items-center gap-2 px-4 py-3 rounded-xl border border-dashed border-white/30 text-white/90 hover:border-indigo-500 hover:bg-indigo-500/10 transition-colors"
              >
                <Plus size={18} />
                Gerar arquivo MKV
              </button>
              <button
                type="button"
                onClick={handleStartMkvQueue}
                disabled={
                  !mkvQueue.some((q) => q.status === 'pending') ||
                  mkvQueue.some((q) => q.status === 'processing')
                }
                className="flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {mkvQueue.some((q) => q.status === 'processing') ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Film size={18} />
                )}
                Processar fila
              </button>
            </div>
          </div>

          <div className="bg-[#16161d] rounded-xl border border-white/5 overflow-hidden">
            <h3 className="px-5 py-4 text-sm font-semibold text-[#a1a1aa] border-b border-white/5">
              Lista de arquivos MKV
            </h3>
            {mkvLoading ? (
              <div className="p-12 text-center text-[#71717a]">
                <Loader2 size={40} className="mx-auto mb-3 animate-spin opacity-50" />
                <p>Carregando...</p>
              </div>
            ) : mkvQueue.length === 0 ? (
              <div className="p-12 text-center text-[#71717a]">
                <Film className="mx-auto mb-3 opacity-50" size={40} />
                <p>Nenhum arquivo na lista. Clique em &quot;Gerar arquivo MKV&quot; para adicionar.</p>
              </div>
            ) : (
              <ul className="divide-y divide-white/5">
                {mkvQueue.map((item) => (
                  <li
                    key={item.id}
                    className={`flex items-center gap-3 px-5 py-4 hover:bg-white/[0.02] ${
                      item.status === 'processing' ? 'bg-indigo-500/5' : ''
                    }`}
                  >
                    <span className="shrink-0">
                      {item.status === 'done' ? (
                        <CheckCircle size={20} className="text-emerald-500" />
                      ) : item.status === 'failed' ? (
                        <span title={item.errorMessage ?? ''}>
                          <XCircle size={20} className="text-red-500" />
                        </span>
                      ) : item.status === 'processing' ? (
                        <Loader2 size={20} className="text-indigo-400 animate-spin" />
                      ) : (
                        <Circle size={20} className="text-[#52525b]" />
                      )}
                    </span>
                    <span className="flex-1 min-w-0 truncate text-white">{item.name}</span>
                    <span className="text-xs text-[#71717a] shrink-0">
                      {item.status === 'pending' && 'Na fila'}
                      {item.status === 'processing' && 'Em processamento'}
                      {item.status === 'done' && 'Finalizado'}
                      {item.status === 'failed' && 'Erro'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenMkvFolder(item)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-white/5 text-[#a1a1aa] hover:bg-indigo-500/20 hover:text-indigo-300 shrink-0"
                      title="Abrir local do arquivo"
                    >
                      <FolderOpen size={14} />
                      Abrir local
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMkvJob(item)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-white/5 text-[#a1a1aa] hover:bg-red-500/20 hover:text-red-300 shrink-0"
                      title="Remover da lista (não deleta o arquivo)"
                    >
                      <Trash2 size={14} />
                      Deletar
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      <Modal
        isOpen={showMkvModal}
        onClose={() => setShowMkvModal(false)}
        title="Gerar arquivo MKV"
        size="lg"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#a1a1aa] mb-2">Arquivo de vídeo</label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={mkvForm.videoPath ? mkvForm.videoPath.split(/[/\\]/).pop() ?? mkvForm.videoPath : ''}
                placeholder="Nenhum arquivo selecionado"
                className="flex-1 py-2.5 px-4 rounded-lg border border-white/20 bg-black/30 text-[#71717a] text-sm truncate"
              />
              <button
                type="button"
                onClick={handleSelectVideoForMkv}
                className="px-4 py-2.5 rounded-lg border border-dashed border-white/30 text-white/80 hover:border-indigo-500 hover:text-indigo-400 transition-colors text-sm"
              >
                Selecionar vídeo
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#a1a1aa] mb-2">Arquivo SRT (legenda)</label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={mkvForm.srtPath ? mkvForm.srtPath.split(/[/\\]/).pop() ?? mkvForm.srtPath : ''}
                placeholder="Nenhum arquivo selecionado"
                className="flex-1 py-2.5 px-4 rounded-lg border border-white/20 bg-black/30 text-[#71717a] text-sm truncate"
              />
              <button
                type="button"
                onClick={handleSelectSrtForMkv}
                className="px-4 py-2.5 rounded-lg border border-dashed border-white/30 text-white/80 hover:border-indigo-500 hover:text-indigo-400 transition-colors text-sm"
              >
                Selecionar SRT
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#a1a1aa] mb-2">
              Idioma da legenda (ex: Português, por, Inglês)
            </label>
            <input
              type="text"
              value={mkvForm.language}
              onChange={(e) => setMkvForm((f) => ({ ...f, language: e.target.value }))}
              placeholder="Português"
              className="w-full py-2.5 px-4 rounded-lg border border-white/20 bg-black/30 text-white placeholder:text-[#71717a] focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>
          <div className="flex gap-3 justify-end pt-2">
            <button
              type="button"
              onClick={() => setShowMkvModal(false)}
              className="px-4 py-2.5 rounded-xl border border-white/20 text-[#a1a1aa] hover:bg-white/5 hover:text-white transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleMkvModalSubmit}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-medium transition-colors"
            >
              <Film size={16} />
              Adicionar à fila
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={!!srtViewModal}
        onClose={handleSrtViewCancel}
        title={srtViewModal ? `Visualizar texto — ${srtViewModal.item.name}` : ''}
        size="lg"
      >
        {srtViewModal && (
          <div className="space-y-4">
            <textarea
              value={srtViewModal.content}
              onChange={(e) => handleSrtViewContentChange(e.target.value)}
              className="w-full h-64 px-4 py-3 rounded-xl border border-white/20 bg-black/30 text-white placeholder:text-[#71717a] focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 font-mono text-sm resize-none"
              placeholder="Conteúdo do arquivo SRT..."
              spellCheck={false}
            />
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={handleSrtViewCopy}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/20 text-white/90 hover:bg-white/5 transition-colors"
              >
                <Copy size={16} />
                Copiar conteúdo
              </button>
              <button
                type="button"
                onClick={handleSrtViewSave}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-medium transition-colors"
              >
                <Save size={16} />
                Salvar alteração
              </button>
              <button
                type="button"
                onClick={handleSrtViewCancel}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/20 text-[#a1a1aa] hover:bg-white/5 hover:text-white transition-colors"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={showConfigModal}
        onClose={() => setShowConfigModal(false)}
        title="Configuração necessária"
      >
        <p className="text-[#a1a1aa] mb-6">
          Para usar &quot;Gerar legenda com IA&quot;, configure a chave da OpenAI na aba{' '}
          <strong className="text-white">Configuração</strong>.
        </p>
        <button
          type="button"
          onClick={() => setShowConfigModal(false)}
          className="w-full py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-medium"
        >
          Entendi
        </button>
      </Modal>
    </div>
  )
}
