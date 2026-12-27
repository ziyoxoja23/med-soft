import { SCHEMA } from './schema.js'

export function matches(row, where = {}) {
  return Object.entries(where).every(([key, want]) => {
    if (want && typeof want === 'object') {
      return (want.gte === undefined || row[key] >= want.gte) && (want.lte === undefined || row[key] <= want.lte)
    }
    return row[key] === want
  })
}

// Xotiradagi baza. `persist` berilsa (load/save), holat o'sha yerda saqlanadi: demo rejimida bu localStorage.
export function createMemoryStore(persist) {
  let data = null
  let depth = 0
  const empty = () => ({ seq: {}, rows: Object.fromEntries(Object.keys(SCHEMA).map((t) => [t, []])) })
  const db = () => (data ??= persist?.load() ?? empty())
  const table = (name) => {
    if (!SCHEMA[name]) throw new Error(`Noma'lum jadval: ${name}`)
    return (db().rows[name] ??= [])
  }
  const clean = (name, row) => {
    const out = {}
    for (const key of Object.keys(SCHEMA[name])) if (row[key] !== undefined) out[key] = row[key]
    return out
  }
  const copy = (v) => structuredClone(v)

  return {
    invalidate() { data = null },
    transaction(fn) {
      if (depth) return fn()
      const backup = copy(db())
      depth++
      try {
        const result = fn()
        persist?.save(data)
        return result
      } catch (error) {
        data = backup
        throw error
      } finally { depth-- }
    },
    all: (name, where) => copy(table(name).filter((r) => matches(r, where))),
    get: (name, id) => copy(table(name).find((r) => r.id === Number(id)) ?? null),
    count: (name) => table(name).length,
    insert(name, row) {
      const rows = table(name)
      const id = row.id ?? (db().seq[name] ?? 0) + 1
      db().seq[name] = Math.max(id, db().seq[name] ?? 0)
      const blank = Object.fromEntries(Object.keys(SCHEMA[name]).map((k) => [k, null]))
      rows.push({ id, ...blank, ...copy(clean(name, row)) })
      return this.get(name, id)
    },
    update(name, id, patch) {
      const row = table(name).find((r) => r.id === Number(id))
      if (row) Object.assign(row, copy(clean(name, patch)))
      return copy(row ?? null)
    },
    remove(name, where) { db().rows[name] = table(name).filter((r) => !matches(r, where)) },
  }
}
