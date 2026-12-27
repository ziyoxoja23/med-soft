import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Activity, ArrowLeft, BedDouble, Bell, CalendarDays, Database, FlaskConical, HeartPulse, History, LayoutDashboard, Menu, Pill, Plug, Receipt, Search, Settings, Stethoscope, Syringe, Target, UserCog, UserRound, Wallet, X } from 'lucide-react'
import { ROLES } from '../core/schema.js'
import { DEMO, query, send, useData } from './lib/client.js'
import { stamp } from './lib/format.js'
import { t } from './lib/i18n.js'
import { Avatar, Form, LanguageSelect, Modal, useApp } from './ui.jsx'

const NAV = [
  ['Asosiy menyu', [
    ['/', LayoutDashboard, 'Dashboard', null],
  ]],
  ['Klinika', [
    ['/doctors', Stethoscope, 'Doktorlar', ['reception', 'ceo', 'admin']],
    ['/patients', UserRound, 'Bemorlar', ['reception', 'doctor', 'nurse', 'cashier', 'ceo', 'admin']],
    ['/appointments', CalendarDays, 'Qabullar', ['reception', 'doctor', 'ceo', 'admin']],
    ['/injections', Syringe, 'Ukollar jadvali', ['nurse', 'doctor', 'admin']],
    ['/lab', FlaskConical, 'Laboratoriya', ['doctor', 'nurse', 'admin']],
    ['/wards', BedDouble, 'Palatalar', ['reception', 'doctor', 'nurse', 'ceo', 'admin']],
    ['/pharmacy', Pill, 'Apteka', ['doctor', 'nurse', 'ceo', 'admin']],
  ]],
  ['Marketing', [
    ['/leads', Target, 'Lidlar', ['ceo', 'admin']],
  ]],
  ['Moliya', [
    ['/invoices', Receipt, 'Hisoblar', ['cashier', 'reception', 'ceo', 'admin']],
    ['/cash', Wallet, 'Kassa hisoboti', ['cashier', 'ceo', 'admin']],
  ]],
  ['Boshqaruv', [
    ['/settings/staff', UserCog, 'Xodimlar va parollar', ['ceo', 'admin']],
    ['/settings', Settings, 'Sozlamalar', ['ceo', 'admin']],
  ]],
  ['Dasturchi', [
    ['/dmed', Plug, 'DMED almashinuvi', ['admin']],
    ['/system', Activity, 'Tizim holati', ['admin']],
    ['/database', Database, "Ma'lumotlar bazasi", ['admin']],
    ['/audit', History, 'Amallar tarixi', ['admin']],
  ]],
]

let audio
function beep() {
  try {
    audio ??= new AudioContext()
    for (const [at, hz] of [[0, 880], [0.22, 1175]]) {
      const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime + at
      osc.frequency.value = hz
      gain.gain.setValueAtTime(0.18, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2)
      osc.connect(gain).connect(audio.destination)
      osc.start(t); osc.stop(t + 0.2)
    }
  } catch { /* ovoz bo'lmasa ham eslatma ekranda ko'rinadi */ }
}

