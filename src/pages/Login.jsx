import { useState } from 'react'
import { Banknote, BriefcaseBusiness, ClipboardList, Code2, FlaskConical, Pill, Eye, EyeOff, LockKeyhole, RotateCcw, Stethoscope, Syringe, UserRound } from 'lucide-react'
import { DEMO, query, resetDemo } from '../lib/client.js'
import { LanguageSelect } from '../ui.jsx'
import art from '../login.jpg'

const DEMO_ROLES = [
  ['reception', 'Reception', ClipboardList], ['doktor', 'Doktor', Stethoscope], ['hamshira', 'Hamshira', Syringe],
  ['kassa', 'Kassa', Banknote], ['apteka', 'Apteka', Pill], ['laborant', 'Laboratoriya', FlaskConical], ['ceo', 'CEO', BriefcaseBusiness], ['admin', 'Admin', Code2],
]

export default function Login({ onLogin }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [visible, setVisible] = useState(false)
  const enter = async (login, password) => {
    setBusy(true); setError('')
    try { onLogin(await query('login', { login, password })) } catch (e) { setError(e.message); setBusy(false) }
  }
  return (
    <div className="login">
      <div className="login-art"><img src={art} alt="" /><div><h1>Zamonaviy klinika uchun yagona aqlli tizim</h1><p>Qabulxona, shifokorlar, hamshiralar va kassa ishini bitta joyda, tez va xavfsiz boshqaring.</p></div></div>
      <div className="login-form"><LanguageSelect />
        <p className="login-logo"><img src="./favicon.svg" alt="" width="34" height="34" />Med Soft</p>
        <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.target); enter(f.get('login'), f.get('password')) }}>
          <h2>Tizimga kirish</h2><p className="muted">Davom etish uchun login va parolingizni kiriting</p>
          <label htmlFor="login">Login</label>
          <div className="with-icon"><UserRound size={16} aria-hidden /><input id="login" name="login" placeholder="Loginni kiriting" autoComplete="username" autoCapitalize="none" required /></div>
          <label htmlFor="password">Parol</label>
          <div className="with-icon"><LockKeyhole size={16} aria-hidden /><input id="password" name="password" type={visible ? 'text' : 'password'} placeholder="••••••••" autoComplete="current-password" required /><button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Parolni yashirish' : "Parolni ko'rsatish"}>{visible ? <Eye size={16} /> : <EyeOff size={16} />}</button></div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn primary" disabled={busy}>Kirish</button>
        </form>
        {DEMO && <section><p className="or"><span>Sinab ko'rish uchun lavozimni tanlang</span></p>
          <div className="roles">{DEMO_ROLES.map(([login, title, Icon]) => <button key={login} type="button" disabled={busy} onClick={() => enter(login, 'demo123')}><Icon size={18} aria-hidden />{title}</button>)}</div>
          <p className="hint">Ikki oynada ikki xil lavozim bilan kirsangiz, doktor tayinlagan ukol hamshiraga qanday borishini ko'rasiz.</p>
          <button type="button" className="link" onClick={resetDemo}><RotateCcw size={14} aria-hidden /> Sinov ma'lumotlarini boshidan yaratish</button></section>}
        <small className="copy">{new Date().getFullYear()} © Med Soft</small>
      </div>
    </div>
  )
}
