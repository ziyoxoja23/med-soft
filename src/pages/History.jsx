import { useState } from 'react'
import { Activity, BedDouble, FileImage, FlaskConical, HeartPulse, History as Past, Pill, Plus, Printer, Syringe } from 'lucide-react'
import { FILES, PAST, ROUTES } from '../../core/schema.js'
import { EMBEDDED, send } from '../lib/client.js'
import { day, fullDay, num, stamp } from '../lib/format.js'
import { t } from '../lib/i18n.js'
import { Badge, Button, Card, Empty, Form, Modal, useApp, useConfirm } from '../ui.jsx'

const KINDS = { disease: ['Kasalliklar', HeartPulse, 'blue'], injection: ['Ukollar', Syringe, 'cyan'], medicine: ['Dorilar', Pill, 'teal'], lab: ['Tahlillar', FlaskConical, 'purple'], file: ['Hujjatlar', FileImage, 'blue'], stay: ['Palatada yotgani', BedDouble, 'orange'], past: ['Avvalgi tarix', Past, 'info'] }

// Bemor bo'yicha hamma yozuvni bitta vaqt chizig'iga yig'adi.
function events({ records, prescriptions, injections, orders, stays, medicines, files }) {
  return [
    ...records.map((r) => ({ kind: 'disease', at: r.createdAt, title: r.icd ? `${r.diagnosis} (${r.icd})` : r.diagnosis, text: r.treatment, who: r.doctor })),
    ...prescriptions.map((c) => {
      const doses = injections.filter((d) => d.prescriptionId === c.id), done = doses.filter((d) => d.status === 'done')
      return { kind: 'injection', at: c.createdAt, title: `${c.drug}, ${c.dose}`, text: <>{ROUTES[c.route]}. {done.length} / {doses.length} ta qilindi{done.length > 0 && <>, {day(done[0].doneAt)} - {day(done.at(-1).doneAt)}</>}</>, who: c.doctor, tag: { active: ['blue', 'Davom etmoqda'], done: ['green', 'Tugagan'], cancelled: ['gray', "To'xtatilgan"] }[c.status] }
    }),
    ...orders.filter((o) => o.status === 'done').map((o) => ({ kind: 'lab', at: o.doneAt, title: o.name, text: [...o.results.map((r) => `${t(r.name)}: ${t(String(r.value))} ${t(r.unit ?? '')}`), o.conclusion].filter(Boolean).join('; '), who: o.doctor, tag: o.results.some((r) => r.flag) ? ['red', "Me'yordan chetda"] : null })),
    ...files.map((f) => ({ kind: 'file', at: f.createdAt, title: f.name, text: <>{FILES[f.kind]}{f.note && `. ${f.note}`}</>, who: f.author })),
    ...stays.map((s) => ({ kind: 'stay', at: s.admittedAt, title: `${s.ward}, ${s.bed}-joy`, text: <>{s.reason && <>{s.reason}. </>}{fullDay(s.admittedAt)} - {s.dischargedAt ? fullDay(s.dischargedAt) : 'hozir ham yotibdi'}</>, who: s.doctor })),
    ...medicines.map((m) => ({ kind: 'medicine', at: m.createdAt, title: m.name, text: `${num(m.qty)} ${m.unit}`, tag: m.type === 'return' ? ['amber', 'Qaytarilgan'] : null })),
  ].sort((a, b) => b.at.localeCompare(a.at))
}
const group = (rows, key) => Object.values(Object.groupBy(rows, key))

function PastForm({ patientId, onClose }) {
  return <Modal title="Avvalgi kasallik yoki ukolni yozish" onClose={onClose}><Form onCancel={onClose} fields={[
    { name: 'kind', label: 'Turi', type: 'select', value: 'disease', options: Object.entries(PAST) }, { name: 'period', label: 'Qachon', placeholder: '2019-yil yoki 3 yil oldin' },
    { name: 'title', label: 'Nomi', required: true, span: 'full', placeholder: 'Zotiljam, Seftriakson 7 kun' }, { name: 'note', label: 'Izoh', type: 'textarea', rows: 2, span: 'full' }]}
    onSubmit={async (v) => { await send('history.add', { ...v, patientId }); onClose() }} /></Modal>
}

