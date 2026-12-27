import { lang } from './i18n.js'

const MONTHS = {
  uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
}
const RU_ALONE = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь']
const WORDS = { uz: ["so'm", 'mln', 'ming'], ru: ['сум', 'млн', 'тыс.'], en: ['UZS', 'M', 'K'] }
const month = (s) => Number(s.slice(5, 7)) - 1

export const currency = () => WORDS[lang()][0]
export const monthName = (s) => (lang() === 'ru' ? RU_ALONE : MONTHS[lang()])[month(s)]
export const num = (n) => String(Math.round(n ?? 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ').replace('-', '−')
export const money = (n) => `${num(n)} ${currency()}`
export const short = (n) => (Math.abs(n) >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.0', '').replace('.', ',')} ${WORDS[lang()][1]}` : Math.abs(n) >= 1e3 ? `${Math.round(n / 1e3)} ${WORDS[lang()][2]}` : String(n))
export const day = (s) => (s ? `${Number(s.slice(8, 10))}${lang() === 'uz' ? '-' : ' '}${MONTHS[lang()][month(s)]}` : '-')
export const fullDay = (s) => (s ? `${day(s)} ${s.slice(0, 4)}` : '-')
export const hour = (s) => s?.slice(11, 16) ?? ''
export const stamp = (s) => (s ? `${day(s)}, ${hour(s)}` : '-')
export const age = (birth, today) => {
  if (!birth) return null
  const years = Number(today.slice(0, 4)) - Number(birth.slice(0, 4))
  return today.slice(5) < birth.slice(5, 10) ? years - 1 : years
}
export const initials = (name = '') => name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
