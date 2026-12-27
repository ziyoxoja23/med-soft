import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, MemoryRouter, Navigate, Route, Routes } from 'react-router-dom'
import '@fontsource-variable/inter'
import './styles.css'
import { EMBEDDED, query, useBus, useData } from './lib/client.js'
import { lang, onLang } from './lib/i18n.js'
import { native } from './lib/native.js'
import { App } from './ui.jsx'
import Layout from './Layout.jsx'
import Login from './pages/Login.jsx'
import Connect from './pages/Connect.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Patients from './pages/Patients.jsx'
import Patient from './pages/Patient.jsx'
import Appointments from './pages/Appointments.jsx'
import Injections from './pages/Injections.jsx'
import Invoices, { Invoice } from './pages/Invoices.jsx'
import Doctors from './pages/Doctors.jsx'
import Wards from './pages/Wards.jsx'
import Lab from './pages/Lab.jsx'
import Leads from './pages/Leads.jsx'
import Clients from './pages/Clients.jsx'
import Dmed from './pages/Dmed.jsx'
import Pharmacy from './pages/Pharmacy.jsx'
import Cash from './pages/Cash.jsx'
import { Settings } from './pages/Manage.jsx'
import { Audit, Database, System } from './pages/Developer.jsx'

const PAGES = [
  ['/patients', Patients, ['reception', 'doctor', 'nurse', 'cashier', 'ceo', 'admin']],
  ['/patients/:id/:tab?', Patient, ['reception', 'doctor', 'nurse', 'cashier', 'ceo', 'admin']],
  ['/appointments', Appointments, ['reception', 'doctor', 'ceo', 'admin']],
  ['/injections', Injections, ['nurse', 'doctor', 'admin']],
  ['/invoices', Invoices, ['cashier', 'reception', 'ceo', 'admin']],
  ['/invoices/:id', Invoice, ['cashier', 'reception', 'ceo', 'admin']],
  ['/doctors', Doctors, ['ceo', 'admin']],
  ['/cash', Cash, ['cashier', 'ceo', 'admin']],
  ['/wards', Wards, ['reception', 'doctor', 'nurse', 'ceo', 'admin']],
  ['/pharmacy', Pharmacy, ['pharmacist', 'doctor', 'nurse', 'ceo', 'admin']],
  ['/lab', Lab, ['lab', 'doctor', 'nurse', 'admin']],
  ['/clients', Clients, ['reception', 'ceo', 'admin']],
  ['/leads', Leads, ['reception', 'ceo', 'admin']],
  ['/dmed', Dmed, ['admin']],
  ['/settings/:tab?', Settings, ['ceo', 'admin']],
  ['/system', System, ['admin']],
  ['/database', Database, ['admin']],
  ['/audit', Audit, ['admin']],
]

function Main({ user, setUser }) {
  const settings = useData('settings.get', {}, 60e3)
  return (
    <App.Provider value={{ user, setUser, settings: settings.data ?? {} }}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          {PAGES.filter(([, , roles]) => roles.includes(user.role)).map(([path, Page]) => <Route key={path} path={path} element={<Page />} />)}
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
createRoot(document.getElementById('root')).render(<StrictMode><Router><Root /></Router></StrictMode>)
