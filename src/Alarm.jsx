import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlarmClock, BedDouble, BellRing, Check, Volume2 } from 'lucide-react'
import { ROUTES } from '../core/schema.js'
import { LEVELS, SOUNDS, getLevel, getSound, setLevel, setSound, startAlarm, unlock } from './lib/alarm.js'
import { useData } from './lib/client.js'
import { native, useAlertsReady } from './lib/native.js'
import { hour } from './lib/format.js'
import { Badge, Button, useApp } from './ui.jsx'
import { markDone } from './lib/mark.js'

const AGAIN = 5 * 60e3 // "Eshitdim" bosilgach ukol belgilanmasa, shuncha vaqtdan keyin yana jiringlaydi
// "Eshitdim" hamma ochiq oynada birdan ishlaydi. Har bir hamshiraniki alohida saqlanadi.
const keyOf = (user) => `med-soft-heard-${user.id}`
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)) ?? {} } catch { return {} } }

const useAlarm = () => useData('injections.alarm', {}, 5e3, true)

// <dialog>: boshqa oyna ochiq turgan bo'lsa ham uning ustida chiqadi.
function AlarmWindow({ doses, silent, onHeard, onDone }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.showModal() }, [])
  return createPortal(
    <dialog ref={ref} className="alarm" aria-label="Ukol vaqti keldi" onCancel={(e) => { e.preventDefault(); onHeard() }}>
      <header><AlarmClock size={34} aria-hidden /><h2>Ukol vaqti keldi</h2></header>
      <ul>{doses.map((d) => <li key={d.id}><div><strong>{d.patient}</strong><p><b>{hour(d.dueAt)}</b> {d.drug}, {d.dose}, <span>{ROUTES[d.route]}</span></p>
        <div className="tags">{d.ward && <Badge tone="blue"><BedDouble size={13} aria-hidden /> {`${d.ward}, ${d.bed}-joy`}</Badge>}{!d.ward && d.walkIn && <Badge tone="blue">Ko'chadan kelgan</Badge>}{d.allergies && <Badge tone="red">Allergiya: {d.allergies}</Badge>}</div></div>
        <Button kind="light" icon={Check} onClick={() => onDone(d)}>Qildim</Button></li>)}</ul>
      <Button autoFocus onClick={onHeard}>Eshitdim, boraman</Button>
      <small>{silent ? "Ovoz chiqishi uchun ekranni bir marta bosing" : 'Ukol belgilanmasa, 5 daqiqadan keyin yana jiringlaydi'}</small>
    </dialog>, document.body)
}

// Smenadagi hamshiraning har qanday sahifasida ishlaydi.
export function Alarm() {
  const { data } = useAlarm(), key = keyOf(useApp().user)
  const [heard, setHeard] = useState(() => read(key))
  useEffect(() => { const other = (e) => { if (e.key === key) setHeard(read(key)) }; addEventListener('storage', other); return () => removeEventListener('storage', other) }, [key])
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
  useEffect(() => { if (ringing) return startAlarm(JSON.parse(ringing)) }, [ringing])
  // Ekran o'chib qolsa brauzer ovozni ham to'xtatadi, shuning uchun smenada ekran yoniq turadi.
  const rings = data?.rings
  useEffect(() => {
    if (!rings) return
    let lock, off = false
    const hold = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then((l) => { if (off) l.release(); else lock = l }).catch(() => {}) }
    hold(); document.addEventListener('visibilitychange', hold)
    return () => { off = true; document.removeEventListener('visibilitychange', hold); lock?.release().catch(() => {}) }
  }, [rings])

  const hush = (list) => { const next = { ...Object.fromEntries(Object.entries(heard).filter(([, until]) => until > Date.now())), ...Object.fromEntries(list.map((d) => [d.id, Date.now() + AGAIN])) }; setHeard(next); try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* faqat shu sahifada */ } }
  return (
    <>
      {silent && <button type="button" className="sound-off"><Volume2 size={17} aria-hidden /> Eslatma ovozi o'chiq. Yoqish uchun shu yerni bosing</button>}
      {ringing && <AlarmWindow doses={doses} silent={silent} onHeard={() => hush(doses)} onDone={(d) => { hush([d]); markDone(d) }} />}
    </>
  )
}

