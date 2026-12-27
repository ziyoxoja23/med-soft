import { t } from './i18n.js'

// Excel "=", "+", "-", "@" bilan boshlangan yozuvni formula deb o'qimasin. Son va telefon o'z holicha qoladi.
const cell = (v) => { const s = String(v ?? ''); return `"${(/^[=+\-@\t\r]/.test(s) && !/^[+-][\d ()-]+$/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"` }
export function saveCsv(name, head, lines) {
  const url = URL.createObjectURL(new Blob(['\ufeff' + [head.map(t), ...lines].map((r) => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  Object.assign(document.createElement('a'), { href: url, download: `${name}.csv` }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1e3)
}
