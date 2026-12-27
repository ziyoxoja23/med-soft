import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BedDouble, BedSingle, DoorOpen, Percent, Plus } from 'lucide-react'
import { WARDS } from '../../core/schema.js'
import { send, useData } from '../lib/client.js'
import { fullDay, money, num, stamp } from '../lib/format.js'
import { Badge, Button, Card, Empty, Form, Kebab, Loaded, Modal, PageHead, PatientPicker, Stat, useApp } from '../ui.jsx'

const WARD_TONE = { common: 'blue', lux: 'amber', intensive: 'red', child: 'green', day: 'gray' }
export const WardType = ({ type }) => <Badge outline tone={WARD_TONE[type]}>{WARDS[type]}</Badge>
const free = (w) => Array.from({ length: w.beds }, (_, i) => i + 1).filter((bed) => !w.stays.some((s) => s.bed === bed))
const bedOptions = (wards) => wards.filter((w) => w.active).flatMap((w) => free(w).map((bed) => [`${w.id}:${bed}`, `${w.name}, ${bed}-joy${w.price ? ` (${money(w.price)})` : ''}`]))
const place = (value) => { const [wardId, bed] = value.split(':').map(Number); return { wardId, bed } }

export function AdmitForm({ patientId = '', bed = '', onClose }) {
  const { user } = useApp()
  const wards = useData('wards.list'), doctors = useData('staff.list', { role: 'doctor' })
  if (!wards.data || !doctors.data) return null
  const beds = bedOptions(wards.data)
  const fields = [
    { name: 'patientId', label: 'Bemor', required: true, type: 'custom', span: 'full', value: patientId, render: (v, set, all, id) => <PatientPicker id={id} value={v} onChange={set} /> },
    { name: 'place', label: 'Palata va joy', required: true, type: 'select', span: 'full', value: bed, options: [['', beds.length ? 'Tanlang' : "Bo'sh joy yo'q"], ...beds], hint: 'Narx bir kun uchun' },
    user.role !== 'doctor' && { name: 'doctorId', label: 'Davolovchi doktor', type: 'select', span: 'full', options: [['', 'Tanlang'], ...doctors.data.map((d) => [d.id, `${d.name}, ${d.specialty}`])] },
    { name: 'reason', label: 'Yotqizish sababi', span: 'full' },
  ].filter(Boolean)
  return <Modal title="Palataga yotqizish" onClose={onClose}><Form fields={fields} submit="Yotqizish" onCancel={onClose} onSubmit={async (v) => { await send('stays.admit', { ...v, ...place(v.place) }); onClose() }} /></Modal>
}

export function DischargeForm({ stay, onClose }) {
  return (
    <Modal title="Palatadan chiqarish" onClose={onClose}>
      <dl className="summary"><div><dt>Bemor</dt><dd>{stay.patient}</dd></div><div><dt>Joyi</dt><dd>{stay.ward}, {stay.bed}-joy</dd></div><div><dt>Yotgan vaqti</dt><dd>{stamp(stay.admittedAt)}</dd></div>{stay.due !== undefined && <div className="total"><dt>Palata uchun hisob</dt><dd>{money(stay.due)}</dd></div>}</dl>
      <p className="muted">Joy bo'shaydi va palata puli bemor hisobiga yoziladi. Har 24 soat bir kun hisoblanadi.</p>
      <Form fields={[]} submit="Ha, chiqarilsin" onCancel={onClose} onSubmit={async () => { await send('stays.discharge', { id: stay.id }); onClose() }} />
    </Modal>
  )
}

function MoveForm({ stay, wards, onClose }) {
  return <Modal title="Boshqa joyga o'tkazish" onClose={onClose}><Form fields={[{ name: 'place', label: 'Yangi joy', required: true, type: 'select', span: 'full', options: [['', 'Tanlang'], ...bedOptions(wards)] }]} submit="O'tkazish" onCancel={onClose}
    onSubmit={async (v) => { await send('stays.move', { id: stay.id, ...place(v.place) }); onClose() }} /></Modal>
}

export function WardForm({ ward, onClose }) {
  const fields = [
    { name: 'name', label: 'Palata nomi', required: true, placeholder: '7-palata' }, { name: 'type', label: 'Turi', type: 'select', value: 'common', options: Object.entries(WARDS) },
    { name: 'beds', label: 'Joylar soni', type: 'number', min: 1, max: 100, required: true, value: 4 }, { name: 'floor', label: 'Qavat' },
    { name: 'price', label: "Bir kunlik narxi, so'm", type: 'number', min: 0, value: 0 }, { name: 'active', label: 'Holati', type: 'select', value: 'yes', options: [['yes', 'Ochiq'], ['no', 'Yopilgan']] },
  ]
  return <Modal title={ward ? 'Palatani tahrirlash' : 'Yangi palata'} onClose={onClose}><Form fields={fields} initial={ward && { ...ward, active: ward.active ? 'yes' : 'no' }} onCancel={onClose}
    onSubmit={async (v) => { await send('wards.save', { ...v, id: ward?.id, active: v.active === 'yes' }); onClose() }} /></Modal>
}

