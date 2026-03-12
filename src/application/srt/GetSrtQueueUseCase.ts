import type { ISrtJobRepository } from '@app/domain/srt'

export class GetSrtQueueUseCase {
  constructor(private readonly repo: ISrtJobRepository) {}

  execute() {
    return this.repo.findAll()
  }
}
