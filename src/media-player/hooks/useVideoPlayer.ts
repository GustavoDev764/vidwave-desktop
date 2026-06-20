import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  ExtractedMkvSubtitle,
  ImportedSubtitle,
  PlaylistItem,
  SubtitleTrackOption,
} from '@app/media-player/types'
import {
  formatTime,
  loadSubtitleTheme,
  pathToFileUrl,
  saveSubtitleTheme,
  srtToVtt,
} from '@app/media-player/utils'
import {
  selectVideoFiles,
  selectFolder as selectFolderDialog,
  selectSubtitleFiles,
  readFile,
  extractEmbeddedSubtitles,
} from '@app/services/media-player/media-player.ipc-renderer'
import { usePlaylist } from '@app/context/PlaylistContext'

const SKIP_BACK_SECONDS = 5
const SKIP_FORWARD_SECONDS = 15
const HIDE_CONTROLS_DELAY = 5000
const SUBTITLE_FONT_MIN = 0.7
const SUBTITLE_FONT_MAX = 2

export type UseVideoPlayerReturn = ReturnType<typeof useVideoPlayer>

export function useVideoPlayer(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  subtitleOverlayRef: React.RefObject<HTMLDivElement | null>,
) {
  const { playlist, setPlaylist, currentIndex, setCurrentIndex } = usePlaylist()
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(1)
  const [isMuted, setIsMuted] = useState(false)
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(false)
  const [subtitleFontSize, setSubtitleFontSize] = useState(() => loadSubtitleTheme().fontSize)
  const [subtitleStyle, setSubtitleStyle] = useState<'border' | 'bg'>(
    () => loadSubtitleTheme().style,
  )
  const [subtitleTextColor, setSubtitleTextColor] = useState(() => loadSubtitleTheme().textColor)
  const [subtitleBorderSize, setSubtitleBorderSize] = useState(() => loadSubtitleTheme().borderSize)
  const [subtitleBgColor, setSubtitleBgColor] = useState(() => loadSubtitleTheme().bgColor)
  const [subtitleBgAlpha, setSubtitleBgAlpha] = useState(() => loadSubtitleTheme().bgAlpha)
  const [activeTrackIndex, setActiveTrackIndex] = useState(-1)
  const [importedSrtTracks, setImportedSrtTracks] = useState<ImportedSubtitle[]>([])
  const [extractedMkvTracks, setExtractedMkvTracks] = useState<ExtractedMkvSubtitle[]>([])
  const [showControls, setShowControls] = useState(true)
  const [configMenuOpen, setConfigMenuOpen] = useState(false)

  const hideControlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isDraggingTimelineRef = useRef(false)
  const videoStateRef = useRef({ currentTime: 0, duration: 0 })
  /** URL do vídeo atualmente carregado no elemento - evita recarregar ao setar src com a mesma URL */
  const loadedUrlRef = useRef<string>('')
  /** Caminho do arquivo do vídeo atual (para extrair legendas MKV) */
  const currentVideoPathRef = useRef<string>('')

  const getBorderShadow = useCallback((size: number) => {
    const s = Math.max(1, Math.min(5, size))
    const blur = s * 1.5
    const dirs = [
      [0, -1],
      [1, -1],
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [-1, -1],
    ]
    const shadows = dirs.map(([x, y]) => `${x * s}px ${y * s}px ${blur}px #000`)
    shadows.push(`0 0 ${s * 3}px #000`)
    return shadows.join(', ')
  }, [])

  const applySubtitleStyle = useCallback(() => {
    const overlay = subtitleOverlayRef.current
    if (!overlay) return
    overlay.classList.remove('sub-style-border', 'sub-style-bg')
    overlay.classList.add('sub-style-' + subtitleStyle)
    overlay.style.fontSize = subtitleFontSize + 'rem'
    overlay.style.color = subtitleTextColor
    if (subtitleStyle === 'border') {
      overlay.style.background = 'transparent'
      overlay.style.textShadow = getBorderShadow(subtitleBorderSize)
    } else {
      overlay.style.textShadow = ''
      overlay.style.background = 'transparent'
    }
  }, [
    subtitleOverlayRef,
    subtitleStyle,
    subtitleFontSize,
    subtitleTextColor,
    subtitleBorderSize,
    getBorderShadow,
  ])

  const clearSubtitleOverlay = useCallback(() => {
    const overlay = subtitleOverlayRef.current
    if (!overlay) return
    overlay.textContent = ''
    overlay.classList.remove('sub-style-border', 'sub-style-bg')
    if (subtitlesEnabled) applySubtitleStyle()
    else overlay.style.fontSize = subtitleFontSize + 'rem'
  }, [subtitlesEnabled, applySubtitleStyle, subtitleFontSize])

  const isNativeTrack = useCallback(
    (track: TextTrack) =>
      (track as TextTrack & { trackElement?: HTMLTrackElement | null }).trackElement == null,
    [],
  )

  const getOrderedSubtitleTracks = useCallback((): SubtitleTrackOption[] => {
    const el = videoRef.current
    if (!el) return []
    const tracks = el.textTracks
    const native: SubtitleTrackOption[] = []
    const fromMkv: SubtitleTrackOption[] = []
    const imported: SubtitleTrackOption[] = []
    for (let i = 0; i < tracks.length; i++) {
      const t = tracks[i]
      const label =
        [t.label || '', t.language || ''].filter(Boolean).join(' - ') || `Legenda ${i + 1}`
      if (isNativeTrack(t)) {
        native.push({ trackIndex: i, label: label.trim() || `Legenda ${i + 1}`, isNative: true })
      } else {
        const mkv = extractedMkvTracks.find((x) => x.trackIndex === i)
        const imp = importedSrtTracks.find((x) => x.trackIndex === i)
        if (mkv) {
          fromMkv.push({ trackIndex: i, label: mkv.label, isNative: false, isFromMkv: true })
        } else {
          imported.push({
            trackIndex: i,
            label: imp?.filename ?? label,
            isNative: false,
          })
        }
      }
    }
    native.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
    fromMkv.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
    imported.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
    return [...native, ...fromMkv, ...imported]
  }, [isNativeTrack, importedSrtTracks, extractedMkvTracks])

  const findPreferredTrackIndex = useCallback(() => {
    const el = videoRef.current
    if (!el) return -1
    const tracks = el.textTracks
    let ptBrIndex = -1
    let firstNativeIndex = -1
    let firstMkvIndex = -1
    let firstAnyIndex = -1
    for (let i = 0; i < tracks.length; i++) {
      const t = tracks[i]
      const lang = (t.language || '').toLowerCase()
      const label = (t.label || '').toLowerCase()
      const isPtBr =
        lang.includes('pt-br') ||
        lang.includes('pt_br') ||
        label.includes('pt-br') ||
        label.includes('português')
      if (firstAnyIndex < 0) firstAnyIndex = i
      if (isNativeTrack(t)) {
        if (firstNativeIndex < 0) firstNativeIndex = i
        if (isPtBr && ptBrIndex < 0) ptBrIndex = i
      } else if (extractedMkvTracks.some((m) => m.trackIndex === i)) {
        if (firstMkvIndex < 0) firstMkvIndex = i
        if (isPtBr && ptBrIndex < 0) ptBrIndex = i
      }
    }
    return ptBrIndex >= 0
      ? ptBrIndex
      : firstNativeIndex >= 0
        ? firstNativeIndex
        : firstMkvIndex >= 0
          ? firstMkvIndex
          : firstAnyIndex
  }, [isNativeTrack, extractedMkvTracks])

  const updateSubtitleFromTrack = useCallback(() => {
    const overlay = subtitleOverlayRef.current
    const el = videoRef.current
    if (!el || !overlay) return
    overlay.textContent = ''
    for (let i = 0; i < el.textTracks.length; i++) {
      const track = el.textTracks[i]
      if (track.mode !== 'hidden' && track.mode !== 'showing') continue
      const cues = track.activeCues
      if (!cues || cues.length === 0) continue
      const lines = Array.from(cues).map((c) => (c as VTTCue).text)
      const text = lines.join('\n')
      if (subtitleStyle === 'bg') {
        const span = document.createElement('span')
        span.textContent = text
        const r = parseInt(subtitleBgColor.slice(1, 3), 16)
        const g = parseInt(subtitleBgColor.slice(3, 5), 16)
        const b = parseInt(subtitleBgColor.slice(5, 7), 16)
        span.style.background = `rgba(${r},${g},${b},${subtitleBgAlpha})`
        span.style.padding = '0.2em 0.4em'
        span.style.lineHeight = '1.6'
        overlay.appendChild(span)
      } else {
        overlay.textContent = text
      }
      break
    }
  }, [subtitleStyle, subtitleBgColor, subtitleBgAlpha])

  const setSubtitlesWithTrack = useCallback(
    (trackIndex: number) => {
      const el = videoRef.current
      if (!el) return
      const enabled = trackIndex >= 0
      setActiveTrackIndex(trackIndex)
      setSubtitlesEnabled(enabled)
      for (let i = 0; i < el.textTracks.length; i++) {
        el.textTracks[i].mode = enabled && i === trackIndex ? 'hidden' : 'disabled'
      }
      if (enabled) {
        const t = el.textTracks[trackIndex]
        if (t) {
          t.removeEventListener('cuechange', updateSubtitleFromTrack)
          t.addEventListener('cuechange', updateSubtitleFromTrack)
        }
        applySubtitleStyle()
      } else {
        clearSubtitleOverlay()
      }
    },
    [updateSubtitleFromTrack, applySubtitleStyle, clearSubtitleOverlay],
  )

  const runAutoSelectSubtitle = useCallback(() => {
    const idx = findPreferredTrackIndex()
    if (idx >= 0) setSubtitlesWithTrack(idx)
  }, [findPreferredTrackIndex, setSubtitlesWithTrack])

  const loadImportedSrt = useCallback(
    async (filePath: string) => {
      const el = videoRef.current
      if (!el) return
      const content = await readFile(filePath)
      const fileName = filePath.split(/[/\\]/).pop() || 'legenda.srt'
      const vtt = fileName.toLowerCase().endsWith('.srt') ? srtToVtt(content) : content
      const blob = new Blob([vtt], { type: 'text/vtt' })
      const url = URL.createObjectURL(blob)
      const trackEl = document.createElement('track')
      trackEl.kind = 'subtitles'
      trackEl.label = fileName.replace(/\.(srt|vtt)$/i, '')
      trackEl.srclang = 'pt'
      trackEl.src = url
      trackEl.default = false
      el.appendChild(trackEl)
      const idx = Array.from(el.textTracks).indexOf(trackEl.track)
      if (idx >= 0) {
        setImportedSrtTracks((prev) => {
          const next = [
            ...prev.filter((x) => x.filename !== fileName),
            { filename: fileName, trackIndex: idx, trackEl },
          ].sort((a, b) => a.filename.localeCompare(b.filename, 'pt-BR'))
          const hasNativeOrMkv =
            Array.from(el.textTracks).some(isNativeTrack) || extractedMkvTracks.length > 0
          if (!hasNativeOrMkv) {
            setSubtitlesWithTrack(idx)
            setSubtitlesEnabled(true)
          }
          return next
        })
      }
    },
    [setSubtitlesWithTrack, isNativeTrack, extractedMkvTracks],
  )

  const setupSubtitleTrackForVideo = useCallback(
    (_videoName: string) => {
      const el = videoRef.current
      if (!el) return
      clearSubtitleOverlay()
      while (el.querySelector('track')) {
        el.querySelector('track')?.remove()
      }
      for (let i = 0; i < el.textTracks.length; i++) {
        el.textTracks[i].mode = 'disabled'
      }
      setImportedSrtTracks([])
      setExtractedMkvTracks([])
      setActiveTrackIndex(-1)
    },
    [clearSubtitleOverlay],
  )

  const loadEmbeddedSubtitles = useCallback(
    async (filePath: string) => {
      const el = videoRef.current
      if (!el) return
      const ext = filePath.toLowerCase()
      if (
        !ext.endsWith('.mkv') &&
        !ext.endsWith('.mp4') &&
        !ext.endsWith('.webm') &&
        !ext.endsWith('.m4v')
      )
        return
      try {
        const results = await extractEmbeddedSubtitles(filePath)
        if (results.length === 0) return
        const added: ExtractedMkvSubtitle[] = []
        for (const r of results) {
          const blob = new Blob([r.vtt], { type: 'text/vtt' })
          const url = URL.createObjectURL(blob)
          const trackEl = document.createElement('track')
          trackEl.kind = 'subtitles'
          trackEl.label = r.title
          trackEl.srclang = r.language || 'und'
          trackEl.src = url
          trackEl.default = false
          el.appendChild(trackEl)
          const idx = Array.from(el.textTracks).indexOf(trackEl.track)
          if (idx >= 0) {
            added.push({ trackIndex: idx, label: trackEl.label, trackEl })
          }
        }
        if (added.length > 0) {
          setExtractedMkvTracks((prev) =>
            [...prev, ...added].sort((a, b) => a.label.localeCompare(b.label, 'pt-BR')),
          )
          runAutoSelectSubtitle()
        }
      } catch {
        // ffmpeg pode não estar instalado
      }
    },
    [runAutoSelectSubtitle],
  )

  const playByIndex = useCallback(
    (index: number) => {
      if (index < 0 || index >= playlist.length) return
      const item = playlist[index]
      const el = videoRef.current
      if (!el) return

      const isSameVideo = loadedUrlRef.current === item.url
      setCurrentIndex(index)
      setConfigMenuOpen(false)

      if (isSameVideo) {
        // Vídeo já carregado - só dar play, NUNCA setar src de novo (recarrega do início)
        el.play().catch(() => {})
        return
      }

      loadedUrlRef.current = item.url
      currentVideoPathRef.current = item.path
      setActiveTrackIndex(-1)
      setImportedSrtTracks([])
      setupSubtitleTrackForVideo(item.name)
      el.src = item.url
      el.play().catch(() => {})
    },
    [playlist, setupSubtitleTrackForVideo],
  )

  const pendingPlayIndexRef = useRef<number>(-1)

  const selectVideos = useCallback(async () => {
    const paths = await selectVideoFiles()
    if (paths.length === 0) return
    setPlaylist((prev) => {
      const toAdd: PlaylistItem[] = []
      for (const p of paths) {
        const name = p.split(/[/\\]/).pop() || p
        if (prev.some((x) => x.path === p) || toAdd.some((x) => x.path === p)) continue
        toAdd.push({ name, path: p, url: pathToFileUrl(p) })
      }
      const next = [...prev, ...toAdd]
      if (prev.length === 0 && next.length > 0) {
        pendingPlayIndexRef.current = 0
      }
      return next
    })
  }, [setPlaylist])

  const selectFolder = useCallback(async () => {
    const paths = await selectFolderDialog()
    if (paths.length === 0) return
    setPlaylist((prev) => {
      const toAdd: PlaylistItem[] = []
      for (const p of paths) {
        const name = p.split(/[/\\]/).pop() || p
        if (prev.some((x) => x.path === p) || toAdd.some((x) => x.path === p)) continue
        toAdd.push({ name, path: p, url: pathToFileUrl(p) })
      }
      const next = [...prev, ...toAdd]
      if (prev.length === 0 && next.length > 0) {
        pendingPlayIndexRef.current = 0
      }
      return next
    })
  }, [setPlaylist])

  const removeFromPlaylist = useCallback((index: number) => {
    setPlaylist((prev) => {
      if (index < 0 || index >= prev.length) return prev
      const next = prev.filter((_, i) => i !== index)
      setCurrentIndex((curr) => {
        if (curr === index) return next.length > 0 ? Math.min(index, next.length - 1) : -1
        if (curr > index) return curr - 1
        return curr
      })
      return next
    })
  }, [setPlaylist, setCurrentIndex])

  const moveVideoUp = useCallback(
    (index: number) => {
      if (index <= 0) return
      setPlaylist((prev) => {
        const next = [...prev]
        ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
        return next
      })
      setCurrentIndex((curr) =>
        curr === index ? index - 1 : curr === index - 1 ? index : curr
      )
    },
    [setPlaylist, setCurrentIndex]
  )

  const moveVideoDown = useCallback(
    (index: number) => {
      setPlaylist((prev) => {
        if (index < 0 || index >= prev.length - 1) return prev
        const next = [...prev]
        ;[next[index], next[index + 1]] = [next[index + 1], next[index]]
        return next
      })
      setCurrentIndex((curr) =>
        curr === index ? index + 1 : curr === index + 1 ? index : curr
      )
    },
    [setPlaylist, setCurrentIndex]
  )

  const moveVideoToIndex = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return
      setPlaylist((prev) => {
        if (fromIndex >= prev.length || toIndex >= prev.length) return prev
        const next = [...prev]
        const [item] = next.splice(fromIndex, 1)
        next.splice(toIndex, 0, item)
        return next
      })
      setCurrentIndex((curr) => {
        if (curr === fromIndex) return toIndex
        if (fromIndex < curr && toIndex >= curr) return curr - 1
        if (fromIndex > curr && toIndex <= curr) return curr + 1
        return curr
      })
    },
    [setPlaylist, setCurrentIndex]
  )

  const importSubtitles = useCallback(async () => {
    const paths = await selectSubtitleFiles()
    for (const p of paths) {
      await loadImportedSrt(p)
    }
  }, [loadImportedSrt])

  const resetHideTimer = useCallback(() => {
    if (hideControlsTimerRef.current) clearTimeout(hideControlsTimerRef.current)
    if (configMenuOpen) return
    hideControlsTimerRef.current = setTimeout(() => setShowControls(false), HIDE_CONTROLS_DELAY)
  }, [configMenuOpen])

  const handleShowControls = useCallback(() => {
    setShowControls(true)
    resetHideTimer()
  }, [resetHideTimer])

  const hideControls = useCallback(() => {
    if (hideControlsTimerRef.current) clearTimeout(hideControlsTimerRef.current)
    setShowControls(false)
  }, [])

  const toggleControls = useCallback(() => {
    setShowControls((prev) => !prev)
  }, [])

  const togglePlayPause = useCallback((options?: { showControls?: boolean }) => {
    const el = videoRef.current
    if (!el) return
    if (el.paused) {
      if (!el.src && playlist.length > 0) {
        playByIndex(currentIndex >= 0 ? currentIndex : 0)
      } else {
        el.play().catch(() => {})
      }
    } else {
      el.pause()
    }
    if (options?.showControls !== false) {
      handleShowControls()
    }
  }, [playlist.length, currentIndex, playByIndex, handleShowControls])

  useEffect(() => {
    if (pendingPlayIndexRef.current >= 0 && playlist.length > 0) {
      const idx = pendingPlayIndexRef.current
      pendingPlayIndexRef.current = -1
      playByIndex(idx)
    }
  }, [playlist, playByIndex])

  const seek = useCallback((pct: number) => {
    const el = videoRef.current
    if (!el) return
    const d = el.duration
    if (!Number.isFinite(d) || d <= 0) return
    const t = Math.max(0, Math.min(d, pct * d))
    el.currentTime = t
    videoStateRef.current.currentTime = t
    setCurrentTime(t)
  }, [])

  const getMainVideo = useCallback(() => {
    return document.querySelector<HTMLVideoElement>('[data-main-video]')
  }, [])

  const skipBack = useCallback((options?: { showControls?: boolean }) => {
    if (options?.showControls !== false) {
      handleShowControls()
    }
    queueMicrotask(() => {
      const el = getMainVideo() ?? videoRef.current
      if (!el || !el.src) return
      const now = el.currentTime
      const next = Math.max(0, now - SKIP_BACK_SECONDS)
      el.currentTime = next
      videoStateRef.current.currentTime = next
      setCurrentTime(next)
    })
  }, [handleShowControls, getMainVideo])

  const skipForward = useCallback((options?: { showControls?: boolean }) => {
    if (options?.showControls !== false) {
      handleShowControls()
    }
    queueMicrotask(() => {
      const el = getMainVideo() ?? videoRef.current
      if (!el || !el.src) return
      const d = el.duration
      const now = el.currentTime
      if (!Number.isFinite(d) || d <= 0) return
      const next = Math.min(d, now + SKIP_FORWARD_SECONDS)
      el.currentTime = next
      videoStateRef.current.currentTime = next
      setCurrentTime(next)
    })
  }, [handleShowControls, getMainVideo])

  const toggleSubtitles = useCallback((options?: { showControls?: boolean }) => {
    const el = videoRef.current
    if (!el) return
    if (subtitlesEnabled) {
      setSubtitlesWithTrack(-1)
    } else {
      if (activeTrackIndex >= 0) {
        setSubtitlesWithTrack(activeTrackIndex)
      } else {
        const preferred = findPreferredTrackIndex()
        if (preferred >= 0) setSubtitlesWithTrack(preferred)
        else if (importedSrtTracks.length > 0)
          setSubtitlesWithTrack(importedSrtTracks[0].trackIndex)
        else setSubtitlesEnabled(true)
      }
    }
    if (options?.showControls !== false) {
      handleShowControls()
    }
  }, [
    subtitlesEnabled,
    activeTrackIndex,
    findPreferredTrackIndex,
    setSubtitlesWithTrack,
    importedSrtTracks,
    handleShowControls,
  ])

  const setVolumeValue = useCallback(
    (v: number) => {
      setVolume(v)
      if (videoRef.current) videoRef.current.volume = v
      setIsMuted(v === 0)
    },
    [videoRef],
  )

  const setSubtitleFontSizeDelta = useCallback((delta: number) => {
    setSubtitleFontSize((s) => Math.max(SUBTITLE_FONT_MIN, Math.min(SUBTITLE_FONT_MAX, s + delta)))
  }, [])

  const setSubtitleFontSizeValue = useCallback((value: number) => {
    setSubtitleFontSize(Math.max(SUBTITLE_FONT_MIN, Math.min(SUBTITLE_FONT_MAX, value)))
  }, [])

  useEffect(() => {
    saveSubtitleTheme({
      style: subtitleStyle,
      textColor: subtitleTextColor,
      borderSize: subtitleBorderSize,
      bgColor: subtitleBgColor,
      bgAlpha: subtitleBgAlpha,
      fontSize: subtitleFontSize,
    })
  }, [
    subtitleStyle,
    subtitleTextColor,
    subtitleBorderSize,
    subtitleBgColor,
    subtitleBgAlpha,
    subtitleFontSize,
  ])

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    const onTimeUpdate = () => {
      const t = el.currentTime
      videoStateRef.current.currentTime = t
      if (!isDraggingTimelineRef.current) setCurrentTime(t)
    }
    const onLoadedMetadata = () => {
      const d = el.duration
      videoStateRef.current.duration = d
      setDuration(d)
      const path = currentVideoPathRef.current
      if (path) {
        const ext = path.toLowerCase()
        if (
          ext.endsWith('.mkv') ||
          ext.endsWith('.mp4') ||
          ext.endsWith('.webm') ||
          ext.endsWith('.m4v')
        ) {
          void loadEmbeddedSubtitles(path)
        } else {
          requestAnimationFrame(() => runAutoSelectSubtitle())
        }
      } else {
        requestAnimationFrame(() => runAutoSelectSubtitle())
      }
    }
    const onPlay = () => setIsPlaying(true)
    const onPause = () => setIsPlaying(false)
    const onLoadStart = () => {
      videoStateRef.current = { currentTime: 0, duration: 0 }
      clearSubtitleOverlay()
    }
    const onAddTrack = () => requestAnimationFrame(() => runAutoSelectSubtitle())
    el.addEventListener('timeupdate', onTimeUpdate)
    el.addEventListener('loadedmetadata', onLoadedMetadata)
    el.textTracks.addEventListener('addtrack', onAddTrack)
    el.addEventListener('play', onPlay)
    el.addEventListener('pause', onPause)
    el.addEventListener('loadstart', onLoadStart)
    return () => {
      el.removeEventListener('timeupdate', onTimeUpdate)
      el.removeEventListener('loadedmetadata', onLoadedMetadata)
      el.removeEventListener('play', onPlay)
      el.removeEventListener('pause', onPause)
      el.removeEventListener('loadstart', onLoadStart)
      el.textTracks.removeEventListener('addtrack', onAddTrack)
    }
  }, [clearSubtitleOverlay, runAutoSelectSubtitle, loadEmbeddedSubtitles])

  useEffect(() => {
    applySubtitleStyle()
  }, [applySubtitleStyle, subtitleFontSize])

  useEffect(() => {
    if (subtitlesEnabled && activeTrackIndex >= 0) {
      updateSubtitleFromTrack()
    }
  }, [
    subtitleStyle,
    subtitleBgColor,
    subtitleBgAlpha,
    subtitlesEnabled,
    activeTrackIndex,
    updateSubtitleFromTrack,
  ])

  return {
    playlist,
    currentIndex,
    currentItem: playlist[currentIndex] || null,
    isPlaying,
    currentTime,
    duration,
    formatTime,
    volume,
    isMuted,
    setVolume: setVolumeValue,
    subtitlesEnabled,
    subtitleFontSize,
    subtitleStyle,
    subtitleTextColor,
    subtitleBorderSize,
    subtitleBgColor,
    subtitleBgAlpha,
    setSubtitleStyle,
    setSubtitleTextColor,
    setSubtitleBorderSize,
    setSubtitleBgColor,
    setSubtitleBgAlpha,
    activeTrackIndex,
    importedSrtTracks,
    showControls,
    configMenuOpen,
    setConfigMenuOpen,
    skipBack,
    skipForward,
    togglePlayPause,
    seek,
    toggleSubtitles,
    setSubtitlesWithTrack,
    findPreferredTrackIndex,
    getOrderedSubtitleTracks,
    loadImportedSrt,
    importSubtitles,
    selectVideos,
    selectFolder,
    removeFromPlaylist,
    moveVideoUp,
    moveVideoDown,
    moveVideoToIndex,
    playByIndex,
    handleShowControls,
    hideControls,
    resetHideTimer,
    toggleControls,
    setSubtitleFontSizeDelta,
    setSubtitleFontSizeValue,
    isDraggingTimelineRef,
    updateSubtitleFromTrack,
    clearSubtitleOverlay,
    applySubtitleStyle,
    videoRef,
    subtitleOverlayRef,
  }
}
