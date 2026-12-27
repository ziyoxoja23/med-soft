import { StrictMode, Suspense, lazy, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import '@fontsource-variable/inter'
import './fonts.css'
import './styles.css'
import './today.css'
import './phone.css'
import './webapp.css'
import { EMBEDDED, query, useBus, useData } from './lib/client.js'
import { lang, loadLang, onLang } from './lib/i18n.js'
import { native, webapp } from './lib/native.js'
import { App } from './ui.jsx'
import { FrameRouter } from './lib/router.jsx'
import { Guard } from './Guard.jsx'
import Layout, { MOBILE } from './Layout.jsx'
import Login from './pages/Login.jsx'
import Connect from './pages/Connect.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Patients from './pages/Patients.jsx'
import Appointments from './pages/Appointments.jsx'
import Injections from './pages/Injections.jsx'
import Tasks from './pages/Tasks.jsx'
import Shifts from './pages/Shifts.jsx'
import Lab from './pages/Lab.jsx'
import Profile from './pages/Profile.jsx'
import Pharmacy from './pages/Pharmacy.jsx'
import Store from './pages/Store.jsx'

// Kerak bo'lgandagina yuklanadigan sahifalar: ilova telefonda tezroq ochiladi.
// Birinchi sahifa chiqqach qolganlari ham bo'sh paytda olib qo'yiladi, shunda bo'limlar kutmasdan ochiladi.
const waiting = new Set()
const later = (load, name = 'default') => {
  let ready = null // olib qo'yilgan sahifa shu zahoti chiziladi, "yuklanmoqda" ko'rinishi chiqmaydi
  const get = () => load().then((m) => ({ default: (ready = m[name]) })), Slow = lazy(get)
  waiting.add(get)
  return function Later() { const [Page] = useState(() => ready ?? Slow); return <Page /> }
}
const idle = globalThis.requestIdleCallback ?? ((run) => setTimeout(run, 300))
const ahead = () => { const [load] = waiting; if (!load) return; waiting.delete(load); load().catch(() => {}).then(() => idle(ahead)) }
const Patient = later(() => import('./pages/Patient.jsx'))
const Doctors = later(() => import('./pages/Doctors.jsx')), Doctor = later(() => import('./pages/Doctors.jsx'), 'Doctor')
const Wards = later(() => import('./pages/Wards.jsx'))
const Leads = later(() => import('./pages/Leads.jsx'))
const Clients = later(() => import('./pages/Clients.jsx'))
const Dmed = later(() => import('./pages/Dmed.jsx'))
const Cash = later(() => import('./pages/Cash.jsx'))
const Invoices = later(() => import('./pages/Invoices.jsx')), Invoice = later(() => import('./pages/Invoices.jsx'), 'Invoice')
const Finance = later(() => import('./pages/Finance.jsx'))
const Reports = later(() => import('./pages/Reports.jsx'))
const Settings = later(() => import('./pages/Manage.jsx'), 'Settings')
const Audit = later(() => import('./pages/Developer.jsx'), 'Audit'), Database = later(() => import('./pages/Developer.jsx'), 'Database'), System = later(() => import('./pages/Developer.jsx'), 'System')

const PAGES = [
  ['/patients', Patients, ['reception', 'doctor', 'nurse', 'cashier', 'accountant', 'manager', 'ceo', 'admin']],
  ['/patients/:id/:tab?', Patient, ['reception', 'doctor', 'nurse', 'cashier', 'accountant', 'manager', 'ceo', 'admin']],
  ['/appointments', Appointments, ['reception', 'doctor', 'manager', 'ceo', 'admin']],
  ['/injections', Injections, ['nurse', 'doctor', 'admin']],
  ['/invoices', Invoices, ['cashier', 'accountant', 'reception', 'ceo', 'admin']],
  ['/invoices/:id', Invoice, ['cashier', 'accountant', 'reception', 'ceo', 'admin']],
  ['/finance/:tab?', Finance, ['accountant', 'ceo', 'admin']],
  ['/reports/:tab?', Reports, ['accountant', 'ceo', 'admin']],
  ['/doctors', Doctors, ['ceo', 'admin']],
  ['/doctors/:id', Doctor, ['reception', 'ceo', 'admin']],
  ['/cash', Cash, ['cashier', 'accountant', 'ceo', 'admin']],
  ['/wards', Wards, ['reception', 'doctor', 'nurse', 'manager', 'ceo', 'admin']],
  ['/pharmacy', Pharmacy, ['pharmacist', 'doctor', 'nurse', 'ceo', 'admin']],
  ['/store', Store, ['storekeeper', 'pharmacist', 'ceo', 'admin']],
  ['/lab', Lab, ['lab', 'doctor', 'nurse', 'admin']],
  ['/clients', Clients, ['reception', 'manager', 'ceo', 'admin']],
  ['/leads', Leads, ['reception', 'manager', 'ceo', 'admin']],
  ['/tasks', Tasks, ['doctor', 'nurse', 'manager', 'ceo', 'admin']],
  ['/shifts', Shifts, ['ceo', 'admin']],
  ['/dmed', Dmed, ['admin']],
  ['/settings/:tab?', Settings, ['ceo', 'admin']],
  ['/system', System, ['admin']],
  ['/database', Database, ['admin']],
  ['/audit', Audit, ['admin']],
]

function Main({ user, setUser }) {
  const settings = useData('settings.get', {}, 60e3), photos = useData('staff.photos', {}, 120e3)
  useEffect(() => { const wait = setTimeout(() => idle(ahead), 1200); return () => clearTimeout(wait) }, [])
  return (
    <App.Provider value={{ user, setUser, settings: settings.data ?? {}, photos: photos.data }}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          {PAGES.filter(([, , roles]) => roles.includes(user.role)).map(([path, Page]) => <Route key={path} path={path} element={<Suspense fallback={<div className="skeleton" aria-label="Yuklanmoqda"><i /><i /><i /></div>}><Page /></Suspense>} />)}
          <Route path="/profile" element={<Profile />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </App.Provider>
  )
}

// Mobil ilova server tanlanmaganda yoki aloqa uzilganda shu manzil bilan ochiladi.
const CONNECT = native && new URLSearchParams(location.search).get('connect')

function Root() {
  const [user, setUser] = useState(undefined)
  const [language, setLanguage] = useState(lang())
  useEffect(() => onLang(setLanguage), [])
  // Aloqa bir zum uzilsa, xodim tizimdan chiqib ketmaydi: server javob bermaguncha qayta so'raladi.
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    let timer
    const ask = () => query('auth.me').then((me) => { setOffline(false); setUser(me) }, (e) => { if (e.status === 401) return setUser(null); setOffline(true); timer = setTimeout(ask, 3000) })
    ask()
    return () => clearTimeout(timer)
  }, [])
  useBus('signedout', () => { native?.signOut(); setUser(null) })
  if (CONNECT) return <Connect key={language} lost={CONNECT === 'lost'} />
  if (user === undefined) return offline ? <div className="empty" role="status"><p>Server bilan aloqa yo'q, qayta ulanmoqda</p></div> : null
  // Ilova saytida boshqa lavozim (masalan, admin) ochiq bo'lsa ham doktor yoki hamshira bo'lib kiriladi.
  return user && (!webapp || MOBILE.includes(user.role)) ? <Main key={`${user.id}-${language}`} user={user} setUser={setUser} /> : <Login key={language} onLogin={setUser} />
}

const Router = EMBEDDED ? FrameRouter : HashRouter
await loadLang()
createRoot(document.getElementById('root')).render(<StrictMode><Guard><Router><Root /></Router></Guard></StrictMode>)
