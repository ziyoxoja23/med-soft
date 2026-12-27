import { useState } from 'react'
import { BedDouble, CopyPlus, Plus, Stethoscope } from 'lucide-react'
import { ROOMS, WARDS } from '../../core/schema.js'
import { send, useData } from '../lib/client.js'
import { money } from '../lib/format.js'
import { Badge, Button, Card, Empty, Form, Kebab, Loaded, Modal, Table, useConfirm } from '../ui.jsx'

const WARD_TONE = { common: 'blue', lux: 'amber', intensive: 'red', child: 'green', day: 'gray' }
export const WardType = ({ type }) => <Badge outline tone={WARD_TONE[type]}>{WARDS[type]}</Badge>
const KIND_TONE = { doctor: 'green', ward: 'blue', other: 'gray' }
const isWard = (v) => v.kind === 'ward'

const KIND = { name: 'kind', label: 'Bu qanday xona?', type: 'custom', span: 'full', value: 'doctor', render: (v, set) => <div className="chips">{Object.entries(ROOMS).map(([key, label]) => <button key={key} type="button" aria-pressed={v === key} onClick={() => set(key)}>{label}</button>)}</div> }
const FLOOR = { name: 'floor', label: 'Qavat' }
const BEDS = [
  { name: 'type', label: 'Palata turi', type: 'select', value: 'common', options: Object.entries(WARDS), show: isWard },
  { name: 'beds', label: 'Joylar soni', type: 'number', min: 1, max: 100, required: true, value: 4, show: isWard },
  { name: 'price', label: "Bir kunlik narxi, so'm", type: 'number', min: 0, value: 0, show: isWard },
]

// room: bor xona yoki null. kind: oldindan tanlangan tur ("Palata qilish" tugmasi shu bilan ochadi).
export function RoomForm({ room, kind, onClose }) {
  const doctors = useData('staff.list', { role: 'doctor' })
  if (!doctors.data) return null
  const fields = [
    { name: 'name', label: 'Raqami yoki nomi', required: true, placeholder: '101', hint: "Raqam yozsangiz, nomi o'zi qo'yiladi: 101-xona yoki 101-palata" }, FLOOR, KIND,
    { name: 'doctorIds', label: 'Bu xonada kim qabul qiladi?', type: 'custom', span: 'full', value: [], show: (v) => v.kind === 'doctor', hint: "Hozir bilmasangiz, bo'sh qoldiring",
      render: (v, set) => <div className="chips">{doctors.data.map((d) => <button key={d.id} type="button" aria-pressed={v.includes(d.id)} onClick={() => set(v.includes(d.id) ? v.filter((x) => x !== d.id) : [...v, d.id])}>{d.name}</button>)}</div> },
    ...BEDS, { name: 'active', label: 'Holati', type: 'select', value: 'yes', options: [['yes', 'Ochiq'], ['no', 'Yopilgan']] },
  ]
  const initial = room ? { ...room, kind: kind ?? room.kind, type: room.type || 'common', beds: room.beds || 4, price: room.price ?? 0, active: room.active ? 'yes' : 'no', doctorIds: (room.staff ?? []).filter((s) => s.role === 'doctor').map((s) => s.id) } : { kind }
  return (
    <Modal title={room ? 'Xonani tahrirlash' : 'Yangi xona'} onClose={onClose}>
      <Form fields={fields} initial={initial} onCancel={onClose} onSubmit={async (v) => { await send('rooms.save', { ...v, id: room?.id, active: v.active === 'yes' }); onClose() }}>
        {(v) => isWard(v) && room?.staff?.length > 0 && <p className="chronic room-note">{`Xona palata bo'lsa, bu xodimlar xonasiz qoladi: ${room.staff.map((s) => s.name).join(', ')}`}</p>}
      </Form>
    </Modal>
  )
}

