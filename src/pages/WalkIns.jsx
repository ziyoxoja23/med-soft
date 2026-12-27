import { useState } from 'react'
import { Link } from 'react-router-dom'
import { today } from '../../core/time.js'
import { send, useData } from '../lib/client.js'
import { hour } from '../lib/format.js'
import { Badge, Card, Form, Kebab, Modal, Person, Table } from '../ui.jsx'
import { DOSE, PaidBadge, doseState } from './shared.jsx'

// Qabulxona ko'chadan ukolga kelganlar navbatini ko'radi: kim kutmoqda, kimga qilindi, bugun yana kim keladi.
export default function WalkIns() {
  const { data } = useData('injections.walkIns', { date: today() })
  const [stop, setStop] = useState(null)
  if (!data?.length) return null
  const close = () => setStop(null)
  return (
    <Card title="Bugun ukolga keladiganlar">
      <Table head={['Vaqt', 'Bemor', 'Ukol', 'Kurs', "To'lov", 'Holat', '']}>{data.map((d) => { const [tone, label] = DOSE[doseState(d)]; return <tr key={d.id}><td><b>{hour(d.dueAt)}</b></td><td><Link to={`/patients/${d.patientId}`}><Person name={d.patient} sub={d.phone} /></Link></td><td>{`${d.drug}, ${d.dose}`}</td><td>{`${d.done} / ${d.all}`}</td><td><PaidBadge status={d.paid} /></td><td><Badge outline tone={tone}>{label}</Badge></td><td className="right">{d.active && <Kebab items={[["Kursni to'xtatish", () => setStop(d), true]]} />}</td></tr> })}</Table>
      {stop && <Modal title={`${stop.drug}: kursni to'xtatish`} onClose={close}><p className="muted">Qolgan ukollar bekor bo'ladi, hisob qilingan ukollar bo'yicha qayta hisoblanadi va hamshiraga xabar boradi.</p>
        <Form fields={[{ name: 'reason', label: 'Sabab', required: true, span: 'full' }]} submit="To'xtatish" onCancel={close} onSubmit={async (v) => { await send('prescriptions.cancel', { id: stop.courseId, ...v }); close() }} /></Modal>}
    </Card>
  )
}
