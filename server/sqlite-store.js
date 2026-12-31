import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { INDEXES, SCHEMA } from '../core/schema.js'

const SQL_TYPE = { text: 'TEXT', int: 'INTEGER', bool: 'INTEGER', json: 'TEXT' }

export function createSqliteStore(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 5000;')

  for (const [name, columns] of Object.entries(SCHEMA)) {
    const defs = Object.entries(columns).map(([c, t]) => `"${c}" ${SQL_TYPE[t]}`)
    db.exec(`CREATE TABLE IF NOT EXISTS "${name}" (id INTEGER PRIMARY KEY AUTOINCREMENT, ${defs.join(', ')})`)
    // Keyingi versiyalarda qo'shilgan ustunlar eski bazaga ham tushadi.
    const existing = new Set(db.prepare(`PRAGMA table_info("${name}")`).all().map((c) => c.name))
    for (const [c, t] of Object.entries(columns)) {
      if (!existing.has(c)) db.exec(`ALTER TABLE "${name}" ADD COLUMN "${c}" ${SQL_TYPE[t]}`)
    }
  }
  for (const [name, column, unique] of INDEXES) {
    db.exec(`CREATE ${unique ? 'UNIQUE ' : ''}INDEX IF NOT EXISTS "ix_${name}_${column}" ON "${name}" ("${column}")`)
  }

  const cache = new Map()
  const prepare = (sql) => {
    if (!cache.has(sql)) cache.set(sql, db.prepare(sql))
    return cache.get(sql)
  }
  const columnsOf = (name) => {
    if (!SCHEMA[name]) throw new Error(`Noma'lum jadval: ${name}`)
    return SCHEMA[name]
  }
  const encode = (type, value) => {
    if (value === null || value === undefined) return null
    if (type === 'json') return JSON.stringify(value)
    if (type === 'bool') return value ? 1 : 0
    return value
  }
  const decode = (name, row) => {
    if (!row) return null
    const out = { id: row.id }
    for (const [c, t] of Object.entries(columnsOf(name))) {
      out[c] = row[c] === null ? null : t === 'json' ? JSON.parse(row[c]) : t === 'bool' ? !!row[c] : row[c]
    }
    return out
  }
  const whereSql = (name, where = {}) => {
    const columns = { id: 'int', ...columnsOf(name) }
    const parts = [], args = []
    for (const [key, want] of Object.entries(where)) {
      if (!columns[key]) throw new Error(`Noma'lum ustun: ${name}.${key}`)
      if (want && typeof want === 'object') {
        if (want.gte !== undefined) { parts.push(`"${key}" >= ?`); args.push(want.gte) }
        if (want.lte !== undefined) { parts.push(`"${key}" <= ?`); args.push(want.lte) }
      } else { parts.push(`"${key}" IS ?`); args.push(encode(columns[key], want)) }
    }
    return [parts.length ? ` WHERE ${parts.join(' AND ')}` : '', args]
  }
  let depth = 0

  return {
    copyTo: (path) => db.prepare('VACUUM INTO ?').run(path), // ish to'xtamasdan to'liq nusxa
    close: () => db.close(),
    transaction(fn) {
      if (depth) return fn()
      depth++
      db.exec('BEGIN IMMEDIATE')
      try {
        const result = fn()
        db.exec('COMMIT')
        return result
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      } finally { depth-- }
    },
    all(name, where) {
      const [sql, args] = whereSql(name, where)
      return prepare(`SELECT * FROM "${name}"${sql} ORDER BY id`).all(...args).map((r) => decode(name, r))
    },
    get: (name, id) => decode(name, prepare(`SELECT * FROM "${name}" WHERE id = ?`).get(Number(id))),
    count: (name) => columnsOf(name) && prepare(`SELECT COUNT(*) AS n FROM "${name}"`).get().n,
    insert(name, row) {
      const types = columnsOf(name)
      const keys = Object.keys(types).filter((k) => row[k] !== undefined)
      const cols = row.id ? ['id', ...keys] : keys
      const args = cols.map((k) => (k === 'id' ? row.id : encode(types[k], row[k])))
      const sql = `INSERT INTO "${name}" (${cols.map((c) => `"${c}"`)}) VALUES (${cols.map(() => '?')})`
      return this.get(name, Number(prepare(sql).run(...args).lastInsertRowid))
    },
    update(name, id, patch) {
      const types = columnsOf(name)
      const keys = Object.keys(types).filter((k) => patch[k] !== undefined)
      if (keys.length) {
        prepare(`UPDATE "${name}" SET ${keys.map((k) => `"${k}" = ?`)} WHERE id = ?`)
          .run(...keys.map((k) => encode(types[k], patch[k])), Number(id))
      }
      return this.get(name, id)
    },
    remove(name, where) {
      const [sql, args] = whereSql(name, where)
      prepare(`DELETE FROM "${name}"${sql}`).run(...args)
    },
  }
}
