import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Activity, Bell, CalendarDays, Database, HeartPulse, History, KeyRound, LayoutDashboard, LogOut, Menu, Receipt, Search, Settings, Stethoscope, Syringe, Users, Wallet, X } from 'lucide-react'
import { ROLES } from '../core/schema.js'
import { DEMO, query, send, useData } from './lib/client.js'
import { stamp } from './lib/format.js'
import { Avatar, Button, Form, Modal, useApp } from './ui.jsx'

const NAV = [
  ['Asosiy', [
    ['/', LayoutDashboard, 'Bosh sahifa', null],
    ['/patients', Users, 'Bemorlar', null],
    ['/appointments', CalendarDays, 'Qabullar', ['reception', 'doctor', 'ceo', 'admin']],
    ['/injections', Syringe, 'Ukollar jadvali', ['nurse', 'doctor', 'admin']],
  ]],
  ['Moliya', [
    ['/invoices', Receipt, 'Hisoblar', ['cashier', 'reception', 'ceo', 'admin']],
    ['/cash', Wallet, 'Kassa hisoboti', ['cashier', 'ceo', 'admin']],
  ]],
  ['Boshqaruv', [
    ['/staff', Stethoscope, 'Xodimlar', ['ceo', 'admin']],
    ['/services', HeartPulse, 'Xizmatlar va narxlar', ['ceo', 'admin']],
    ['/settings', Settings, 'Sozlamalar', ['ceo', 'admin']],
  ]],
  ['Dasturchi', [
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
      for (const n of fresh) try { new Notification(n.title, { body: n.body, tag: `med-${n.id}` }) } catch { /* mobil brauzer */ }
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
      <button type="button" className="icon-btn" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Xabarlar, ${data?.unread ?? 0} ta o'qilmagan`}><Bell size={20} />{data?.unread > 0 && <i>{data.unread > 99 ? '99+' : data.unread}</i>}</button>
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
  const go = useNavigate()
  const { pathname } = useLocation()
  useEffect(() => { setMenu(false); scrollTo(0, 0) }, [pathname])
  const logout = async () => { await query('logout').catch(() => {}); go('/'); setUser(null) }
  return (
    <div className={`shell${menu ? ' menu-open' : ''}`}>
      <aside className="sidebar">
        <Link to="/" className="brand"><img src="./favicon.svg" alt="" width="34" height="34" /><span>Med Soft</span></Link>
        <div className="clinic"><b>{settings.clinicName ?? ' '}</b><small>{settings.address}</small></div>
        <nav>{NAV.map(([group, items]) => {
          const mine = items.filter(([, , , roles]) => !roles || roles.includes(user.role))
          return mine.length > 0 && <div key={group}><h3>{group}</h3>{mine.map(([to, Icon, label]) => <NavLink key={to} to={to} end={to === '/'}><Icon size={18} aria-hidden />{label}</NavLink>)}</div>
        })}</nav>
      </aside>
      <button type="button" className="scrim" aria-label="Menyuni yopish" onClick={() => setMenu(false)} />
      <div className="main">
        <header className="topbar">
          <button type="button" className="icon-btn burger" onClick={() => setMenu(true)} aria-label="Menyu"><Menu size={21} /></button>
          <form className="search" onSubmit={(e) => { e.preventDefault(); go(`/patients?q=${encodeURIComponent(q)}`) }}><Search size={17} aria-hidden /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Bemorni qidirish" aria-label="Bemorni qidirish" /></form>
          <Notifications />
          <div className="me"><Avatar name={user.name} /><span><b>{user.name}</b><small>{ROLES[user.role]}</small></span></div>
          {!DEMO && <button type="button" className="icon-btn" onClick={() => setPasswords(true)} aria-label="Parolni almashtirish" title="Parolni almashtirish"><KeyRound size={19} /></button>}
          <button type="button" className="icon-btn" onClick={logout} aria-label="Chiqish" title="Chiqish"><LogOut size={19} /></button>
        </header>
        {DEMO && <p className="demo-bar">Sinov rejimi: ma'lumotlar faqat shu brauzerda turadi. Haqiqiy bemor ma'lumotini kiritmang. <button type="button" className="link" onClick={logout}>Boshqa lavozimga o'tish</button></p>}
        <main><Outlet /></main>
      </div>
      {passwords && <Modal title="Parolni almashtirish" onClose={() => setPasswords(false)}><Form fields={[{ name: 'current', label: 'Joriy parol', type: 'password', required: true, span: 'full' }, { name: 'next', label: 'Yangi parol', type: 'password', required: true, span: 'full', hint: 'Kamida 6 belgi' }]}
        onCancel={() => setPasswords(false)} onSubmit={async (v) => { await send('auth.changePassword', v); setPasswords(false) }} /></Modal>}
    </div>
  )
}
