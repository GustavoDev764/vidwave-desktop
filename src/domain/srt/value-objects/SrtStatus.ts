/** Status de um job de transcrição MP3 → SRT */
export type SrtStatus = 'pending' | 'processing' | 'done' | 'failed'

export const SrtStatuses = {
  PENDING: 'pending' as const,
  PROCESSING: 'processing' as const,
  DONE: 'done' as const,
  FAILED: 'failed' as const,
}
