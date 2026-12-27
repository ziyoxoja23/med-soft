const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
export const num = (n) => String(Math.round(n ?? 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ').replace('-', '−')
export const money = (n) => `${num(n)} so'm`
export const short = (n) => (Math.abs(n) >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.0', '').replace('.', ',')} mln` : Math.abs(n) >= 1e3 ? `${Math.round(n / 1e3)} ming` : String(n))
export const day = (s) => (s ? `${Number(s.slice(8, 10))}-${MONTHS[Number(s.slice(5, 7)) - 1]}` : '-')
export const fullDay = (s) => (s ? `${day(s)} ${s.slice(0, 4)}` : '-')
export const hour = (s) => s?.slice(11, 16) ?? ''
export const stamp = (s) => (s ? `${day(s)}, ${hour(s)}` : '-')
export const age = (birth, today) => {
  if (!birth) return null
  const years = Number(today.slice(0, 4)) - Number(birth.slice(0, 4))
  return today.slice(5) < birth.slice(5, 10) ? years - 1 : years
}
export const initials = (name = '') => name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
