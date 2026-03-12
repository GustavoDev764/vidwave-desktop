export function srtToVtt(srtText: string): string {
  let text = srtText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  text = text.replace(/^\d+\s*\n/gm, '');
  text = text.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
  return 'WEBVTT\n\n' + text.trim();
}
