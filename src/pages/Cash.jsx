import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Banknote, Plus, Scale } from 'lucide-react'
import { METHODS } from '../../core/schema.js'
import { today } from '../../core/time.js'
import { send, useData } from '../lib/client.js'
import { money, stamp } from '../lib/format.js'
import { Button, Card, Form, Loaded, Modal, PageHead, Stat, Table, useApp, usePages } from '../ui.jsx'
import { DateRange } from './shared.jsx'

function Paged({ rows, children }) {
  const [shown, pager] = usePages(rows)
  return <>{children(shown)}{pager}</>
}

export default function Cash() {
  const { user } = useApp()
  const [range, setRange] = useState({ from: today(), to: today() })
  const [adding, setAdding] = useState(false)
  const payments = useData('payments.list', range), expenses = useData('expenses.list', range)
  const total = (rows = []) => rows.reduce((s, r) => s + r.amount, 0)
  const cash = total(payments.data?.filter((p) => p.method === 'cash'))
  return (
    <>
      <PageHead title="Kassa hisoboti"><DateRange value={range} onChange={setRange} />{['cashier', 'ceo'].includes(user.role) && <Button icon={Plus} onClick={() => setAdding(true)}>Chiqim yozish</Button>}</PageHead>
      <div className="stats"><Stat icon={ArrowDownLeft} tone="green" label="Kirim" value={money(total(payments.data))} /><Stat icon={Banknote} label="Shundan naqd" value={money(cash)} /><Stat icon={ArrowUpRight} tone="orange" label="Chiqim" value={money(total(expenses.data))} /><Stat icon={Scale} tone="cyan" label="Farq" value={money(total(payments.data) - total(expenses.data))} /></div>
      <Card title="To'lovlar"><Loaded state={payments} empty="Bu oraliqda to'lov yo'q">{(rows) => <Paged rows={rows}>{(shown) => <Table head={['Vaqt', 'Bemor', 'Usuli', 'Kassir', { right: 'Summa' }]}>{shown.map((p) => <tr key={p.id}><td className="nowrap">{stamp(p.createdAt)}</td><td>{p.patient}{p.note && <small className="muted"> {p.note}</small>}</td><td>{METHODS[p.method]}</td><td>{p.cashier}</td><td className={`right nowrap${p.amount < 0 ? ' neg' : ''}`}>{money(p.amount)}</td></tr>)}</Table>}</Paged>}</Loaded></Card>
      <Card title="Chiqimlar"><Loaded state={expenses} empty="Bu oraliqda chiqim yo'q">{(rows) => <Table head={['Vaqt', 'Turi', 'Izoh', 'Kim yozgan', { right: 'Summa' }]}>{rows.map((x) => <tr key={x.id}><td className="nowrap">{stamp(x.createdAt)}</td><td>{x.category}</td><td>{x.note || '-'}</td><td>{x.author}</td><td className="right nowrap">{money(x.amount)}</td></tr>)}</Table>}</Loaded></Card>
      {adding && <Modal title="Chiqim yozish" onClose={() => setAdding(false)}><Form onCancel={() => setAdding(false)} fields={[
        { name: 'category', label: 'Turi', type: 'select', value: 'Dori-darmon', options: ['Dori-darmon', 'Kommunal', "Xo'jalik", 'Oylik', 'Ijara', 'Boshqa'].map((x) => [x, x]) },
        { name: 'amount', label: 'Summa', type: 'number', min: 1, required: true, hint: (v) => money(v.amount || 0) }, { name: 'note', label: 'Izoh', span: 'full' }]}
        onSubmit={async (v) => { await send('expenses.create', v); setAdding(false) }} /></Modal>}
    </>
  )
}
