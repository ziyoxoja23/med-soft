// React'ning JSX funksiyalari ustidagi yupqa qatlam: sahifadagi har bir yozuv tanlangan tilga shu yerda o'giriladi.
// Kodda matnlar o'zbekcha yoziladi, tarjimalar dictionary.js da turadi.
import { Fragment, jsx as reactJsx, jsxs as reactJsxs } from 'react/jsx-runtime'
import { lang, t } from '../lib/i18n.js'

const ATTRIBUTES = ['title', 'placeholder', 'aria-label']
const text = (child) => (typeof child === 'string' ? t(child) : child)
// O'z komponentlarimiz (funksiyalar) matnni ichida chiqaradi, shuning uchun ular o'tkazib yuboriladi: bir matn ikki marta o'girilmaydi.
function translate(type, props) {
  if (lang() === 'uz' || typeof type === 'function') return props
  const out = { ...props }
  // Forma qiymati bo'lgan <option> da faqat ko'rinadigan yozuv o'giriladi, `value` o'zgarmaydi.
  if (type === 'option' && out.value === undefined) out.value = [props.children].flat().join('')
  if ('children' in props) out.children = Array.isArray(props.children) ? props.children.map(text) : text(props.children)
  for (const name of ATTRIBUTES) if (typeof props[name] === 'string') out[name] = t(props[name])
  return out
}
export const jsx = (type, props, key) => reactJsx(type, translate(type, props), key)
export const jsxs = (type, props, key) => reactJsxs(type, translate(type, props), key)
export { Fragment }
