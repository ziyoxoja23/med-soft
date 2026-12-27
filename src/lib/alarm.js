// Ukol eslatmasi: vibratsiya yoki yumshoq signal va bemor ismini o'qish.
import { lang } from './i18n.js'
import { native } from './native.js'
import { EMBEDDED, voiceClip } from './client.js'

// Telefonda vibratsiya yetadi. Kompyuterda vibratsiya yo'q, shuning uchun u yerda yumshoq signal chalinadi.
const buzzes = !!native || (typeof navigator !== 'undefined' && !!navigator.vibrate && matchMedia('(pointer: coarse)').matches)
export const SOUNDS = { ...(buzzes && { vibrate: 'Vibratsiya va ism', quiet: 'Faqat vibratsiya' }), both: 'Yumshoq signal va ism', ring: 'Faqat yumshoq signal', voice: 'Faqat ism' }
const KEY = 'med-soft-alarm-2'
let sound = buzzes ? 'vibrate' : 'both'
try { const saved = localStorage.getItem(KEY); if (Object.hasOwn(SOUNDS, saved ?? '')) sound = saved } catch { /* odatdagisi qoladi */ }
export const getSound = () => sound
// Balandligi: past, o'rtacha, baland.
export const LEVELS = { low: 'Past', mid: "O'rtacha", high: 'Baland' }
const GAIN = { low: 0.35, mid: 1, high: 2.2 }
let level = 'mid'
try { const saved = localStorage.getItem('med-soft-volume'); if (Object.hasOwn(LEVELS, saved ?? '')) level = saved } catch { /* odatdagisi qoladi */ }
export const getLevel = () => level
export function setLevel(next) { level = next; native?.setVolume?.(next); try { localStorage.setItem('med-soft-volume', next) } catch { /* faqat shu safar */ } }
export function setSound(next) { sound = next; native?.setSound(next); try { localStorage.setItem(KEY, next) } catch { /* faqat shu safar */ } }

let context
// Brauzer ovozga faqat sahifa bir marta bosilgandan keyin ruxsat beradi.
export async function unlock() {
  try {
    context ??= new AudioContext()
    if (context.state !== 'running') await Promise.race([context.resume(), new Promise((r) => setTimeout(r, 300))])
    return context.state === 'running'
  } catch { return false }
}

// Uch notali yumshoq qo'ng'iroq, ikki marta. Sekin so'nadi, qichqirmaydi.
const RING = 2600
function ring() {
  if (context?.state !== 'running') return () => {}
  const start = context.currentTime + 0.05, all = []
  for (let i = 0; i < 6; i++) {
    const at = start + (i % 3) * 0.22 + (i > 2 ? 1.3 : 0), osc = context.createOscillator(), gain = context.createGain()
    osc.type = 'sine'; osc.frequency.value = [659.3, 784, 987.8][i % 3]
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(0.22 * GAIN[level], at + 0.03); gain.gain.exponentialRampToValueAtTime(0.001, at + 0.75)
    osc.connect(gain).connect(context.destination); osc.start(at); osc.stop(at + 0.8); all.push(osc)
  }
  return () => { for (const o of all) try { o.stop() } catch { /* tugagan */ } }
}
const chimes = () => ['both', 'ring'].includes(sound)
const speaks = () => ['vibrate', 'both', 'voice'].includes(sound)
function buzz() { if (buzzes && sound !== 'voice') navigator.vibrate?.([500, 250, 500, 250, 500]) }

