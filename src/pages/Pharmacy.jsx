import { useState } from 'react'
import { CalendarX, HandHeart, Minus, Package, Pill, Plus, Search, TriangleAlert } from 'lucide-react'
import { KINDS, MOVES } from '../../core/schema.js'
import { addDays, today } from '../../core/time.js'
import { send, useData } from '../lib/client.js'
import { fullDay, money, num, stamp } from '../lib/format.js'
import { Badge, Button, Card, Empty, Form, Kebab, Loaded, Modal, PageHead, PatientPicker, Stat, Table, Tabs, useApp, usePages } from '../ui.jsx'
import { DateRange } from './shared.jsx'

const UNITS = ['dona', 'ampula', 'flakon', 'quti', 'tabletka', 'juft', 'ml', 'kg']
const SOON = 60 // kun
const low = (p) => p.qty <= p.minQty
const expired = (p) => p.expires && p.expires < today()
const expiring = (p) => p.expires && p.expires <= addDays(today(), SOON)

export function ProductForm({ product, onClose }) {
  const fields = [
    { name: 'name', label: 'Nomi', required: true, span: 'full', placeholder: 'Seftriakson 1 g' }, { name: 'kind', label: 'Turi', type: 'select', value: 'drug', options: Object.entries(KINDS) },
    { name: 'unit', label: "O'lchov birligi", type: 'select', value: 'dona', options: [...new Set([...UNITS, product?.unit].filter(Boolean))].map((u) => [u, u]) },
    { name: 'price', label: "Sotuv narxi, so'm", type: 'number', min: 0, required: true }, { name: 'expires', label: 'Yaroqlilik muddati', type: 'date' },
    !product && { name: 'qty', label: 'Hozir bor soni', type: 'number', min: 0, value: 0 }, { name: 'minQty', label: 'Eng kam qoldiq', type: 'number', min: 0, value: 10, hint: "Shundan kamaysa, aptekaga xabar boradi" },
    { name: 'active', label: 'Holati', type: 'select', value: 'yes', options: [['yes', 'Faol'], ['no', 'Yashirilgan']] },
  ].filter(Boolean)
  return <Modal title={product ? 'Mahsulotni tahrirlash' : "Dori yoki mahsulot qo'shish"} onClose={onClose}><Form fields={fields} initial={product && { ...product, active: product.active ? 'yes' : 'no' }} onCancel={onClose}
    onSubmit={async (v) => { await send('products.save', { ...v, id: product?.id, active: v.active === 'yes' }); onClose() }} /></Modal>
}

function MoveForm({ product, type, onClose }) {
  const add = type === 'in'
  const fields = [
    { name: 'qty', label: 'Soni', type: 'number', min: 1, max: add ? 1e6 : product.qty, required: true, span: 'full', hint: (v) => <>Hozir: {num(product.qty)}, keyin: {num(product.qty + (add ? 1 : -1) * Number(v.qty || 0))}</> },
    add && { name: 'expires', label: 'Yaroqlilik muddati', type: 'date', value: product.expires, span: 'full' },
    { name: 'note', label: add ? 'Izoh' : 'Sabab', required: !add, span: 'full', placeholder: add ? '' : "Muddati o'tgan, singan, bo'limga berildi" },
  ].filter(Boolean)
  return <Modal title={add ? "Omborga qo'shish" : 'Ombordan ayirish'} onClose={onClose}><p className="question"><b>{product.name}</b></p><Form fields={fields} submit={add ? "Qo'shish" : 'Ayirish'} onCancel={onClose} onSubmit={async (v) => { await send('products.move', { ...v, id: product.id, type }); onClose() }} /></Modal>
}