// Hamshira sahifasidagi boshqaruv: smenadaman va ovoz turi.
export function ShiftBar() {
  const { user } = useApp()
  const { data } = useAlarm()
  const [kind, setKind] = useState(getSound)
  const ready = useAlertsReady()
  const stop = useMemo(() => ({ run: () => {} }), [])
  useEffect(() => () => stop.run(), [])
  if (!data) return null
  return (
    <div className="card shift">
      <Badge tone={data.duty ? 'green' : 'gray'}>{data.duty ? 'Bugun smenadasiz' : 'Bugun smenada emassiz'}</Badge>
      <p className="muted">{!data.rings ? "Sizga ukol eslatmasi kelmaydi. Smenani CEO qo'yadi" : data.duty ? 'Hamma bemorlarning ukol vaqtida jiringlaydi' : "Smenada hech kim yo'q, shuning uchun eslatma hammaga boradi"}</p>
      <details><summary>Eslatma ovozi: {SOUNDS[kind]}</summary><div className="actions"><select aria-label="Eslatma ovozi" value={kind} onChange={(e) => { setSound(e.target.value); setKind(e.target.value) }}>{Object.entries(SOUNDS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>
      <Button small kind="light" icon={Volume2} onClick={() => { if (native) return native.test(user.name); stop.run(); stop.run = startAlarm([{ name: user.name }], { once: true }) }}>Sinab ko'rish</Button></div></details>
      {!ready && <Button small icon={BellRing} onClick={() => native.allowAlerts()}>Eslatmaga ruxsat berish</Button>}
    </div>
  )
}

// Ilovadagi "Sozlamalar" bo'limi: bosilgan ovoz darhol eshitiladi.
export function AlarmSettings() {
  const { user } = useApp()
  const { data } = useAlarm()
  const [kind, setKind] = useState(getSound), [level, pick] = useState(getLevel), [playing, setPlaying] = useState(false)
  const ready = useAlertsReady(), stop = useRef(() => {}), timer = useRef(0)
  const off = () => { stop.current(); stop.current = () => {}; clearTimeout(timer.current); setPlaying(false) }
  useEffect(() => off, [])
  const test = () => {
    off()
    if (native) return native.test(user.name)
    stop.current = startAlarm([{ name: user.name }], { once: true }); setPlaying(true); timer.current = setTimeout(off, 9000)
  }
  return (
    <section className="card tune" aria-labelledby="tune">
      <h2 id="tune">Eslatma ovozi</h2>
      {data && <p className="muted">{!data.rings ? "Sizga ukol eslatmasi kelmaydi. Smenani CEO qo'yadi" : data.duty ? 'Hamma bemorlarning ukol vaqtida jiringlaydi' : "Smenada hech kim yo'q, shuning uchun eslatma hammaga boradi"}</p>}
      {!ready && <Button icon={BellRing} onClick={() => native.allowAlerts()}>Eslatmaga ruxsat berish</Button>}
      <div className="picks" role="radiogroup" aria-label="Eslatma ovozi">{Object.entries(SOUNDS).map(([k, label]) => <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => { setSound(k); setKind(k); test() }}><i aria-hidden />{label}</button>)}</div>
      {kind !== 'quiet' && <><h3>Balandligi</h3><div className="levels" role="radiogroup" aria-label="Balandligi">{Object.entries(LEVELS).map(([k, label]) => <button key={k} type="button" role="radio" aria-checked={level === k} onClick={() => { setLevel(k); pick(k); test() }}>{label}</button>)}</div></>}
      <Button kind="light" icon={Volume2} onClick={playing ? off : test}>{playing ? "To'xtatish" : "Sinab ko'rish"}</Button>
    </section>
  )
}
