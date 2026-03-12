/**
 * Canais IPC centralizados para conversão MP3.
 * Evita repetição de strings e facilita refatoração.
 */
export const CONVERSION_CHANNELS = {
  ADD_JOBS: 'conversion:add-jobs',
  GET_QUEUE: 'conversion:get-queue',
  START: 'conversion:start',
  UPDATE_SUBTITLE_STATUS: 'conversion:update-subtitle-status',
  STATUS_UPDATE: 'conversion:status-update', // evento broadcast do main → renderer
  DELETE_JOB: 'conversion:delete-job',
  CANCEL_CONVERSION: 'conversion:cancel',
  CANCEL_JOB: 'conversion:cancel-job',
  RETRY_JOBS: 'conversion:retry-jobs',
} as const
