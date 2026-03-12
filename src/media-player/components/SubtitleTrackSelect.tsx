import { useMemo, useState, useRef, useEffect } from 'react'
import type { SubtitleTrackOption } from '@app/media-player/types'

interface SubtitleTrackSelectProps {
  options: SubtitleTrackOption[]
  value: number
  onChange: (trackIndex: number) => void
  disabled?: boolean
  placeholder?: string
}

export function SubtitleTrackSelect({
  options,
  value,
  onChange,
  disabled = false,
  placeholder = 'Buscar legenda...',
}: SubtitleTrackSelectProps) {
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)

  const filtered = useMemo(() => {
    if (!search.trim()) return options
    const q = search.toLowerCase().trim()
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.isNative ? 'nativa' : 'importado').includes(q),
    )
  }, [options, search])

  const selectedLabel = useMemo(() => {
    if (value < 0) return 'Nenhuma'
    const o = options.find((x) => x.trackIndex === value)
    if (!o) return 'Nenhuma'
    if (o.isNative) return o.label
    if (o.isFromMkv) return `🎬 ${o.label}`
    return `📎 ${o.label}`
  }, [options, value])

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('click', onOutside)
    return () => document.removeEventListener('click', onOutside)
  }, [])

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="w-full py-1.5 px-3 rounded-lg border border-white/30 bg-black/50 text-white text-sm cursor-pointer text-left truncate disabled:opacity-50"
      >
        {selectedLabel}
      </button>
      {open && (
        <div className="absolute top-full left-0 right-0 mt-1 rounded-lg border border-white/20 bg-[#1a1a22] shadow-xl z-[200] overflow-hidden">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={placeholder}
            className="w-full py-2 px-3 bg-black/30 text-white text-sm border-b border-white/10 outline-none"
          />
          <ul className="max-h-48 overflow-y-auto">
            <li>
              <button
                type="button"
                onClick={() => {
                  onChange(-1)
                  setOpen(false)
                }}
                className={`w-full py-2 px-3 text-left text-sm hover:bg-white/10 ${
                  value < 0 ? 'bg-indigo-500/30 text-indigo-300' : 'text-white/90'
                }`}
              >
                Nenhuma
              </button>
            </li>
            {filtered.map((opt) => (
              <li key={`${opt.trackIndex}-${opt.label}`}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.trackIndex)
                    setOpen(false)
                  }}
                  className={`w-full py-2 px-3 text-left text-sm hover:bg-white/10 ${
                    value === opt.trackIndex
                      ? 'bg-indigo-500/30 text-indigo-300'
                      : 'text-white/90'
                  }`}
                >
                  {opt.isNative ? opt.label : opt.isFromMkv ? `🎬 ${opt.label}` : `📎 ${opt.label}`}
                </button>
              </li>
            ))}
            {filtered.length === 0 && (
              <li className="py-3 px-3 text-white/50 text-sm">Nenhuma legenda encontrada</li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
