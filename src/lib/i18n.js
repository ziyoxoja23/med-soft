export const LANGS = { uz: "O'zbekcha", ru: 'Русский', en: 'English' }
const KEY = 'med-soft-lang'
const listeners = new Set()
let current = 'uz', DICTIONARY = {}, patterns = []
try { const saved = localStorage.getItem(KEY); if (Object.hasOwn(LANGS, saved ?? '')) current = saved } catch { /* o'zbekcha qoladi */ }
const apply = () => { if (globalThis.document) document.documentElement.lang = current }
apply()

export const lang = () => current
export async function setLang(next) {
  await loadLang(next)
  current = next
  try { localStorage.setItem(KEY, next) } catch { /* faqat shu safar */ }
  apply()
  listeners.forEach((run) => run(next))
}
export const onLang = (run) => { listeners.add(run); return () => listeners.delete(run) }

// DICTIONARY: { "o'zbekcha": [ruscha, inglizcha] }. Ichida {0}, {1} bo'lsa, u o'rniga istalgan matn tushadi, {0n} o'rniga faqat son.
const COLUMN = { ru: 0, en: 1 }
const compile = () => Object.keys(DICTIONARY).filter((k) => /\{0n?\}/.test(k)).sort((a, b) => b.length - a.length).map((key) => {
  const order = [...key.matchAll(/\{(\d)n?\}/g)].map((m) => Number(m[1]))
  const source = key.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\dn\}/g, '([\\d.,\\s]+)').replace(/\{\d\}/g, '(.+?)')
  return { key, order, test: new RegExp(`^${source}$`, 's') }
})
// Ruscha son shakli: 1 год, 2 года, 5 лет.
const plural = (n, [one, few, many]) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? few : many)
// Lug'at katta, shuning uchun faqat rus yoki ingliz tili tanlanganda yuklanadi.
export async function loadLang(next = current) {
  if (next === 'uz' || patterns.length) return
  DICTIONARY = (await import('../i18n/dictionary.js')).DICTIONARY
  patterns = compile()
}
const cache = new Map()
function find(text) {
  if (Object.hasOwn(DICTIONARY, text)) return DICTIONARY[text][COLUMN[current]]
  for (const { key, order, test } of patterns) {
    const found = test.exec(text)
    if (!found) continue
    return DICTIONARY[key][COLUMN[current]].replace(/\{(\d)(?:\|([^}]+))?\}/g, (_, n, forms) => {
      const value = t(found[order.indexOf(Number(n)) + 1])
      return forms ? `${value} ${plural(Number(value), forms.split('|'))}` : value
    })
  }
  return null
}
export function t(text) {
  if (current === 'uz' || !/\p{L}/u.test(text)) return text
  const id = current + text
  if (!cache.has(id)) {
    const core = text.trim()
    const found = find(core)
    if (cache.size > 5000) cache.clear()
    cache.set(id, found === null ? text : text.replace(core, () => found))
  }
  return cache.get(id)
}
