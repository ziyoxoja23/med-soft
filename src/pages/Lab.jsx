import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ClipboardCheck, FlaskConical, Plus, Search, TriangleAlert, X } from 'lucide-react'
import { PANELS, flagOf } from '../../core/specialties.js'
import { today } from '../../core/time.js'
import { send, useData } from '../lib/client.js'
import { age, money, num, stamp } from '../lib/format.js'
import { Badge, Button, Card, Empty, Form, Kebab, Loaded, Modal, PageHead, Person, Stat, Table, Tabs, useApp, useConfirm, usePages } from '../ui.jsx'
import { FileForm, FileList } from './Files.jsx'
import { PaidBadge } from './shared.jsx'

const Flag = ({ flag }) => flag && <Badge outline tone="red">{flag === 'low' ? 'Past' : 'Baland'}</Badge>
export const Results = ({ order: o }) => (
  <>{o.results.length > 0 && <div className="boxed results"><Table head={["Ko'rsatkich", 'Natija', 'Birlik', "Me'yor", '']}>{o.results.map((r, i) => <tr key={i}><td>{r.name}</td><td><b className={r.flag ? 'neg' : ''}>{r.value}</b></td><td>{r.unit || '-'}</td><td>{r.norm || '-'}</td><td className="right"><Flag flag={r.flag} /></td></tr>)}</Table></div>}
    {o.conclusion && <p className="conclusion"><b>Xulosa:</b> {o.conclusion}</p>}</>
)

