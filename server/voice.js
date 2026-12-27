// ElevenLabs ovozi. Kalit faqat server muhitida turadi (ELEVENLABS_API_KEY), brauzerga va telefonga tushmaydi.
// Tashqariga faqat o'qiladigan matn ketadi: tayyor ibora yoki ism familiya. Har bir matn bir marta tayyorlanadi, keyin diskdan olinadi.
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MODEL = 'eleven_v4' // o'zbekchani biladigan model
const VOICE = 'Znb7CeSYbTJwksl1vVJz' // Guli, o'zbekcha ayol ovozi
const SPARE = 'EXAVITQu4vr4xnSDxMaL' // Sarah, tayyor ovoz: bepul tarifda ham ishlaydi
const PAUSE = { 401: 10 * 60e3, 402: 10 * 60e3, 403: 10 * 60e3, 429: 60e3 }

export function createVoice({ dir, key = process.env.ELEVENLABS_API_KEY, voice = process.env.ELEVENLABS_VOICE_ID || VOICE, url = 'https://api.elevenlabs.io', call = fetch }) {
  const making = new Map()
  let pausedUntil = 0, spareUntil = 0
  const status = { ready: !!key, error: '', spare: false }
  const pathOf = (text, who) => join(dir, `${createHash('sha256').update(`${MODEL}|${who}|${text}`).digest('hex')}.mp3`)

  async function make(text, lang, path, who) {
    const response = await call(`${url}/v1/text-to-speech/${encodeURIComponent(who)}?output_format=mp3_44100_128`, {
      method: 'POST', signal: AbortSignal.timeout(20e3), headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, model_id: MODEL, language_code: lang }),
    })
    if (!response.ok) {
      const detail = (await response.json().catch(() => null))?.detail
      // Kutubxona ovozi pullik tarif so'raydi. Tarif ulanguncha tayyor ovoz o'qiydi, bir soatda yana sinab ko'riladi.
      if (response.status === 402 && who !== SPARE) {
        spareUntil = Date.now() + 3600e3
        return make(text, lang, pathOf(text, SPARE), SPARE)
      }
      pausedUntil = Date.now() + (PAUSE[response.status] ?? 30e3)
      throw new Error(`ElevenLabs ${response.status}: ${String(detail?.message ?? detail?.status ?? 'javob xato').slice(0, 200)}`)
    }
    const sound = Buffer.from(await response.arrayBuffer())
    if (sound.length < 500) throw new Error("ElevenLabs bo'sh ovoz qaytardi")
    mkdirSync(dir, { recursive: true })
    const draft = `${path}.${randomUUID()}`
    writeFileSync(draft, sound, { mode: 0o600 })
    renameSync(draft, path) // yarim yozilgan fayl hech qachon o'qilmaydi
    status.spare = who !== voice
    return path
  }

  return {
    status: () => ({ ...status }),
    // Tayyor mp3 faylning manzili. Kalit yo'q yoki xizmat ishlamasa null: u holda qurilmaning o'z ovozi o'qiydi.
    async clip(text, lang) {
      if (!key || !text) return null
      const who = Date.now() < spareUntil ? SPARE : voice, path = pathOf(text, who)
      if (existsSync(path)) return path
      if (Date.now() < pausedUntil) return null
      if (!making.has(path)) making.set(path, make(text, lang, path, who).finally(() => making.delete(path)))
      try { const done = await making.get(path); status.error = ''; return done } catch (error) {
        if (status.error !== error.message) console.error(error.message)
        status.error = error.message
        return null
      }
    },
  }
}
