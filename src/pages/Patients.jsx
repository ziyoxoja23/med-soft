import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Search, UserPlus } from 'lucide-react'
import { today } from '../../core/time.js'
import { useData } from '../lib/client.js'
import { age, day } from '../lib/format.js'
import { Badge, Button, Card, Loaded, PageHead, Person, Table, useApp } from '../ui.jsx'
import { PatientForm } from './shared.jsx'

export default function Patients() {
  const { user } = useApp()
  const [params, setParams] = useSearchParams()
  const [adding, setAdding] = useState(false)
  const go = useNavigate()
  const q = params.get('q') ?? ''
  const list = useData('patients.list', { q })
  const brief = user.role === 'cashier'
  return (
    <>
      <PageHead title="Bemorlar" sub={list.data && `${list.data.length} ta bemor`}>{['reception', 'doctor', 'admin'].includes(user.role) && <Button icon={UserPlus} onClick={() => setAdding(true)}>Yangi bemor</Button>}</PageHead>
      <Card>
        <div className="toolbar"><div className="search"><Search size={16} aria-hidden /><input aria-label="Qidirish" value={q} onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} placeholder="Ism, telefon yoki karta raqami" /></div></div>
        <Loaded state={list} empty={q ? "Bunday bemor topilmadi" : "Hali bemor qo'shilmagan"}>{(rows) => (
          <Table head={['Bemor', 'Telefon', ...(brief ? [] : ['Yoshi', 'Allergiya', "Ro'yxatga olingan"])]}>{rows.map((p) => (
            <tr key={p.id} className="click" onClick={() => go(`/patients/${p.id}`)}>
              <td><Link to={`/patients/${p.id}`} onClick={(e) => e.stopPropagation()}><Person name={p.name} sub={p.cardNo} /></Link></td><td className="nowrap">{p.phone}</td>
              {!brief && <><td>{age(p.birth, today()) ?? '-'}</td><td>{p.allergies ? <Badge tone="red">{p.allergies}</Badge> : '-'}</td><td className="nowrap">{day(p.createdAt)}</td></>}
            </tr>))}</Table>)}</Loaded>
      </Card>
      {adding && <PatientForm onClose={() => setAdding(false)} onSaved={(p) => go(`/patients/${p.id}`)} />}
    </>
  )
}
