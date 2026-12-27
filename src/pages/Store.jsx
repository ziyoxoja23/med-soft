import { useState } from 'react'
import { ArrowRight, CalendarX, PackageMinus, PackagePlus, Plus, Search, TriangleAlert, Wallet, Warehouse, X } from 'lucide-react'
import { KINDS } from '../../core/schema.js'
import { addDays, today } from '../../core/time.js'
import { send, useData } from '../lib/client.js'
import { fullDay, money, num } from '../lib/format.js'
import { Badge, Button, Card, Empty, Form, Kebab, Loaded, Modal, PageHead, Stat, Table, Tabs, usePages } from '../ui.jsx'
import { History, ProductForm } from './Pharmacy.jsx'

const SOON = 60 // kun
const low = (p) => p.minStock > 0 && p.stock <= p.minStock
const expired = (lot) => lot.expires && lot.expires < today()
const soon = (p) => p.lots.some((l) => l.expires && l.expires <= addDays(today(), SOON))

// Bitta hujjatda bir nechta mahsulot: ro'yxatdan tanlanadi, har biriga soni yoziladi.
function Lines({ id, rows, items, onChange, limit, receive }) {
  const set = (productId, patch) => onChange(items.map((i) => (i.productId === productId ? { ...i, ...patch } : i)))
  const free = rows.filter((p) => p.active && (!limit || p.stock > 0) && !items.some((i) => i.productId === p.id))
  return (
    <>
      <select id={id} value="" onChange={(e) => { const p = rows.find((x) => x.id === Number(e.target.value)); onChange([...items, { productId: p.id, qty: '', ...(receive && { cost: p.cost || '', expires: '' }) }]) }}>
        <option value="">Ro'yxatdan tanlang</option>{free.map((p) => <option key={p.id} value={p.id}>{`${p.name} (${num(p.stock)} ${p.unit})`}</option>)}</select>
      <ul className="stock-lines">{items.map((i) => {
        const p = rows.find((x) => x.id === i.productId)
        return <li key={p.id}><header><b>{p.name}</b><small>{`Omborda: ${num(p.stock)} ${p.unit}`}</small><button type="button" className="icon-btn small" aria-label={`${p.name}: olib tashlash`} onClick={() => onChange(items.filter((x) => x !== i))}><X size={15} /></button></header>
          <div><label>Soni<input type="number" required min="1" max={limit ? p.stock : 1e6} value={i.qty} onChange={(e) => set(p.id, { qty: e.target.value })} /></label>
            {receive && <><label>Kirim narxi<input type="number" min="0" value={i.cost} onChange={(e) => set(p.id, { cost: e.target.value })} /></label><label>Yaroqlilik muddati<input type="date" min={today()} value={i.expires} onChange={(e) => set(p.id, { expires: e.target.value })} /></label></>}</div></li>
      })}</ul>
    </>
  )
}

function ReceiveForm({ first, onClose }) {
  const state = useData('store.list')
  const [items, setItems] = useState(first ? [{ ...first, qty: '', expires: '' }] : [])
  if (!state.data) return null
  const { rows, suppliers } = state.data, total = items.reduce((n, i) => n + Number(i.qty || 0) * Number(i.cost || 0), 0)
  const fields = [
    { name: 'supplier', label: 'Kimdan keldi?', span: 'full', placeholder: 'Yetkazib beruvchi nomi', suggest: suppliers },
    { name: 'add', label: 'Nima keldi?', type: 'custom', span: 'full', render: (v, set, all, id) => <Lines id={id} rows={rows} items={items} onChange={setItems} receive />, hint: "Ro'yxatda yo'q bo'lsa, avval yangi mahsulot qo'shing" },
    { name: 'note', label: 'Izoh', span: 'full', placeholder: 'Hujjat raqami' },
  ]
  return <Modal title="Omborga kirim" onClose={onClose}><Form fields={fields} submit="Omborga qo'shish" onCancel={onClose} onSubmit={async (v) => { await send('store.receive', { supplier: v.supplier, note: v.note, items }); onClose() }}>{total > 0 && <p className="sum">Jami: {money(total)}</p>}</Form></Modal>
}