export default function Wards() {
  const { user } = useApp()
  const state = useData('wards.list')
  const [modal, setModal] = useState(null)
  const [only, setOnly] = useState('')
  const go = useNavigate()
  const admit = ['reception', 'doctor', 'admin'].includes(user.role), manage = ['ceo', 'admin'].includes(user.role)
  const close = () => setModal(null)
  const menu = (w, s) => <Kebab items={[['Bemor kartasi', () => go(`/patients/${s.patientId}`)], (admit || user.role === 'nurse') && ["Boshqa joyga o'tkazish", () => setModal({ type: 'move', stay: s })], admit && ['Palatadan chiqarish', () => setModal({ type: 'out', stay: { ...s, ward: w.name } }), true]]} />
  return (
    <>
      <PageHead title="Palatalar" count={state.data && `Jami palatalar: ${state.data.length}`}>{manage && <Button kind={admit ? 'light' : 'primary'} icon={Plus} onClick={() => setModal({ type: 'ward' })}>Yangi palata</Button>}{admit && <Button icon={BedDouble} onClick={() => setModal({ type: 'in' })}>Bemorni yotqizish</Button>}</PageHead>
      <Loaded state={state}>{(all) => {
        const open = all.filter((w) => w.active), beds = open.reduce((n, w) => n + w.beds, 0), taken = open.reduce((n, w) => n + w.stays.length, 0)
        const rows = all.filter((w) => !only || (only === 'free' ? w.active && free(w).length : w.stays.length))
        return <>
          <div className="stats"><Stat icon={BedDouble} label="Jami joylar" value={num(beds)} /><Stat icon={BedSingle} tone="teal" label="Bo'sh joylar" value={num(beds - taken)} /><Stat icon={DoorOpen} tone="orange" label="Band joylar" value={num(taken)} /><Stat icon={Percent} tone="cyan" label="Bandlik" value={`${beds ? Math.round((taken / beds) * 100) : 0}%`} /></div>
          <div className="toolbar"><div className="chips">{[['', 'Hammasi'], ['free', "Bo'sh joyi bor"], ['taken', 'Bemor bor']].map(([k, label]) => <button key={k} type="button" aria-pressed={only === k} onClick={() => setOnly(k)}>{label}</button>)}</div></div>
          {!rows.length && <Card><Empty>{all.length ? 'Bunday palata topilmadi' : "Hali palata qo'shilmagan"}</Empty></Card>}
          <div className="wards">{rows.map((w) => (
            <Card key={w.id} className={w.active ? '' : 'closed'} title={<>{w.name} <WardType type={w.type} /></>} action={<div className="actions"><Badge outline tone={!w.active ? 'gray' : free(w).length ? 'green' : 'red'}>{!w.active ? 'Yopilgan' : `Band: ${w.stays.length} / ${w.beds}`}</Badge>{manage && <Kebab items={[['Tahrirlash', () => setModal({ type: 'ward', ward: w })]]} />}</div>}>
              <p className="muted ward-info">{w.floor && <>{w.floor}-qavat, </>}{w.price ? <>bir kuni {money(w.price)}</> : 'bepul'}</p>
              <ul className="beds">{Array.from({ length: w.beds }, (_, i) => i + 1).map((bed) => {
                const s = w.stays.find((x) => x.bed === bed)
                if (s) return <li key={bed} className="taken"><span className="bed-no">{bed}</span><div><Link to={`/patients/${s.patientId}`}><b>{s.patient}</b></Link><small>{fullDay(s.admittedAt)}{s.doctor && <>, {s.doctor}</>}</small>{s.allergies && <small className="neg">Allergiya: {s.allergies}</small>}</div>{menu(w, s)}</li>
                return <li key={bed} className="free"><span className="bed-no">{bed}</span>{admit && w.active ? <button type="button" onClick={() => setModal({ type: 'in', bed: `${w.id}:${bed}` })}><Plus size={14} aria-hidden />Bo'sh, bemor yotqizish</button> : <span>Bo'sh</span>}</li>
              })}</ul>
            </Card>))}</div>
          {modal?.type === 'move' && <MoveForm stay={modal.stay} wards={all} onClose={close} />}
        </>
      }}</Loaded>
      {modal?.type === 'in' && <AdmitForm bed={modal.bed} onClose={close} />}
      {modal?.type === 'out' && <DischargeForm stay={modal.stay} onClose={close} />}
      {modal?.type === 'ward' && <WardForm ward={modal.ward} onClose={close} />}
    </>
  )
}
