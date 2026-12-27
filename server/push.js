// Bosh ekranga o'rnatilgan veb-ilovaga (iPhone, Android) turtki: ilova yopiq bo'lsa ham telefonda eslatma chiqadi (Web Push, RFC 8030 va 8292).
// Turtkining ichi bo'sh: bemor haqidagi ma'lumot Apple yoki Google orqali o'tmaydi. Matnni telefonning o'zi shu serverdan o'qiydi (public/sw.js).
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const text = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
const RENEW = 6 * 3600e3 // Apple imzoni soatiga bir martadan ko'p yangilamaslikni so'raydi

export function createPush({ file, api, call = fetch }) {
  // Kalit bir marta yaratiladi va serverda qoladi. U almashsa, telefonlar eslatmani qayta yoqadi.
  if (!existsSync(file)) {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, JSON.stringify(generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' })), { mode: 0o600 })
  }
  const secret = createPrivateKey({ key: JSON.parse(readFileSync(file, 'utf8')), format: 'jwk' }), { x, y } = createPublicKey(secret).export({ format: 'jwk' })
  const publicKey = Buffer.concat([Buffer.from([4]), Buffer.from(x, 'base64url'), Buffer.from(y, 'base64url')]).toString('base64url')
  const passes = new Map(), memory = {}
  let timer = null, busy = false, again = false

  function pass(audience, origin) {
    const key = `${audience} ${origin}`, old = passes.get(key)
    if (old && Date.now() - old.at < RENEW) return old.token
    const body = `${text({ typ: 'JWT', alg: 'ES256' })}.${text({ aud: audience, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: origin.startsWith('https:') ? origin : 'https://localhost' })}`
    const token = `${body}.${sign('sha256', Buffer.from(body), { key: secret, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`
    passes.set(key, { token, at: Date.now() })
    return token
  }
  async function send({ endpoint, origin }) {
    try {
      const response = await call(endpoint, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15e3),
        headers: { TTL: '900', Urgency: 'high', Authorization: `vapid t=${pass(new URL(endpoint).origin, origin)}, k=${publicKey}` },
      })
      await response.arrayBuffer()
      if ([404, 410].includes(response.status)) api.forgetPush(endpoint) // ilova telefondan o'chirilgan
      else if (!response.ok) console.error(`Eslatma yuborilmadi: ${new URL(endpoint).host} ${response.status}`)
    } catch (error) { console.error(`Eslatma yuborilmadi: ${error.message}`) }
  }
  async function run() {
    if (busy) return void (again = true)
    busy = true
    try { await Promise.all(api.pushTargets(memory).map(send)) } catch (error) { console.error(error) } finally { busy = false }
    if (again) { again = false; return run() }
  }
  return {
    publicKey, run,
    // Kimdir biror narsa yozsa (masalan, ukolga odam keldi), navbatdagi tekshiruv kutilmaydi.
    soon() { timer ??= setTimeout(() => { timer = null; run() }, 500) },
    close() { clearTimeout(timer) },
  }
}
