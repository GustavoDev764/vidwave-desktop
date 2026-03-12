import path from 'node:path'
import os from 'node:os'
import Store from 'electron-store'
import { BrowserWindow } from 'electron'
import { SqliteConversionJobRepository } from '@app/infrastructure/persistence/SqliteConversionJobRepository'
import { SqliteSrtJobRepository } from '@app/infrastructure/persistence/SqliteSrtJobRepository'
import { SqliteMkvJobRepository } from '@app/infrastructure/persistence/SqliteMkvJobRepository'
import { ElectronStoreSettingsRepository } from '@app/infrastructure/persistence/ElectronStoreSettingsRepository'
import { WhisperTranscriptionService } from '@app/infrastructure/transcription/WhisperTranscriptionService'
import { FfmpegMediaConverter } from '@app/infrastructure/conversion/FfmpegMediaConverter'
import {
  AddJobsUseCase,
  GetQueueUseCase,
  UpdateSubtitleStatusUseCase,
  ProcessConversionQueueUseCase,
} from '@app/application/conversion'
import { AddSrtJobsUseCase, GetSrtQueueUseCase, ProcessSrtQueueUseCase } from '@app/application/srt'
import { AddMkvJobUseCase, GetMkvQueueUseCase, ProcessMkvQueueUseCase } from '@app/application/mkv'
import { GenerateSubtitleUseCase } from '@app/application/transcription'
import { GetSettingsUseCase, SetSettingsUseCase } from '@app/application/settings'

function getVidWaveRoot(): string {
  return path.join(os.homedir(), 'Documents', 'VidWave')
}

function getDefaultMp3Path(): string {
  return path.join(getVidWaveRoot(), 'mp3')
}

/** Composition Root - Instancia e conecta todas as dependências DDD */
export function createCompositionRoot(
  store: Store<Record<string, unknown>>,
  getMainWindow: () => BrowserWindow | null
) {
  // Infrastructure
  const conversionRepo = new SqliteConversionJobRepository()
  const srtRepo = new SqliteSrtJobRepository()
  const mkvRepo = new SqliteMkvJobRepository()
  const settingsRepo = new ElectronStoreSettingsRepository(store, getDefaultMp3Path)
  const transcriptionService = new WhisperTranscriptionService()
  const mediaConverter = new FfmpegMediaConverter()

  const getConcurrentLimit = () => {
    const s = store.get('settings') as Record<string, unknown> | undefined
    const n = s?.concurrentConversions
    return typeof n === 'number' && n >= 1 && n <= 10 ? Math.floor(n) : 1
  }

  const processQueueUseCase = new ProcessConversionQueueUseCase(
    conversionRepo,
    mediaConverter,
    (job) => {
      const win = getMainWindow()
      if (win && !win.isDestroyed()) {
        win.webContents.send('conversion:status-update', job)
      }
    },
    getConcurrentLimit
  )

  const getSrtOutputDir = () => {
    return path.join(getVidWaveRoot(), 'srt')
  }

  const processMkvQueueUseCase = new ProcessMkvQueueUseCase(mkvRepo, (job) => {
    const w = getMainWindow()
    if (w && !w.isDestroyed()) {
      w.webContents.send('mkv:status-update', job)
    }
  })

  const processSrtQueueUseCase = new ProcessSrtQueueUseCase(
    srtRepo,
    transcriptionService,
    () => (store.get('settings') as Record<string, unknown>) || {},
    (job) => {
      const win = getMainWindow()
      if (win && !win.isDestroyed()) {
        win.webContents.send('srt:status-update', job)
      }
    },
    getSrtOutputDir
  )

  return {
    conversionRepo,
    srtRepo,
    mkvRepo,
    settingsRepo,
    transcriptionService,
    mediaConverter,

    initConversionRepository() {
      conversionRepo.init()
    },

    initSrtRepository() {
      srtRepo.init()
    },

    initMkvRepository() {
      mkvRepo.init()
    },

    createAddMkvJobUseCase() {
      return new AddMkvJobUseCase(mkvRepo)
    },

    createGetMkvQueueUseCase() {
      return new GetMkvQueueUseCase(mkvRepo)
    },

    getProcessMkvQueueUseCase() {
      return processMkvQueueUseCase
    },

    createAddJobsUseCase() {
      return new AddJobsUseCase(conversionRepo)
    },

    createGetQueueUseCase() {
      return new GetQueueUseCase(conversionRepo)
    },

    createUpdateSubtitleStatusUseCase() {
      return new UpdateSubtitleStatusUseCase(conversionRepo)
    },

    getProcessConversionQueueUseCase() {
      return processQueueUseCase
    },

    createAddSrtJobsUseCase() {
      return new AddSrtJobsUseCase(srtRepo)
    },

    createGetSrtQueueUseCase() {
      return new GetSrtQueueUseCase(srtRepo)
    },

    getProcessSrtQueueUseCase() {
      return processSrtQueueUseCase
    },

    getSrtOutputDir() {
      return getSrtOutputDir()
    },

    createGenerateSubtitleUseCase() {
      const getSettings = () => (store.get('settings') as Record<string, unknown>) || {}
      return new GenerateSubtitleUseCase(transcriptionService, getSettings)
    },

    createGetSettingsUseCase() {
      return new GetSettingsUseCase(settingsRepo)
    },

    createSetSettingsUseCase() {
      return new SetSettingsUseCase(settingsRepo)
    },
  }
}

export type CompositionRoot = ReturnType<typeof createCompositionRoot>
