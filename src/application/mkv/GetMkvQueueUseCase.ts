import type { IMkvJobRepository } from '@app/domain/mkv'

/** Caso de uso: Obter fila de jobs MKV */
export class GetMkvQueueUseCase {
  constructor(private readonly repository: IMkvJobRepository) {}

  execute(): ReturnType<IMkvJobRepository['findAll']> {
    return this.repository.findAll()
  }
}
