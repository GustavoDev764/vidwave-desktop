import Database from 'better-sqlite3'
import path from 'node:path'
import { app } from 'electron'
import { MkvJob } from '@app/domain/mkv'
import type { IMkvJobRepository } from '@app/domain/mkv'
import type { MkvJobProps } from '@app/domain/mkv/entities/MkvJob'
import type { MkvStatus } from '@app/domain/mkv/value-objects/MkvStatus'

let db: Database.Database | null = null

function getDatabase(): Database.Database {
  if (!db) throw new Error('Database not initialized. Call init() first.')
  return db
}

export class SqliteMkvJobRepository implements IMkvJobRepository {
  init(): void {
    if (db) return
    const userData = app.getPath('userData')
    const dbPath = path.join(userData, 'vidwave-mkv.db')
    db = new Database(dbPath)
    db.exec(`
      CREATE TABLE IF NOT EXISTS mkv_jobs (
        id TEXT PRIMARY KEY,
        video_path TEXT NOT NULL,
        srt_path TEXT NOT NULL,
        output_path TEXT NOT NULL,
        name TEXT NOT NULL,
        language TEXT NOT NULL DEFAULT 'por',
        status TEXT NOT NULL DEFAULT 'pending',
        error_message TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `)
  }

  save(job: MkvJob): void {
    const d = getDatabase()
    const props = job.toDTO()
    const now = Date.now()
    d.prepare(
      `INSERT OR REPLACE INTO mkv_jobs (id, video_path, srt_path, output_path, name, language, status, error_message, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      props.id,
      props.videoPath,
      props.srtPath,
      props.outputPath,
      props.name,
      props.language,
      props.status,
      props.errorMessage ?? null,
      props.createdAt || now,
      props.updatedAt || now
    )
  }

  findById(id: string): MkvJob | null {
    const d = getDatabase()
    const row = d.prepare(
      `SELECT id, video_path as videoPath, srt_path as srtPath, output_path as outputPath,
              name, language, status, error_message as errorMessage, created_at as createdAt, updated_at as updatedAt
       FROM mkv_jobs WHERE id = ?`
    ).get(id) as Record<string, unknown> | undefined

    if (!row) return null
    return MkvJob.reconstitute(row as unknown as MkvJobProps)
  }

  findAll(): MkvJob[] {
    const d = getDatabase()
    const rows = d.prepare(
      `SELECT id, video_path as videoPath, srt_path as srtPath, output_path as outputPath,
              name, language, status, error_message as errorMessage, created_at as createdAt, updated_at as updatedAt
       FROM mkv_jobs ORDER BY created_at DESC`
    ).all() as Record<string, unknown>[]

    return rows.map((r) => MkvJob.reconstitute(r as unknown as MkvJobProps))
  }

  findPending(): MkvJob[] {
    return this.findAll().filter((j) => j.isPending())
  }

  updateStatus(id: string, status: MkvStatus, errorMessage?: string | null): void {
    const d = getDatabase()
    d.prepare(
      `UPDATE mkv_jobs SET status = ?, error_message = ?, updated_at = ? WHERE id = ?`
    ).run(status, errorMessage ?? null, Date.now(), id)
  }

  delete(id: string): void {
    getDatabase().prepare(`DELETE FROM mkv_jobs WHERE id = ?`).run(id)
  }
}
