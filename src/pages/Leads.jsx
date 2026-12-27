import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarClock, LayoutGrid, List, PhoneCall, Plus, Search, Target, UserPlus, Users } from 'lucide-react'
import { LEADS, SOURCES } from '../../core/schema.js'
import { addDays, today } from '../../core/time.js'
import { send, useData } from '../lib/client.js'
import { fullDay, money, num } from '../lib/format.js'
import { Badge, Button, Card, Empty, Form, Kebab, Loaded, Modal, PageHead, Stat, Table, useApp, usePages } from '../ui.jsx'

const TONE = { new: 'blue', contacted: 'amber', booked: 'purple', came: 'green', lost: 'gray' }
const open = (l) => ['new', 'contacted'].includes(l.status)
const due = (l) => open(l) && l.nextAt && l.nextAt <= today()

function LeadForm({ lead, onClose }) {
  return <Modal title={lead ? 'Lidni tahrirlash' : 'Yangi lid'} onClose={onClose}><Form initial={lead} onCancel={onClose} fields={[
    { name: 'name', label: 'Ism va familiya', required: true, span: 'full' }, { name: 'phone', label: 'Telefon', type: 'tel', required: true, placeholder: '+998 90 123 45 67' }, { name: 'source', label: 'Qayerdan kelgan', type: 'select', value: 'instagram', options: Object.entries(SOURCES) },
    { name: 'interest', label: 'Nima qiziqtiradi', span: 'full', placeholder: 'Kardiolog qabuli' }, { name: 'nextAt', label: 'Keyingi aloqa', type: 'date', value: today(), span: 'full' }, { name: 'note', label: 'Izoh', type: 'textarea', span: 'full' }]}
    onSubmit={async (v) => { await send('leads.save', { ...v, id: lead?.id }); onClose() }} /></Modal>
}
const LostForm = ({ lead, onClose }) => <Modal title="Lid yo'qotildi" onClose={onClose}><Form fields={[{ name: 'note', label: 'Sababi', required: true, span: 'full', placeholder: 'Narxi qimmat, boshqa klinikaga borgan' }]} onCancel={onClose} onSubmit={async (v) => { await send('leads.move', { id: lead.id, status: 'lost', ...v }); onClose() }} /></Modal>

function ConvertForm({ lead, onClose }) {
  const doctors = useData('staff.list', { role: 'doctor' })
  if (!doctors.data) return null
  return <Modal title="Bemorga aylantirish va qabulga yozish" onClose={onClose}><p className="question"><b>{lead.name}</b>, {lead.phone}</p><Form submit="Qabulga yozish" onCancel={onClose} fields={[
    { name: 'gender', label: 'Jinsi', type: 'select', required: true, options: [['', 'Tanlang'], ['male', 'Erkak'], ['female', 'Ayol']] }, { name: 'birth', label: "Tug'ilgan sana", type: 'date', max: today() },
    { name: 'doctorId', label: 'Doktor', type: 'select', required: true, span: 'full', options: [['', 'Tanlang'], ...doctors.data.map((d) => [d.id, `${d.name}, ${d.specialty}${d.price ? ` (${money(d.price)})` : ''}`])] },
    { name: 'date', label: 'Sana', type: 'date', required: true, min: today(), value: addDays(today(), 1) }, { name: 'time', label: 'Vaqt', type: 'time', required: true, value: '10:00' }]}
    onSubmit={async (v) => { await send('leads.convert', { ...v, id: lead.id }); onClose() }} /></Modal>
}

function Rows({ rows, menu, reset }) {
  const [shown, pager] = usePages(rows, reset)
  return <><Card><Table head={['Ism', 'Telefon', 'Manba', 'Nima qiziqtiradi', 'Keyingi aloqa', 'Holat', '']}>{shown.map((l) => <tr key={l.id}><td><b>{l.name}</b></td><td className="nowrap"><a href={`tel:${l.phone.replace(/[^+\d]/g, '')}`}>{l.phone}</a></td><td>{SOURCES[l.source]}</td><td>{l.interest || '-'}{l.note && <small className="block">{l.note}</small>}</td><td className={`nowrap${due(l) ? ' neg' : ''}`}>{fullDay(l.nextAt)}</td><td><Badge outline tone={TONE[l.status]}>{LEADS[l.status]}</Badge></td><td className="right">{menu(l)}</td></tr>)}</Table></Card>{pager}</>
}

