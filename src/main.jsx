import { StrictMode, Suspense, lazy, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, MemoryRouter, Navigate, Route, Routes } from 'react-router-dom'
import '@fontsource-variable/inter'
import './styles.css'
import './phone.css'
import { EMBEDDED, query, useBus, useData } from './lib/client.js'
import { lang, loadLang, onLang } from './lib/i18n.js'
import { native } from './lib/native.js'
import { App } from './ui.jsx'
import Layout from './Layout.jsx'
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
const later = (load, name = 'default') => lazy(() => load().then((m) => ({ default: m[name] })))
const Patient = later(() => import('./pages/Patient.jsx'))
const Doctors = later(() => import('./pages/Doctors.jsx')), Doctor = later(() => import('./pages/Doctors.jsx'), 'Doctor')
const Wards = later(() => import('./pages/Wards.jsx'))
const Leads = later(() => import('./pages/Leads.jsx'))
const Clients = later(() => import('./pages/Clients.jsx'))
const Dmed = later(() => import('./pages/Dmed.jsx'))
const Cash = later(() => import('./pages/Cash.jsx'))
const Invoices = later(() => import('./pages/Invoices.jsx')), Invoice = later(() => import('./pages/Invoices.jsx'), 'Invoice')
const Finance = later(() => import('./pages/Finance.jsx')), MyPay = later(() => import('./pages/Finance.jsx'), 'MyPay')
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
  ['/my-pay', MyPay, ['reception', 'doctor', 'nurse', 'manager', 'cashier', 'accountant', 'pharmacist', 'storekeeper', 'lab']],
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
  useEffect(() => { query('auth.me').then(setUser, () => setUser(null)) }, [])
  useBus('signedout', () => { native?.signOut(); setUser(null) })
  if (CONNECT) return <Connect key={language} lost={CONNECT === 'lost'} />
  if (user === undefined) return null
  return user ? <Main key={`${user.id}-${language}`} user={user} setUser={setUser} /> : <Login key={language} onLogin={setUser} />
}

const Router = EMBEDDED ? MemoryRouter : HashRouter
await loadLang()
createRoot(document.getElementById('root')).render(<StrictMode><Router><Root /></Router></StrictMode>)
