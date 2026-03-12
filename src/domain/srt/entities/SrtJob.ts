import type { SrtStatus } from '../value-objects/SrtStatus'

export interface SrtJobProps {
  id: string
  mp3Path: string
  name: string
  status: SrtStatus
  srtPath: string | null
  errorMessage: string | null
  createdAt: number
  updatedAt: number
}

export class SrtJob {
  private constructor(private readonly props: SrtJobProps) {}

  static create(props: Omit<SrtJobProps, 'createdAt' | 'updatedAt'>): SrtJob {
    const now = Date.now()
    return new SrtJob({
      ...props,
      createdAt: now,
      updatedAt: now,
    })
  }

  static reconstitute(props: SrtJobProps): SrtJob {
    return new SrtJob(props)
  }

  get id(): string {
    return this.props.id
  }

  get mp3Path(): string {
    return this.props.mp3Path
  }

  get name(): string {
    return this.props.name
  }

  get status(): SrtStatus {
    return this.props.status
  }

  get srtPath(): string | null {
    return this.props.srtPath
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

  toDTO(): SrtJobProps {
    return { ...this.props }
  }

  isPending(): boolean {
    return this.props.status === 'pending'
  }
}
