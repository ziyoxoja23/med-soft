import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, MemoryRouter, Navigate, Route, Routes } from 'react-router-dom'
import '@fontsource-variable/inter'
import './styles.css'
import { EMBEDDED, query, useBus, useData } from './lib/client.js'
import { App } from './ui.jsx'
import Layout from './Layout.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Patients from './pages/Patients.jsx'
import Patient from './pages/Patient.jsx'
import Appointments from './pages/Appointments.jsx'
import Injections from './pages/Injections.jsx'
import Invoices, { Invoice } from './pages/Invoices.jsx'
import Doctors from './pages/Doctors.jsx'
import Cash from './pages/Cash.jsx'
import { Services, Settings, Staff } from './pages/Manage.jsx'
import { Audit, Database, System } from './pages/Developer.jsx'

const PAGES = [
  ['/patients', Patients, ['reception', 'doctor', 'nurse', 'cashier', 'ceo', 'admin']],
  ['/patients/:id/:tab?', Patient, ['reception', 'doctor', 'nurse', 'cashier', 'ceo', 'admin']],
  ['/appointments', Appointments, ['reception', 'doctor', 'ceo', 'admin']],
  ['/injections', Injections, ['nurse', 'doctor', 'admin']],
  ['/invoices', Invoices, ['cashier', 'reception', 'ceo', 'admin']],
  ['/invoices/:id', Invoice, ['cashier', 'reception', 'ceo', 'admin']],
  ['/doctors', Doctors, ['reception', 'ceo', 'admin']],
  ['/cash', Cash, ['cashier', 'ceo', 'admin']],
  ['/staff', Staff, ['ceo', 'admin']],
  ['/services', Services, ['ceo', 'admin']],
  ['/settings', Settings, ['ceo', 'admin']],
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

function Root() {
  const [user, setUser] = useState(undefined)
  useEffect(() => { query('auth.me').then(setUser, () => setUser(null)) }, [])
  useBus('signedout', () => setUser(null))
  if (user === undefined) return null
  return user ? <Main key={user.id} user={user} setUser={setUser} /> : <Login onLogin={setUser} />
}

const Router = EMBEDDED ? MemoryRouter : HashRouter
createRoot(document.getElementById('root')).render(<StrictMode><Router><Root /></Router></StrictMode>)