export default function Leads() {
  const { user } = useApp()
  const state = useData('leads.list')
  const [view, setView] = useState('board')
  const [q, setQ] = useState('')
  const [source, setSource] = useState('')
  const [modal, setModal] = useState(null)
  const [error, setError] = useState('')
  const go = useNavigate()
  const move = async (l, status) => { setError(''); try { await send('leads.move', { id: l.id, status }) } catch (e) { setError(e.message) } }
  const convert = (l) => user.role === 'admin' && !l.patientId && l.status !== 'lost'
  const menu = (l) => <Kebab items={[['Tahrirlash', () => setModal({ type: 'edit', lead: l })], convert(l) && ['Bemorga aylantirish', () => setModal({ type: 'convert', lead: l })], l.patientId && ['Bemor kartasi', () => go(`/patients/${l.patientId}`)],
    ...Object.entries(LEADS).filter(([s]) => s !== l.status && s !== 'lost' && (!l.patientId || ['booked', 'came'].includes(s))).map(([s, label]) => [`Holat: ${label}`, () => move(l, s)]), l.status !== 'lost' && !l.patientId && ["Yo'qotildi", () => setModal({ type: 'lost', lead: l }), true]]} />
  const close = () => setModal(null)
  return (
    <>
      <PageHead title="Lidlar" count={state.data && `Jami lidlar: ${state.data.length}`}><div className="switch"><button type="button" aria-pressed={view === 'list'} aria-label="Ro'yxat" onClick={() => setView('list')}><List size={15} /></button><button type="button" aria-pressed={view === 'board'} aria-label="Bosqichlar" onClick={() => setView('board')}><LayoutGrid size={15} /></button></div><Button icon={Plus} onClick={() => setModal({ type: 'edit' })}>Yangi lid</Button></PageHead>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Loaded state={state}>{(all) => {
        const won = all.filter((l) => ['booked', 'came'].includes(l.status)).length
        const rows = all.filter((l) => (!source || l.source === source) && `${l.name} ${l.phone} ${l.interest}`.toLowerCase().includes(q.trim().toLowerCase()))
        return <>
          <div className="stats"><Stat icon={Users} label="Ochiq lidlar" value={num(all.filter(open).length)} /><Stat icon={CalendarClock} tone="orange" label="Bugun aloqa qilish kerak" value={num(all.filter(due).length)} /><Stat icon={UserPlus} tone="teal" label="Qabulga yozilgan yoki kelgan" value={num(won)} /><Stat icon={Target} tone="cyan" label="Bemorga aylanish" value={`${all.length ? Math.round((won / all.length) * 100) : 0}%`} /></div>
          <div className="toolbar"><div className="search"><Search size={15} aria-hidden /><input aria-label="Qidirish" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ism, telefon yoki qiziqish" /></div><select className="push" aria-label="Manba" value={source} onChange={(e) => setSource(e.target.value)}><option value="">Barcha manbalar</option>{Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          {view === 'list' ? (rows.length ? <Rows rows={rows} menu={menu} reset={q + source} /> : <Card><Empty>Lid topilmadi</Empty></Card>) : <div className="board">{Object.entries(LEADS).map(([s, label]) => { const own = rows.filter((l) => l.status === s); return (
            <section key={s} className={`column ${s}`}><h2>{label}<span>{own.length}</span></h2>{own.map((l) => <article key={l.id} className="card lead"><header><b>{l.name}</b>{menu(l)}</header>{l.interest && <p>{l.interest}</p>}
              <a href={`tel:${l.phone.replace(/[^+\d]/g, '')}`}><PhoneCall size={13} aria-hidden /> {l.phone}</a><footer><Badge>{SOURCES[l.source]}</Badge>{open(l) && l.nextAt && <span className={due(l) ? 'neg' : 'muted'}><CalendarClock size={13} aria-hidden /> {fullDay(l.nextAt)}</span>}</footer>
              {s === 'new' && <Button kind="light" small onClick={() => move(l, 'contacted')}>Bog'landim</Button>}{s === 'contacted' && convert(l) && <Button small onClick={() => setModal({ type: 'convert', lead: l })}>Qabulga yozish</Button>}{s === 'booked' && <Button kind="light" small onClick={() => move(l, 'came')}>Keldi</Button>}</article>)}
              {!own.length && <p className="none">Lid yo'q</p>}</section>) })}</div>}
        </>
      }}</Loaded>
      {modal?.type === 'edit' && <LeadForm lead={modal.lead} onClose={close} />}
      {modal?.type === 'lost' && <LostForm lead={modal.lead} onClose={close} />}
      {modal?.type === 'convert' && <ConvertForm lead={modal.lead} onClose={close} />}
    </>
  )
}
