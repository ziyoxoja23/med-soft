import { useCallback, useEffect, useRef, useState } from 'react'

export const DEMO = import.meta.env.MODE === 'demo'
// claude.ai ichida ochilganda brauzer chop etish va fayl yuklab olishga ruxsat bermaydi, shu tugmalar yashiriladi.
export const EMBEDDED = import.meta.env.VITE_EMBEDDED === '1'
const demo = DEMO ? await import('./demo.js') : null
const bus = new EventTarget()
// Yaqinda o'qilgan ma'lumot: bo'limga qaytilganda sahifa kutmasdan ochiladi va orqa fonda yangilanadi.
const recent = new Map()
const changed = () => { recent.clear(); bus.dispatchEvent(new Event('change')) }
bus.addEventListener('signedout', () => recent.clear())
demo?.start(changed)
export const resetDemo = () => demo?.resetDemo()

async function http(action, params) {
  let response
  try {
    response = await fetch(`api/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params ?? {}) })
  } catch { throw new Error("Server bilan aloqa yo'q. Internetni tekshiring") }
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(body.error ?? 'Xatolik yuz berdi'), { status: response.status, code: body.code })
  return body.data
}

export async function query(action, params) {
  try {
    return await (demo ? demo.request(action, params) : http(action, params))
  } catch (error) {
    if (error.status === 401 && action !== 'login' && action !== 'auth.me') bus.dispatchEvent(new Event('signedout'))
    throw error
  }
}
// Bemor hujjatlari: meta = { patientId, orderId, kind, name, note, thumb }, file = File.
export async function upload(meta, file) {
  if (demo) await demo.addFile(meta, file)
  else {
    const head = new TextEncoder().encode(JSON.stringify(meta)), size = new DataView(new ArrayBuffer(4))
    size.setUint32(0, head.length)
    let response
    try { response = await fetch('api/files.add', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: new Blob([size, head, file]) }) } catch { throw new Error("Server bilan aloqa yo'q. Internetni tekshiring") }
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error ?? (response.status === 413 ? "Fayl juda katta. Eng ko'pi 30 MB" : 'Xatolik yuz berdi'))
  }
  changed()
}
export async function readFile(id) {
  if (demo) return demo.readFile(id)
  let response
  try { response = await fetch('api/files.read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) }) } catch { throw new Error("Server bilan aloqa yo'q. Internetni tekshiring") }
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error ?? 'Xatolik yuz berdi')
  return response.blob()
}
// ElevenLabs ovozi (mp3). Server ulanmagan bo'lsa null, u holda qurilmaning o'z ovozi o'qiydi.
export async function voiceClip(params) {
  if (demo) return demo.voice(params)
  try {
    const response = await fetch('api/voice.clip', { method: 'POST', signal: AbortSignal.timeout(6000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params) })
    return response.status === 200 ? await response.arrayBuffer() : null
  } catch { return null }
}
// Serverdagi har bir o'zgarish shu oynaga darhol yetib keladi (server/live.js). Aloqa uzilsa, o'zi qayta ulanadi va shu vaqt ichida odatdagidek so'rab turadi.
export const live = { on: false, start: () => {}, stop: () => {} }
if (!DEMO) {
  let socket = null, timer = null, tries = 0, wanted = false
  const mark = (on) => { if (live.on !== on) { live.on = on; bus.dispatchEvent(new Event('live')) } }
  const open = () => {
    clearTimeout(timer)
    if (!wanted || socket) return
    const ws = socket = new WebSocket(new URL('api/live', location.href).href.replace(/^http/, 'ws'))
    ws.onopen = () => { tries = 0; mark(true); changed() }
    ws.onmessage = () => changed()
    ws.onclose = () => {
      if (socket !== ws) return
      socket = null
      mark(false)
      if (wanted) timer = setTimeout(open, Math.min(30e3, 1000 * 2 ** tries++) * (0.7 + Math.random() * 0.6))
    }
  }
  const close = () => { clearTimeout(timer); const ws = socket; socket = null; ws?.close(); mark(false) }
  live.start = () => { wanted = true; open() }
  live.stop = () => { wanted = false; close() }
  // Mobil ilovada oyna yopilganda aloqa ham yopiladi: fonda eslatmani telefonning o'zi bajaradi, batareya tejaladi.
  document.addEventListener('visibilitychange', () => {
    if (!wanted) return
    if (!document.hidden) { tries = 0; open() } else if (globalThis.MedApp) close()
  })
  addEventListener('online', () => { tries = 0; open() })
}
export function useLive() {
  const [on, setOn] = useState(live.on)
  useBus('live', () => setOn(live.on))
  return on
}
export async function send(action, params) {
  const result = await query(action, params)
  changed()
  return result
}
export function useBus(event, handler) {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => {
    const run = () => ref.current()
    bus.addEventListener(event, run)
    return () => bus.removeEventListener(event, run)
  }, [event])
}

const sameList = (a, b) => { const [x, y] = [a, b].map((k) => { const [name, args] = JSON.parse(k); return args && 'q' in args && JSON.stringify([name, { ...args, q: '' }]) }); return !!x && x === y }

// Ma'lumotni o'qiydi va u o'zgarganda (shu oynada, boshqa oynada yoki serverda) yangilab turadi.
// background: oyna yig'ilgan bo'lsa ham so'rab turadi (ukol eslatmasi uchun).
export function useData(action, params = {}, every = 10e3, background = false) {
  const key = JSON.stringify([action, params])
  const [state, setState] = useState({ key: null, data: undefined, error: null })
  const latest = useRef(0), saw = useRef('')
  const load = useCallback(async () => {
    const [name, args] = JSON.parse(key)
    if (!name) return
    const turn = ++latest.current
    try {
      const data = await query(name, args)
      if (turn !== latest.current) return
      // Hech narsa o'zgarmagan bo'lsa, sahifa qayta chizilmaydi (telefon batareyasi tejaladi).
      const text = JSON.stringify(data)
      recent.set(key, { data, at: Date.now() })
      if (saw.current !== key + text) { saw.current = key + text; setState({ key, data, error: null }) }
    } catch (error) {
      saw.current = ''
      if (turn === latest.current) setState((s) => ({ key, data: s.key === key ? s.data : undefined, error }))
    }
  }, [key])
  useEffect(() => {
    load()
    // Jonli aloqa bor paytda vaqtga bog'liq ro'yxatlar uchun daqiqada bir marta so'rash yetadi.
    let last = Date.now()
    const timer = setInterval(() => { if ((background || !document.hidden) && (background || !live.on || Date.now() - last >= 60e3)) { last = Date.now(); load() } }, every)
    return () => { clearInterval(timer); latest.current++ }
  }, [load, every, background])
  useBus('change', load)
  if (state.key === key) return { ...state, reload: load }
  // Qidiruv so'zi yozilayotganda oldingi ro'yxat yangisi kelguncha joyida turadi, sahifa miltillamaydi.
  if (state.data !== undefined && sameList(state.key, key)) return { ...state, reload: load }
  const known = recent.get(key)
  return { data: known && Date.now() - known.at < 30e3 ? known.data : undefined, error: null, reload: load }
}
