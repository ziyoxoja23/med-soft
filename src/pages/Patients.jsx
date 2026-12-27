import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarCheck, LayoutGrid, List, MapPin, Plus, Search } from 'lucide-react'
import { today } from '../../core/time.js'
import { useData } from '../lib/client.js'
import { age, fullDay } from '../lib/format.js'
import { Avatar, Badge, Button, Card, Kebab, Loaded, PageHead, Person, Table, useApp, usePhone, usePages } from '../ui.jsx'
import { AppointmentForm, PatientForm } from './shared.jsx'
import { MyShift } from './Shifts.jsx'

const bio = (p) => [p.birth && `${age(p.birth, today())} yosh`, p.gender === 'male' ? 'Erkak' : 'Ayol'].filter(Boolean).join(', ')

function Rows({ rows, brief, menu }) {
  const [shown, pager] = usePages(rows)
  const go = useNavigate()
  return <><Card><Table head={['Bemor', 'Telefon', ...(brief ? [] : ['Yoshi va jinsi', 'Allergiya', 'Oxirgi qabul']), '']}>{shown.map((p) => (
    <tr key={p.id} className="click" onClick={() => go(`/patients/${p.id}`)}><td><Link to={`/patients/${p.id}`} onClick={(e) => e.stopPropagation()}><Person name={p.name} sub={p.cardNo} /></Link></td><td className="nowrap">{p.phone}</td>
      {!brief && <><td>{bio(p)}</td><td>{p.allergies ? <Badge outline tone="red">{p.allergies}</Badge> : '-'}</td><td className="nowrap">{fullDay(p.lastVisit)}</td></>}<td className="right">{menu(p)}</td></tr>))}</Table></Card>{pager}</>
}

export default function Patients() {
  const { user } = useApp(), phone = usePhone()
  const [params, setParams] = useSearchParams()
  const [modal, setModal] = useState(null)
  const [limit, setLimit] = useState(15)
  const brief = ['cashier', 'accountant'].includes(user.role)
  const [view, setView] = useState(brief ? 'list' : 'grid')
  const go = useNavigate()
  const q = params.get('q') ?? ''
  const list = useData('patients.list', { q })
  const canEdit = ['reception', 'doctor', 'admin'].includes(user.role)
  const menu = (p) => <Kebab items={[["Kartasini ochish", () => go(`/patients/${p.id}`)], canEdit && ['Tahrirlash', () => setModal({ patient: p })], ['reception', 'admin'].includes(user.role) && ['Qabulga yozish', () => setModal({ visit: p.id })]]} />
  return (
    <>
      <PageHead title="Bemorlar" count={list.data && `Jami bemorlar: ${list.data.length}`}>
        <div className="search"><Search size={15} aria-hidden /><input aria-label="Qidirish" value={q} onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} placeholder="Ism, telefon yoki karta" /></div>
        {!brief && <div className="switch"><button type="button" aria-pressed={view === 'list'} aria-label="Ro'yxat" onClick={() => setView('list')}><List size={15} /></button><button type="button" aria-pressed={view === 'grid'} aria-label="Kartochkalar" onClick={() => setView('grid')}><LayoutGrid size={15} /></button></div>}
        {canEdit && <Button icon={Plus} onClick={() => setModal({ patient: null })}>Yangi bemor</Button>}
      </PageHead>
      {phone && !q && ['doctor', 'nurse'].includes(user.role) && <MyShift />}
      <Loaded state={list} empty={q ? 'Bunday bemor topilmadi' : "Hali bemor qo'shilmagan"}>{(rows) => (view === 'list' ? <Rows rows={rows} brief={brief} menu={menu} /> : <>
        <div className="grid-3">{rows.slice(0, limit).map((p) => (
          <article key={p.id} className="card patient"><header><Avatar name={p.name} size={48} /><div><Link to={`/patients/${p.id}`}>{p.name}</Link><p>{bio(p)}</p></div>{menu(p)}</header>
            <p><CalendarCheck size={14} aria-hidden /> Oxirgi qabul: {p.lastVisit ? fullDay(p.lastVisit) : "hali bo'lmagan"}</p><p><MapPin size={14} aria-hidden /> {p.address || "Manzil yo'q"}</p></article>))}</div>
        {rows.length > limit && <div className="center"><Button kind="light" small onClick={() => setLimit(limit + 15)}>Yana ko'rsatish</Button></div>}</>)}</Loaded>
      {modal && 'patient' in modal && <PatientForm patient={modal.patient} onClose={() => setModal(null)} onSaved={(p) => !modal.patient && go(`/patients/${p.id}`)} />}
      {modal?.visit && <AppointmentForm patientId={modal.visit} onClose={() => setModal(null)} />}
    </>
  )
}