// Klinikani birinchi marta to'ldirish: ketma-ket raqamli xonalar birdan qo'shiladi.
function ManyForm({ onClose }) {
  const fields = [KIND, { name: 'from', label: 'Birinchi raqami', type: 'number', min: 1, max: 9999, required: true, value: 101 }, { name: 'count', label: 'Nechta xona?', type: 'number', min: 1, max: 50, required: true, value: 5 }, FLOOR, ...BEDS]
  return (
    <Modal title="Bir nechta xona" onClose={onClose}>
      <Form fields={fields} submit="Qo'shish" onCancel={onClose} onSubmit={async (v) => { await send('rooms.addMany', v); onClose() }}>
        {(v) => Number(v.from) > 0 && Number(v.count) > 0 && <p className="sum">{`Qo'shiladi: ${v.from} dan ${Number(v.from) + Number(v.count) - 1} gacha`}</p>}
      </Form>
    </Modal>
  )
}

export function Rooms() {
  const list = useData('rooms.list')
  const [modal, setModal] = useState(null), [only, setOnly] = useState('')
  const [ask, confirm] = useConfirm()
  const close = () => setModal(null)
  const turn = (room, kind) => setModal({ type: 'room', room, kind })
  const kinds = [['', 'Hammasi'], ['doctor', 'Doktor xonalari'], ['ward', 'Palatalar'], ['other', 'Oddiy xonalar']]
  const menu = (r) => <Kebab items={[['Tahrirlash', () => turn(r)], ...Object.keys(ROOMS).filter((k) => k !== r.kind).map((k) => [{ doctor: 'Doktor xonasi qilish', ward: 'Palata qilish', other: 'Oddiy xona qilish' }[k], () => turn(r, k)]),
    ["O'chirish", () => ask(`${r.name} o'chirilsinmi?`, "O'chirish", async () => { await send('rooms.remove', { id: r.id }) }), true]]} />
  return (
    <>
      <div className="section-head"><div><h2>Xonalar</h2><p>Doktor xonasini palataga, palatani oddiy xonaga istalgan payt aylantirish mumkin</p></div>
        <div className="actions"><Button kind="light" icon={CopyPlus} onClick={() => setModal({ type: 'many' })}>Bir nechta xona</Button><Button icon={Plus} onClick={() => setModal({ type: 'room' })}>Yangi xona</Button></div></div>
      <Loaded state={list}>{(all) => {
        const rows = all.filter((r) => !only || r.kind === only)
        return <>
          <div className="chips room-kinds">{kinds.map(([key, label]) => <button key={key} type="button" aria-pressed={only === key} onClick={() => setOnly(key)}>{label} {key ? all.filter((r) => r.kind === key).length : all.length}</button>)}</div>
          <Card>{rows.length ? <Table head={['Nomi', 'Turi', 'Qavat', 'Kim yoki nechta joy', 'Holati', '']}>{rows.map((r) => <tr key={r.id}><td><b>{r.name}</b></td>
            <td><div className="chips-row"><Badge tone={KIND_TONE[r.kind]}>{ROOMS[r.kind]}</Badge>{r.kind === 'ward' && <WardType type={r.type} />}</div></td><td>{r.floor || '-'}</td>
            <td>{r.kind === 'ward' ? <>{`Band: ${r.taken} / ${r.beds}`}{r.price > 0 && <>, bir kuni {money(r.price)}</>}</> : r.staff.length ? r.staff.map((s) => s.name).join(', ') : r.kind === 'doctor' ? 'Hali doktor biriktirilmagan' : '-'}</td>
            <td><Badge outline tone={r.active ? 'green' : 'gray'}>{r.active ? 'Ochiq' : 'Yopilgan'}</Badge></td>
            <td className="right"><div className="actions">{r.kind === 'ward' ? <Button small kind="light" icon={Stethoscope} onClick={() => turn(r, 'doctor')}>Doktor xonasi qilish</Button> : <Button small kind="light" icon={BedDouble} onClick={() => turn(r, 'ward')}>Palata qilish</Button>}{menu(r)}</div></td></tr>)}</Table>
            : <Empty>{all.length ? "Bu turda xona yo'q" : "Hali xona qo'shilmagan"}</Empty>}</Card>
        </>
      }}</Loaded>
      {modal?.type === 'room' && <RoomForm room={modal.room} kind={modal.kind} onClose={close} />}
      {modal?.type === 'many' && <ManyForm onClose={close} />}{confirm}
    </>
  )
}