export default function History({ data, print, who }) {
  const { user } = useApp()
  const [kind, setKind] = useState('')
  const [adding, setAdding] = useState(false)
  const [ask, dialog] = useConfirm()
  const { patient, records, prescriptions, injections, past } = data
  const all = events(data), shown = all.filter((e) => !kind || e.kind === kind)
  const diseases = group(records, (r) => r.diagnosis.trim().toLowerCase())
  const drugs = group(prescriptions, (c) => c.drug.trim().toLowerCase()).map((list) => ({ name: list[0].drug, dose: list[0].dose, done: injections.filter((d) => d.status === 'done' && list.some((c) => c.id === d.prescriptionId)).length, last: list[0].createdAt })).filter((d) => d.done > 0)
  const pastText = (h) => [h.period, h.note].filter(Boolean).join(', ')
  const paper = () => print(<><h1>Bemorning kasallik tarixi</h1>{who}{patient.allergies && <p>Allergiya: <b>{patient.allergies}</b></p>}{patient.chronic && <p>Surunkali kasalliklar: <b>{patient.chronic}</b></p>}
    {past.length > 0 && <section><h2>Avvalgi tarix</h2><ul>{past.map((h) => <li key={h.id}>{PAST[h.kind]}: <b>{h.title}</b> {pastText(h)}</li>)}</ul></section>}
    <h2>Klinikadagi tarix</h2><table><thead><tr><th>Sana</th><th>Turi</th><th>Nomi</th><th>Tafsilot</th><th>Doktor</th></tr></thead><tbody>{all.map((e, i) => <tr key={i}><td>{fullDay(e.at)}</td><td>{KINDS[e.kind][0]}</td><td>{e.title}</td><td>{e.text}</td><td>{e.who}</td></tr>)}</tbody></table></>)
  const canAdd = ['doctor', 'nurse'].includes(user.role)
  return (
    <>
      {dialog}
      <div className="grid-3 history-top">
        <Card title="Kasalliklari">{patient.chronic && <p className="chronic">Surunkali: <b>{patient.chronic}</b></p>}{diseases.length ? <ul className="people">{diseases.map((l) => <li key={l[0].id}><span className="person"><span><b>{l[0].diagnosis}</b><small>Oxirgisi: {fullDay(l[0].createdAt)}</small></span></span><Badge outline tone="blue">{l.length} marta</Badge></li>)}</ul> : !patient.chronic && <Empty>Tashxis qo'yilmagan</Empty>}</Card>
        <Card title="Olgan ukollari">{drugs.length ? <ul className="people">{drugs.map((d) => <li key={d.name}><span className="person"><span><b>{d.name}</b><small>{d.dose}, {fullDay(d.last)}</small></span></span><Badge outline tone="green">{d.done} marta</Badge></li>)}</ul> : <Empty>Hali ukol olmagan</Empty>}</Card>
        <Card title="Klinikaga kelguncha" action={canAdd && <Button small kind="light" icon={Plus} onClick={() => setAdding(true)}>Qo'shish</Button>}>{past.length ? <ul className="people">{past.map((h) => <li key={h.id}><span className="person"><span><b>{h.title}</b><small>{PAST[h.kind]}{pastText(h) && <>, {pastText(h)}</>}</small></span></span>{h.createdBy === user.id && <button type="button" className="link" onClick={() => ask(`"${h.title}" yozuvi o'chirilsinmi?`, "Ha, o'chirilsin", () => send('history.remove', { id: h.id }))}>O'chirish</button>}</li>)}</ul> : <Empty>Avvalgi kasalliklari yozilmagan</Empty>}</Card>
      </div>
      <div className="toolbar"><div className="chips"><button type="button" aria-pressed={!kind} onClick={() => setKind('')}>Hammasi</button>{Object.entries(KINDS).filter(([k]) => all.some((e) => e.kind === k)).map(([k, [label]]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{label}</button>)}</div>{!EMBEDDED && <span className="push"><Button kind="light" small icon={Printer} onClick={paper}>Tarixni chop etish</Button></span>}</div>
      <Card>{shown.length ? <ol className="timeline">{shown.map((e, i) => { const [label, Icon, tone] = KINDS[e.kind]; return <li key={i}><span className={`stat-icon round ${tone}`} title={label}><Icon size={16} aria-hidden /></span><div><b>{e.title}</b> {e.tag && <Badge outline tone={e.tag[0]}>{e.tag[1]}</Badge>}{e.text && <p>{e.text}</p>}<small>{stamp(e.at)}{e.who && <>, doktor {e.who}</>}</small></div></li> })}</ol> : <Empty>Tarixda hali yozuv yo'q</Empty>}</Card>
      {adding && <PastForm patientId={patient.id} onClose={() => setAdding(false)} />}
    </>
  )
}