const TARGETS = [['shop', 'Aptekaga'], ['place', "Bo'limga yoki xonaga"], ['off', 'Hisobdan chiqarish']]
export function IssueForm({ to = 'shop', first, onClose }) {
  const state = useData('store.list')
  const [items, setItems] = useState(first ? [{ productId: first, qty: '' }] : [])
  if (!state.data) return null
  const { rows, places } = state.data
  const fields = [
    { name: 'to', label: 'Qayerga?', type: 'custom', span: 'full', value: to, render: (v, set) => <div className="chips">{TARGETS.map(([key, label]) => <button key={key} type="button" aria-pressed={v === key} onClick={() => set(key)}>{label}</button>)}</div> },
    { name: 'place', label: "Qaysi bo'lim yoki xona?", required: true, span: 'full', suggest: places, placeholder: 'Muolaja xonasi', show: (v) => v.to === 'place' },
    { name: 'add', label: 'Mahsulotlar', type: 'custom', span: 'full', render: (v, set, all, id) => <Lines id={id} rows={rows} items={items} onChange={setItems} limit />, hint: 'Muddati eng yaqin partiya birinchi ketadi' },
    { name: 'why', label: 'Sabab', required: true, span: 'full', placeholder: "Muddati o'tgan, singan", show: (v) => v.to === 'off' },
    { name: 'note', label: 'Izoh', span: 'full', show: (v) => v.to !== 'off' },
  ]
  return <Modal title="Ombordan chiqim" onClose={onClose}><Form fields={fields} submit="Chiqarish" onCancel={onClose} onSubmit={async (v) => { await send('store.issue', { to: v.to, place: v.place, note: v.to === 'off' ? v.why : v.note, items }); onClose() }} /></Modal>
}

export function CountForm({ product, place, onClose }) {
  const have = place === 'shop' ? product.qty : product.stock
  const fields = [{ name: 'qty', label: 'Sanaganda nechta chiqdi?', type: 'number', min: 0, max: 1e6, required: true, span: 'full', hint: (v) => (v.qty === '' ? <>Dasturda: {num(have)} {product.unit}</> : <>Dasturda: {num(have)}, farqi: {num(Number(v.qty) - have)}</>) }, { name: 'note', label: 'Izoh', span: 'full' }]
  return <Modal title="Sanab to'g'rilash" onClose={onClose}><p className="question"><b>{product.name}</b></p><Form fields={fields} onCancel={onClose} onSubmit={async (v) => { await send('store.count', { id: product.id, place, qty: v.qty, note: v.note }); onClose() }} /></Modal>
}

