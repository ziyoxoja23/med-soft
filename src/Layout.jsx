import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Activity, BedDouble, Banknote, Bell, BellRing, ChartPie, CalendarClock, CalendarDays, ArrowLeft, ChartColumn, Check, ChevronLeft, ChevronRight, ChevronsUpDown, CircleUserRound, ClipboardList, Contact, Database, FlaskConical, HandCoins, HeartPulse, History, LayoutDashboard, Menu, Pill, Plug, Receipt, Search, Settings, Stethoscope, Syringe, Target, UserRound, Wallet, Warehouse, X } from 'lucide-react'
import { ROLES } from '../core/schema.js'
import { DEMO, live, query, send, useData, useLive } from './lib/client.js'
import { stamp } from './lib/format.js'
import { NativeSync, native, webapp } from './lib/native.js'
import { t } from './lib/i18n.js'
import { dropPush } from './lib/install.js'
import { Alarm } from './Alarm.jsx'
import { AppRail } from './AppRail.jsx'
import { Guard } from './Guard.jsx'
import { onMarked } from './lib/mark.js'
import { Avatar, Form, LanguageSelect, Modal, Tile, useApp, useBarTitle, usePhone } from './ui.jsx'

// Ichki sahifalari bor bo'limlar: menyuda ochilib turadi. [manzil, nomi, kim ko'radi]
const FINANCE_TABS = [['/finance', 'Umumiy'], ['/finance/pay', 'Oyliklar'], ['/finance/expenses', 'Chiqimlar'], ['/finance/debts', 'Qarzlar'], ['/finance/cash', 'Kassa nazorati']]
const REPORT_TABS = [['/reports/income', 'Tushum'], ['/reports/expenses', 'Chiqim'], ['/reports/profit', 'Foyda va zarar'], ['/reports/appointments', 'Qabullar', ['ceo', 'admin']], ['/reports/patients', 'Bemorlar', ['ceo', 'admin']]]
const SETTINGS_TABS = [['/settings', "Klinika ma'lumotlari"], ['/settings/rooms', 'Xonalar'], ['/settings/staff', 'Xodimlar'], ['/settings/services', 'Xizmatlar'], ['/settings/products', 'Dori va mahsulotlar'], ['/settings/language', 'Til']]

export const NAV = [
  ['Asosiy menyu', [
    ['/', LayoutDashboard, 'Bosh sahifa', null, 'blue'],
  ]],
  ['Klinika', [
    ['/doctors', Stethoscope, 'Doktorlar', ['ceo', 'admin'], 'teal'],
    ['/patients', UserRound, 'Bemorlar', ['reception', 'doctor', 'nurse', 'cashier', 'accountant', 'manager', 'ceo', 'admin'], 'orange'],
    ['/appointments', CalendarDays, 'Qabullar', ['reception', 'doctor', 'manager', 'ceo', 'admin'], 'red'],
    ['/injections', Syringe, 'Ukollar', ['doctor', 'admin'], 'purple'],
    ['/tasks', ClipboardList, "Ishlar ro'yxati", ['doctor', 'nurse', 'ceo', 'admin'], 'green'],
    ['/lab', FlaskConical, 'Laboratoriya', ['doctor', 'nurse', 'admin'], 'indigo'],
    ['/wards', BedDouble, 'Palatalar', ['reception', 'doctor', 'nurse', 'manager', 'ceo', 'admin'], 'teal'],
    ['/pharmacy', Pill, 'Apteka', ['doctor', 'nurse', 'ceo', 'admin'], 'pink'],
    ['/store', Warehouse, 'Ombor', ['pharmacist', 'ceo', 'admin'], 'gray'],
  ]],
  ['Marketing', [
    ['/clients', Contact, 'Mijozlar bazasi', ['reception', 'manager', 'ceo', 'admin'], 'blue'],
    ['/leads', Target, 'Lidlar', ['reception', 'manager', 'ceo', 'admin'], 'orange'],
  ]],
  ['Moliya', [
    ['/finance', ChartPie, 'Moliya hisoboti', ['ceo', 'accountant', 'admin'], 'blue', FINANCE_TABS],
    ['/reports', ChartColumn, 'Hisobotlar', ['ceo', 'accountant', 'admin'], 'purple', REPORT_TABS],
    ['/invoices', Receipt, 'Hisoblar', ['cashier', 'accountant', 'reception', 'ceo', 'admin'], 'green'],
    ['/cash', Wallet, 'Kassa', ['cashier', 'accountant', 'ceo', 'admin'], 'teal'],
  ]],
  ['Boshqaruv', [
    ['/shifts', CalendarClock, 'Smenalar', ['ceo', 'admin'], 'red'],
    ['/settings', Settings, 'Sozlamalar', ['ceo', 'admin'], 'gray', SETTINGS_TABS],
  ]],
  ['Dasturchi', [
    ['/dmed', Plug, 'DMED almashinuvi', ['admin'], 'green'],
    ['/system', Activity, 'Tizim holati', ['admin'], 'pink'],
    ['/database', Database, "Ma'lumotlar bazasi", ['admin'], 'gray'],
    ['/audit', History, 'Amallar tarixi', ['admin'], 'indigo'],
  ]],
]

