import Database from 'better-sqlite3'
import path from 'node:path'
import { app } from 'electron'
import { SrtJob } from '@app/domain/srt'
import type { ISrtJobRepository } from '@app/domain/srt'
import type { SrtJobProps } from '@app/domain/srt/entities/SrtJob'
import type { SrtStatus } from '@app/domain/srt/value-objects/SrtStatus'

let db: Database.Database | null = null

function getDatabase(): Database.Database {
  if (!db) throw new Error('Database not initialized. Call init() first.')
  return db
}

export class SqliteSrtJobRepository implements ISrtJobRepository {
  init(): void {
    if (db) return
    const userData = app.getPath('userData')
    const dbPath = path.join(userData, 'vidwave-srt.db')
    db = new Database(dbPath)
    db.exec(`
      CREATE TABLE IF NOT EXISTS srt_jobs (
        id TEXT PRIMARY KEY,
        mp3_path TEXT NOT NULL,
        name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        srt_path TEXT,
        error_message TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `)
  }

  save(job: SrtJob): void {
    const d = getDatabase()
    const props = job.toDTO()
    const now = Date.now()
    d.prepare(
      `INSERT OR REPLACE INTO srt_jobs (id, mp3_path, name, status, srt_path, error_message, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      props.id,
      props.mp3Path,
      props.name,
      props.status,
      props.srtPath ?? null,
      props.errorMessage ?? null,
      props.createdAt || now,
      props.updatedAt || now
    )
  }

  findById(id: string): SrtJob | null {
    const d = getDatabase()
    const row = d.prepare(
      `SELECT id, mp3_path as mp3Path, name, status, srt_path as srtPath,
              error_message as errorMessage, created_at as createdAt, updated_at as updatedAt
       FROM srt_jobs WHERE id = ?`
    ).get(id) as Record<string, unknown> | undefined

    if (!row) return null
    return SrtJob.reconstitute(row as unknown as SrtJobProps)
  }

  findAll(): SrtJob[] {
    const d = getDatabase()
    const rows = d.prepare(
      `SELECT id, mp3_path as mp3Path, name, status, srt_path as srtPath,
              error_message as errorMessage, created_at as createdAt, updated_at as updatedAt
       FROM srt_jobs ORDER BY created_at ASC`
    ).all() as Record<string, unknown>[]

    return rows.map((r) => SrtJob.reconstitute(r as unknown as SrtJobProps))
  }

  findPending(): SrtJob[] {
    return this.findAll().filter((j) => j.isPending())
  }

  updateStatus(
    id: string,
    status: SrtStatus,
    srtPath?: string | null,
    errorMessage?: string | null
  ): void {
    const d = getDatabase()
    const job = this.findById(id)
    if (!job) return
    const props = job.toDTO()
    d.prepare(
      `UPDATE srt_jobs SET status = ?, srt_path = ?, error_message = ?, updated_at = ? WHERE id = ?`
    ).run(status, srtPath ?? props.srtPath, errorMessage ?? props.errorMessage, Date.now(), id)
  }

  delete(id: string): void {
    getDatabase().prepare(`DELETE FROM srt_jobs WHERE id = ?`).run(id)
  }
}
