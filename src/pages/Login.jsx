import { useState } from 'react'
import { Banknote, BriefcaseBusiness, ChartPie, ClipboardCheck, ClipboardList, Code2, FlaskConical, Pill, Eye, EyeOff, LockKeyhole, RotateCcw, Server, Stethoscope, Syringe, UserRound, Warehouse } from 'lucide-react'
import { DEMO, query, resetDemo } from '../lib/client.js'
import { native } from '../lib/native.js'
import { LanguageSelect, Tile } from '../ui.jsx'

const DEMO_ROLES = [
  ['reception', 'Qabulxona', ClipboardList, 'blue', 'Bemorni kutib oladi'], ['doktor', 'Doktor', Stethoscope, 'teal', "Ko'radi va ukol tayinlaydi"], ['hamshira', 'Hamshira', Syringe, 'purple', 'Ukolni vaqtida qiladi'],
  ['kassa', 'Kassa', Banknote, 'green', "To'lovni qabul qiladi"], ['buxgalter', 'Buxgalter', ChartPie, 'blue', 'Oylik va hisobot'], ['apteka', 'Apteka', Pill, 'pink', 'Dori beradi'], ['ombor', 'Ombor', Warehouse, 'gray', 'Kirim va chiqim'], ['laborant', 'Laboratoriya', FlaskConical, 'indigo', 'Tahlil natijalari'], ['menejer', 'Menejer', ClipboardCheck, 'orange', 'Ish topshiradi'], ['ceo', 'CEO', BriefcaseBusiness, 'red', 'Hisobot va smenalar'], ['admin', 'Admin', Code2, 'gray', "Hamma bo'limlar"],
]

const roles = native ? DEMO_ROLES.filter(([login]) => ['doktor', 'hamshira'].includes(login)) : DEMO_ROLES

export default function Login({ onLogin }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [visible, setVisible] = useState(false)
  const enter = async (login, password) => {
    setBusy(true); setError('')
    try {
      const user = await query('login', { login, password })
      if (native && !['doctor', 'nurse'].includes(user.role)) { await query('logout'); throw new Error('Bu ilova faqat doktor va hamshiralar uchun. Boshqa lavozimlar saytdan kiradi') }
      onLogin(user)
    } catch (e) { setError(e.message); setBusy(false) }
  }
  return (
    <div className={`login${native ? ' connect' : ''}`}>
      <div className={`login-form${DEMO ? ' duo' : ''}`}><LanguageSelect />
        <h1 className="login-logo"><img src="./favicon.svg" alt="" width="76" height="76" />Med Soft</h1>
        <p className="lead-text">Zamonaviy klinika uchun yagona aqlli tizim</p>
        <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.target); enter(f.get('login'), f.get('password')) }}>
          <h2>Tizimga kirish</h2><p className="muted">Davom etish uchun login va parolingizni kiriting</p>
          <label htmlFor="login">Login</label>
          <div className="with-icon"><UserRound size={16} aria-hidden /><input id="login" name="login" placeholder="Loginni kiriting" autoComplete="username" autoCapitalize="none" required /></div>
          <label htmlFor="password">Parol</label>
          <div className="with-icon"><LockKeyhole size={16} aria-hidden /><input id="password" name="password" type={visible ? 'text' : 'password'} placeholder="••••••••" autoComplete="current-password" required /><button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Parolni yashirish' : "Parolni ko'rsatish"}>{visible ? <Eye size={16} /> : <EyeOff size={16} />}</button></div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn primary" disabled={busy}>Kirish</button>
        </form>
        {DEMO && <section><h2>Sinab ko'rish</h2><p className="muted">Sinab ko'rish uchun lavozimni tanlang</p>
          <div className="roles">{roles.map(([login, title, icon, tone, about]) => <button key={login} type="button" disabled={busy} onClick={() => enter(login, 'demo123')}><Tile icon={icon} tone={tone} size={19} /><span><b>{title}</b><small>{about}</small></span></button>)}</div>
          <p className="hint">{native ? "Avval doktor bo'lib kirib ukol tayinlang, keyin hamshira bo'lib kiring: ukol vaqtida telefon jiringlaydi." : "Ikki oynada ikki xil lavozim bilan kirsangiz, doktor tayinlagan ukol hamshiraga qanday borishini ko'rasiz."}</p>
          <button type="button" className="link" onClick={resetDemo}><RotateCcw size={14} aria-hidden /> Sinov ma'lumotlarini boshidan yaratish</button></section>}
        {native && <button type="button" className="link" onClick={() => native.disconnect()}><Server size={14} aria-hidden /> {DEMO ? 'Klinika serveriga ulanish' : 'Boshqa serverga ulanish'}</button>}
        <small className="copy">{new Date().getFullYear()} © Med Soft</small>
      </div>
    </div>
  )
}
