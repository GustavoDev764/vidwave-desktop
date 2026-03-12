export interface PlaylistItem {
  name: string;
  path: string;
  url: string;
}

export interface SubtitleTheme {
  textColor: string;
  borderSize: number;
  bgColor: string;
  bgAlpha: number;
  style: 'border' | 'bg';
}

export interface ImportedSubtitle {
  filename: string;
  trackIndex: number;
  trackEl: HTMLTrackElement;
}

export interface ExtractedMkvSubtitle {
  trackIndex: number;
  label: string;
  trackEl: HTMLTrackElement;
}

export interface SubtitleTrackOption {
  trackIndex: number;
  label: string;
  isNative: boolean;
  isFromMkv?: boolean;
}
