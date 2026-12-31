import { readFileSync } from 'node:fs'
import * as schema from './schema.ts'

const bun = process.versions.bun
const { default: Database } = await import(bun ? 'bun:sqlite' : 'better-sqlite3')
const { drizzle } = await import(bun ? 'drizzle-orm/bun-sqlite' : 'drizzle-orm/better-sqlite3')

export const client = new Database(process.argv[3])
client.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL; PRAGMA cache_size = -16000')

export const db = drizzle(client, { schema })

const version = (name: string) => JSON.parse(readFileSync(`${import.meta.dirname}/node_modules/${name}/package.json`, 'utf8')).version

export const drizzleVersion = `drizzle-orm ${version('drizzle-orm')}`
export const platform = [
    bun ? `Bun ${bun}, bun:sqlite` : `Node ${process.versions.node}, better-sqlite3 ${version('better-sqlite3')}`,
    `SQLite ${client.prepare('SELECT sqlite_version() AS version').get().version}`,
].join(', ')