// Telefonda pastda turadigan bo'limlar. Qolganlari Profil sahifasida.
export const MOBILE = ['nurse', 'doctor'] // mobil ilova shular uchun
export const TABS = {
  nurse: [['/', BellRing, 'Eslatma'], ['/patients', UserRound, 'Bemorlar'], ['/tasks', ClipboardList, 'Ishlar']],
  doctor: [['/', BellRing, 'Eslatma'], ['/patients', UserRound, 'Bemorlar'], ['/tasks', ClipboardList, 'Ishlar']],
  manager: [['/', ClipboardList, 'Ishlar'], ['/patients', UserRound, 'Bemorlar'], ['/leads', Target, 'Lidlar']],
  reception: [['/', LayoutDashboard, 'Bugun'], ['/patients', UserRound, 'Bemorlar'], ['/appointments', CalendarDays, 'Qabullar'], ['/leads', Target, 'Lidlar']],
  cashier: [['/', Banknote, 'Kassa'], ['/invoices', Receipt, 'Hisoblar'], ['/patients', UserRound, 'Bemorlar']],
  accountant: [['/', ChartPie, 'Moliya'], ['/finance/pay', HandCoins, 'Oyliklar'], ['/finance/debts', Receipt, 'Qarzlar'], ['/finance/cash', Banknote, 'Kassa']],
  pharmacist: [['/', Pill, 'Apteka'], ['/store', Warehouse, 'Ombor']],
  storekeeper: [['/', Warehouse, 'Ombor']],
  lab: [['/', FlaskConical, 'Laboratoriya']],
  ceo: [['/', LayoutDashboard, 'Bugun'], ['/finance', ChartPie, 'Moliya'], ['/shifts', CalendarClock, 'Smenalar'], ['/tasks', ClipboardList, 'Ishlar']],
  admin: [['/', LayoutDashboard, 'Bugun'], ['/patients', UserRound, 'Bemorlar'], ['/injections', Syringe, 'Ukollar'], ['/tasks', ClipboardList, 'Ishlar']],
}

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

const TOASTS = { injection: [Syringe, 'purple'], task: [ClipboardList, 'green'], warning: [Bell, 'red'] }
const ToastIcon = ({ type }) => { const [icon, tone] = TOASTS[type] ?? [Bell, 'blue']; return <Tile icon={icon} tone={tone} size={20} /> }

