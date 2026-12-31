// Admin parolini unutgan klinika uchun: yangi parol beradi va adminning ochiq seanslarini yopadi. node parol.mjs <ma'lumotlar papkasi>
import { randomInt } from 'node:crypto'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { auth } from '../../server/auth.js'
import { createSqliteStore } from '../../server/sqlite-store.js'

const file = join(process.argv[2], 'data', 'med-soft.db')
if (!existsSync(file)) throw new Error(`Baza topilmadi: ${file}`)
const store = createSqliteStore(file), admin = store.all('users', { role: 'admin' }).find((x) => x.active)
if (!admin) throw new Error('Faol admin topilmadi')
const password = Array.from({ length: 10 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join('')
store.transaction(() => { store.update('users', admin.id, { passHash: auth.hash(password) }); store.remove('sessions', { userId: admin.id }) })
store.close()
console.log(`Login: ${admin.login}\nYangi parol: ${password}`)
