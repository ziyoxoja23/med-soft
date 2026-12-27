import { Link } from 'react-router-dom'
import { NAV } from '../Layout.jsx'

const SHOWN = 8 // telefonda ikki qator
// Lavozimga ochiq bo'limlar: [manzil, belgi, nomi].
export const sectionsOf = (role) => NAV.flatMap(([, items]) => items).filter(([to, , , roles]) => to !== '/' && (!roles || roles.includes(role)))

// Telefondagi bo'limlar: to'rttadan qator bo'lib turadigan katakchalar.
export function Sections({ items, all }) {
  return <>
    <div className="head-row"><h2>Bo'limlar</h2>{!all && items.length > SHOWN && <Link className="link" to="/profile">Barchasi</Link>}</div>
    <nav className="sections" aria-label="Bo'limlar">{(all ? items : items.slice(0, SHOWN)).map(([to, Icon, label]) => <Link key={to} to={to}><Icon size={26} strokeWidth={1.7} aria-hidden /><span>{label}</span></Link>)}</nav>
  </>
}
