// Ilovaning veb-sayti: bosh ekranga o'rnatish va yopiq turganda ham eslatma olish.
import { useEffect, useState } from 'react'
import { DEMO, EMBEDDED, query } from './client.js'
import { lang, onLang } from './i18n.js'
import { webapp } from './native.js'

const worker = webapp && !EMBEDDED && 'serviceWorker' in navigator && globalThis.isSecureContext
export const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const CHROME_IOS = /CriOS/.test(navigator.userAgent)
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
export const canInstall = webapp && !EMBEDDED

const watch = new Set(), tell = () => watch.forEach((run) => run())
let offer = null // Android va kompyuterdagi Chrome o'rnatishni o'zi taklif qiladi
if (canInstall) {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; tell() })
  addEventListener('appinstalled', () => { offer = null; tell() })
}
const saveLang = () => caches.open('med-til').then((c) => c.put(new URL('til', location.href), new Response(lang()))).catch(() => {})
if (worker) {
  navigator.serviceWorker.register('./sw.js').catch(() => {})
  saveLang(); onLang(saveLang)
}
export function useInstall() {
  const [, draw] = useState(0)
  useEffect(() => { const run = () => draw((n) => n + 1); watch.add(run); return () => watch.delete(run) }, [])
  return { show: canInstall && !installed(), run: offer && (async () => { const event = offer; offer = null; await event.prompt(); tell() }) }
}

// Xabar: faqat klinika serverida. Sinov versiyasida server yo'q, shuning uchun yopiq turganda eslatadigan ham yo'q.
export const pushable = worker && !DEMO && 'PushManager' in globalThis && 'Notification' in globalThis
const bytes = (key) => Uint8Array.from(atob(key.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
const same = (a, b) => !!a && a.byteLength === b.length && new Uint8Array(a).every((v, i) => v === b[i])
async function subscribe() {
  const [ready, key] = await Promise.all([navigator.serviceWorker.ready, query('push.key')])
  if (!key) return
  const want = bytes(key)
  let device = await ready.pushManager.getSubscription()
  if (device && !same(device.options.applicationServerKey, want)) { await device.unsubscribe(); device = null } // server kaliti almashgan
  device ??= await ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want })
  await query('push.save', { endpoint: device.endpoint, origin: location.origin })
}
// Holat: ask (so'rash kerak), on, off (telefon sozlamasida yopilgan), null (kerak emas yoki bo'lmaydi)
export function usePush() {
  const read = () => (!pushable ? null : { default: 'ask', granted: 'on', denied: 'off' }[Notification.permission])
  const [state, setState] = useState(read)
  useEffect(() => { if (state === 'on') subscribe().catch(() => {}) }, [state])
  return [state, async () => { await Notification.requestPermission(); setState(read()) }]
}
// Chiqqan xodimning eslatmasi shu telefonga bormaydi.
export async function dropPush() {
  if (!pushable) return
  const device = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
  if (device) await query('push.remove', { endpoint: device.endpoint })
}
