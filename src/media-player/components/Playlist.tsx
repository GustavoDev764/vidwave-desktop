import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'react-toastify'
import type { UseVideoPlayerReturn } from '@app/media-player/hooks/useVideoPlayer'
import { VideoThumbnail } from '@app/media-player/components/VideoThumbnail'
import { useSettings } from '@app/context/SettingsContext'
import { Modal } from '@app/components/Modal'
import { Sparkles, Trash2 } from 'lucide-react'
import { addJobs, startConversion } from '@app/services/conversion/conversion-mp3.ipc-renderer'

interface PlaylistProps {
  player: UseVideoPlayerReturn
}

export function Playlist({ player }: PlaylistProps) {
  const {
    playlist,
    currentIndex,
    selectVideos,
    selectFolder,
    playByIndex,
    removeFromPlaylist,
    moveVideoToIndex,
  } = player
  const { hasAIConfigured, mp3OutputPath } = useSettings()
  const [showConfigModal, setShowConfigModal] = useState(false)
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    if (currentIndex < 0) return
    const list = listRef.current
    if (!list) return
    const item = list.children[currentIndex] as HTMLElement | undefined
    if (item) {
      item.scrollIntoView({ block: 'nearest' })
    }
  }, [currentIndex, playlist.length])

  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null)

  const handleDragStart = useCallback((e: React.DragEvent, index: number) => {
    setDraggedIndex(index)
    setDropTargetIndex(null)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(index))
  }, [])

  const handleDragOver = useCallback(
    (e: React.DragEvent, index: number) => {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'
      if (draggedIndex !== null && draggedIndex !== index) {
        setDropTargetIndex(index)
      }
    },
    [draggedIndex]
  )

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    const relatedTarget = e.relatedTarget as Node | null
    if (!relatedTarget || !e.currentTarget.contains(relatedTarget)) {
      setDropTargetIndex(null)
    }
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent, targetIndex: number) => {
      e.preventDefault()
      const fromIndex = parseInt(e.dataTransfer.getData('text/plain') ?? '-1', 10)
      setDraggedIndex(null)
      setDropTargetIndex(null)
      if (fromIndex >= 0 && fromIndex !== targetIndex) {
        moveVideoToIndex(fromIndex, targetIndex)
      }
    },
    [moveVideoToIndex]
  )

  const handleDragEnd = useCallback(() => {
    setDraggedIndex(null)
    setDropTargetIndex(null)
  }, [])

  const handleGenerateSubtitle = async (e: React.MouseEvent, videoPath: string) => {
    e.stopPropagation()
    if (!hasAIConfigured) {
      setShowConfigModal(true)
      return
    }
    const outputDir = mp3OutputPath || undefined
    const { jobs, skippedAlreadyConverted } = await addJobs([videoPath], outputDir)
    if (skippedAlreadyConverted.length > 0) {
      toast.info('O arquivo de vídeo já está na lista de áudios convertidos')
      return
    }
    const wasAdded = jobs.some((job) => job.path === videoPath)
    if (wasAdded) {
      await startConversion()
      toast.success('Vídeo adicionado na lista com sucesso!')
    } else {
      toast.warning('Não foi possível adicionar. Tente novamente.')
    }
  }
  return (
    <aside className="w-96 shrink-0 min-w-0 overflow-x-hidden">
      <div className="bg-[#16161d] rounded-xl overflow-hidden w-full">
        <h2 className="px-5 py-4 text-base font-semibold border-b border-white/5">
          Vídeos disponíveis
        </h2>
        <div className="p-4 border-b border-white/5 flex gap-2 flex-wrap">
          <button
            type="button"
            onClick={selectVideos}
            className="flex-1 min-w-[120px] py-2 px-3 border border-dashed border-white/30 rounded-lg bg-transparent text-[#e4e4e7] text-sm cursor-pointer transition-colors hover:border-indigo-500 hover:bg-indigo-500/15"
          >
            + Vídeos
          </button>
          <button
            type="button"
            onClick={selectFolder}
            className="flex-1 min-w-[120px] py-2 px-3 border border-dashed border-white/30 rounded-lg bg-transparent text-[#e4e4e7] text-sm cursor-pointer transition-colors hover:border-indigo-500 hover:bg-indigo-500/15"
          >
            + Pasta
          </button>
          <span className="w-full text-xs text-[#71717a]">{playlist.length} vídeos</span>
        </div>
        {playlist.length === 0 ? (
          <div className="p-8 text-center text-[#71717a]">
            <p>Clique em &quot;+ Vídeos&quot; ou &quot;+ Pasta&quot; para adicionar</p>
          </div>
        ) : (
          <ul ref={listRef} className="max-h-[520px] overflow-y-auto overflow-x-hidden list-none">
            {playlist.map((item, index) => (
              <li
                key={item.path}
                draggable
                onDragStart={(e) => handleDragStart(e, index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, index)}
                onDragEnd={handleDragEnd}
                className={`relative flex items-center gap-2 px-5 py-3 cursor-grab active:cursor-grabbing border-b border-white/5 transition-all duration-150 hover:bg-[#1e1e28] group min-w-0 ${
                  index === currentIndex ? 'bg-indigo-500/20 text-indigo-400' : ''
                } ${
                  draggedIndex === index
                    ? 'opacity-50 bg-indigo-500/20 ring-2 ring-indigo-400'
                    : ''
                } ${
                  dropTargetIndex === index && draggedIndex !== index
                    ? 'bg-indigo-500/15 border-l-4 border-l-indigo-500'
                    : ''
                }`}
                onClick={() => playByIndex(index)}
                title="Arraste para reordenar"
              >
                <VideoThumbnail src={item.url} alt={item.name} className="shrink-0" />
                <span className="flex-1 min-w-0 truncate">{item.name}</span>
                <div className="flex shrink-0 items-center gap-0.5 opacity-60 group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={(e) => handleGenerateSubtitle(e, item.path)}
                    className={`p-1.5 rounded-lg transition-colors ${
                      hasAIConfigured
                        ? 'text-indigo-400 hover:bg-indigo-500/20'
                        : 'text-[#52525b] cursor-not-allowed'
                    }`}
                    title={
                      hasAIConfigured
                        ? 'Adicionar à conversão MP3 e gerar legenda'
                        : 'Configure OpenAI em Configurações'
                    }
                  >
                    <Sparkles size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      removeFromPlaylist(index)
                    }}
                    className="p-1.5 rounded-lg text-[#a1a1aa] hover:bg-red-500/20 hover:text-red-300 transition-colors"
                    title="Remover da lista"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Modal
        isOpen={showConfigModal}
        onClose={() => setShowConfigModal(false)}
        title="Configuração necessária"
      >
        <p className="text-[#a1a1aa] mb-6">
          Para usar &quot;Gerar legendas com IA&quot;, configure a chave da OpenAI na aba{' '}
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
    </aside>
  )
}
