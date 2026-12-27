import { useState } from 'react'
import { CalendarPlus, Clock, DoorOpen } from 'lucide-react'
import { DEPARTMENTS } from '../../core/specialties.js'
import { today } from '../../core/time.js'
import { useData } from '../lib/client.js'
import { money } from '../lib/format.js'
import { Avatar, Loaded, PageHead, useApp } from '../ui.jsx'
import { AppointmentForm } from './shared.jsx'

export default function Doctors() {
  const { user } = useApp()
  const list = useData('staff.list', { role: 'doctor' }), queue = useData('appointments.list', { date: today() })
  const [only, setOnly] = useState('')
  const departments = [...new Set((list.data ?? []).map((d) => d.department).filter(Boolean))]
  const [book, setBook] = useState(null)
  return (
    <>
      <PageHead title="Doktorlar" count={list.data && `Jami doktorlar: ${list.data.length}`} />
      {departments.length > 1 && <div className="toolbar"><div className="chips"><button type="button" aria-pressed={!only} onClick={() => setOnly('')}>Hammasi</button>{departments.map((d) => <button key={d} type="button" aria-pressed={only === d} onClick={() => setOnly(d)}>{DEPARTMENTS[d]}</button>)}</div></div>}
      <Loaded state={list} empty="Hali doktor qo'shilmagan">{(rows) => <div className="grid-3">{rows.filter((d) => !only || d.department === only).map((d) => {
        const waiting = queue.data?.filter((a) => a.doctorId === d.id && a.status === 'waiting').length ?? 0
        return (
          <article key={d.id} className="card doctor"><Avatar name={d.name} size={104} square />
            <div><h2>{d.name}</h2><p>{d.specialty || 'Shifokor'}</p><small><Clock size={13} aria-hidden /> Bugun navbatda: {waiting}</small>{d.room && <small><DoorOpen size={13} aria-hidden /> {d.room}-xona</small>}
              <footer><span>Qabul narxi: <b>{d.price ? money(d.price) : 'bepul'}</b></span>{user.role !== 'ceo' && <button type="button" className="icon-btn small" aria-label={`${d.name} qabuliga yozish`} title="Qabulga yozish" onClick={() => setBook(d.id)}><CalendarPlus size={15} /></button>}</footer></div></article>
        )
      })}</div>}</Loaded>
      {book && <AppointmentForm doctorId={book} onClose={() => setBook(null)} />}
    </>
  )
}
