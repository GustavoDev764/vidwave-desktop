import React, { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import type { UseVideoPlayerReturn } from '@app/media-player/hooks/useVideoPlayer';
import { ControlIcons } from '@app/media-player/components/ControlIcons';
import { SubtitleTrackSelect } from '@app/media-player/components/SubtitleTrackSelect';
import {
  getFileStats,
  getVideoCodec,
} from '@app/services/media-player/media-player.ipc-renderer';

function formatDurationHms(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0s';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const parts: string[] = [];
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  parts.push(`${s}s`);
  return parts.join(' ') || '0s';
}

function formatSizeGb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 GB';
  const gb = bytes / (1024 * 1024 * 1024);
  return `${gb.toFixed(2)} GB`;
}

interface VideoSectionProps {
  player: UseVideoPlayerReturn;
  isFullscreen: boolean;
  onFullscreenToggle: () => void;
}

export function VideoSection({ player, isFullscreen, onFullscreenToggle }: VideoSectionProps) {
  const {
    currentItem,
    isPlaying,
    currentTime,
    duration,
    formatTime,
    volume,
    isMuted,
    setVolume,
    subtitlesEnabled,
    subtitleStyle,
    setSubtitleStyle,
    subtitleTextColor,
    setSubtitleTextColor,
    subtitleBorderSize,
    setSubtitleBorderSize,
    subtitleBgColor,
    setSubtitleBgColor,
    subtitleBgAlpha,
    setSubtitleBgAlpha,
    setSubtitleFontSizeDelta,
    showControls,
    configMenuOpen,
    setConfigMenuOpen,
    skipBack,
    skipForward,
    togglePlayPause,
    seek,
    toggleSubtitles,
    setSubtitlesWithTrack,
    getOrderedSubtitleTracks,
    activeTrackIndex,
    handleShowControls,
    resetHideTimer,
    importSubtitles,
    videoRef,
    subtitleOverlayRef,
    isDraggingTimelineRef,
  } = player;

  const wrapperRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const configBtnRef = useRef<HTMLButtonElement>(null);
  const configMenuRef = useRef<HTMLDivElement>(null);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [fileSize, setFileSize] = useState<number | null>(null);

  const handleVideoError = useCallback(
    async (e: React.SyntheticEvent<HTMLVideoElement, Event>) => {
      const path = currentItem?.path;
      if (!path) return;
      const video = e.currentTarget;
      const mediaError = video?.error;
      const code = mediaError?.code;
      const msg = mediaError?.message ?? '';
      const codec = await getVideoCodec(path);
      const unsupportedCodecs = ['hevc', 'h265'];
      const isUnsupported = codec && unsupportedCodecs.includes(codec.toLowerCase());

      // MEDIA_ERR_ABORTED=1, MEDIA_ERR_NETWORK=2, MEDIA_ERR_DECODE=3, MEDIA_ERR_SRC_NOT_SUPPORTED=4
      const errLabels: Record<number, string> = {
        1: 'reprodução abortada',
        2: 'erro de rede/carregamento',
        3: 'erro ao decodificar',
        4: 'formato não suportado',
      };
      const errLabel = errLabels[code ?? 0] ?? `erro ${code ?? '?'}`;
      console.warn('[VidWave] Erro no vídeo:', { code, msg, codec, path, errLabel });

      if (isUnsupported) {
        toast.error(
          `Este vídeo usa o codec ${codec?.toUpperCase()} (H.265/HEVC), que não é suportado pelo player. ` +
            'Converta o vídeo para H.264 (MP4) usando o ffmpeg ou outra ferramenta.',
          { autoClose: 8000 }
        );
      } else if (codec?.toLowerCase() === 'h264') {
        toast.error(
          `Vídeo H.264 não carregou (${errLabel}). O codec é suportado — pode ser problema no arquivo ou na estrutura do MP4. ` +
            'Tente: ffmpeg -i arquivo.mp4 -c copy -movflags +faststart saida.mp4',
          { autoClose: 10000 }
        );
      } else {
        toast.error(
          `Não foi possível reproduzir o vídeo (${errLabel}). ${codec ? `Codec: ${codec}` : ''}`
        );
      }
    },
    [currentItem?.path]
  );

  useEffect(() => {
    if (!currentItem?.path) {
      setFileSize(null);
      return;
    }
    let cancelled = false;
    getFileStats(currentItem.path)
      .then((stats) => {
        if (!cancelled && stats) setFileSize(stats.size);
        else if (!cancelled) setFileSize(null);
      })
      .catch(() => {
        if (!cancelled) setFileSize(null);
      });
    return () => {
      cancelled = true;
    };
  }, [currentItem?.path]);

  const handleTimelineInteraction = useCallback(
    (clientX: number) => {
      if (!timelineRef.current) return;
      const rect = timelineRef.current.getBoundingClientRect();
      const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      seek(pct);
    },
    [seek]
  );

  const handleTimelineMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      isDraggingTimelineRef.current = true;
      handleTimelineInteraction(e.clientX);
    },
    [handleTimelineInteraction, isDraggingTimelineRef]
  );

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (isDraggingTimelineRef.current) handleTimelineInteraction(e.clientX);
    };
    const onMouseUp = () => {
      isDraggingTimelineRef.current = false;
    };
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
  }, [handleTimelineInteraction, isDraggingTimelineRef]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        configMenuOpen &&
        configMenuRef.current &&
        !configMenuRef.current.contains(target) &&
        configBtnRef.current &&
        !configBtnRef.current.contains(target)
      ) {
        setConfigMenuOpen(false);
        setThemeMenuOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [configMenuOpen, setConfigMenuOpen]);

  const pct = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <div
        ref={wrapperRef}
        data-video-wrapper
        className={`relative bg-black rounded-xl overflow-visible aspect-video ${
          !showControls ? 'controls-hidden' : ''
        }`}
        onMouseMove={handleShowControls}
        onMouseLeave={() => {
          if (!configMenuOpen && !isDraggingTimelineRef.current) {
            resetHideTimer();
          }
        }}
      >
        <div className="absolute inset-0 rounded-xl overflow-hidden">
          <video
            ref={videoRef as React.Ref<HTMLVideoElement>}
            data-main-video
            preload="metadata"
            className="w-full h-full block"
            onError={handleVideoError}
          />
          <div
            ref={subtitleOverlayRef as React.Ref<HTMLDivElement>}
            className={`subtitle-overlay absolute bottom-20 left-0 right-0 px-6 text-center text-lg leading-relaxed pointer-events-none min-h-[3em] z-[5] transition-[bottom] duration-300 ${
              !showControls ? '!bottom-5' : ''
            }`}
          />
          <div
            className={`absolute top-0 left-0 right-0 py-3 px-5 bg-gradient-to-b from-black/70 to-transparent text-white text-sm font-medium transition-opacity whitespace-nowrap overflow-hidden text-ellipsis pointer-events-none ${
              !showControls ? 'opacity-0' : ''
            }`}
          >
            {currentItem?.name ?? ''}
          </div>
        </div>
        <div
          className={`absolute bottom-0 left-0 right-0 py-2 px-4 pb-4 bg-gradient-to-t from-black/95 to-transparent transition-opacity z-10 ${
            !showControls ? 'opacity-0' : ''
          }`}
        >
          <div className="flex items-center gap-3 mb-3 w-full">
            <span className="text-sm text-white/90 tabular-nums min-w-[3.5em]">
              {formatTime(currentTime)}
            </span>
            <div
              ref={timelineRef}
              className="flex-1 relative h-6 flex items-center cursor-pointer select-none"
              role="slider"
              aria-label="Posição do vídeo"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={duration > 0 ? Math.round((currentTime / duration) * 100) : 0}
              onMouseDown={handleTimelineMouseDown}
            >
              <div className="w-full h-1.5 bg-white/30 rounded-sm relative">
                <div
                  className="h-full bg-indigo-500 rounded-sm pointer-events-none transition-[width]"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div
                className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-white rounded-full shadow-md pointer-events-none transition-[left]"
                style={{ left: `${pct}%` }}
              />
            </div>
            <span className="text-sm text-white/90 tabular-nums min-w-[3.5em]">
              {formatTime(duration)}
            </span>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                skipBack()
              }}
              title="Voltar 5 segundos"
              className="w-11 h-11 rounded-xl bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors backdrop-blur-sm [&_svg]:!text-white"
            >
              {ControlIcons.backward}
            </button>
            <button
              type="button"
              onClick={() => togglePlayPause()}
              title="Play / Pausar"
              className="w-[52px] h-[52px] rounded-xl bg-white/20 text-white flex items-center justify-center hover:bg-white/30 transition-colors backdrop-blur-sm [&_svg]:!text-white"
            >
              {isPlaying ? ControlIcons.pause : ControlIcons.play}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                skipForward()
              }}
              title="Avançar 15 segundos"
              className="w-11 h-11 rounded-xl bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors backdrop-blur-sm [&_svg]:!text-white"
            >
              {ControlIcons.forward}
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVolume(isMuted ? 1 : 0)}
                title="Volume"
                className="w-11 h-11 rounded-xl bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors backdrop-blur-sm [&_svg]:!text-white"
              >
                {isMuted ? ControlIcons.volumeMute : ControlIcons.volumeHigh}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="video-range-input"
              />
            </div>
            <div className="flex items-center gap-2 relative">
              <button
                type="button"
                onClick={() => toggleSubtitles()}
                title="Legendas"
                className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors backdrop-blur-sm ${
                  subtitlesEnabled
                    ? 'bg-white/25 text-white hover:bg-white/30 [&_svg]:!text-white'
                    : 'bg-white/10 text-white hover:bg-white/20 [&_svg]:!text-white'
                }`}
              >
                {subtitlesEnabled ? ControlIcons.subtitles : ControlIcons.subtitlesOff}
              </button>
              <button
                ref={configBtnRef}
                type="button"
                onClick={() => setConfigMenuOpen(!configMenuOpen)}
                title="Configurar legendas"
                className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors backdrop-blur-sm [&_svg]:!text-white"
              >
                {ControlIcons.settings}
              </button>
              {configMenuOpen && (
                <div
                  ref={configMenuRef}
                  className="absolute bottom-full right-0 mb-2 min-w-[260px] max-w-[320px] flex flex-col bg-gradient-to-b from-[#1a1a22] to-[#0f0f14] border border-white/10 rounded-xl shadow-2xl z-[100]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-4 py-3.5 text-white font-semibold border-b border-white/5 bg-white/5">
                    Configuração
                  </div>
                  <button
                    type="button"
                    onClick={importSubtitles}
                    className="px-4 py-2.5 text-white/90 text-sm text-left hover:bg-white/10 hover:text-white transition-colors border-none bg-transparent w-full"
                  >
                    Importar SRT
                  </button>
                  <div className="px-4 py-3 border-b border-white/5">
                    <label className="block text-xs text-white/60 uppercase tracking-wider mb-2">
                      Legenda
                    </label>
                    <SubtitleTrackSelect
                      options={getOrderedSubtitleTracks()}
                      value={activeTrackIndex}
                      onChange={(idx) => setSubtitlesWithTrack(idx)}
                      placeholder="Buscar legenda..."
                    />
                  </div>
                  <div className="border-b border-white/5">
                    <button
                      type="button"
                      onClick={() => setThemeMenuOpen((v) => !v)}
                      className="w-full px-4 py-3 text-left text-white/90 text-sm hover:bg-white/10 hover:text-white transition-colors flex items-center justify-between"
                    >
                      <span>Tema</span>
                      <span className="text-white/60">{themeMenuOpen ? '▼' : '▶'}</span>
                    </button>
                    {themeMenuOpen && (
                      <div className="px-4 pb-4 pt-1 space-y-4 bg-black/20">
                        <div>
                          <label className="block text-xs text-white/60 uppercase tracking-wider mb-2">
                            Estilo de legenda
                          </label>
                          <select
                            value={subtitleStyle}
                            onChange={(e) => setSubtitleStyle(e.target.value as 'border' | 'bg')}
                            className="w-full py-1.5 px-3 rounded-lg border border-white/30 bg-black/50 text-white text-sm cursor-pointer"
                          >
                            <option value="border">Com borda</option>
                            <option value="bg">Com fundo</option>
                          </select>
                        </div>
                        {subtitleStyle === 'border' ? (
                          <>
                            <div>
                              <label className="block text-xs text-white/60 uppercase tracking-wider mb-1">
                                Tamanho da borda
                              </label>
                              <input
                                type="number"
                                min={1}
                                max={5}
                                value={subtitleBorderSize}
                                onChange={(e) =>
                                  setSubtitleBorderSize(
                                    Math.max(1, Math.min(5, Number(e.target.value) || 1)),
                                  )
                                }
                                className="w-full py-1.5 px-3 rounded-lg border border-white/30 bg-black/50 text-white text-sm"
                              />
                            </div>
                            <div>
                              <label className="block text-xs text-white/60 uppercase tracking-wider mb-1">
                                Cor do texto
                              </label>
                              <div className="flex gap-2 items-center">
                                <input
                                  type="color"
                                  value={subtitleTextColor}
                                  onChange={(e) => setSubtitleTextColor(e.target.value)}
                                  className="w-10 h-9 rounded cursor-pointer border border-white/30 bg-black/50"
                                />
                                <input
                                  type="text"
                                  value={subtitleTextColor}
                                  onChange={(e) => setSubtitleTextColor(e.target.value)}
                                  className="flex-1 py-1.5 px-3 rounded-lg border border-white/30 bg-black/50 text-white text-sm"
                                />
                              </div>
                            </div>
                          </>
                        ) : (
                          <>
                            <div>
                              <label className="block text-xs text-white/60 uppercase tracking-wider mb-1">
                                Cor do texto
                              </label>
                              <div className="flex gap-2 items-center">
                                <input
                                  type="color"
                                  value={subtitleTextColor}
                                  onChange={(e) => setSubtitleTextColor(e.target.value)}
                                  className="w-10 h-9 rounded cursor-pointer border border-white/30 bg-black/50"
                                />
                                <input
                                  type="text"
                                  value={subtitleTextColor}
                                  onChange={(e) => setSubtitleTextColor(e.target.value)}
                                  className="flex-1 py-1.5 px-3 rounded-lg border border-white/30 bg-black/50 text-white text-sm"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-xs text-white/60 uppercase tracking-wider mb-1">
                                Cor do fundo
                              </label>
                              <div className="flex gap-2 items-center">
                                <input
                                  type="color"
                                  value={subtitleBgColor}
                                  onChange={(e) => setSubtitleBgColor(e.target.value)}
                                  className="w-10 h-9 rounded cursor-pointer border border-white/30 bg-black/50"
                                />
                                <input
                                  type="text"
                                  value={subtitleBgColor}
                                  onChange={(e) => setSubtitleBgColor(e.target.value)}
                                  className="flex-1 py-1.5 px-3 rounded-lg border border-white/30 bg-black/50 text-white text-sm"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-xs text-white/60 uppercase tracking-wider mb-1">
                                Opacidade do fundo
                              </label>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={Math.round(subtitleBgAlpha * 100)}
                                onChange={(e) =>
                                  setSubtitleBgAlpha(Number(e.target.value) / 100)
                                }
                                className="w-full video-range-input"
                              />
                              <span className="text-xs text-white/60">
                                {Math.round(subtitleBgAlpha * 100)}%
                              </span>
                            </div>
                          </>
                        )}
                        <div>
                          <label className="block text-xs text-white/60 uppercase tracking-wider mb-1">
                            Tamanho da legenda
                          </label>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setSubtitleFontSizeDelta(-0.15)}
                              className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors backdrop-blur-sm [&_svg]:!text-white"
                              title="Diminuir"
                            >
                              {ControlIcons.fontSizeDecrease}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSubtitleFontSizeDelta(0.15)}
                              className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors backdrop-blur-sm [&_svg]:!text-white"
                              title="Aumentar"
                            >
                              {ControlIcons.fontSizeIncrease}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
              <select
                value={subtitleStyle}
                onChange={(e) => setSubtitleStyle(e.target.value as 'border' | 'bg')}
                title="Estilo"
                className="py-1.5 px-3 rounded-lg border border-white/30 bg-black/50 text-white text-sm cursor-pointer"
              >
                <option value="border">Borda</option>
                <option value="bg">Fundo</option>
              </select>
              <button
                type="button"
                onClick={() => setSubtitleFontSizeDelta(-0.15)}
                title="Diminuir legenda"
                className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors backdrop-blur-sm [&_svg]:!text-white"
              >
                {ControlIcons.fontSizeDecrease}
              </button>
              <button
                type="button"
                onClick={() => setSubtitleFontSizeDelta(0.15)}
                title="Aumentar legenda"
                className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors backdrop-blur-sm [&_svg]:!text-white"
              >
                {ControlIcons.fontSizeIncrease}
              </button>
            </div>
            <button
              type="button"
              onClick={onFullscreenToggle}
              title="Tela cheia"
              className="ml-auto w-11 h-11 rounded-xl bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors backdrop-blur-sm [&_svg]:!text-white"
            >
              {isFullscreen ? ControlIcons.fullscreenExit : ControlIcons.fullscreen}
            </button>
          </div>
        </div>
      </div>
      {currentItem && (
        <div className="mt-4 p-5 bg-[#16161d] rounded-xl">
          <h3 className="text-sm font-semibold mb-4 text-[#71717a]">Informações do vídeo</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-[#71717a] block text-xs uppercase tracking-wider mb-1">Nome</span>
              <span className="text-white truncate block" title={currentItem.name}>
                {currentItem.name}
              </span>
            </div>
            <div>
              <span className="text-[#71717a] block text-xs uppercase tracking-wider mb-1">Tamanho</span>
              <span className="text-white">{fileSize != null ? formatSizeGb(fileSize) : '—'}</span>
            </div>
            <div>
              <span className="text-[#71717a] block text-xs uppercase tracking-wider mb-1">Duração</span>
              <span className="text-white">{formatDurationHms(duration)}</span>
            </div>
            <div className="sm:col-span-2">
              <span className="text-[#71717a] block text-xs uppercase tracking-wider mb-1">Local</span>
              <span className="text-white/90 text-xs break-all" title={currentItem.path}>
                {currentItem.path}
              </span>
            </div>
          </div>
        </div>
      )}
      <div className="mt-4 p-5 bg-[#16161d] rounded-xl">
        <h3 className="text-sm font-semibold mb-4 text-[#71717a]">Atalhos de teclado</h3>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-x-6 gap-y-2 text-sm">
          <div className="flex items-center gap-2">
            <span className="py-0.5 px-2 bg-[#1e1e28] rounded-md font-medium min-w-[2.2em] text-center">
              Espaço
            </span>
            Pausar / Retomar
          </div>
          <div className="flex items-center gap-2">
            <span className="py-0.5 px-2 bg-[#1e1e28] rounded-md font-medium min-w-[2.2em] text-center">↑</span>
            Aumentar volume
          </div>
          <div className="flex items-center gap-2">
            <span className="py-0.5 px-2 bg-[#1e1e28] rounded-md font-medium min-w-[2.2em] text-center">↓</span>
            Diminuir volume
          </div>
          <div className="flex items-center gap-2">
            <span className="py-0.5 px-2 bg-[#1e1e28] rounded-md font-medium min-w-[2.2em] text-center">←</span>
            Voltar 5 segundos
          </div>
          <div className="flex items-center gap-2">
            <span className="py-0.5 px-2 bg-[#1e1e28] rounded-md font-medium min-w-[2.2em] text-center">→</span>
            Avançar 15 segundos
          </div>
          <div className="flex items-center gap-2">
            <span className="py-0.5 px-2 bg-[#1e1e28] rounded-md font-medium min-w-[2.2em] text-center">Q</span>
            Vídeo anterior
          </div>
          <div className="flex items-center gap-2">
            <span className="py-0.5 px-2 bg-[#1e1e28] rounded-md font-medium min-w-[2.2em] text-center">E</span>
            Próximo vídeo
          </div>
          <div className="flex items-center gap-2">
            <span className="py-0.5 px-2 bg-[#1e1e28] rounded-md font-medium min-w-[2.2em] text-center">K</span>
            Legendas on/off
          </div>
          <div className="flex items-center gap-2">
            <span className="py-0.5 px-2 bg-[#1e1e28] rounded-md font-medium min-w-[2.2em] text-center">F</span>
            Tela cheia
          </div>
          <div className="flex items-center gap-2">
            <span className="py-0.5 px-2 bg-[#1e1e28] rounded-md font-medium min-w-[2.2em] text-center">C</span>
            Ocultar / Mostrar controles
          </div>
        </div>
      </div>
    </div>
  );
}
