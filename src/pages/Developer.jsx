import { useState } from 'react'
import { Database as DbIcon, Download, HardDrive, Timer, Upload, Users } from 'lucide-react'
import { SCHEMA } from '../../core/schema.js'
import { EMBEDDED, query, send, useData } from '../lib/client.js'
import { num, stamp } from '../lib/format.js'
import { Badge, Card, Button, Loaded, PageHead, Pager, Stat, Table, useConfirm, usePages } from '../ui.jsx'

const uptime = (s) => (s === undefined ? 'Brauzerda' : s < 3600 ? `${Math.floor(s / 60)} daqiqa` : s < 86400 ? `${Math.floor(s / 3600)} soat` : `${Math.floor(s / 86400)} kun`)

export function System() {
  const state = useData('admin.system')
  const [message, setMessage] = useState(null)
  const [ask, dialog] = useConfirm()
  const backup = async () => {
    setMessage(null)
    try {
      const data = await query('admin.backup')
      const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
      Object.assign(document.createElement('a'), { href: url, download: `med-soft-${data.createdAt.slice(0, 10)}.json` }).click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) { setMessage(['form-error', e.message]) }
  }
  const restore = (event) => {
    const file = event.target.files[0]
    event.target.value = ''
    if (file) ask(`Hozirgi barcha ma'lumotlar "${file.name}" dagi bilan almashtiriladi. Davom etilsinmi?`, 'Ha, tiklansin', async () => {
      let data
      try { data = JSON.parse(await file.text()) } catch { throw new Error("Faylni o'qib bo'lmadi: JSON emas") }
      await send('admin.restore', { backup: data })
    })
  }
  return (
    <>
      {dialog}
      <PageHead title="Tizim holati">{!EMBEDDED && <><Button kind="light" icon={Download} onClick={backup}>Zaxira nusxa olish</Button><label className="btn light"><Upload size={17} aria-hidden />Zaxiradan tiklash<input type="file" accept="application/json,.json" hidden onChange={restore} /></label></>}</PageHead>
      {message && <p className={message[0]} role="alert">{message[1]}</p>}
      <Loaded state={state}>{(s) => <>
        <div className="stats"><Stat icon={Timer} tone="green" label="Ishlayapti" value={uptime(s.uptime)} note={s.node && `Node ${s.node}`} /><Stat icon={Users} label="Ochiq seanslar" value={num(s.sessions)} note={s.screens === undefined ? undefined : `Ochiq ekranlar: ${s.screens}`} /><Stat icon={DbIcon} tone="cyan" label="Baza hajmi" value={s.dbKb === undefined ? 'localStorage' : `${num(s.dbKb)} KB`} note={s.mode === 'server' ? 'SQLite' : 'Sinov rejimi'} /><Stat icon={HardDrive} tone="orange" label="Xotira" value={s.memoryMb === undefined ? '-' : `${s.memoryMb} MB`} /></div>
        {s.voice && <Card title="Ovozli eslatma (ElevenLabs)"><p>{s.voice.error ? <Badge tone="red">Xato</Badge> : s.voice.ready ? <Badge tone="green">Ulangan</Badge> : <Badge tone="gray">Ulanmagan</Badge>} {s.voice.error || (s.voice.spare ? "Hozir zaxira ovoz o'qiydi. O'zbekcha ovoz uchun ElevenLabs pullik tarifi kerak" : s.voice.ready ? 'Bemor ismi ElevenLabs ovozida o\'qiladi' : "Serverda ELEVENLABS_API_KEY kiritilmagan. Ism qurilmaning o'z ovozida o'qiladi")}</p></Card>}
        {s.addresses?.length > 0 && <Card title="Xodimlar kiradigan manzil"><p translate="no">{s.addresses.map((x) => <b key={x} className="block">{x}</b>)}</p><p className="muted">Klinika tarmog'iga ulangan kompyuter yoki telefon brauzerida ochiladi. Manzil o'zgarib turmasligi uchun routerda shu kompyuterga doimiy IP bering.</p></Card>}
        {s.backup && <Card title="Avtomatik zaxira nusxa"><p>{s.backup.error ? <><Badge tone="red">Xato</Badge> {s.backup.error}</> : <><Badge tone={s.backup.last ? 'green' : 'gray'}>{s.backup.last ? 'Oxirgi nusxa' : 'Hali olinmagan'}</Badge> {s.backup.last && <b>{stamp(s.backup.last)}</b>}</>}</p><p className="muted">Baza va hujjatlar har kuni serverning o'zida saqlanadi, oxirgi 14 kunlik nusxa turadi. Server buzilsa ham yo'qolmasligi uchun papkadan boshqa joyga ham nusxa oling.</p><p className="muted" translate="no">{s.backup.dir}</p></Card>}
        <Card title="Jadvallar"><Table head={['Jadval', 'Ustunlar', { right: 'Yozuvlar' }]}>{s.tables.map((t) => <tr key={t.name}><td><b>{t.name}</b></td><td className="muted">{Object.keys(SCHEMA[t.name]).join(', ')}</td><td className="right">{num(t.rows)}</td></tr>)}</Table></Card>
        <p className="muted">Zaxira faylida bemorlarning tibbiy ma'lumotlari bor. Uni faqat himoyalangan joyda saqlang.</p></>}</Loaded>
    </>
  )
}

export function Database() {
  const [table, setTable] = useState('patients')
  const [page, setPage] = useState(0)
  const state = useData('admin.rows', { table, page })
  return (
    <>
      <PageHead title="Ma'lumotlar bazasi" sub="Faqat o'qish uchun"><select aria-label="Jadval" value={table} onChange={(e) => { setTable(e.target.value); setPage(0) }}>{Object.keys(SCHEMA).map((t) => <option key={t}>{t}</option>)}</select></PageHead>
      <Card><Loaded state={state}>{(d) => <>
        <div className="db"><Table head={d.columns}>{d.rows.map((r) => <tr key={r.id}>{d.columns.map((c) => <td key={c} title={String(r[c] ?? '')}>{r[c] === null ? '-' : typeof r[c] === 'object' ? JSON.stringify(r[c]) : String(r[c])}</td>)}</tr>)}</Table></div>
        <Pager page={page} pages={Math.max(1, Math.ceil(d.total / d.size))} onPage={setPage} total={d.total} /></>}</Loaded></Card>
    </>
  )
}

function Rows({ rows, children }) {
  const [shown, pager] = usePages(rows)
  return <>{children(shown)}{pager}</>
}

export function Audit() {
  const state = useData('admin.audit')
  return (
    <>
      <PageHead title="Amallar tarixi" sub="Oxirgi 300 ta amal: kim, qachon, nima qildi" />
      <Card><Loaded state={state} empty="Hali amal bajarilmagan">{(rows) => <Rows rows={rows}>{(shown) => <Table head={['Vaqt', 'Xodim', 'Amal', 'Tafsilot']}>{shown.map((a) => <tr key={a.id}><td className="nowrap">{stamp(a.createdAt)}</td><td>{a.user}</td><td><code>{a.action}</code></td><td className="muted">{a.detail || '-'}</td></tr>)}</Table>}</Rows>}</Loaded></Card>
    </>
  )
}