// Ko'p qurilmada o'zbekcha ovoz yo'q. U holda ism turkcha yoki ruscha ovozga mos yozuvda o'qiladi.
const swap = (text, pairs) => pairs.reduce((s, [from, to]) => s.replaceAll(from, to).replaceAll(from[0].toUpperCase() + from.slice(1), to[0].toUpperCase() + to.slice(1)), text.replace(/[ʻʼ’‘`]/g, "'"))
export const turkish = (s) => swap(s, [["o'", 'ö'], ["g'", 'ğ'], ['sh', 'ş'], ['ch', 'ç'], ['j', 'c'], ['q', 'k'], ['x', 'h'], ["'", ' ']].slice(0, 7)).replaceAll("'", '')
export const cyrillic = (s) => swap(s, [["o'", 'у'], ["g'", 'г'], ['sh', 'ш'], ['ch', 'ч'], ['yo', 'ё'], ['yu', 'ю'], ['ya', 'я'], ['ye', 'е'], ['ts', 'ц'], ...Object.entries({ a: 'а', b: 'б', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'х', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'к', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', x: 'х', y: 'й', z: 'з' })]).replaceAll("'", '')
const HELLO = { uz: 'Ukol vaqti keldi. Bemor', ru: 'Пора делать укол. Пациент', en: 'Injection time. Patient' }

export function phrase(names, voices, ui = lang()) {
  const find = (code) => voices.find((v) => v.lang.toLowerCase().startsWith(code))
  const list = names.join(', ')
  if (ui === 'ru' && find('ru')) return { voice: find('ru'), text: `${HELLO.ru}: ${cyrillic(list)}` }
  if (ui === 'en' && find('en')) return { voice: find('en'), text: `${HELLO.en}: ${list}` }
  const uz = `${HELLO.uz}: ${list}`
  if (find('uz')) return { voice: find('uz'), text: uz }
  if (find('tr')) return { voice: find('tr'), text: turkish(uz) }
  if (find('ru')) return { voice: find('ru'), text: cyrillic(uz) }
  return { voice: null, text: uz }
}
function speak(names, done) {
  const synth = globalThis.speechSynthesis
  if (!synth) return done()
  const { voice, text } = phrase(names, synth.getVoices())
  const say = new SpeechSynthesisUtterance(text)
  if (voice) { say.voice = voice; say.lang = voice.lang }
  say.rate = 0.9; say.volume = level === 'low' ? 0.4 : 1
  say.onend = say.onerror = done
  synth.cancel(); synth.speak(say)
}

// ElevenLabs ovozlari: bir marta olinadi, keyin xotiradan chalinadi.
const clips = new Map()
async function clip(params) {
  const key = JSON.stringify(params)
  if (!clips.has(key)) {
    const data = await voiceClip(params)
    if (!data || !context) return null
    try { clips.set(key, await context.decodeAudioData(data)) } catch { return null }
  }
  return clips.get(key)
}
// Ibora va hamma ismlar tayyor bo'lsagina: yarmi bir ovozda, yarmi boshqasida o'qilmaydi.
async function load(people) {
  const all = await Promise.all([{ hello: lang() }, ...people.map((p) => (p.patientId ? { patientId: p.patientId } : { self: true }))].map(clip))
  return all.every(Boolean) ? all : null
}
function play(buffers, done) {
  const volume = context.createGain()
  volume.gain.value = Math.min(1.5, GAIN[level]); volume.connect(context.destination)
  let at = context.currentTime + 0.05, last
  const all = buffers.map((buffer) => {
    const source = context.createBufferSource()
    source.buffer = buffer; source.connect(volume); source.start(at)
    at += buffer.duration + 0.15
    return (last = source)
  })
  last.onended = done
  return { stop: () => { last.onended = null; for (const s of all) try { s.stop() } catch { /* tugagan */ } }, ms: (at - context.currentTime) * 1000 }
}

// Tizim ikki oynada ochiq bo'lsa, eslatma ikkalasida ko'rinadi, lekin ovoz faqat bittasidan chiqadi.
const TURN = 'med-soft-ringing', ME = Math.random().toString(36).slice(2), ALIVE = 4000
const turn = () => { try { return JSON.parse(localStorage.getItem(TURN)) } catch { return null } }
const hold = () => { try { localStorage.setItem(TURN, JSON.stringify({ id: ME, at: Date.now() })) } catch { /* bitta oyna deb olinadi */ } }
const taken = () => { const now = turn(); return !!now && now.id !== ME && Date.now() - now.at < ALIVE }
async function myTurn() {
  // claude.ai dagi sinov sahifalari bir-birini ko'rmaydi, shuning uchun faqat ekranda turgani gapiradi.
  if (EMBEDDED && (document.hidden || !innerWidth)) return false
  if (taken()) return false
  hold()
  await new Promise((r) => setTimeout(r, 80)) // ikki oyna bir paytda boshlasa, oxirgi yozgani qoladi
  return !taken()
}

// people: [{ name, patientId }]. To'xtatilguncha takrorlanadi: jiringlash, ism, qisqa jimlik. Qaytgan funksiya ovozni to'xtatadi.
export function startAlarm(people, { once = false } = {}) {
  let stopped = false, timer, hush = () => {}, clipsReady = null, beat = 0
  const later = (run, ms) => { clearTimeout(timer); timer = setTimeout(run, ms) }
  const cycle = async () => {
    await unlock()
    if (stopped) return
    if (!once && context?.state === 'running') {
      const mine = await myTurn()
      if (stopped) return
      if (!mine) { clearInterval(beat); beat = 0; return later(cycle, 1500) }
      beat ||= setInterval(hold, 1000)
    }
    // Ovoz bir marta tanlanadi: eslatma boshida qurilma ovozi o'qisa, keyin boshqa ovozga almashmaydi.
    const ready = speaks() ? (clipsReady ??= load(people)) : null
    buzz()
    if (chimes()) hush = ring()
    later(async () => {
      const buffers = await ready
      if (stopped) return
      let ended = false
      const next = () => { if (ended || stopped) return; ended = true; if (!once) later(cycle, 1800) }
      if (!speaks()) return next()
      if (buffers && context.state === 'running') {
        const playing = play(buffers, next)
        hush = playing.stop
        return later(next, playing.ms + 2000)
      }
      if (context && context.state !== 'running') return next() // ovozga hali ruxsat yo'q: boshqa ovoz bilan ham gapirilmaydi
      speak(people.map((p) => p.name), next)
      later(next, 5000 + people.length * 2500) // ovoz javob bermasa ham jiringlash davom etadi
    }, sound === 'voice' ? 0 : RING)
  }
  cycle()
  return () => { stopped = true; clearTimeout(timer); if (beat) { clearInterval(beat); try { if (turn()?.id === ME) localStorage.removeItem(TURN) } catch { /* yo'q */ } } hush(); globalThis.speechSynthesis?.cancel(); if (buzzes) navigator.vibrate?.(0) }
}
