// DHP serveriga ulanish: OAuth 2.0 (client_credentials) va FHIR transaction.
// Maxfiy kalitlar faqat server muhitida turadi (DHP_* o'zgaruvchilari), bazaga ham, brauzerga ham tushmaydi.
const { DHP_BASE_URL, DHP_TOKEN_URL, DHP_CLIENT_ID, DHP_CLIENT_SECRET, DHP_SCOPE } = process.env
export const dhpReady = !!(DHP_BASE_URL && DHP_TOKEN_URL && DHP_CLIENT_ID && DHP_CLIENT_SECRET)
export const dhpHost = dhpReady ? new URL(DHP_BASE_URL).host : null
let token = null

async function accessToken() {
  if (token && token.until > Date.now()) return token.value
  const response = await fetch(DHP_TOKEN_URL, {
    method: 'POST', signal: AbortSignal.timeout(15e3), headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: DHP_CLIENT_ID, client_secret: DHP_CLIENT_SECRET, ...(DHP_SCOPE && { scope: DHP_SCOPE }) }),
  })
  if (!response.ok) throw new Error(`Kirish kaliti olinmadi (${response.status})`)
  const body = await response.json()
  token = { value: body.access_token, until: Date.now() + (Number(body.expires_in ?? 300) - 30) * 1000 }
  return token.value
}
export async function sendBundle(bundle) {
  const response = await fetch(DHP_BASE_URL.replace(/\/$/, ''), {
    method: 'POST', signal: AbortSignal.timeout(30e3), body: JSON.stringify(bundle),
    headers: { 'Content-Type': 'application/fhir+json', Accept: 'application/fhir+json', Authorization: `Bearer ${await accessToken()}` },
  })
  const body = await response.json().catch(() => null)
  if (response.status === 401) token = null
  if (!response.ok) {
    const issue = body?.issue?.[0]
    throw new Error(`DHP rad etdi (${response.status}): ${issue?.details?.text ?? issue?.diagnostics ?? response.statusText}`)
  }
  return body?.entry?.find((e) => e.response?.location?.includes('Encounter/'))?.response.location ?? ''
}
