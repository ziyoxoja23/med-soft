// Ukol eslatmasining ovozi: qattiq jiringlash va bemor ismini o'qish.
import { lang } from './i18n.js'
import { native } from './native.js'

export const SOUNDS = { both: 'Jiringlash va ism', ring: 'Faqat jiringlash', voice: 'Faqat ism' }
const KEY = 'med-soft-alarm'
let sound = 'both'
try { const saved = localStorage.getItem(KEY); if (Object.hasOwn(SOUNDS, saved ?? '')) sound = saved } catch { /* odatdagisi qoladi */ }
export const getSound = () => sound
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

const RING = 2600
function ring() {
  if (context?.state !== 'running') return () => {}
  const out = context.createDynamicsCompressor(), gain = context.createGain(), start = context.currentTime + 0.05, all = []
  gain.connect(out).connect(context.destination)
  gain.gain.value = 0
  for (let i = 0; i < 10; i++) {
    const at = start + i * 0.25
    gain.gain.setValueAtTime(0.9, at); gain.gain.setValueAtTime(0, at + 0.19)
    for (const hz of i % 2 ? [1320, 2640] : [990, 1980]) {
      const osc = context.createOscillator()
      osc.type = 'square'; osc.frequency.value = hz
      osc.connect(gain); osc.start(at); osc.stop(at + 0.2); all.push(osc)
    }
  }
  return () => { gain.disconnect(); for (const o of all) try { o.stop() } catch { /* tugagan */ } }
}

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
  say.rate = 0.9; say.volume = 1
  say.onend = say.onerror = done
  synth.cancel(); synth.speak(say)
}

// To'xtatilguncha takrorlanadi: jiringlash, ism, qisqa jimlik. Qaytgan funksiya ovozni to'xtatadi.
export function startAlarm(names, { once = false } = {}) {
  let stopped = false, timer, hush = () => {}
  const later = (run, ms) => { clearTimeout(timer); timer = setTimeout(run, ms) }
  const cycle = async () => {
    await unlock()
    if (stopped) return
    if (sound !== 'voice') hush = ring()
    later(() => {
      if (stopped) return
      let ended = false
      const next = () => { if (ended || stopped) return; ended = true; if (!once) later(cycle, 1800) }
      if (sound === 'ring') return next()
      speak(names, next)
      later(next, 5000 + names.length * 2500) // ovoz javob bermasa ham jiringlash davom etadi
    }, sound === 'voice' ? 0 : RING)
  }
  cycle()
  return () => { stopped = true; clearTimeout(timer); hush(); globalThis.speechSynthesis?.cancel() }
}