function Notifications() {
  const { data } = useData('notifications.list', {}, 8e3)
  const [open, setOpen] = useState(false)
  const [toasts, setToasts] = useState([])
  const last = useRef(null)
  const box = useRef(null)
  const go = useNavigate()

  useEffect(() => {
    if (!data) return
    const top = data.items[0]?.id ?? 0
    // Kirganda faqat o'qilmagan ukol eslatmalari ko'rsatiladi, keyin har bir yangi xabar.
    const fresh = data.items.filter((n) => !n.read && (last.current === null ? ['injection', 'warning'].includes(n.type) : n.id > last.current)).slice(0, 3)
    last.current = top
    if (!fresh.length) return
    setToasts((t) => [...fresh.filter((f) => !t.some((x) => x.id === f.id)), ...t].slice(0, 4))
    if (fresh.some((n) => ['injection', 'warning'].includes(n.type))) beep()
    if (document.hidden && globalThis.Notification?.permission === 'granted') {
      for (const n of fresh) try { new Notification(t(n.title), { body: t(n.body), tag: `med-${n.id}` }) } catch { /* mobil brauzer */ }
    }
  }, [data])
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (e.key === 'Escape' || (e.type === 'pointerdown' && !box.current.contains(e.target))) setOpen(false) }
    addEventListener('pointerdown', close); addEventListener('keydown', close)
    return () => { removeEventListener('pointerdown', close); removeEventListener('keydown', close) }
  }, [open])

  const visit = (n) => {
    setToasts((t) => t.filter((x) => x.id !== n.id)); setOpen(false)
    send('notifications.read', { id: n.id }).catch(() => {})
    if (n.link) go(n.link)
  }
  return (
    <div className="bell" ref={box}>
      <button type="button" className="icon-btn round" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Xabarlar, ${data?.unread ?? 0} ta o'qilmagan`}><Bell size={15} />{data?.unread > 0 && <i>{data.unread > 99 ? '99+' : data.unread}</i>}</button>
      {open && (
        <div className="panel">
          <div className="card-head"><h2>Xabarlar</h2>{data?.unread > 0 && <button type="button" className="link" onClick={() => send('notifications.read').catch(() => {})}>Hammasini o'qidim</button>}</div>
          <ul>{data?.items.map((n) => <li key={n.id}><button type="button" className={n.read ? '' : 'unread'} onClick={() => visit(n)}><b>{n.title}</b><span>{n.body}</span><small>{stamp(n.createdAt)}</small></button></li>)}
            {!data?.items.length && <li className="none">Hozircha xabar yo'q</li>}</ul>
        </div>
      )}
      <div className="toasts" aria-live="assertive">{toasts.map((n) => (
        <div key={n.id} className={`toast ${n.type}`}><Syringe size={20} aria-hidden /><button type="button" onClick={() => visit(n)}><b>{n.title}</b><span>{n.body}</span></button>
          <button type="button" className="icon-btn" aria-label="Yopish" onClick={() => setToasts((t) => t.filter((x) => x.id !== n.id))}><X size={16} /></button></div>
      ))}</div>
    </div>
  )
}

export default function Layout() {
  const { user, setUser, settings } = useApp()
  const [menu, setMenu] = useState(false)
  const [q, setQ] = useState('')
  const [passwords, setPasswords] = useState(false)
  const [narrow, setNarrow] = useState(() => { try { return localStorage.getItem('med-narrow') === '1' } catch { return false } })
  const [profile, setProfile] = useState(false)
  const search = useRef(null), me = useRef(null)
  const go = useNavigate()
  useEffect(() => {
    const keys = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); search.current?.focus() } if (e.key === 'Escape') setProfile(false) }
    const outside = (e) => { if (!me.current?.contains(e.target)) setProfile(false) }
    addEventListener('keydown', keys); addEventListener('pointerdown', outside)
    return () => { removeEventListener('keydown', keys); removeEventListener('pointerdown', outside) }
  }, [])
  const collapse = () => { setNarrow(!narrow); try { localStorage.setItem('med-narrow', narrow ? '0' : '1') } catch { /* saqlanmaydi */ } }
  const allowed = (to) => NAV.some(([, items]) => items.some(([path, , , roles]) => path === to && (!roles || roles.includes(user.role))))
  const quick = { reception: ['/patients', 'Bemorlar', UserRound], cashier: ['/cash', 'Kassa hisoboti', Wallet], ceo: ['/cash', 'Kassa hisoboti', Wallet] }[user.role] ?? ['/injections', 'Ukollar jadvali', Syringe]
  const Quick = quick[2]
  const { pathname } = useLocation()
  useEffect(() => { setMenu(false); scrollTo(0, 0) }, [pathname])
  const logout = async () => { await query('logout').catch(() => {}); go('/'); setUser(null) }
  return (
    <div className={`shell${menu ? ' menu-open' : ''}${narrow ? ' narrow' : ''}`}>
      <aside className="sidebar">
        <div className="brand"><Link to="/"><img src="./favicon.svg" alt="" width="26" height="26" /><span>Med Soft</span></Link><button type="button" className="collapse" onClick={collapse} aria-label={narrow ? 'Menyuni yoyish' : "Menyuni yig'ish"}><ArrowLeft size={14} /></button></div>
        <div className="side-scroll">
          <div className="clinic"><span aria-hidden><HeartPulse size={20} /></span><div><b>{settings.clinicName ?? ' '}</b><small>{settings.address}</small></div></div>
          <nav>{NAV.map(([group, items]) => {
            const mine = items.filter(([, , , roles]) => !roles || roles.includes(user.role))
            return mine.length > 0 && <div key={group}><h3>{group}</h3>{mine.map(([to, Icon, label]) => <NavLink key={to} to={to} end={['/', '/settings'].includes(to)} title={label}><Icon size={15} aria-hidden /><span>{label}</span></NavLink>)}</div>
          })}</nav>
        </div>
      </aside>
      <button type="button" className="scrim" aria-label="Menyuni yopish" onClick={() => setMenu(false)} />
      <div className="main">
        <header className="topbar">
          <button type="button" className="icon-btn burger" onClick={() => setMenu(true)} aria-label="Menyu"><Menu size={18} /></button>
          {allowed('/patients') ? <form className="search" onSubmit={(e) => { e.preventDefault(); go(`/patients?q=${encodeURIComponent(q)}`) }}><Search size={15} aria-hidden /><input ref={search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Bemorni qidirish" aria-label="Bemorni qidirish" /><kbd>Ctrl K</kbd></form> : <span className="push" />}
          <LanguageSelect />
          {!['pharmacist', 'lab'].includes(user.role) && <Link className="btn gradient" to={quick[0]}>{quick[1]}<Quick size={14} aria-hidden /></Link>}
          {allowed('/appointments') && <Link className="icon-btn round" to="/appointments" aria-label="Qabullar" title="Qabullar"><CalendarDays size={15} /></Link>}
          {allowed('/settings') && <Link className="icon-btn round" to="/settings" aria-label="Sozlamalar" title="Sozlamalar"><Settings size={15} /></Link>}
          <Notifications />
          <div className="me" ref={me}><button type="button" onClick={() => setProfile(!profile)} aria-expanded={profile} aria-label={`${user.name}, profil`}><Avatar name={user.name} size={32} /><i /></button>
            {profile && <div className="menu"><p><b>{user.name}</b><small>{ROLES[user.role]}</small></p>{!DEMO && <button type="button" onClick={() => { setProfile(false); setPasswords(true) }}>Parolni almashtirish</button>}{DEMO && <button type="button" onClick={logout}>Boshqa lavozimga o'tish</button>}<button type="button" className="danger" onClick={logout}>Chiqish</button></div>}</div>
        </header>
        {DEMO && <p className="demo-bar">Sinov rejimi: ma'lumotlar faqat shu brauzerda turadi. Haqiqiy bemor ma'lumotini kiritmang. <button type="button" className="link" onClick={logout}>Boshqa lavozimga o'tish</button></p>}
        <main><Outlet /></main>
        <footer>{new Date().getFullYear()} © <b>Med Soft</b>, barcha huquqlar himoyalangan</footer>
      </div>
      {passwords && <Modal title="Parolni almashtirish" onClose={() => setPasswords(false)}><Form fields={[{ name: 'current', label: 'Joriy parol', type: 'password', required: true, span: 'full' }, { name: 'next', label: 'Yangi parol', type: 'password', required: true, span: 'full', hint: 'Kamida 6 belgi' }]}
        onCancel={() => setPasswords(false)} onSubmit={async (v) => { await send('auth.changePassword', v); setPasswords(false) }} /></Modal>}
    </div>
  )
}
