// Ilovaning veb-sayti (ilova.html) uchun: internet uzilsa ham ochiladi va ilova yopiq turganda ukol eslatmasini ko'rsatadi.
const CACHE = 'med-ilova-1', HOME = new URL('./ilova.html', self.location).href
const WORDS = {
  uz: { due: 'Ukol vaqti keldi', open: "Batafsil ko'rish uchun ilovani oching", news: 'Yangi eslatma' },
  ru: { due: 'Пора делать укол', open: 'Откройте приложение, чтобы посмотреть', news: 'Новое напоминание' },
  en: { due: 'Injection due', open: 'Open the app for details', news: 'New reminder' },
}

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    await cache.add(new Request(HOME, { cache: 'no-cache' }))
    const files = await fetch('./ilova-files.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => [])
    await Promise.all([...files, 'icons/app-192.png', 'favicon.svg'].map((name) => cache.add(new URL(name, HOME)).catch(() => {})))
  })())
})
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('med-ilova-') && name !== CACHE) await caches.delete(name)
  await self.clients.claim()
})()))

async function page(request) {
  const cache = await caches.open(CACHE)
  try {
    const fresh = await fetch(request, { signal: AbortSignal.timeout(6000) })
    if (fresh.ok) await cache.put(HOME, fresh.clone())
    return fresh
  } catch { return (await cache.match(HOME)) ?? Response.error() }
}
async function file(request) {
  const cache = await caches.open(CACHE), known = await cache.match(request)
  if (known) return known
  const fresh = await fetch(request)
  if (fresh.ok && fresh.status === 200) {
    await cache.put(request, fresh.clone())
    const all = await cache.keys() // eski versiya fayllari to'planib qolmaydi
    if (all.length > 260) await Promise.all(all.filter((x) => x.url !== HOME).slice(0, 80).map((x) => cache.delete(x)))
  }
  return fresh
}
// Bemorlar ma'lumoti (/api/) hech qachon saqlanmaydi.
self.addEventListener('fetch', (event) => {
  const { request } = event, url = new URL(request.url), base = new URL('./', self.location).pathname
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(base)) return
  const path = url.pathname.slice(base.length)
  if (request.mode === 'navigate') { if (/^ilova(\.html)?$/.test(path)) event.respondWith(page(request)) } else if (/^(assets|icons|people|voice)\/|^favicon\.svg$/.test(path)) event.respondWith(file(request))
})

// Serverdan bo'sh turtki keladi, matnni ilovaning o'z serveridan o'qiymiz: bemor ismi Apple yoki Google orqali o'tmaydi.
async function remind() {
  const lang = await caches.match(new URL('./til', HOME)).then((r) => r?.text()).catch(() => null), words = WORDS[lang] ?? WORDS.uz
  let show = { title: words.news, body: words.open, tag: 'med-news', link: '/' }
  try {
    const response = await fetch(new URL('./api/app.sync', HOME), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(8000) })
    const { data } = await response.json(), due = data.doses.filter((d) => d.at <= Date.now() + 5000 && d.at > Date.now() - 25 * 60e3)
    const last = data.notices.at(-1)
    if (due.length) show = { title: words.due, tag: `med-dose-${due.at(-1).id}`, link: '/', urgent: true, body: due.map((d) => [`${d.hour} ${d.patient}: ${d.what}`, d.place, d.allergies && `⚠ ${d.allergies}`].filter(Boolean).join(', ')).join('\n') }
    else if (last) show = { title: last.title, body: last.body, tag: `med-${last.id}`, link: '/' }
  } catch { /* server javob bermadi yoki kirish muddati tugagan: umumiy matn chiqadi */ }
  const open = (await self.clients.matchAll({ type: 'window' })).some((c) => c.visibilityState === 'visible')
  await self.registration.showNotification(show.title, {
    body: show.body, tag: show.tag, renotify: true, icon: './icons/app-192.png', data: { link: show.link },
    // Ilova ochiq turgan bo'lsa, ovozni uning o'zi chiqaradi.
    ...(open ? { silent: true } : { vibrate: [500, 250, 500, 250, 500], requireInteraction: !!show.urgent }),
  })
}
self.addEventListener('push', (event) => event.waitUntil(remind()))
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window' }), app = windows.find((c) => /\/ilova(\.html)?([?#]|$)/.test(c.url))
    if (app) return app.focus()
    return self.clients.openWindow(HOME)
  })())
})