function Notifications() {
  const { user } = useApp()
  const { data } = useData('notifications.list', {}, 8e3, true)
  const [open, setOpen] = useState(false)
  const [toasts, setToasts] = useState([])
  const last = useRef(null)
  const box = useRef(null)
  const go = useNavigate(), phone = usePhone() || webapp

  useEffect(() => {
    if (!data) return
    const top = data.items[0]?.id ?? 0
    // Kirganda faqat o'qilmagan ukol eslatmalari ko'rsatiladi, keyin har bir yangi xabar.
    const fresh = data.items.filter((n) => !n.read && (last.current === null ? ['injection', 'warning'].includes(n.type) : n.id > last.current)).slice(0, 3)
    last.current = top
    if (!fresh.length) return
    const loud = user.role === 'nurse' // hamshirada ukol eslatmasini Alarm chiqaradi
    // Telefonda yaqin ukol bosh ekranning o'zida turadi, ustidan xabar chiqmaydi.
    const shown = fresh.filter((n) => !(loud && phone && n.type === 'injection'))
    setToasts((t) => [...shown.filter((f) => !t.some((x) => x.id === f.id)), ...t].slice(0, phone ? 1 : 4))
    // Telefonda xabar ekranni to'sib turmaydi: o'zi yopiladi va qo'ng'iroqchada qoladi.
    const soon = fresh.filter((n) => phone || (loud && n.type === 'injection')).map((n) => n.id)
    if (soon.length) setTimeout(() => setToasts((t) => t.filter((x) => !soon.includes(x.id))), phone ? 5e3 : 10e3)
    if (!loud && fresh.some((n) => ['injection', 'warning'].includes(n.type))) beep()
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
        <div key={n.id} className={`toast ${n.type}`}><ToastIcon type={n.type} /><button type="button" onClick={() => visit(n)}><b>{n.title}</b><span>{n.body}</span></button>
          <button type="button" className="icon-btn" aria-label="Yopish" onClick={() => setToasts((t) => t.filter((x) => x.id !== n.id))}><X size={16} /></button></div>
      ))}</div>
    </div>
  )
}

