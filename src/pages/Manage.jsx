import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Check, Plus } from 'lucide-react'
import { ROLES } from '../../core/schema.js'
import { DEPARTMENTS, PANELS } from '../../core/specialties.js'
import { send, useData } from '../lib/client.js'
import { money } from '../lib/format.js'
import { LANGS, lang, setLang } from '../lib/i18n.js'
import { Badge, Button, Card, Form, Loaded, Modal, PageHead, Person, Table, Tabs, useApp } from '../ui.jsx'
import Pharmacy from './Pharmacy.jsx'
import { WardForm, WardType } from './Wards.jsx'

const WEEK = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']
const ACTIVE = { name: 'active', label: 'Holati', type: 'select', options: [['yes', 'Faol'], ['no', 'Bloklangan']], value: 'yes' }
const withActive = (row) => row && { ...row, active: row.active ? 'yes' : 'no' }

const SectionHead = ({ title, sub, children }) => <div className="section-head"><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div><div className="actions">{children}</div></div>
// Adashtiradigan belgilarsiz (0/O, 1/l) 8 belgili parol
const newPassword = () => [...crypto.getRandomValues(new Uint8Array(8))].map((n) => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join('')

function Staff() {
  const { user } = useApp()
  const list = useData('users.list')
  const [edit, setEdit] = useState(null)
  const [given, setGiven] = useState(null)
  const roles = Object.entries(ROLES).filter(([r]) => user.role === 'admin' || r !== 'admin')
  const fields = [
    { name: 'name', label: 'Ism va familiya', required: true, span: 'full' }, { name: 'role', label: 'Lavozim', type: 'select', value: 'doctor', options: roles },
    { name: 'phone', label: 'Telefon', type: 'tel' }, { name: 'login', label: 'Login', required: true, hint: 'Lotin harflari va raqamlar' },
    { name: 'password', label: edit?.id ? 'Yangi parol' : 'Parol', type: 'custom', required: !edit?.id, hint: edit?.id ? "Bo'sh qoldirsangiz, eski parol qoladi" : 'Kamida 6 belgi',
      render: (v, set, all, id) => <div className="with-button"><input id={id} type="text" minLength={6} required={!edit?.id} autoComplete="off" value={v} onChange={(e) => set(e.target.value)} /><Button kind="light" onClick={() => set(newPassword())}>Yaratish</Button></div> },
    { name: 'specialty', label: 'Mutaxassislik' }, { name: 'department', label: "Yo'nalish (ko'rik varaqasi)", type: 'select', options: [['', 'Umumiy varaqa'], ...Object.entries(DEPARTMENTS)], show: (v) => v.role === 'doctor' }, { name: 'room', label: 'Xona' },
    { name: 'price', label: "Qabul narxi, so'm", type: 'number', min: 0, value: 0, show: (v) => v.role === 'doctor' },
    { name: 'workDays', label: 'Ish kunlari', type: 'custom', span: 'full', value: [1, 2, 3, 4, 5, 6, 7], show: (v) => ['doctor', 'nurse'].includes(v.role), hint: "Dam olish kuni doktor qabulxonada ko'rinmaydi, hamshiraga ukol eslatmasi bormaydi",
      render: (v, set) => <div className="chips">{WEEK.map((name, i) => <button key={name} type="button" aria-pressed={v.includes(i + 1)} onClick={() => set(v.includes(i + 1) ? v.filter((d) => d !== i + 1) : [...v, i + 1])}>{name}</button>)}</div> }, ACTIVE,
  ]
  return (
    <>
      <SectionHead title="Xodimlar" sub="Har bir xodimga lavozim, login va parol shu yerda beriladi"><Button icon={Plus} onClick={() => setEdit({})}>Yangi xodim</Button></SectionHead>
      <Card><Loaded state={list}>{(rows) => <Table head={['Xodim', 'Lavozim', 'Login', 'Xona', { right: 'Qabul narxi' }, 'Holati', '']}>{rows.map((u) => <tr key={u.id}><td><Person name={u.name} sub={u.specialty} /></td><td>{ROLES[u.role]}</td><td>{u.login}</td><td>{u.room || '-'}</td><td className="right nowrap">{u.price ? money(u.price) : '-'}</td><td><Badge outline tone={u.active ? 'green' : 'gray'}>{u.active ? 'Faol' : 'Bloklangan'}</Badge></td>
        <td className="right">{(user.role === 'admin' || u.role !== 'admin') && <Button small kind="light" onClick={() => setEdit(u)}>Login va parol</Button>}</td></tr>)}</Table>}</Loaded></Card>
      {edit && <Modal title={edit.id ? "Xodim ma'lumotlari" : 'Yangi xodim'} onClose={() => setEdit(null)}><Form fields={fields} initial={withActive(edit.id ? edit : null) ?? {}} onCancel={() => setEdit(null)}
        onSubmit={async (v) => { await send(edit.id ? 'users.update' : 'users.create', { ...v, id: edit.id, active: v.active === 'yes' }); setEdit(null); if (v.password) setGiven(v) }} /></Modal>}
      {given && <Modal title="Login va parol tayyor" onClose={() => setGiven(null)}><p className="question">Bu ma'lumotni xodimning o'ziga bering. Parol boshqa ko'rsatilmaydi.</p>
        <dl className="summary"><div><dt>Xodim</dt><dd>{given.name}</dd></div><div><dt>Login</dt><dd>{given.login.trim().toLowerCase()}</dd></div><div><dt>Parol</dt><dd>{given.password}</dd></div></dl><Form fields={[]} submit="Tushunarli" onSubmit={async () => setGiven(null)} /></Modal>}
    </>
  )
}

const CATEGORY = { service: 'Xizmat', injection: 'Ukol', lab: 'Tahlil' }
function Services() {
  const list = useData('services.list')
  const [edit, setEdit] = useState(null)
  const fields = [{ name: 'name', label: 'Nomi', required: true, span: 'full' }, { name: 'category', label: 'Turi', type: 'select', value: 'service', options: Object.entries(CATEGORY) }, { name: 'panel', label: 'Tahlil andozasi', type: 'select', value: 'free', options: Object.entries(PANELS).map(([k, [name]]) => [k, name]), show: (v) => v.category !== 'injection' }, { name: 'price', label: "Narxi, so'm", type: 'number', min: 0, required: true }, { ...ACTIVE, options: [['yes', 'Faol'], ['no', 'Yashirilgan']] }]
  return (
    <>
      <SectionHead title="Xizmatlar va narxlar" sub="Yangi narx faqat keyin ochiladigan hisoblarga ta'sir qiladi"><Button icon={Plus} onClick={() => setEdit({})}>Yangi xizmat</Button></SectionHead>
      <Card><Loaded state={list} empty="Hali xizmat qo'shilmagan">{(rows) => <Table head={['Nomi', 'Turi', { right: 'Narxi' }, 'Holati', '']}>{rows.map((s) => <tr key={s.id}><td><b>{s.name}</b></td><td>{CATEGORY[s.category]}</td><td className="right nowrap">{money(s.price)}</td><td><Badge outline tone={s.active ? 'green' : 'gray'}>{s.active ? 'Faol' : 'Yashirilgan'}</Badge></td><td className="right"><Button small kind="light" onClick={() => setEdit(s)}>Tahrirlash</Button></td></tr>)}</Table>}</Loaded></Card>
      {edit && <Modal title={edit.id ? 'Xizmatni tahrirlash' : 'Yangi xizmat'} onClose={() => setEdit(null)}><Form fields={fields} initial={withActive(edit.id ? edit : null) ?? {}} onCancel={() => setEdit(null)} onSubmit={async (v) => { await send('services.save', { ...v, id: edit.id, active: v.active === 'yes' }); setEdit(null) }} /></Modal>}
    </>
  )
}

function Clinic() {
  const state = useData('settings.get', {}, 60e3)
  const [saved, setSaved] = useState(false)
  return (
    <>
      <SectionHead title="Klinika ma'lumotlari" sub="Bu ma'lumotlar chek va varaqalarda chiqadi" />
      <Card className="narrow"><Loaded state={state}>{(s) => <Form initial={s} fields={[{ name: 'clinicName', label: 'Klinika nomi', required: true, span: 'full' }, { name: 'phone', label: 'Telefon', span: 'full' }, { name: 'address', label: 'Manzil', span: 'full' }]}
        onSubmit={async (v) => { setSaved(false); await send('settings.save', v); setSaved(true) }}>{saved && <p className="saved" role="status">Saqlandi</p>}</Form>}</Loaded></Card>
    </>
  )
}

function WardList() {
  const list = useData('wards.list')
  const [edit, setEdit] = useState(null)
  return (
    <>
      <SectionHead title="Palatalar" sub="Nechta joy borligi va bir kunlik narxi"><Button icon={Plus} onClick={() => setEdit({})}>Yangi palata</Button></SectionHead>
      <Card><Loaded state={list} empty="Hali palata qo'shilmagan">{(rows) => <Table head={['Nomi', 'Turi', 'Qavat', { right: 'Joylar soni' }, { right: 'Band' }, { right: 'Bir kunlik narxi' }, 'Holati', '']}>{rows.map((w) => <tr key={w.id}><td><b>{w.name}</b></td><td><WardType type={w.type} /></td><td>{w.floor || '-'}</td><td className="right">{w.beds}</td><td className="right">{w.stays.length}</td><td className="right nowrap">{money(w.price)}</td><td><Badge outline tone={w.active ? 'green' : 'gray'}>{w.active ? 'Ochiq' : 'Yopilgan'}</Badge></td><td className="right"><Button small kind="light" onClick={() => setEdit(w)}>Tahrirlash</Button></td></tr>)}</Table>}</Loaded></Card>
      {edit && <WardForm ward={edit.id ? edit : null} onClose={() => setEdit(null)} />}
    </>
  )
}

const Language = () => (
  <>
    <SectionHead title="Dastur tili" sub="Til shu qurilmada saqlanadi, har bir xodim o'zinikini tanlaydi" />
    <div className="languages">{Object.entries(LANGS).map(([key, name]) => <button key={key} type="button" aria-pressed={lang() === key} onClick={() => setLang(key)}><b>{key.toUpperCase()}</b>{name}{lang() === key && <Check size={17} aria-hidden />}</button>)}</div>
  </>
)

const SECTIONS = { clinic: ['Klinika', Clinic], staff: ['Xodimlar va parollar', Staff], services: ['Xizmatlar', Services], products: ['Dori va mahsulotlar', () => <Pharmacy plain />], wards: ['Palatalar', WardList], language: ['Til', Language] }
export function Settings() {
  const { tab } = useParams()
  const go = useNavigate()
  const current = Object.hasOwn(SECTIONS, tab ?? '') ? tab : 'clinic', Section = SECTIONS[current][1]
  return <><PageHead title="Sozlamalar" /><Tabs value={current} onChange={(k) => go(`/settings/${k}`)} options={Object.entries(SECTIONS).map(([k, [label]]) => [k, label])} /><Section /></>
}
