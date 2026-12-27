import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, PhoneCall, Search, UserPlus } from 'lucide-react'
import { addDays, today } from '../../core/time.js'
import { EMBEDDED, useData } from '../lib/client.js'
import { saveCsv } from '../lib/csv.js'
import { fullDay, money } from '../lib/format.js'
import { Badge, Button, Card, Empty, Kebab, Loaded, PageHead, Person, Table, useApp, usePages } from '../ui.jsx'
import { AppointmentForm, PatientForm } from './shared.jsx'

const AWAY = 30 // shuncha kun kelmagan mijozga qo'ng'iroq qilish kerak
const GROUPS = {
  all: ['Hammasi', () => true],
  new: ['Yangi', (c) => c.createdAt.slice(0, 10) >= addDays(today(), -7)],
  regular: ['Doimiy', (c) => c.visits >= 3],
  away: ['30 kundan beri kelmagan', (c) => !c.nextVisit && c.lastVisit && c.lastVisit < addDays(today(), -AWAY)],
  never: ['Hali kelmagan', (c) => !c.visits],
  debt: ['Qarzdor', (c) => c.debt > 0],
}

const download = (rows) => saveCsv(`mijozlar-${today()}`, ['Karta', 'Ism', 'Telefon', 'Manzil', "Tug'ilgan sana", 'Tashriflar', 'Oxirgi qabul', 'Doktor', "To'lagan puli", 'Qarzi'],
  rows.map((c) => [c.cardNo, c.name, c.phone, c.address, c.birth, c.visits, c.lastVisit, c.doctor, c.spent, c.debt]))

function Rows({ rows, reset, onBook }) {
  const [shown, pager] = usePages(rows, reset)
  const go = useNavigate()
  return <><Card><Table head={['Mijoz', 'Telefon', 'Tashriflar', 'Oxirgi qabul', { right: "To'lagan puli" }, { right: 'Qarzi' }, '']}>{shown.map((c) => (
    <tr key={c.id} className="click" onClick={() => go(`/patients/${c.id}`)}><td><Person name={c.name} sub={c.cardNo} /></td>
      <td className="nowrap"><a href={`tel:${c.phone.replace(/[^+\d]/g, '')}`} onClick={(e) => e.stopPropagation()}><PhoneCall size={13} aria-hidden /> {c.phone}</a></td>
      <td>{c.visits}</td><td className="nowrap">{c.lastVisit ? <>{fullDay(c.lastVisit)}<small className="block muted">{c.doctor}</small></> : <Badge>Hali kelmagan</Badge>}</td>
      <td className="right nowrap">{money(c.spent)}</td><td className="right nowrap">{c.debt > 0 ? <b className="neg">{money(c.debt)}</b> : '-'}</td>
      <td className="right"><Kebab items={[['Kartasini ochish', () => go(`/patients/${c.id}`)], onBook && ['Qabulga yozish', () => onBook(c.id)]]} /></td></tr>))}</Table></Card>{pager}</>
}

export default function Clients() {
  const { user } = useApp()
  const state = useData('clients.list')
  const [group, setGroup] = useState('all'), [q, setQ] = useState('')
  const [adding, setAdding] = useState(false), [book, setBook] = useState(null)
  const go = useNavigate()
  const staff = ['reception', 'admin'].includes(user.role)
  const text = q.trim().toLowerCase(), digits = text.replace(/\D/g, '')
  const found = (c) => !text || `${c.name} ${c.cardNo}`.toLowerCase().includes(text) || (digits.length > 2 && c.phone.replace(/\D/g, '').includes(digits))
  const rows = (state.data ?? []).filter((c) => GROUPS[group][1](c) && found(c))
  return (
    <>
      <PageHead title="Mijozlar bazasi" count={state.data && `Jami mijozlar: ${state.data.length}`}>
        {!EMBEDDED && ['ceo', 'admin'].includes(user.role) && <Button kind="light" icon={Download} onClick={() => download(rows)}>Excelga yuklash</Button>}
        {staff && <Button icon={UserPlus} onClick={() => setAdding(true)}>Yangi mijoz</Button>}</PageHead>
      <div className="toolbar"><div className="search"><Search size={15} aria-hidden /><input aria-label="Qidirish" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ism, telefon yoki karta" /></div>
        <div className="chips">{Object.entries(GROUPS).map(([key, [label, test]]) => <button key={key} type="button" aria-pressed={group === key} onClick={() => setGroup(key)}><span>{label}</span> {state.data?.filter(test).length ?? ''}</button>)}</div></div>
      <Loaded state={state} empty="Hali mijoz qo'shilmagan">{() => (rows.length ? <Rows rows={rows} reset={group + q} onBook={staff ? setBook : null} /> : <Card><Empty>Mijoz topilmadi</Empty></Card>)}</Loaded>
      {adding && <PatientForm onClose={() => setAdding(false)} onSaved={(p) => go(`/patients/${p.id}`)} />}
      {book && <AppointmentForm patientId={book} onClose={() => setBook(null)} />}
    </>
  )
}
