import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlarmClock, BedDouble, BellRing, Check, Volume2 } from 'lucide-react'
import { ROUTES } from '../core/schema.js'
import { today } from '../core/time.js'
import { SOUNDS, getSound, setSound, startAlarm, unlock } from './lib/alarm.js'
import { send, useData } from './lib/client.js'
import { native, useAlertsReady } from './lib/native.js'
import { hour } from './lib/format.js'
import { Badge, Button, useApp } from './ui.jsx'
import { MarkDose } from './pages/shared.jsx'

const AGAIN = 5 * 60e3 // "Eshitdim" bosilgach ukol belgilanmasa, shuncha vaqtdan keyin yana jiringlaydi
const KEY = 'med-soft-heard'
const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) ?? {} } catch { return {} } }

const useAlarm = () => useData('injections.alarm', {}, 5e3, true)

// <dialog>: boshqa oyna ochiq turgan bo'lsa ham uning ustida chiqadi.
function AlarmWindow({ doses, silent, onHeard, onDone }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.showModal() }, [])
  return createPortal(
    <dialog ref={ref} className="alarm" aria-label="Ukol vaqti keldi" onCancel={(e) => { e.preventDefault(); onHeard() }}>
      <header><AlarmClock size={34} aria-hidden /><h2>Ukol vaqti keldi</h2></header>
      <ul>{doses.map((d) => <li key={d.id}><div><strong>{d.patient}</strong><p><b>{hour(d.dueAt)}</b> {d.drug}, {d.dose}, <span>{ROUTES[d.route]}</span></p>
        <div className="tags">{d.ward && <Badge tone="blue"><BedDouble size={13} aria-hidden /> {`${d.ward}, ${d.bed}-joy`}</Badge>}{d.allergies && <Badge tone="red">Allergiya: {d.allergies}</Badge>}</div></div>
        <Button kind="light" icon={Check} onClick={() => onDone(d)}>Qildim</Button></li>)}</ul>
      <Button autoFocus onClick={onHeard}>Eshitdim, boraman</Button>
      <small>{silent ? "Ovoz chiqishi uchun ekranni bir marta bosing" : 'Ukol belgilanmasa, 5 daqiqadan keyin yana jiringlaydi'}</small>
    </dialog>, document.body)
}

// Smenadagi hamshiraning har qanday sahifasida ishlaydi.
export function Alarm() {
  const { data } = useAlarm()
  const [heard, setHeard] = useState(read)
  const [mark, setMark] = useState(null)
  const [silent, setSilent] = useState(false)
  const [, tick] = useState(0)
  const doses = (data?.doses ?? []).filter((d) => !(heard[d.id] > Date.now()))
  const people = [...new Map(doses.map((d) => [d.patientId, { name: d.patient, patientId: d.patientId }])).values()]
  const ringing = people.length ? JSON.stringify(people) : ''

  useEffect(() => { const timer = setInterval(() => tick((n) => n + 1), 5e3); return () => clearInterval(timer) }, [])
  useEffect(() => {
    const check = () => unlock().then((ok) => setSilent(!ok))
    check()
    const events = ['pointerdown', 'click', 'keydown']
    events.forEach((e) => addEventListener(e, check))
    return () => events.forEach((e) => removeEventListener(e, check))
  }, [])
  useEffect(() => { if (ringing && !mark) return startAlarm(JSON.parse(ringing)) }, [ringing, mark])
  // Ekran o'chib qolsa brauzer ovozni ham to'xtatadi, shuning uchun smenada ekran yoniq turadi.
  const rings = data?.rings
  useEffect(() => {
    if (!rings) return
    let lock, off = false
    const hold = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then((l) => { if (off) l.release(); else lock = l }).catch(() => {}) }
    hold(); document.addEventListener('visibilitychange', hold)
    return () => { off = true; document.removeEventListener('visibilitychange', hold); lock?.release().catch(() => {}) }
  }, [rings])

  const hush = (list) => { const next = { ...heard, ...Object.fromEntries(list.map((d) => [d.id, Date.now() + AGAIN])) }; setHeard(next); try { sessionStorage.setItem(KEY, JSON.stringify(next)) } catch { /* faqat shu sahifada */ } }
  return (
    <>
      {silent && <button type="button" className="sound-off"><Volume2 size={17} aria-hidden /> Eslatma ovozi o'chiq. Yoqish uchun shu yerni bosing</button>}
      {ringing && !mark && <AlarmWindow doses={doses} silent={silent} onHeard={() => hush(doses)} onDone={(d) => { hush([d]); setMark(d) }} />}
      {mark && <MarkDose dose={mark} status="done" onClose={() => setMark(null)} />}
    </>
  )
}

// Hamshira sahifasidagi boshqaruv: smenadaman va ovoz turi.
export function ShiftBar() {
  const { user } = useApp()
  const { data } = useAlarm()
  const [kind, setKind] = useState(getSound)
  const [error, setError] = useState('')
  const ready = useAlertsReady()
  const stop = useMemo(() => ({ run: () => {} }), [])
  useEffect(() => () => stop.run(), [])
  if (!data) return null
  const shift = async () => { setError(''); try { await send('attendance.set', { userId: user.id, date: today(), here: !data.duty }) } catch (e) { setError(e.message) } }
  return (
    <div className="card shift">
      <button type="button" role="switch" className="toggle" aria-checked={data.duty} onClick={shift}><i /><span>{data.duty ? 'Bugun smenadaman' : 'Bugun smenada emasman'}</span></button>
      <p className="muted">{!data.rings ? 'Sizga ukol eslatmasi kelmaydi' : data.duty ? 'Hamma bemorlarning ukol vaqtida jiringlaydi' : "Smenada hech kim yo'q, shuning uchun eslatma hammaga boradi"}</p>
      <label>Eslatma ovozi <select value={kind} onChange={(e) => { setSound(e.target.value); setKind(e.target.value) }}>{Object.entries(SOUNDS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select></label>
      <Button small kind="light" icon={Volume2} onClick={() => { if (native) return native.test(user.name); stop.run(); stop.run = startAlarm([{ name: user.name }], { once: true }) }}>Sinab ko'rish</Button>
      {!ready && <Button small icon={BellRing} onClick={() => native.allowAlerts()}>Eslatmaga ruxsat berish</Button>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  )
}
