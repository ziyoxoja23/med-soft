import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FileCheck, FileClock, FileX, Plug } from 'lucide-react'
import { EMBEDDED, query, send, useData } from '../lib/client.js'
import { num, stamp } from '../lib/format.js'
import { Badge, Button, Card, Loaded, Modal, PageHead, Person, Stat, Table, usePages } from '../ui.jsx'

const missing = (r) => (r.hasIcd ? null : "MKB-10 kodi yo'q")

function Rows({ rows, ready, onView }) {
  const [shown, pager] = usePages(rows)
  const [state, setState] = useState({})
  const push = async (r) => {
    setState((s) => ({ ...s, [r.id]: 'busy' }))
    try { await send('dhp.send', { id: r.id }); setState((s) => ({ ...s, [r.id]: null })) } catch (e) { setState((s) => ({ ...s, [r.id]: e.message })) }
  }
  return <><Card title="Kasallik varaqalari"><Table head={['Bemor', 'Doktor', 'Varaqa sanasi', 'Holat', '']}>{shown.map((r) => { const gap = missing(r), local = state[r.id]; return (
    <tr key={r.id}><td><Link to={`/patients/${r.patientId}`}><Person name={r.patient} sub={r.cardNo} /></Link></td><td>{r.doctor}</td><td className="nowrap">{stamp(r.createdAt)}</td>
      <td>{r.sync === 'sent' ? <Badge outline tone="green">Yuborildi</Badge> : r.sync === 'error' ? <><Badge outline tone="red">Xato</Badge><small className="block">{r.syncNote}</small></> : gap ? <Badge outline tone="amber">{gap}</Badge> : <Badge outline tone="blue">Yuborishga tayyor</Badge>}{!r.hasPinfl && r.sync !== 'sent' && <small className="block muted">JShShIR yo'q</small>}{local && local !== 'busy' && <small className="block neg">{local}</small>}</td>
      <td className="right"><div className="actions"><Button small kind="light" onClick={() => onView(r)}>Xabarni ko'rish</Button>{ready && r.sync !== 'sent' && <Button small disabled={local === 'busy'} onClick={() => push(r)}>{local === 'busy' ? 'Yuborilmoqda' : 'Yuborish'}</Button>}</div></td></tr>) })}</Table></Card>{pager}</>
}

export default function Dmed() {
  const state = useData('dhp.list')
  const [view, setView] = useState(null)
  const open = async (r) => { try { setView({ title: r.patient, text: JSON.stringify(await query('dhp.bundle', { id: r.id, preview: true }), null, 2) }) } catch (e) { setView({ title: r.patient, text: e.message }) } }
  return (
    <>
      <PageHead title="DMED bilan almashinuv" />
      <Loaded state={state}>{(d) => <>
        <div className="stats"><Stat icon={Plug} tone={d.ready ? 'teal' : 'orange'} label="Ulanish" value={d.ready ? 'Ulangan' : 'Ulanmagan'} note={d.host} /><Stat icon={FileCheck} tone="green" label="Yuborilgan" value={num(d.rows.filter((r) => r.sync === 'sent').length)} /><Stat icon={FileClock} label="Yuborishga tayyor" value={num(d.rows.filter((r) => r.sync !== 'sent' && !missing(r)).length)} /><Stat icon={FileX} tone="red" label="Ma'lumoti chala" value={num(d.rows.filter((r) => r.sync !== 'sent' && missing(r)).length)} /></div>
        {!d.ready && <Card title="Ulanish uchun nima kerak"><ol className="steps"><li>Klinika nomidan Sog'liqni saqlash vazirligiga rasmiy xat yuboriladi va kirish kaliti olinadi.</li><li>Varaqaga MKB-10 kodi yoziladi. JShShIR majburiy emas, bo'lsa bemor kartasiga yoziladi.</li><li>Dasturchi olingan kalitni serverga kiritadi. Shundan keyin shu sahifada "Yuborish" tugmasi chiqadi.</li></ol>
          <p className="muted">Xabarlar davlat platformasining UZ Core (HL7 FHIR R5) qoidasiga mos tuzilgan. Hozir hech qanday ma'lumot tashqariga yuborilmaydi.</p>{!EMBEDDED && <p><a className="link" href="https://uzinfocom.uz/news/498" target="_blank" rel="noreferrer">Uzinfocom yo'riqnomasi</a></p>}</Card>}
        <Rows rows={d.rows} ready={d.ready} onView={open} /></>}</Loaded>
      {view && <Modal wide title={`${view.title}: DMED xabari`} onClose={() => setView(null)}><pre className="code">{view.text}</pre></Modal>}
    </>
  )
}