export function ResultForm({ order, onClose }) {
  const [rows, setRows] = useState(() => (order.results.length ? order.results : (PANELS[order.panel]?.[1] ?? []).map(([name, unit, norm]) => ({ name, unit, norm, value: '' }))))
  const set = (i, patch) => setRows(rows.map((r, j) => (i === j ? { ...r, ...patch } : r)))
  const fields = [
    { name: 'rows', label: "Ko'rsatkichlar", type: 'custom', span: 'full', render: () => (
      <div className="result-rows">{rows.length > 0 && <div className="result-head"><span>Nomi</span><span>Natija</span><span>Birlik</span><span>Me'yor</span></div>}
        {rows.map((r, i) => <div key={i} className={flagOf(r.value, r.norm) ? 'flagged' : ''}><input aria-label="Ko'rsatkich nomi" value={r.name} required={!!r.value} onChange={(e) => set(i, { name: e.target.value })} /><input aria-label={`${r.name} natijasi`} value={r.value} inputMode="decimal" onChange={(e) => set(i, { value: e.target.value })} /><input aria-label="Birlik" value={r.unit} onChange={(e) => set(i, { unit: e.target.value })} /><input aria-label="Me'yor" value={r.norm} onChange={(e) => set(i, { norm: e.target.value })} /><button type="button" className="icon-btn small" aria-label="Qatorni olib tashlash" onClick={() => setRows(rows.filter((x, j) => j !== i))}><X size={14} /></button></div>)}
        <Button kind="light" small icon={Plus} onClick={() => setRows([...rows, { name: '', value: '', unit: '', norm: '' }])}>Ko'rsatkich qo'shish</Button></div>
    ), hint: "Me'yorlar kattalar uchun taxminiy. Laboratoriyangiz me'yoriga moslab o'zgartiring" },
    { name: 'conclusion', label: 'Xulosa', type: 'textarea', span: 'full' },
  ]
  return <Modal wide title={`${order.name}: natija`} onClose={onClose}><dl className="summary"><div><dt>Bemor</dt><dd>{order.patient}</dd></div>{order.note && <div><dt>Doktor izohi</dt><dd>{order.note}</dd></div>}</dl>
    <Form fields={fields} initial={{ conclusion: order.conclusion }} submit="Natijani saqlash" onCancel={onClose} onSubmit={async (v) => { await send('orders.result', { id: order.id, results: rows, conclusion: v.conclusion }); onClose() }} /></Modal>
}

export function OrderForm({ patientId, onClose }) {
  const services = useData('services.list')
  if (!services.data) return null
  const list = services.data.filter((s) => s.active && s.category !== 'injection')
  const total = (ids) => list.filter((s) => ids.includes(s.id)).reduce((n, s) => n + s.price, 0)
  return <Modal title="Tahlil yoki tekshiruv buyurish" onClose={onClose}><Form submit="Buyurish" onCancel={onClose} fields={[
    { name: 'serviceIds', label: 'Nima tekshirilsin', type: 'custom', span: 'full', value: [], render: (v, set) => <div className="checks">{list.map((s) => <label key={s.id}><input type="checkbox" checked={v.includes(s.id)} onChange={(e) => set(e.target.checked ? [...v, s.id] : v.filter((x) => x !== s.id))} /><span>{s.name}</span><b>{money(s.price)}</b></label>)}</div> },
    { name: 'note', label: 'Laborantga izoh', span: 'full', placeholder: 'Och qoringa' }]}
    onSubmit={async (v) => { await send('orders.create', { ...v, patientId }); onClose() }}>{(v) => <p className="sum">Jami: {money(total(v.serviceIds))}</p>}</Form></Modal>
}

function Rows({ rows, waiting, onOpen, onEnter, onFile, onCancel }) {
  const { user } = useApp()
  const [shown, pager] = usePages(rows, waiting)
  const go = useNavigate()
  const enter = ['lab', 'doctor'].includes(user.role)
  if (!rows.length) return <Card><Empty>{waiting ? "Kutayotgan tahlil yo'q" : "Tayyor tahlil yo'q"}</Empty></Card>
  return <><Card><Table head={['Bemor', 'Tahlil', 'Doktor', waiting ? 'Buyurilgan' : 'Tayyor', waiting ? "To'lov" : 'Natija', '']}>{shown.map((o) => (
    <tr key={o.id}><td><Person name={o.patient} sub={<>{o.cardNo}{o.birth && ', '}{o.birth && `${age(o.birth, today())} yosh`}</>} /></td><td><b>{o.name}</b>{o.note && <small className="block">{o.note}</small>}{o.files.length > 0 && <small className="block">{o.files.length} ta fayl</small>}</td><td>{o.doctor}</td><td className="nowrap">{stamp(waiting ? o.createdAt : o.doneAt)}</td>
      <td>{waiting ? <PaidBadge status={o.paid} /> : o.results.some((r) => r.flag) ? <Badge outline tone="red">Me'yordan chetda</Badge> : <Badge outline tone="green">Tayyor</Badge>}</td>
      <td className="right"><div className="actions">{waiting ? enter && <Button small onClick={() => onEnter(o)}>Natija kiritish</Button> : <Button small kind="light" onClick={() => onOpen(o)}>Ko'rish</Button>}
        <Kebab items={[enter && ['Fayl biriktirish', () => onFile(o)], user.role !== 'lab' && ['Bemor kartasi', () => go(`/patients/${o.patientId}/labs`)], !waiting && enter && ['Natijani tahrirlash', () => onEnter(o)], waiting && ['doctor', 'admin'].includes(user.role) && ['Bekor qilish', () => onCancel(o), true]]} /></div></td></tr>))}</Table></Card>{pager}</>
}

export default function Lab() {
  const [tab, setTab] = useState('new')
  const [q, setQ] = useState('')
  const [modal, setModal] = useState(null)
  const [ask, dialog] = useConfirm()
  const waiting = useData('orders.list', { status: 'new' }), done = useData('orders.list', { status: 'done' })
  const match = (o) => `${o.patient} ${o.cardNo} ${o.name}`.toLowerCase().includes(q.trim().toLowerCase())
  const ready = done.data ?? []
  return (
    <>
      {dialog}
      <PageHead title="Laboratoriya va diagnostika" />
      <div className="stats"><Stat icon={FlaskConical} tone="orange" label="Kutmoqda" value={num(waiting.data?.length)} /><Stat icon={ClipboardCheck} tone="teal" label="Bugun tayyor bo'ldi" value={num(ready.filter((o) => o.doneAt.slice(0, 10) === today()).length)} /><Stat icon={ClipboardCheck} label="Jami tayyor" value={num(ready.length)} /><Stat icon={TriangleAlert} tone="red" label="Me'yordan chetda" value={num(ready.filter((o) => o.results.some((r) => r.flag)).length)} /></div>
      <Tabs value={tab} onChange={setTab} options={[['new', 'Kutayotgan', waiting.data?.length], ['done', 'Tayyor']]} />
      <div className="toolbar"><div className="search"><Search size={15} aria-hidden /><input aria-label="Qidirish" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Bemor yoki tahlil nomi" /></div></div>
      <Loaded state={tab === 'new' ? waiting : done}>{(rows) => <Rows rows={rows.filter(match)} waiting={tab === 'new'} onOpen={(order) => setModal({ type: 'view', order })} onEnter={(order) => setModal({ type: 'enter', order })} onFile={(order) => setModal({ type: 'file', order })} onCancel={(o) => ask(`${o.patient}: ${o.name} bekor qilinsinmi?`, 'Ha, bekor qilinsin', () => send('orders.cancel', { id: o.id }))} />}</Loaded>
      {modal?.type === 'enter' && <ResultForm order={modal.order} onClose={() => setModal(null)} />}
      {modal?.type === 'view' && <Modal wide title={modal.order.name} onClose={() => setModal(null)}><p className="muted">{modal.order.patient}, {stamp(modal.order.doneAt)}, {modal.order.doneByName}</p><div className="modal-body"><Results order={modal.order} /><FileList bare files={modal.order.files} /></div></Modal>}
      {modal?.type === 'file' && <FileForm patientId={modal.order.patientId} order={modal.order} onClose={() => setModal(null)} />}
    </>
  )
}