function SellForm({ products, onClose, onDone }) {
  const [items, setItems] = useState([])
  const active = products.filter((p) => p.active && p.qty > 0 && !expired(p))
  const byId = (id) => products.find((p) => p.id === id)
  const total = items.reduce((s, i) => s + byId(i.productId).price * i.qty, 0)
  const fields = [
    { name: 'patientId', label: 'Bemor', required: true, type: 'custom', span: 'full', render: (v, set, all, id) => <PatientPicker id={id} value={v} onChange={set} /> },
    { name: 'add', label: "Dori qo'shish", type: 'custom', span: 'full', render: (v, set, all, id) => (
      <><select id={id} value="" onChange={(e) => { const productId = Number(e.target.value); setItems((x) => (x.some((i) => i.productId === productId) ? x : [...x, { productId, qty: 1 }])) }}>
        <option value="">Ro'yxatdan tanlang</option>{active.map((p) => <option key={p.id} value={p.id}>{`${p.name} (${money(p.price)}, ${p.qty} ${p.unit})`}</option>)}</select>
        <ul className="lines">{items.map((i) => { const p = byId(i.productId); return <li key={p.id}><span>{p.name}</span><input type="number" required min="1" max={p.qty} aria-label={`${p.name} soni`} value={i.qty} onChange={(e) => setItems(items.map((x) => (x === i ? { ...x, qty: Number(e.target.value) } : x)))} /><b>{money(p.price * i.qty)}</b><button type="button" className="link" onClick={() => setItems(items.filter((x) => x !== i))}>Olib tashlash</button></li> })}</ul></>
    ) },
  ]
  return <Modal title="Bemorga dori berish" onClose={onClose}><Form fields={fields} submit="Berish va hisob ochish" onCancel={onClose} onSubmit={async (v) => { await send('products.sell', { patientId: v.patientId, items, confirmAllergy: v.confirmAllergy }); onClose(); onDone() }}><p className="sum">Jami: {money(total)}</p></Form></Modal>
}

