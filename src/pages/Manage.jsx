import { useState } from 'react'
import { Plus } from 'lucide-react'
import { ROLES } from '../../core/schema.js'
import { send, useData } from '../lib/client.js'
import { money } from '../lib/format.js'
import { Badge, Button, Card, Form, Loaded, Modal, PageHead, Person, Table, useApp } from '../ui.jsx'

const ACTIVE = { name: 'active', label: 'Holati', type: 'select', options: [['yes', 'Faol'], ['no', 'Bloklangan']], value: 'yes' }
const withActive = (row) => row && { ...row, active: row.active ? 'yes' : 'no' }

export function Staff() {
  const { user } = useApp()
  const list = useData('users.list')
  const [edit, setEdit] = useState(null)
  const roles = Object.entries(ROLES).filter(([r]) => user.role === 'admin' || r !== 'admin')
  const fields = [
    { name: 'name', label: 'Ism va familiya', required: true, span: 'full' }, { name: 'role', label: 'Lavozim', type: 'select', value: 'doctor', options: roles },
    { name: 'phone', label: 'Telefon', type: 'tel' }, { name: 'login', label: 'Login', required: true, hint: 'Lotin harflari va raqamlar' },
    { name: 'password', label: edit?.id ? 'Yangi parol' : 'Parol', type: 'password', required: !edit?.id, hint: edit?.id ? "Bo'sh qoldirsangiz, eski parol qoladi" : 'Kamida 6 belgi' },
    { name: 'specialty', label: 'Mutaxassislik' }, { name: 'room', label: 'Xona' },
    { name: 'price', label: "Qabul narxi, so'm", type: 'number', min: 0, value: 0, show: (v) => v.role === 'doctor' }, ACTIVE,
  ]
  return (
    <>
      <PageHead title="Xodimlar"><Button icon={Plus} onClick={() => setEdit({})}>Yangi xodim</Button></PageHead>
      <Card><Loaded state={list}>{(rows) => <Table head={['Xodim', 'Lavozim', 'Login', 'Xona', { right: 'Qabul narxi' }, 'Holati', '']}>{rows.map((u) => <tr key={u.id}><td><Person name={u.name} sub={u.specialty} /></td><td>{ROLES[u.role]}</td><td>{u.login}</td><td>{u.room || '-'}</td><td className="right nowrap">{u.price ? money(u.price) : '-'}</td><td><Badge outline tone={u.active ? 'green' : 'gray'}>{u.active ? 'Faol' : 'Bloklangan'}</Badge></td>
        <td className="right">{(user.role === 'admin' || u.role !== 'admin') && <Button small kind="light" onClick={() => setEdit(u)}>Tahrirlash</Button>}</td></tr>)}</Table>}</Loaded></Card>
      {edit && <Modal title={edit.id ? "Xodim ma'lumotlari" : 'Yangi xodim'} onClose={() => setEdit(null)}><Form fields={fields} initial={withActive(edit.id ? edit : null) ?? {}} onCancel={() => setEdit(null)}
        onSubmit={async (v) => { await send(edit.id ? 'users.update' : 'users.create', { ...v, id: edit.id, active: v.active === 'yes' }); setEdit(null) }} /></Modal>}
    </>
  )
}

const CATEGORY = { service: 'Xizmat', injection: 'Ukol', lab: 'Tahlil' }
export function Services() {
  const list = useData('services.list')
  const [edit, setEdit] = useState(null)
  const fields = [{ name: 'name', label: 'Nomi', required: true, span: 'full' }, { name: 'category', label: 'Turi', type: 'select', value: 'service', options: Object.entries(CATEGORY) }, { name: 'price', label: "Narxi, so'm", type: 'number', min: 0, required: true }, { ...ACTIVE, options: [['yes', 'Faol'], ['no', 'Yashirilgan']] }]
  return (
    <>
      <PageHead title="Xizmatlar va narxlar" sub="Yangi narx faqat keyin ochiladigan hisoblarga ta'sir qiladi"><Button icon={Plus} onClick={() => setEdit({})}>Yangi xizmat</Button></PageHead>
      <Card><Loaded state={list} empty="Hali xizmat qo'shilmagan">{(rows) => <Table head={['Nomi', 'Turi', { right: 'Narxi' }, 'Holati', '']}>{rows.map((s) => <tr key={s.id}><td><b>{s.name}</b></td><td>{CATEGORY[s.category]}</td><td className="right nowrap">{money(s.price)}</td><td><Badge outline tone={s.active ? 'green' : 'gray'}>{s.active ? 'Faol' : 'Yashirilgan'}</Badge></td><td className="right"><Button small kind="light" onClick={() => setEdit(s)}>Tahrirlash</Button></td></tr>)}</Table>}</Loaded></Card>
      {edit && <Modal title={edit.id ? 'Xizmatni tahrirlash' : 'Yangi xizmat'} onClose={() => setEdit(null)}><Form fields={fields} initial={withActive(edit.id ? edit : null) ?? {}} onCancel={() => setEdit(null)} onSubmit={async (v) => { await send('services.save', { ...v, id: edit.id, active: v.active === 'yes' }); setEdit(null) }} /></Modal>}
    </>
  )
}

export function Settings() {
  const state = useData('settings.get', {}, 60e3)
  const [saved, setSaved] = useState(false)
  return (
    <>
      <PageHead title="Sozlamalar" sub="Bu ma'lumotlar chek va varaqalarda chiqadi" />
      <Card className="narrow"><Loaded state={state}>{(s) => <Form initial={s} fields={[{ name: 'clinicName', label: 'Klinika nomi', required: true, span: 'full' }, { name: 'phone', label: 'Telefon', span: 'full' }, { name: 'address', label: 'Manzil', span: 'full' }]}
        onSubmit={async (v) => { setSaved(false); await send('settings.save', v); setSaved(true) }}>{saved && <p className="saved" role="status">Saqlandi</p>}</Form>}</Loaded></Card>
    </>
  )
}
