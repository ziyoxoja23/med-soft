import { createApi } from '../../core/api.js'
import { createMemoryStore } from '../../core/memory-store.js'
import { seedDemo, seedDemoFinance, seedDemoManager, seedDemoPhotos, seedDemoStore } from '../../core/seed.js'

const KEY = 'med-soft-demo-v6'
// Telefon ko'rinishidagi sahifada har bir telefon o'z lavozimi bilan ochiladi: <iframe name="med-hamshira">.
const AS = globalThis.name?.startsWith('med-') ? globalThis.name.slice(4) : ''
const TOKEN = `med-soft-demo-token${AS && `-${AS}`}`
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
// Avval sinov ma'lumotlari, keyin api: u ochilganda xodimlarning xonalarini ro'yxatga qo'shadi.
if (!store.count('users')) seedDemo(store, auth)
else {
  if (!store.all('users', { login: 'ombor' }).length) seedDemoStore(store, auth)
  if (!store.all('users', { login: 'menejer' }).length) seedDemoManager(store, auth)
  if (!store.all('users', { login: 'buxgalter' }).length) seedDemoFinance(store, auth)
  if (store.all('users', { login: 'doktor' })[0]?.photo === undefined) seedDemoPhotos(store)
}
const api = createApi({ store, auth, info: () => ({ mode: 'demo' }) })
let token = null
// sessionStorage: har bir oynada boshqa lavozim bilan kirib, tizimni birga sinash mumkin. Mobil ilovada esa yopilganda ham kirgan holda qoladi.
let sessions = null
try { sessions = globalThis.MedApp ? localStorage : sessionStorage } catch { /* yo'q */ }
// claude.ai ichida oyna yopilib ochilsa ham oxirgi lavozim esda qoladi.
const KEEP = import.meta.env.VITE_EMBEDDED === '1'
try { token = sessions.getItem(TOKEN) ?? (KEEP ? localStorage.getItem(TOKEN) : null) } catch { /* yo'q */ }
const setToken = (value) => {
  token = value
  try { value ? sessions.setItem(TOKEN, value) : sessions.removeItem(TOKEN) } catch { /* yo'q */ }
  if (KEEP) try { value ? localStorage.setItem(TOKEN, value) : localStorage.removeItem(TOKEN) } catch { /* yo'q */ }
}
// Sinov bemorlarining ismi va eslatma iboralari ElevenLabs'da oldindan tayyorlangan (public/voice). Yangi bemorni qurilmaning o'z ovozi o'qiydi.
export async function voice(params) {
  const { text } = api.call(token, 'voice.text', params), name = params.hello ? `salom-${params.hello}` : text.toLowerCase().replaceAll(' ', '-')
  try {
    const response = await fetch(`voice/${encodeURIComponent(name)}.mp3`)
    return response.ok && /audio|octet/.test(response.headers.get('content-type') ?? 'audio') ? await response.arrayBuffer() : null
  } catch { return null }
}
if (AS && !token) try { if (!sessions.getItem(`${TOKEN}-in`)) { sessions.setItem(`${TOKEN}-in`, '1'); setToken(api.login(AS, 'demo123').token) } } catch { /* o'zi kiradi */ }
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
// Hujjatlarning o'zi IndexedDB da turadi. U yopiq bo'lsa, sahifa yopilguncha xotirada.
const kept = new Map()
const files = (run) => new Promise((done, failed) => {
  const open = indexedDB.open('med-soft-files', 1)
  open.onupgradeneeded = () => open.result.createObjectStore('files')
  open.onerror = () => failed(open.error)
  open.onsuccess = () => {
    const work = open.result.transaction('files', 'readwrite'), request = run(work.objectStore('files'))
    work.oncomplete = () => { open.result.close(); done(request.result) }
    work.onerror = work.onabort = () => { open.result.close(); failed(work.error) }
  }
})
export async function addFile(meta, file) {
  const key = crypto.getRandomValues(new Uint32Array(4)).join('-')
  api.call(token, 'files.add', { ...meta, size: file.size, key })
  const blob = new Blob([await file.arrayBuffer()])
  await files((store) => store.put(blob, key)).catch(() => kept.set(key, blob))
}
export async function readFile(id) {
  const { key } = api.call(token, 'files.read', { id })
  return kept.get(key) ?? (await files((store) => store.get(key)).catch(() => null)) ?? Promise.reject(new Error('Fayl topilmadi'))
}
export function resetDemo() {
  try { indexedDB.deleteDatabase('med-soft-files') } catch { /* yo'q */ }
  try { localStorage.removeItem(KEY) } catch { /* yo'q */ }
  setToken(null)
  if (location.hash) location.hash = ''
  location.reload()
}
