import { createApi } from '../../core/api.js'
import { createMemoryStore } from '../../core/memory-store.js'
import { seedDemo } from '../../core/seed.js'

const KEY = 'med-soft-demo-v5'
const TOKEN = 'med-soft-demo-token'
let fallback = null // localStorage yopiq bo'lsa, baza sahifa xotirasida turadi

const persist = {
  load() {
    try { return JSON.parse(localStorage.getItem(KEY)) ?? fallback } catch { return fallback }
  },
  save(data) {
    fallback = data
    try { localStorage.setItem(KEY, JSON.stringify(data)) } catch { /* xotirada qoladi */ }
  },
}
// Demo parollari maxfiy emas, shuning uchun bu yerda oddiy solishtirish yetadi. Haqiqiy server scrypt ishlatadi.
const auth = {
  hash: (p) => `demo:${p}`,
  verify: (p, stored) => stored === `demo:${p}`,
  newToken: () => crypto.getRandomValues(new Uint32Array(4)).join('-'),
  tokenHash: (t) => t,
}
const store = createMemoryStore(persist)
const api = createApi({ store, auth, info: () => ({ mode: 'demo' }) })
let token = null
// sessionStorage: har bir oynada boshqa lavozim bilan kirib, tizimni birga sinash mumkin.
try { token = sessionStorage.getItem(TOKEN) } catch { /* yo'q */ }
const setToken = (value) => {
  token = value
  try { value ? sessionStorage.setItem(TOKEN, value) : sessionStorage.removeItem(TOKEN) } catch { /* yo'q */ }
}
if (!store.count('users')) seedDemo(store, auth)

export function start(onChange) {
  addEventListener('storage', (e) => { if (e.key === KEY) { store.invalidate(); onChange() } })
  const tick = () => { if (api.tick()) onChange() }
  tick()
  setInterval(tick, 5000)
}
export async function request(action, params) {
  if (action === 'login') {
    const result = api.login(params.login, params.password)
    setToken(result.token)
    return result.user
  }
  if (action === 'dhp.send') throw new Error("Sinov rejimida ma'lumot tashqariga yuborilmaydi")
  if (action === 'logout') { api.logout(token); return setToken(null) }
  return structuredClone(api.call(token, action, params))
}
export function resetDemo() {
  try { localStorage.removeItem(KEY) } catch { /* yo'q */ }
  setToken(null)
  if (location.hash) location.hash = ''
  location.reload()
}
