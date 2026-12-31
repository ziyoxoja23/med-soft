// Windows'da dasturni ishga tushiradi. Vazifalar jadvali (Task Scheduler) kompyuter yonganda chaqiradi: node ishga-tushir.mjs <ma'lumotlar papkasi>
import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { format } from 'node:util'

const base = process.argv[2], log = join(base, 'jurnal.txt')
mkdirSync(join(base, 'data'), { recursive: true })
if (existsSync(log) && statSync(log).size > 5e6) renameSync(log, join(base, 'jurnal-eski.txt'))
const write = (...args) => { try { appendFileSync(log, `${new Date().toISOString()} ${format(...args)}\n`) } catch { /* disk to'lgan bo'lsa ham dastur ishlayveradi */ } }
console.log = console.warn = console.error = write
process.on('uncaughtException', (error) => { write(error); process.exit(1) }) // bir daqiqada jadval qayta ishga tushiradi

if (existsSync(join(base, 'sozlama.env'))) process.loadEnvFile(join(base, 'sozlama.env'))
process.env.DB_FILE = join(base, 'data', 'med-soft.db')
process.env.BACKUP_DIR ||= join(base, 'zaxira')
await import('../../server/index.js')
