/** Value Object - Status da geração de legenda por IA */
export type SubtitleStatus = 'idle' | 'generating' | 'done'

export const SubtitleStatuses = {
  IDLE: 'idle' as SubtitleStatus,
  GENERATING: 'generating' as SubtitleStatus,
  DONE: 'done' as SubtitleStatus,
} as const
