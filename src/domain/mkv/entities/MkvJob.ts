import type { MkvStatus } from '../value-objects/MkvStatus'

export interface MkvJobProps {
  id: string
  videoPath: string
  srtPath: string
  outputPath: string
  name: string
  language: string
  status: MkvStatus
  errorMessage: string | null
  createdAt: number
  updatedAt: number
}

export class MkvJob {
  private constructor(private readonly props: MkvJobProps) {}

  static create(props: Omit<MkvJobProps, 'createdAt' | 'updatedAt' | 'outputPath' | 'name' | 'status' | 'errorMessage'> & { outputPath: string; name: string }): MkvJob {
    const now = Date.now()
    return new MkvJob({
      ...props,
      status: 'pending',
      errorMessage: null,
      createdAt: now,
      updatedAt: now,
    })
  }

  static reconstitute(props: MkvJobProps): MkvJob {
    return new MkvJob(props)
  }

  get id(): string {
    return this.props.id
  }

  get videoPath(): string {
    return this.props.videoPath
  }

  get srtPath(): string {
    return this.props.srtPath
  }

  get outputPath(): string {
    return this.props.outputPath
  }

  get name(): string {
    return this.props.name
  }

  get language(): string {
    return this.props.language
  }

  get status(): MkvStatus {
    return this.props.status
  }

  get errorMessage(): string | null {
    return this.props.errorMessage
  }

  get createdAt(): number {
    return this.props.createdAt
  }

  get updatedAt(): number {
    return this.props.updatedAt
  }

  toDTO(): MkvJobProps {
    return { ...this.props }
  }

  isPending(): boolean {
    return this.props.status === 'pending'
  }
}