// Yon menyudagi bitta bo'lim. Ichki sahifalari bo'lsa, ro'yxat bo'lib ochiladi.
function NavGroup({ icon: Icon, label, subs, home, narrow }) {
  const { pathname } = useLocation()
  const here = home || subs.some(([to]) => pathname === to || pathname.startsWith(`${to}/`))
  const [open, setOpen] = useState(here)
  const list = useRef(null)
  useEffect(() => { if (here) setOpen(true) }, [here])
  useEffect(() => { if (open && here) list.current?.scrollIntoView({ block: 'nearest' }) }, [open, here])
  // Yig'ilgan menyuda faqat belgi turadi va birinchi sahifani ochadi.
  if (narrow) return <NavLink to={subs[0][0]} title={label} className={here ? 'active' : ''}><Icon size={17} aria-hidden /><span>{label}</span></NavLink>
  return <>
    <button type="button" className={`group-btn${here ? ' active' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}><Icon size={17} aria-hidden /><span>{label}</span><ChevronRight size={15} className="arrow" aria-hidden /></button>
    {open && <ul ref={list}>{subs.map(([to, name], i) => <li key={to}><NavLink to={to} end className={({ isActive }) => (isActive || (i === 0 && home) ? 'active' : '')}>{name}</NavLink></li>)}</ul>}
  </>
}
// Yuqoridagi rangli tugma: lavozimning eng ko'p kerak bo'ladigan bo'limi.
const SHORTCUT = { ceo: ['/reports/income', ChartColumn, 'Hisobotlar'], admin: ['/reports/income', ChartColumn, 'Hisobotlar'], accountant: ['/reports/income', ChartColumn, 'Hisobotlar'], reception: ['/clients', Contact, 'Mijozlar bazasi'], doctor: ['/injections', Syringe, 'Ukollar'], manager: ['/leads', Target, 'Lidlar'] }

// "Qildim"dan keyin: nima belgilangani va qaytarish tugmasi.
function Undo() {
  const [last, setLast] = useState(null)
  useEffect(() => { onMarked(setLast); return () => onMarked(() => {}) }, [])
  useEffect(() => { if (!last) return; const wait = setTimeout(() => setLast(null), last.undo ? 8000 : 4000); return () => clearTimeout(wait) }, [last])
  if (!last) return null
  return <div className={`undo${last.bad ? ' bad' : ''}`} role="status">{!last.bad && <Check size={20} aria-hidden />}<span>{last.text}</span>{last.undo && <button type="button" onClick={() => { setLast(null); last.undo() }}>Qaytarish</button>}</div>
}

export function useLogout() {
  const { setUser } = useApp()
  const go = useNavigate()
  return async () => { await dropPush().catch(() => {}); await query('logout').catch(() => {}); native?.signOut(); go('/'); setUser(null) }
}
export const PasswordModal = ({ onClose }) => <Modal title="Parolni almashtirish" onClose={onClose}><Form fields={[{ name: 'current', label: 'Joriy parol', type: 'password', required: true, span: 'full' }, { name: 'next', label: 'Yangi parol', type: 'password', required: true, span: 'full', hint: 'Kamida 6 belgi' }]}
  onCancel={onClose} onSubmit={async (v) => { await send('auth.changePassword', v); onClose() }} /></Modal>

export default function Layout() {
  const { user, settings } = useApp()
  const [menu, setMenu] = useState(false)
  const [q, setQ] = useState('')
  const [passwords, setPasswords] = useState(false)
  // Xodim o'zi tanlamagan bo'lsa, tor oynada (planshet, yarim ekran) yon menyu faqat belgilar ko'rinishida turadi.
  const [picked, setPicked] = useState(() => { try { return localStorage.getItem('med-narrow') } catch { return null } })
  const [tight, setTight] = useState(() => matchMedia('(max-width: 1100px)').matches)
  useEffect(() => { const media = matchMedia('(max-width: 1100px)'), run = () => setTight(media.matches); media.addEventListener('change', run); return () => media.removeEventListener('change', run) }, [])
  const narrow = picked === null ? tight : picked === '1'
  const [profile, setProfile] = useState(false)
  const search = useRef(null), me = useRef(null)
  const go = useNavigate()
  useEffect(() => {
    const keys = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); search.current?.focus() } if (e.key === 'Escape') setProfile(false) }
    const outside = (e) => { if (!me.current?.contains(e.target)) setProfile(false) }
    addEventListener('keydown', keys); addEventListener('pointerdown', outside)
    return () => { removeEventListener('keydown', keys); removeEventListener('pointerdown', outside) }
  }, [])
  const collapse = () => { const next = narrow ? '0' : '1'; setPicked(next); try { localStorage.setItem('med-narrow', next) } catch { /* saqlanmaydi */ } }
  const allowed = (to) => NAV.some(([, items]) => items.some(([path, , , roles]) => path === to && (!roles || roles.includes(user.role))))
  const tabs = TABS[user.role]
  const online = useLive() || DEMO
  const [lost, setLost] = useState(false)
  useEffect(() => { live.start(); return live.stop }, [])
  useEffect(() => { if (online) return setLost(false); const wait = setTimeout(() => setLost(true), 5000); return () => clearTimeout(wait) }, [online])
  const { pathname } = useLocation()
  const books = user.role === 'accountant' // buxgalterning bosh sahifasi moliya hisobotining o'zi
  useEffect(() => { setMenu(false); scrollTo(0, 0) }, [pathname])
  const logout = useLogout(), title = useBarTitle()
  const root = pathname === '/profile' || tabs.some(([to]) => to === pathname)
  return (
    <div className={`shell tabbed${menu ? ' menu-open' : ''}${narrow ? ' narrow' : ''}`}>
      {webapp ? <AppRail /> : <aside className="sidebar">
        <div className="brand"><Link to="/"><img src="./favicon.svg" alt="" width="26" height="26" /><span>Med Soft</span></Link><button type="button" className="collapse" onClick={collapse} aria-label={narrow ? 'Menyuni yoyish' : "Menyuni yig'ish"}><ArrowLeft size={14} /></button></div>
        <div className="side-scroll">
          <div className="clinic"><span aria-hidden><HeartPulse size={20} /></span><div><b>{settings.clinicName || 'Med Soft'}</b><small>{settings.address}</small></div><ChevronsUpDown size={15} aria-hidden /></div>
          <nav>{NAV.map(([group, items]) => {
            const mine = items.filter(([to, , , roles]) => (!roles || roles.includes(user.role)) && !(books && to === '/'))
            const links = mine.map(([to, Icon, label, , , subs]) => (subs
              ? <NavGroup key={to} icon={Icon} label={label} subs={subs.filter(([, , roles]) => !roles || roles.includes(user.role))} home={books && to === '/finance' && pathname === '/'} narrow={narrow} />
              : <NavLink key={to} to={to} end={to === '/'} title={label}><Icon size={17} aria-hidden /><span>{label}</span></NavLink>))
            if (!mine.length) return null
            // Dasturchi bo'limi kundalik ishda kerak emas, shuning uchun yig'ilgan turadi.
            return group === 'Dasturchi' ? <details key={group} open={mine.some(([to]) => to === pathname) || undefined}><summary>{group}</summary>{links}</details> : <div key={group}>{group !== 'Asosiy menyu' && <h2>{group}</h2>}{links}</div>
          })}</nav>
        </div>
      </aside>}
      <button type="button" className="scrim" aria-label="Menyuni yopish" onClick={() => setMenu(false)} />
      <div className="main">
        <header className={`topbar${root ? ' root' : ''}${pathname === '/' ? ' home' : ''}`}>
          <button type="button" className="icon-btn burger" onClick={() => setMenu(true)} aria-label="Menyu"><Menu size={18} /></button>
          {!root && <button type="button" className="bar-back" aria-label="Orqaga" onClick={() => (history.state?.idx === 0 ? go('/') : go(-1))}><ChevronLeft size={27} /></button>}
          {pathname === '/' && <Link to="/profile" className="hello"><Avatar name={user.name} size={48} /><span><small>Xush kelibsiz</small><b>{user.name}</b></span></Link>}
          <span className="bar-title" aria-hidden>{title}</span>
          {allowed('/patients') && pathname !== '/patients' && <Link to="/patients" className="bar-search" aria-label="Bemorni qidirish"><Search size={21} /></Link>}
          {allowed('/patients') ? <form className="search" onSubmit={(e) => { e.preventDefault(); go(`/patients?q=${encodeURIComponent(q)}`) }}><Search size={15} aria-hidden /><input ref={search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Bemorni qidirish" aria-label="Bemorni qidirish" /><kbd>⌘ K</kbd></form> : <span className="push" />}
          {SHORTCUT[user.role] && (([to, Icon, label]) => <Link className="btn gradient" to={to}><Icon size={15} aria-hidden />{label}</Link>)(SHORTCUT[user.role])}
          <LanguageSelect />
          {allowed('/appointments') && <Link className="icon-btn round" to="/appointments" title="Qabullar" aria-label="Qabullar"><CalendarDays size={15} /></Link>}
          {allowed('/settings') && <Link className="icon-btn round" to="/settings" title="Sozlamalar" aria-label="Sozlamalar"><Settings size={15} /></Link>}
          <Notifications />
          <div className="me" ref={me}><button type="button" onClick={() => setProfile(!profile)} aria-expanded={profile} aria-label={`${user.name}, profil`}><Avatar name={user.name} size={32} /><i className={online ? '' : 'off'} /></button>
            {profile && <div className="menu"><p><b>{user.name}</b><small>{ROLES[user.role]}</small></p>{!DEMO && <button type="button" onClick={() => { setProfile(false); setPasswords(true) }}>Parolni almashtirish</button>}{DEMO && <button type="button" onClick={logout}>Boshqa lavozimga o'tish</button>}<button type="button" className="danger" onClick={logout}>Chiqish</button></div>}</div>
        </header>
        {DEMO && <p className="demo-bar"><b>Sinov rejimi</b> <span>Ma'lumotlar faqat shu brauzerda turadi. Haqiqiy bemor ma'lumotini kiritmang.</span> <button type="button" className="link" onClick={logout}>Boshqa lavozimga o'tish</button></p>}
        {lost && <p className="offline" role="status">Jonli aloqa uzildi, qayta ulanmoqda. Ma'lumotlar sekinroq yangilanadi</p>}
        {native ? <NativeSync /> : user.role === 'nurse' && <Alarm />}
        <main key={pathname.split('/')[1]}><Guard at={pathname}><Outlet /></Guard></main>
        <Undo />
        <nav className="tabbar" aria-label="Asosiy bo'limlar">{tabs.map(([to, Icon, label]) => <NavLink key={to} to={to} end={to === '/'}><Icon size={21} aria-hidden /><span>{label}</span></NavLink>)}<NavLink to="/profile">{MOBILE.includes(user.role) ? <><Settings size={21} aria-hidden /><span>Sozlamalar</span></> : <><CircleUserRound size={21} aria-hidden /><span>Profil</span></>}</NavLink></nav>
        <footer>{new Date().getFullYear()} © <b>Med Soft</b>, barcha huquqlar himoyalangan</footer>
      </div>
      {passwords && <PasswordModal onClose={() => setPasswords(false)} />}
    </div>
  )
}
