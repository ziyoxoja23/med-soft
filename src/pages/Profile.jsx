import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Globe, LockKeyhole, LogOut, Users } from 'lucide-react'
import { AlarmSettings } from '../Alarm.jsx'
import { ROLES } from '../../core/schema.js'
import { DEMO } from '../lib/client.js'
import { MOBILE, NAV, PasswordModal, TABS, useLogout } from '../Layout.jsx'
import { Avatar, LanguageSelect, useApp, useTitle } from '../ui.jsx'

// Telefonda yon menyu o'rnida: qolgan bo'limlar, til, parol va chiqish.
export default function Profile() {
  const { user, settings } = useApp()
  const [passwords, setPasswords] = useState(false)
  const logout = useLogout()
  const mobile = MOBILE.includes(user.role)
  useTitle(mobile ? 'Sozlamalar' : 'Profil')
  const tabs = TABS[user.role].map(([to]) => to)
  const links = NAV.flatMap(([, items]) => items).filter(([to, , , roles]) => !tabs.includes(to) && (!roles || roles.includes(user.role)))
  return (
    <>
      <section className="card account"><Avatar name={user.name} size={72} /><div><b>{user.name}</b><small>{user.login}</small><small className="role">{ROLES[user.role]}</small></div></section>
      {user.role === 'nurse' && <AlarmSettings />}
      {links.length > 0 && <section className="card rows">{mobile && <h2>Boshqa bo'limlar</h2>}{links.map(([to, Icon, label]) => <Link key={to} to={to}><Icon size={20} aria-hidden /><span>{label}</span></Link>)}</section>}
      <section className="card rows">{mobile && <h2>Hisobim</h2>}
        <div className="row"><Globe size={20} aria-hidden /><span>Til</span><LanguageSelect /></div>
        {!DEMO && <button type="button" onClick={() => setPasswords(true)}><LockKeyhole size={20} aria-hidden /><span>Parolni almashtirish</span></button>}
        {DEMO && <button type="button" onClick={logout}><Users size={20} aria-hidden /><span>Boshqa lavozimga o'tish</span></button>}
        <button type="button" className="danger" onClick={logout}><LogOut size={20} aria-hidden /><span>Chiqish</span></button>
      </section>
      {settings.phone && <section className="card help"><b>Yordam kerakmi?</b><small>{settings.clinicName}</small><a href={`tel:${settings.phone.replace(/[^+\d]/g, '')}`}>{settings.phone}</a></section>}
      {passwords && <PasswordModal onClose={() => setPasswords(false)} />}
    </>
  )
}
