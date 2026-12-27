import { useEffect, useState } from 'react'
import { FlaskConical, RefreshCw, Server, WifiOff } from 'lucide-react'
import { native } from '../lib/native.js'
import { LanguageSelect } from '../ui.jsx'

const ERRORS = {
  address: "Manzil noto'g'ri. Namuna: klinika.uz yoki 192.168.1.10:3000",
  insecure: 'Internetdagi server faqat https bilan ishlaydi. Manzilni https:// bilan yozing',
  offline: "Serverga ulanib bo'lmadi. Internet yoki klinika Wi-Fi tarmog'ini tekshiring",
  other: 'Bu manzilda Med Soft topilmadi. Manzilni administratordan aniqlang',
}

// Mobil ilovaning birinchi oynasi: klinika serverini tanlash yoki sinov rejimi.
export default function Connect({ lost }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    globalThis.medConnectFailed = (code) => { setBusy(false); setError(ERRORS[code] ?? ERRORS.offline) }
    return () => { delete globalThis.medConnectFailed }
  }, [])
  return (
    <div className="login connect">
      <div className="login-form"><LanguageSelect />
        <p className="login-logo"><img src="./favicon.svg" alt="" width="34" height="34" />Med Soft</p>
        {lost && <section className="card lost"><WifiOff size={26} aria-hidden /><h2>Server bilan aloqa yo'q</h2><p className="muted">Oldin olingan ukol eslatmalari baribir jiringlaydi.</p>
          <button type="button" className="btn primary" onClick={() => native.retry()}><RefreshCw size={16} aria-hidden />Qayta urinish</button></section>}
        <form onSubmit={(e) => { e.preventDefault(); setBusy(true); setError(''); native.connect(new FormData(e.target).get('server')) }}>
          <h2>Klinikaga ulanish</h2><p className="muted">Doktor va hamshiralar uchun ilova</p>
          <label htmlFor="server">Server manzili</label>
          <div className="with-icon"><Server size={16} aria-hidden /><input id="server" name="server" defaultValue={native.server()} placeholder="klinika.uz" inputMode="url" autoCapitalize="none" autoCorrect="off" required /></div>
          <p className="hint">Manzilni klinika administratori beradi. Bu kompyuterda Med Soft ochiladigan manzil.</p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className={`btn ${lost ? 'light' : 'primary'}`} disabled={busy}>{busy ? 'Ulanmoqda' : 'Ulanish'}</button>
        </form>
        <section><p className="or"><span>yoki</span></p>
          <button type="button" className="btn light" onClick={() => native.demo()}><FlaskConical size={16} aria-hidden />Serversiz sinab ko'rish</button></section>
      </div>
    </div>
  )
}
