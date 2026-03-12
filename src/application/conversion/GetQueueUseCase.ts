import type { IConversionJobRepository } from '@app/domain/conversion'

/** Caso de uso: Obter fila de conversão */
export class GetQueueUseCase {
  constructor(private readonly repository: IConversionJobRepository) {}

  execute(): ReturnType<IConversionJobRepository['findAll']> {
    return this.repository.findAll()
  }
}
