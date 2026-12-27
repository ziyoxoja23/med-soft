// claude.ai ichida manzil qatori o'zgarmaydi, shuning uchun sahifa manzili brauzer tarixining o'zida saqlanadi.
// Shu sabab "orqaga" tugmasi saytdan chiqarmaydi, sahifa yangilanganda esa xodim turgan joyida qoladi.
import { useLayoutEffect, useState } from 'react'
import { Router, createPath, parsePath } from 'react-router-dom'

const KEEP = `med-soft-path${globalThis.name?.startsWith('med-') ? `-${globalThis.name}` : ''}` // bitta sahifada ikkita telefon turganda aralashmaydi
const saved = () => { try { return sessionStorage.getItem(KEEP) } catch { return null } }
const keep = (path) => { try { sessionStorage.setItem(KEEP, path) } catch { /* saqlanmaydi */ } }
const read = () => {
  const { path = '/', key = 'default', usr = null } = history.state ?? {}
  return { pathname: '/', search: '', hash: '', ...parsePath(path), state: usr, key }
}
let listener = () => {}
function move(method, to, usr = null) {
  const path = typeof to === 'string' ? to : createPath(to), idx = (history.state?.idx ?? 0) + (method === 'pushState' ? 1 : 0)
  history[method]({ path, usr, idx, key: Math.random().toString(36).slice(2, 10) }, '')
  keep(path)
  listener(method === 'pushState' ? 'PUSH' : 'REPLACE')
}
const navigator = {
  createHref: (to) => (typeof to === 'string' ? to : createPath(to)),
  go: (n) => history.go(n),
  push: (to, state) => move('pushState', to, state),
  replace: (to, state) => move('replaceState', to, state),
}

export function FrameRouter({ children }) {
  const [at, setAt] = useState(() => {
    if (!history.state?.path) history.replaceState({ path: saved() ?? '/', idx: 0 }, '')
    return { action: 'POP', location: read() }
  })
  useLayoutEffect(() => {
    listener = (action) => setAt({ action, location: read() })
    const back = () => { keep(history.state?.path ?? '/'); listener('POP') }
    addEventListener('popstate', back)
    return () => removeEventListener('popstate', back)
  }, [])
  return <Router location={at.location} navigationType={at.action} navigator={navigator}>{children}</Router>
}
