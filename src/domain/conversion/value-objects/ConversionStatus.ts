/** Value Object - Status da conversão MP3 */
export type ConversionStatus = 'pending' | 'converting' | 'done' | 'failed'

export const ConversionStatuses = {
  PENDING: 'pending' as ConversionStatus,
  CONVERTING: 'converting' as ConversionStatus,
  DONE: 'done' as ConversionStatus,
  FAILED: 'failed' as ConversionStatus,
  isTerminal: (s: ConversionStatus) =>
    s === ConversionStatuses.DONE || s === ConversionStatuses.FAILED,
}
