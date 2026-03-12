import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { PlaylistItem } from '@app/media-player/types'
import { pathToFileUrl } from '@app/media-player/utils'
import { getPlaylist, savePlaylist } from '@app/services/media-player/media-player.ipc-renderer'

interface PlaylistContextValue {
  playlist: PlaylistItem[]
  setPlaylist: React.Dispatch<React.SetStateAction<PlaylistItem[]>>
  currentIndex: number
  setCurrentIndex: React.Dispatch<React.SetStateAction<number>>
}

const PlaylistContext = createContext<PlaylistContextValue | null>(null)

function itemsToPersist(items: PlaylistItem[]): { name: string; path: string }[] {
  return items.map(({ name, path }) => ({ name, path }))
}

function persistToItems(raw: { name: string; path: string }[]): PlaylistItem[] {
  if (!Array.isArray(raw)) return []
  return raw.map(({ name, path }) => ({
    name: name || path.split(/[/\\]/).pop() || 'vídeo',
    path,
    url: pathToFileUrl(path),
  }))
}

export function PlaylistProvider({ children }: { children: React.ReactNode }) {
  const [playlist, setPlaylistState] = useState<PlaylistItem[]>([])
  const [currentIndex, setCurrentIndex] = useState(-1)
  const [loaded, setLoaded] = useState(false)

  const loadPlaylist = useCallback(async () => {
    try {
      const raw = await getPlaylist()
      const items = persistToItems(raw)
      setPlaylistState(items)
    } catch {
      // usa lista vazia em caso de erro
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    loadPlaylist()
  }, [loadPlaylist])

  const setPlaylist = useCallback(
    (action: React.SetStateAction<PlaylistItem[]>) => {
      setPlaylistState((prev) => {
        const next = typeof action === 'function' ? action(prev) : action
        if (loaded) {
          const toSave = itemsToPersist(next)
          savePlaylist(toSave).catch(() => {})
        }
        return next
      })
    },
    [loaded]
  )

  const value: PlaylistContextValue = {
    playlist,
    setPlaylist,
    currentIndex,
    setCurrentIndex,
  }

  return <PlaylistContext.Provider value={value}>{children}</PlaylistContext.Provider>
}

export function usePlaylist() {
  const ctx = useContext(PlaylistContext)
  if (!ctx) throw new Error('usePlaylist deve ser usado dentro de PlaylistProvider')
  return ctx
}
