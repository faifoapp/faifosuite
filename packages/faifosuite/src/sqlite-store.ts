import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { sqliteStore, type OpenStore } from '@faifoapp/ketjs'

/**
 * KetJS's SQLite store, after making the folder the database file lives in.
 *
 * SQLite creates a missing file but never a missing folder, and only the `ket`
 * command makes `.ket` beforehand. Everything else that reaches a store —
 * `faifosuite serve`, a generated app's `npm run dev`, `npm start` — opened the
 * file cold and stopped with "unable to open database file" in a new directory.
 */
export const openSqliteStore: OpenStore = (config) => {
  // With DATABASE_URL set there is no SQLite file, and the store itself refuses to open.
  if (!config.databaseUrl && config.sqliteFile !== ':memory:')
    mkdirSync(dirname(config.sqliteFile), { recursive: true })
  return sqliteStore(config)
}