export function ProductTable({ rows, reset, onEdit, onMove }) {
  const [shown, pager] = usePages(rows, reset)
  if (!rows.length) return <Card><Empty>Mahsulot topilmadi</Empty></Card>
  return <><Card><Table head={['Nomi', 'Turi', 'Qoldiq', { right: 'Narxi' }, 'Yaroqlilik muddati', 'Holati', ...(onMove ? [''] : [])]}>{shown.map((p) => (
    <tr key={p.id}><td><b>{p.name}</b></td><td>{KINDS[p.kind]}</td><td className="nowrap"><b>{num(p.qty)}</b> <span>{p.unit}</span></td><td className="right nowrap">{money(p.price)}</td><td className="nowrap">{fullDay(p.expires)}</td>
      <td><div className="chips-row">{!p.active && <Badge outline>Yashirilgan</Badge>}{p.qty === 0 ? <Badge outline tone="red">Tugagan</Badge> : low(p) && <Badge outline tone="amber">Kam qoldi</Badge>}{expired(p) ? <Badge outline tone="red">Muddati o'tgan</Badge> : expiring(p) && <Badge outline tone="amber">Muddati yaqin</Badge>}{p.active && !low(p) && !expiring(p) && <Badge outline tone="green">Yetarli</Badge>}</div></td>
      {onMove && <td className="right"><div className="actions"><Button small kind="light" icon={Plus} onClick={() => onMove(p, 'in')}>Qo'shish</Button><Button small kind="light" icon={Minus} disabled={!p.qty} onClick={() => onMove(p, 'out')}>Ayirish</Button><Kebab items={[['Tahrirlash', () => onEdit(p)]]} /></div></td>}</tr>))}</Table></Card>{pager}</>
}

function History() {
  const [range, setRange] = useState({ from: addDays(today(), -6), to: today() })
  const state = useData('stock.list', range)
  return <><div className="toolbar"><DateRange value={range} onChange={setRange} /></div><Loaded state={state}>{(rows) => (rows.length ? <HistoryRows rows={rows} /> : <Card><Empty>Bu davrda kirim-chiqim bo'lmagan</Empty></Card>)}</Loaded></>
}
function HistoryRows({ rows }) {
  const [shown, pager] = usePages(rows)
  return <><Card><Table head={['Vaqt', 'Nomi', 'Amal', { right: 'Soni' }, { right: 'Qoldi' }, 'Kimga yoki sabab', 'Xodim']}>{shown.map((m) => <tr key={m.id}><td className="nowrap">{stamp(m.createdAt)}</td><td><b>{m.product}</b></td><td><Badge outline tone={{ in: 'green', out: 'red', sale: 'blue', return: 'amber' }[m.type]}>{MOVES[m.type]}</Badge></td>
    <td className="right nowrap">{m.qty > 0 ? '+' : ''}{num(m.qty)}</td><td className="right">{num(m.left)}</td><td>{m.patient ?? (m.note || '-')}</td><td>{m.author}</td></tr>)}</Table></Card>{pager}</>
}

// Sozlamalar ichida ham shu ro'yxat ochiladi (`plain`).
export default function Pharmacy({ plain }) {
  const { user } = useApp()
  const state = useData('products.list')
  const [tab, setTab] = useState('stock')
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('')
  const [modal, setModal] = useState(null)
  const [sold, setSold] = useState(false)
  const edit = ['pharmacist', 'admin', 'ceo'].includes(user.role), sell = ['pharmacist', 'admin'].includes(user.role) && !plain
  const close = () => setModal(null)
  const test = { '': () => true, drug: (p) => p.kind === 'drug', item: (p) => p.kind === 'item', low, expiring }[filter]
  const buttons = <>{edit && <Button kind={sell ? 'light' : 'primary'} icon={Plus} onClick={() => setModal({ type: 'edit' })}>Dori yoki mahsulot qo'shish</Button>}{sell && <Button icon={HandHeart} onClick={() => { setSold(false); setModal({ type: 'sell' }) }}>Bemorga berish</Button>}</>
  return (
    <>
      {plain ? <div className="section-head"><div><h2>Dorilar va mahsulotlar</h2><p>Qoldiq va narxlar aptekada ham shu yerdan ko'rinadi</p></div><div className="actions">{buttons}</div></div>
        : <PageHead title="Apteka" count={state.data && `Jami mahsulotlar: ${state.data.filter((p) => p.active).length}`}>{buttons}</PageHead>}
      {sold && <p className="notice" role="status">Dori berildi. Hisob kassaga yuborildi.</p>}
      <Loaded state={state}>{(all) => { const own = all.filter((p) => p.active); return <>
        {!plain && <div className="stats"><Stat icon={Pill} label="Dori va mahsulot turlari" value={num(own.length)} /><Stat icon={Package} tone="teal" label="Ombordagi qiymati" value={money(own.reduce((s, p) => s + p.price * p.qty, 0))} /><Stat icon={TriangleAlert} tone="orange" label="Tugayotgan" value={num(own.filter(low).length)} /><Stat icon={CalendarX} tone="red" label="Muddati yaqin yoki o'tgan" value={num(own.filter(expiring).length)} /></div>}
        {!plain && edit && <Tabs value={tab} onChange={setTab} options={[['stock', 'Ombor'], ['history', 'Kirim-chiqim tarixi']]} />}
        {tab === 'history' ? <History /> : <>
          <div className="toolbar"><div className="search"><Search size={15} aria-hidden /><input aria-label="Qidirish" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Dori nomi" /></div>
            <div className="chips">{[['', 'Hammasi'], ['drug', 'Dorilar'], ['item', 'Mahsulotlar'], ['low', 'Tugayotgan'], ['expiring', 'Muddati yaqin']].map(([k, label]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{label}</button>)}</div></div>
          <ProductTable rows={all.filter((p) => (edit || p.active) && test(p) && p.name.toLowerCase().includes(q.trim().toLowerCase()))} reset={q + filter} onEdit={(product) => setModal({ type: 'edit', product })} onMove={edit && ((product, type) => setModal({ type, product }))} /></>}
        {modal?.type === 'sell' && <SellForm products={all} onClose={close} onDone={() => setSold(true)} />}
      </> }}</Loaded>
      {modal?.type === 'edit' && <ProductForm product={modal.product} onClose={close} />}
      {['in', 'out'].includes(modal?.type) && <MoveForm product={modal.product} type={modal.type} onClose={close} />}
    </>
  )
}
