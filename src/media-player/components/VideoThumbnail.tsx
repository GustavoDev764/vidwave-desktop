import { useRef, useState } from 'react'

/** Retorna o segundo ideal para thumbnail conforme a duração do vídeo */
function getThumbnailSecond(duration: number): number {
  if (duration >= 300) return 300 // 5 min
  if (duration >= 180) return 180 // 3 min
  if (duration >= 120) return 120 // 2 min
  if (duration >= 60) return 60 // 1 min
  if (duration >= 30) return 30
  if (duration >= 15) return 15
  if (duration >= 10) return 10
  if (duration >= 5) return 5
  return 1
}

interface VideoThumbnailProps {
  src: string
  alt: string
  className?: string
}

export function VideoThumbnail({ src, alt, className = '' }: VideoThumbnailProps) {
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)

  if (!src) {
    return (
      <div
        className={`flex-shrink-0 w-14 h-10 bg-[#1e1e28] rounded flex items-center justify-center ${className}`}
      >
        <PlayIcon />
      </div>
    )
  }

  if (error) {
    return (
      <div
        className={`flex-shrink-0 w-14 h-10 bg-[#1e1e28] rounded flex items-center justify-center ${className}`}
      >
        <PlayIcon />
      </div>
    )
  }

  return (
    <div
      className={`flex-shrink-0 w-14 h-10 rounded overflow-hidden bg-[#1e1e28] relative ${className}`}
    >
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center">
          <PlayIcon />
        </div>
      )}
      <video
        ref={videoRef}
        src={src}
        muted
        preload="auto"
        playsInline
        aria-label={alt}
        className="w-full h-full object-cover"
        onLoadedMetadata={() => {
          const v = videoRef.current
          if (!v) return
          const d = v.duration
          if (Number.isFinite(d) && d > 0) {
            v.currentTime = Math.min(getThumbnailSecond(d), d)
          } else {
            setLoaded(true) // vídeo sem duração válida: usa primeiro frame
          }
        }}
        onSeeked={() => setLoaded(true)}
        onError={() => setError(true)}
      />
    </div>
  )
}

function PlayIcon() {
  return (
    <svg className="w-5 h-5 text-white/50" viewBox="0 0 24 24" fill="currentColor">
      <path d="M8 5v14l11-7z" />
    </svg>
  )
}
