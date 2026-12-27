import { useState } from 'react'
import { Banknote, BriefcaseBusiness, ClipboardList, Code2, RotateCcw, Stethoscope, Syringe } from 'lucide-react'
import { DEMO, query, resetDemo } from '../lib/client.js'

const DEMO_ROLES = [
  ['reception', 'Reception', "Bemorni ro'yxatga oladi", ClipboardList], ['doktor', 'Doktor', 'Varaqa yozadi, ukol tayinlaydi', Stethoscope],
  ['hamshira', 'Hamshira', 'Eslatma oladi, ukol qiladi', Syringe], ['kassa', 'Kassa', "To'lov qabul qiladi", Banknote],
  ['ceo', 'CEO', "Daromad va hisobotlarni ko'radi", BriefcaseBusiness], ['admin', 'Admin', 'Dasturchi uchun panel', Code2],
]

export default function Login({ onLogin }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const enter = async (login, password) => {
    setBusy(true); setError('')
    try { onLogin(await query('login', { login, password })) } catch (e) { setError(e.message); setBusy(false) }
  }
  return (
    <div className="login">
      <div className="login-art"><div><img src="./favicon.svg" alt="" width="52" height="52" /><h1>Med Soft</h1><p>Klinikaning qabulxonasi, shifokorlari, hamshiralari va kassasi bitta tizimda.</p></div></div>
      <div className="login-form">
        <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.target); enter(f.get('login'), f.get('password')) }}>
          <h2>Tizimga kirish</h2>
          <div className="field full"><label htmlFor="login">Login</label><input id="login" name="login" autoComplete="username" autoCapitalize="none" required /></div>
          <div className="field full"><label htmlFor="password">Parol</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn primary" disabled={busy}>Kirish</button>
        </form>
        {DEMO && <section><h3>Sinab ko'rish uchun lavozimni tanlang</h3>
          <div className="roles">{DEMO_ROLES.map(([login, title, text, Icon]) => <button key={login} type="button" disabled={busy} onClick={() => enter(login, 'demo123')}><Icon size={20} aria-hidden /><span><b>{title}</b><small>{text}</small></span></button>)}</div>
          <p className="hint">Ikki oynada ikki xil lavozim bilan kirsangiz, doktor tayinlagan ukol hamshiraga qanday borishini ko'rasiz.</p>
          <button type="button" className="link" onClick={resetDemo}><RotateCcw size={14} aria-hidden /> Sinov ma'lumotlarini boshidan yaratish</button></section>}
      </div>
    </div>
  )
}
