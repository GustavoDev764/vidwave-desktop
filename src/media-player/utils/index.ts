export { formatTime } from './formatTime';
export { srtToVtt } from './srtToVtt';
export {
  loadSubtitleTheme,
  saveSubtitleTheme,
  type StoredSubtitleTheme,
} from './subtitleThemeStorage';

export const VIDEO_EXTENSIONS = ['.mp4', '.mkv', '.webm', '.avi', '.mov'];

export function isVideoFile(name: string): boolean {
  const parts = (name || '').split('.');
  const ext = parts.length > 1 ? '.' + parts.pop()!.toLowerCase() : '';
  return VIDEO_EXTENSIONS.includes(ext);
}

export function pathToFileUrl(filePath: string): string {
  if (!filePath || typeof filePath !== 'string') return '';
  // Normaliza barras para URL consistente (evita C:\ vs C:/ gerar URLs diferentes)
  const normalized = filePath.trim().replace(/\\/g, '/');
  // Usa protocolo vidwave:// para contornar restrições do Electron (página em localhost + file://)
  const encoded = encodeURIComponent(normalized);
  return `vidwave://localhost/?p=${encoded}`;
}
