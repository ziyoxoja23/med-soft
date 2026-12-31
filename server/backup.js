// Har kuni bir marta bazaning to'liq nusxasi. Hujjatlar (rentgen, tahlil) o'zgarmaydi, shuning uchun faqat yangilari ko'chiriladi.
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { now, today } from '../core/time.js'

const KEEP = 14, NAME = /^med-soft-\d{4}-\d\d-\d\d\.db$/

export function createBackup({ store, filesDir, dir }) {
  let error = null, retryAt = 0
  const list = () => (existsSync(dir) ? readdirSync(dir).filter((name) => NAME.test(name)).sort() : [])
  const place = (from, to) => { rmSync(`${to}.tmp`, { force: true }); from(`${to}.tmp`); renameSync(`${to}.tmp`, to) } // yarim yozilgan fayl nusxa bo'lib qolmaydi
  let last = null
  try { const name = list().at(-1); if (name) last = now(statSync(join(dir, name)).mtimeMs) } catch (e) { error = e.message }
  return {
    status: () => ({ last, error, dir }),
    run() {
      const target = join(dir, `med-soft-${today()}.db`)
      if (Date.now() < retryAt || existsSync(target)) return
      try {
        mkdirSync(join(dir, 'files'), { recursive: true, mode: 0o700 })
        for (const name of existsSync(filesDir) ? readdirSync(filesDir) : []) {
          const copy = join(dir, 'files', name)
          if (!existsSync(copy)) place((tmp) => copyFileSync(join(filesDir, name), tmp), copy)
        }
        place((tmp) => store.copyTo(tmp), target)
        for (const old of list().slice(0, -KEEP)) rmSync(join(dir, old))
        last = now(); error = null
      } catch (e) {
        console.error(e)
        error = e.message; retryAt = Date.now() + 10 * 60e3
      }
    },
  }
}
