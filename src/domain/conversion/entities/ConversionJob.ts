import type { ConversionStatus } from '../value-objects/ConversionStatus'
import type { SubtitleStatus } from '../value-objects/SubtitleStatus'

/** Entidade de domínio - Job de conversão MP3 */
export interface ConversionJobProps {
  id: string
  path: string
  name: string
  status: ConversionStatus
  mp3Path: string | null
  errorMessage: string | null
  outputDir: string | null
  subtitleStatus: SubtitleStatus
  createdAt: number
  updatedAt: number
}

export class ConversionJob {
  private constructor(private readonly props: ConversionJobProps) {}

  static create(props: Omit<ConversionJobProps, 'createdAt' | 'updatedAt'>): ConversionJob {
    const now = Date.now()
    return new ConversionJob({
      ...props,
      createdAt: now,
      updatedAt: now,
    })
  }

  static reconstitute(props: ConversionJobProps): ConversionJob {
    return new ConversionJob(props)
  }

  get id(): string {
    return this.props.id
  }

  get path(): string {
    return this.props.path
  }

  get name(): string {
    return this.props.name
  }

  get status(): ConversionStatus {
    return this.props.status
  }

  get mp3Path(): string | null {
    return this.props.mp3Path
  }

  get errorMessage(): string | null {
    return this.props.errorMessage
  }

  get outputDir(): string | null {
    return this.props.outputDir
  }

  get subtitleStatus(): SubtitleStatus {
    return this.props.subtitleStatus
  }

  get createdAt(): number {
    return this.props.createdAt
  }

  get updatedAt(): number {
    return this.props.updatedAt
  }

  /** Serializa para DTO (IPC, persistência) */
  toDTO(): ConversionJobProps {
    return { ...this.props }
  }

  /** Verifica se o job está pendente de conversão */
  isPending(): boolean {
    return this.props.status === 'pending'
  }
}
