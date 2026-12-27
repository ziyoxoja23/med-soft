import { useState } from 'react'
import { Globe, LockKeyhole, LogOut, Users } from 'lucide-react'
import { AlarmSettings } from '../Alarm.jsx'
import { InstallCard } from '../Install.jsx'
import { ROLES } from '../../core/schema.js'
import { DEMO } from '../lib/client.js'
import { MOBILE, PasswordModal, TABS, useLogout } from '../Layout.jsx'
import { Avatar, LanguageSelect, Tile, useApp, useTitle } from '../ui.jsx'
import { Sections, sectionsOf } from './Sections.jsx'

// Telefonda yon menyu o'rnida: qolgan bo'limlar, til, parol va chiqish.
export default function Profile() {
  const { user, settings } = useApp()
  const [passwords, setPasswords] = useState(false)
  const logout = useLogout()
  const mobile = MOBILE.includes(user.role)
  useTitle(mobile ? 'Sozlamalar' : 'Profil')
  const tabs = TABS[user.role].map(([to]) => to)
  const links = sectionsOf(user.role).filter(([to]) => !tabs.includes(to))
  return (
    <>
      <section className="card account"><Avatar name={user.name} size={72} /><div><b>{user.name}</b><small>{user.login}</small><small className="role">{ROLES[user.role]}</small></div></section>
      {user.role === 'nurse' && <AlarmSettings />}
      {links.length > 0 && <Sections items={links} all />}
      <section className="card rows">{mobile && <h2>Hisobim</h2>}
        <div className="row"><Tile icon={Globe} /><span>Til</span><LanguageSelect /></div>
        {!DEMO && <button type="button" onClick={() => setPasswords(true)}><Tile icon={LockKeyhole} tone="gray" /><span>Parolni almashtirish</span></button>}
        {DEMO && <button type="button" onClick={logout}><Tile icon={Users} tone="indigo" /><span>Boshqa lavozimga o'tish</span></button>}
        <button type="button" className="danger" onClick={logout}><Tile icon={LogOut} tone="red" /><span>Chiqish</span></button>
      </section>
      <InstallCard />
      {settings.phone && <section className="card help"><b>Yordam kerakmi?</b><small>{settings.clinicName}</small><a href={`tel:${settings.phone.replace(/[^+\d]/g, '')}`}>{settings.phone}</a></section>}
      {passwords && <PasswordModal onClose={() => setPasswords(false)} />}
    </>
  )
}