function Lots({ product, onClose }) {
  return <Modal title={product.name} wide onClose={onClose}>{product.lots.length ? <div className="boxed lots"><Table head={['Kelgan kuni', 'Kimdan', { right: 'Qoldi' }, { right: 'Kirim narxi' }, 'Yaroqlilik muddati']}>{product.lots.map((l) => <tr key={l.id}><td className="nowrap">{fullDay(l.createdAt)}</td><td>{l.supplier || '-'}</td><td className="right nowrap">{num(l.qty)} {product.unit}</td><td className="right nowrap">{money(l.cost)}</td><td className="nowrap">{l.expires ? fullDay(l.expires) : '-'} {expired(l) && <Badge tone="red">Muddati o'tgan</Badge>}</td></tr>)}</Table></div> : <Empty>Omborda qolmagan</Empty>}
    <Form fields={[]} submit="Yopish" onSubmit={async () => onClose()} /></Modal>
}

function Rows({ rows, reset, open }) {
  const [shown, pager] = usePages(rows, reset)
  if (!rows.length) return <Card><Empty>Mahsulot topilmadi</Empty></Card>
  return <><Card><Table head={['Nomi', 'Omborda', 'Aptekada', { right: 'Kirim narxi' }, 'Eng yaqin muddat', 'Holati', '']}>{shown.map((p) => (
    <tr key={p.id}><td><span className="person"><span><b>{p.name}</b><small>{KINDS[p.kind]}</small></span></span></td><td className="nowrap"><span><b>{num(p.stock)}</b> <span>{p.unit}</span></span></td><td className="nowrap">{num(p.qty)}</td><td className="right nowrap">{p.cost ? money(p.cost) : '-'}</td><td className="nowrap">{fullDay(p.soonest)}</td>
      <td><div className="chips-row">{!p.active && <Badge outline>Yashirilgan</Badge>}{p.stock === 0 ? (low(p) ? <Badge outline tone="red">Tugagan</Badge> : <Badge outline>Omborda yo'q</Badge>) : low(p) && <Badge outline tone="amber">Kam qoldi</Badge>}{p.lots.some(expired) ? <Badge outline tone="red">Muddati o'tgan</Badge> : soon(p) && <Badge outline tone="amber">Muddati yaqin</Badge>}{p.active && p.stock > 0 && !low(p) && !soon(p) && <Badge outline tone="green">Yetarli</Badge>}</div></td>
      <td className="right"><div className="actions"><Button small kind="light" icon={ArrowRight} disabled={!p.stock} onClick={() => open('out', p, 'shop')}>Aptekaga</Button>
        <Kebab items={[['Kirim', () => open('in', p)], p.stock > 0 && ["Bo'limga berish", () => open('out', p, 'place')], ['Partiyalar', () => open('lots', p)], ["Sanab to'g'rilash", () => open('count', p)], ['Tahrirlash', () => open('edit', p)], p.stock > 0 && ['Hisobdan chiqarish', () => open('out', p, 'off'), true]]} /></div></td></tr>))}</Table></Card>{pager}</>
}

export default function Store() {
  const state = useData('store.list')
  const [tab, setTab] = useState('stock'), [q, setQ] = useState(''), [filter, setFilter] = useState(''), [modal, setModal] = useState(null)
  const close = () => setModal(null), open = (type, product, to) => setModal({ type, product, to })
  const test = { '': () => true, drug: (p) => p.kind === 'drug', item: (p) => p.kind === 'item', low, soon }[filter]
  return (
    <>
      <PageHead title="Ombor" sub="Dori va mahsulotlar avval shu yerga keladi, keyin apteka va bo'limlarga tarqatiladi">
        <Button kind="light" icon={Plus} onClick={() => open('edit')}>Yangi mahsulot</Button><Button kind="light" icon={PackageMinus} onClick={() => open('out')}>Chiqim</Button><Button icon={PackagePlus} onClick={() => open('in')}>Kirim</Button></PageHead>
      <Loaded state={state}>{({ rows }) => { const own = rows.filter((p) => p.active); return <>
        <div className="stats"><Stat icon={Warehouse} label="Ombordagi mahsulot turlari" value={num(own.filter((p) => p.stock > 0).length)} /><Stat icon={Wallet} tone="teal" label="Ombordagi qiymati" value={money(own.reduce((n, p) => n + p.value, 0))} /><Stat icon={TriangleAlert} tone="orange" label="Tugayotgan" value={num(own.filter(low).length)} /><Stat icon={CalendarX} tone="red" label="Muddati yaqin yoki o'tgan" value={num(own.filter(soon).length)} /></div>
        <Tabs value={tab} onChange={setTab} options={[['stock', 'Qoldiq'], ['history', 'Kirim-chiqim tarixi']]} />
        {tab === 'history' ? <History place="store" /> : <>
          <div className="toolbar"><div className="search"><Search size={15} aria-hidden /><input aria-label="Qidirish" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Dori yoki mahsulot nomi" /></div>
            <div className="chips">{[['', 'Hammasi'], ['drug', 'Dorilar'], ['item', 'Mahsulotlar'], ['low', 'Tugayotgan'], ['soon', 'Muddati yaqin']].map(([k, label]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{label}</button>)}</div></div>
          <Rows rows={rows.filter((p) => test(p) && p.name.toLowerCase().includes(q.trim().toLowerCase()))} reset={q + filter} open={open} /></>}
      </> }}</Loaded>
      {modal?.type === 'in' && <ReceiveForm first={modal.product && { productId: modal.product.id, cost: modal.product.cost || '' }} onClose={close} />}
      {modal?.type === 'out' && <IssueForm to={modal.to} first={modal.product?.id} onClose={close} />}
      {modal?.type === 'count' && <CountForm product={modal.product} place="store" onClose={close} />}
      {modal?.type === 'lots' && <Lots product={modal.product} onClose={close} />}
      {modal?.type === 'edit' && <ProductForm product={modal.product} store onClose={close} />}
    </>
  )
}
