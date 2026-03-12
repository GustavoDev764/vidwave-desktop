import Database from 'better-sqlite3'
import path from 'node:path'
import { app } from 'electron'
import { ConversionJob, ConversionStatuses, SubtitleStatuses } from '@app/domain/conversion'
import type { IConversionJobRepository } from '@app/domain/conversion'
import type { ConversionJobProps } from '@app/domain/conversion/entities/ConversionJob'
import type { ConversionStatus } from '@app/domain/conversion'
import type { SubtitleStatus } from '@app/domain/conversion'

let db: Database.Database | null = null

function getDatabase(): Database.Database {
  if (!db) throw new Error('Database not initialized. Call init() first.')
  return db
}

/** Implementação do repositório usando SQLite - Camada de Infraestrutura */
export class SqliteConversionJobRepository implements IConversionJobRepository {
  init(): void {
    if (db) return
    const userData = app.getPath('userData')
    const dbPath = path.join(userData, 'vidwave-conversions.db')
    db = new Database(dbPath)
    db.exec(`
      CREATE TABLE IF NOT EXISTS conversion_jobs (
        id TEXT PRIMARY KEY,
        path TEXT NOT NULL,
        name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        mp3_path TEXT,
        error_message TEXT,
        output_dir TEXT,
        subtitle_status TEXT NOT NULL DEFAULT '${SubtitleStatuses.IDLE}',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `)
  }

  save(job: ConversionJob): void {
    const d = getDatabase()
    const props = job.toDTO()
    const now = Date.now()
    d.prepare(
      `INSERT INTO conversion_jobs (id, path, name, status, mp3_path, error_message, output_dir, subtitle_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      props.id,
      props.path,
      props.name,
      props.status,
      props.mp3Path ?? null,
      props.errorMessage ?? null,
      props.outputDir ?? null,
      props.subtitleStatus ?? SubtitleStatuses.IDLE,
      props.createdAt || now,
      props.updatedAt || now
    )
  }

  findById(id: string): ConversionJob | null {
    const d = getDatabase()
    const row = d.prepare(
      `SELECT id, path, name, status, mp3_path as mp3Path, error_message as errorMessage,
              output_dir as outputDir, subtitle_status as subtitleStatus,
              created_at as createdAt, updated_at as updatedAt
       FROM conversion_jobs WHERE id = ?`
    ).get(id) as Record<string, unknown> | undefined

    if (!row) return null
    return ConversionJob.reconstitute(row as unknown as ConversionJobProps)
  }

  findAll(): ConversionJob[] {
    const d = getDatabase()
    const rows = d.prepare(
      `SELECT id, path, name, status, mp3_path as mp3Path, error_message as errorMessage,
              output_dir as outputDir, subtitle_status as subtitleStatus,
              created_at as createdAt, updated_at as updatedAt
       FROM conversion_jobs
       ORDER BY created_at ASC`
    ).all() as Record<string, unknown>[]

    return rows.map((r) => ConversionJob.reconstitute(r as unknown as ConversionJobProps))
  }

  findPending(): ConversionJob[] {
    return this.findAll().filter((j) => j.isPending())
  }

  updateStatus(
    id: string,
    status: ConversionStatus,
    mp3Path?: string | null,
    errorMessage?: string | null
  ): void {
    const d = getDatabase()
    d.prepare(
      `UPDATE conversion_jobs SET status = ?, mp3_path = ?, error_message = ?, updated_at = ? WHERE id = ?`
    ).run(status, mp3Path ?? null, errorMessage ?? null, Date.now(), id)
  }

  updateSubtitleStatus(id: string, subtitleStatus: SubtitleStatus): void {
    const d = getDatabase()
    d.prepare(`UPDATE conversion_jobs SET subtitle_status = ?, updated_at = ? WHERE id = ?`).run(
      subtitleStatus,
      Date.now(),
      id
    )
  }

  delete(id: string): void {
    getDatabase().prepare(`DELETE FROM conversion_jobs WHERE id = ?`).run(id)
  }

  clearCompleted(): void {
    getDatabase()
      .prepare(`DELETE FROM conversion_jobs WHERE status IN (?, ?)`)
      .run(ConversionStatuses.DONE, ConversionStatuses.FAILED)
  }
}
