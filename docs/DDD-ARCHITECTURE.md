# Arquitetura DDD - VidWave

Este documento descreve a arquitetura **Domain-Driven Design (DDD)** adotada no projeto VidWave.

## Visão Geral

O projeto foi estruturado em três camadas principais:

```
src/
├── domain/           # Camada de Domínio (regras de negócio puras)
├── application/      # Camada de Aplicação (casos de uso)
├── infrastructure/   # Camada de Infraestrutura (implementações técnicas)
└── composition-root.ts   # Injeção de dependências / wiring
```

## Bounded Contexts

### 1. Conversion (Conversão MP3)

| Camada | Componentes |
|--------|-------------|
| **Domain** | `ConversionJob` (entidade), `ConversionStatus`, `SubtitleStatus` (value objects), `IConversionJobRepository`, `IMediaConverter` |
| **Application** | `AddJobsUseCase`, `GetQueueUseCase`, `UpdateSubtitleStatusUseCase`, `ProcessConversionQueueUseCase` |
| **Infrastructure** | `SqliteConversionJobRepository`, `FfmpegMediaConverter` |

### 2. Transcription (Transcrição/Legendas)

| Camada | Componentes |
|--------|-------------|
| **Domain** | `ITranscriptionService`, `TranscriptionSettings` |
| **Application** | `GenerateSubtitleUseCase` |
| **Infrastructure** | `WhisperGoogleTranscriptionService` |

### 3. Settings (Configurações)

| Camada | Componentes |
|--------|-------------|
| **Domain** | `ISettingsRepository`, `AppSettings` |
| **Application** | `GetSettingsUseCase`, `SetSettingsUseCase` |
| **Infrastructure** | `ElectronStoreSettingsRepository` |

## Fluxo de Dados

```
Renderer (React) 
    → IPC (conversion-mp3.ipc-main, subtitle.ipc-main)
    → Application (Use Cases)
    → Domain (Entities, Interfaces)
    → Infrastructure (Repositories, Services)
```

## Composition Root

O arquivo `src/composition-root.ts` instancia todas as dependências e conecta as camadas. Os handlers IPC recebem o composition root e dele obtêm os use cases.

## Regras de Dependência

- **Domain** não depende de nenhuma camada (apenas TypeScript puro)
- **Application** depende apenas do Domain (interfaces)
- **Infrastructure** implementa interfaces do Domain
- **IPC handlers** chamam use cases do Application

## Extensibilidade

Para adicionar um novo provedor de transcrição:

1. Implemente `ITranscriptionService` em `src/infrastructure/transcription/`
2. Registre no composition root
3. Atualize a lógica de seleção em `WhisperGoogleTranscriptionService` ou crie um novo adapter
