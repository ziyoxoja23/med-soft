import { Link, NavLink } from 'react-router-dom'
import { LogOut, Settings, Syringe, Users } from 'lucide-react'
import { ROLES } from '../core/schema.js'
import { DEMO } from './lib/client.js'
import { TABS, useLogout } from './Layout.jsx'
import { Avatar, useApp } from './ui.jsx'
import { sectionsOf } from './pages/Sections.jsx'

// Ilova saytining yon menyusi: telefondagi ko'k pastki menyuning kompyuterdagi ko'rinishi.
export function AppRail() {
  const { user } = useApp(), logout = useLogout()
  const tabs = TABS[user.role], main = tabs.map(([to]) => to)
  const rest = [user.role === 'nurse' && ['/injections', Syringe, 'Ukollar'], ...sectionsOf(user.role).filter(([to]) => !main.includes(to))].filter(Boolean)
  const link = ([to, Icon, label]) => <NavLink key={to} to={to} end={to === '/'}><Icon size={22} strokeWidth={1.9} aria-hidden /><span>{label}</span></NavLink>
  return (
    <aside className="rail">
      <Link to="/" className="rail-logo"><img src="./favicon.svg" alt="" width="34" height="34" /><b>Med Soft</b></Link>
      <nav aria-label="Asosiy bo'limlar">{tabs.map(link)}</nav>
      <nav aria-label="Bo'limlar">{rest.map(link)}</nav>
      <nav className="rail-foot" aria-label="Hisobim">{link(['/profile', Settings, 'Sozlamalar'])}
        <div className="rail-me"><Avatar name={user.name} size={42} /><span><b>{user.name}</b><small>{ROLES[user.role]}</small></span>
          <button type="button" onClick={logout} title={DEMO ? "Boshqa lavozimga o'tish" : 'Chiqish'} aria-label={DEMO ? "Boshqa lavozimga o'tish" : 'Chiqish'}>{DEMO ? <Users size={19} aria-hidden /> : <LogOut size={19} aria-hidden />}</button></div>
      </nav>
    </aside>
  )
}
