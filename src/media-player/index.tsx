import { useCallback, useEffect, useRef, useState } from 'react';
import { VideoSection } from '@app/media-player/components/VideoSection';
import { Playlist } from '@app/media-player/components/Playlist';
import { useVideoPlayer } from '@app/media-player/hooks/useVideoPlayer';
import { onShortcut } from '@app/services/media-player/media-player.ipc-renderer';
import '@app/media-player/styles/player.css';

const VOLUME_STEP = 0.05;

interface MediaPlayerProps {
  hideHeader?: boolean
}

export function MediaPlayer({ hideHeader = false }: MediaPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const subtitleOverlayRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const player = useVideoPlayer(videoRef, subtitleOverlayRef);

  const toggleFullscreen = useCallback(() => {
    const el = document.querySelector('[data-video-wrapper]') as HTMLElement;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  // Atalhos via IPC (menu do Electron) - funcionam mesmo com foco em outros elementos
  useEffect(() => {
    const unsubscribe = onShortcut((action) => {
      const video = videoRef.current;
      if (!video) return;
      switch (action) {
        case 'playPause':
          player.hideControls();
          if (video.src) player.togglePlayPause({ showControls: false });
          break;
        case 'prev':
          if (player.playlist.length === 0) break;
          player.hideControls();
          if (player.currentIndex > 0) player.playByIndex(player.currentIndex - 1);
          else video.currentTime = 0;
          break;
        case 'next':
          if (player.playlist.length === 0) break;
          player.hideControls();
          if (player.currentIndex < player.playlist.length - 1) player.playByIndex(player.currentIndex + 1);
          else video.currentTime = 0;
          break;
        case 'skipBack':
          player.hideControls();
          player.skipBack({ showControls: false });
          break;
        case 'skipForward':
          player.hideControls();
          player.skipForward({ showControls: false });
          break;
        case 'volumeUp':
          player.hideControls();
          player.setVolume(Math.min(1, video.volume + VOLUME_STEP));
          break;
        case 'volumeDown':
          player.hideControls();
          player.setVolume(Math.max(0, video.volume - VOLUME_STEP));
          break;
        case 'toggleSubtitles':
          player.hideControls();
          player.toggleSubtitles({ showControls: false });
          break;
        case 'fontMinus':
          player.hideControls();
          player.setSubtitleFontSizeDelta(-0.15);
          break;
        case 'fontPlus':
          player.hideControls();
          player.setSubtitleFontSizeDelta(0.15);
          break;
        case 'fullscreen':
          player.hideControls();
          toggleFullscreen();
          break;
      }
    });
    return unsubscribe;
  }, [player, toggleFullscreen]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      switch (e.key) {
        case ' ':
          e.preventDefault();
          player.hideControls();
          if (video.src) player.togglePlayPause({ showControls: false });
          break;
        case 'q':
        case 'Q':
          e.preventDefault();
          if (player.playlist.length === 0) break;
          player.hideControls();
          if (player.currentIndex > 0) {
            player.playByIndex(player.currentIndex - 1);
          } else {
            video.currentTime = 0;
          }
          break;
        case 'e':
        case 'E':
          e.preventDefault();
          if (player.playlist.length === 0) break;
          player.hideControls();
          if (player.currentIndex < player.playlist.length - 1) {
            player.playByIndex(player.currentIndex + 1);
          } else {
            video.currentTime = 0;
          }
          break;
        case 'ArrowUp':
          e.preventDefault();
          player.hideControls();
          player.setVolume(Math.min(1, video.volume + VOLUME_STEP));
          break;
        case 'ArrowDown':
          e.preventDefault();
          player.hideControls();
          player.setVolume(Math.max(0, video.volume - VOLUME_STEP));
          break;
        case 'ArrowLeft':
          e.preventDefault();
          player.hideControls();
          player.skipBack({ showControls: false }); // volta 5 segundos
          break;
        case 'ArrowRight':
          e.preventDefault();
          player.hideControls();
          player.skipForward({ showControls: false }); // avança 15 segundos
          break;
        case 'k':
        case 'K':
          e.preventDefault();
          player.hideControls();
          player.toggleSubtitles({ showControls: false });
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          player.hideControls();
          toggleFullscreen();
          break;
        case 'c':
        case 'C':
          e.preventDefault();
          player.toggleControls();
          break;
        case '1':
          e.preventDefault();
          player.hideControls();
          player.setSubtitleFontSizeDelta(-0.15);
          break;
        case '2':
          e.preventDefault();
          player.hideControls();
          player.setSubtitleFontSizeDelta(0.15);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [player, toggleFullscreen]);

  return (
    <div
      className={`flex flex-col text-[#e4e4e7] font-['Outfit',system-ui,sans-serif] antialiased ${hideHeader ? '' : 'min-h-screen'}`}
      ref={wrapperRef}
    >
      {!hideHeader && (
        <header className="flex items-center px-6 py-4 bg-[#0d0d12] border-b border-white/5">
          <h1 className="text-2xl font-semibold">VidWave</h1>
        </header>
      )}
      <div className="flex flex-1 max-w-[1400px] w-full mx-auto p-6 gap-6">
        <VideoSection
          player={player}
          isFullscreen={isFullscreen}
          onFullscreenToggle={toggleFullscreen}
        />
        <Playlist player={player} />
      </div>
    </div>
  );
}
