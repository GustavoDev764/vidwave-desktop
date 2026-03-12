export interface EmbeddedSubtitleResult {
  index: number;
  language: string;
  title: string;
  vtt: string;
}

export interface IpcApi {
  selectVideoFiles: () => Promise<string[]>;
  selectFolder: () => Promise<string[]>;
  selectSubtitleFiles: () => Promise<string[]>;
  readFile: (path: string) => Promise<string>;
  extractEmbeddedSubtitles: (filePath: string) => Promise<EmbeddedSubtitleResult[]>;
}
