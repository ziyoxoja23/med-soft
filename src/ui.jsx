import { createContext, useContext, useEffect, useId, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { AlertTriangle, Inbox, Search, X } from 'lucide-react'
import { initials } from './lib/format.js'
import { query, useData } from './lib/client.js'

export const App = createContext(null)
export const useApp = () => useContext(App)

export const Button = ({ kind = 'primary', small, icon: Icon, children, ...rest }) => (
  <button type="button" className={`btn ${kind}${small ? ' small' : ''}`} {...rest}>{Icon && <Icon size={small ? 15 : 17} aria-hidden />}{children}</button>
)
export const Badge = ({ tone = 'gray', children }) => <span className={`badge ${tone}`}>{children}</span>
export const Avatar = ({ name, size = 36 }) => <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.37 }} aria-hidden>{initials(name)}</span>
export const Person = ({ name, sub }) => <span className="person"><Avatar name={name} /><span><b>{name}</b>{sub && <small>{sub}</small>}</span></span>
export const PageHead = ({ title, sub, children }) => (
  <header className="page-head"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div><div className="actions">{children}</div></header>
)
export const Card = ({ title, action, children, className = '' }) => (
  <section className={`card ${className}`}>{(title || action) && <div className="card-head"><h2>{title}</h2>{action}</div>}{children}</section>
)
export const Stat = ({ icon: Icon, label, value, note, tone = 'blue' }) => (
  <div className="card stat"><span className={`stat-icon ${tone}`}><Icon size={21} aria-hidden /></span><div><p>{label}</p><strong>{value}</strong>{note && <small>{note}</small>}</div></div>
)
export const Empty = ({ children }) => <div className="empty"><Inbox size={28} aria-hidden /><p>{children}</p></div>

export function Loaded({ state, children, empty }) {
  if (state.error && state.data === undefined) return <div className="empty error"><AlertTriangle size={28} aria-hidden /><p>{state.error.message}</p><Button kind="light" small onClick={state.reload}>Qayta urinish</Button></div>
  if (state.data === undefined) return <div className="skeleton" aria-label="Yuklanmoqda"><i /><i /><i /></div>
  if (empty && Array.isArray(state.data) && !state.data.length) return <Empty>{empty}</Empty>
  return children(state.data)
}

export const Table = ({ head, children }) => (
  <div className="table-wrap"><table><thead><tr>{head.map((h, i) => <th key={i} className={h?.right ? 'right' : undefined}>{h?.right ?? h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
)
export const Tabs = ({ value, onChange, options }) => (
  <div className="tabs" role="tablist">{options.map(([key, label, count]) => (
    <button key={key} type="button" role="tab" aria-selected={value === key} onClick={() => onChange(key)}>{label}{count > 0 && <span>{count}</span>}</button>
  ))}</div>
)

export function Modal({ title, onClose, children, wide }) {
  const ref = useRef(null)
  const id = useId()
  useEffect(() => { ref.current.showModal() }, [])
  return createPortal(
    <dialog ref={ref} className={wide ? 'wide' : ''} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <div className="modal-head"><h2 id={id}>{title}</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="Yopish"><X size={19} /></button></div>
      {children}
    </dialog>, document.body)
}

// Maydonlar ro'yxatidan forma yasaydi. type: text | textarea | select | number | date | time | password | custom
export function Form({ fields, initial = {}, onSubmit, onCancel, submit = 'Saqlash', children }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, initial[f.name] ?? f.value ?? ''])))
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const formId = useId()
  const set = (name, value) => setValues((v) => ({ ...v, [name]: value }))
  const run = async (extra = {}) => {
    setBusy(true); setError(null)
    try { await onSubmit({ ...values, ...extra }) } catch (e) { setError(e) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); run() }}>
      <div className="fields">
        {fields.filter((f) => !f.show || f.show(values)).map((f) => {
          const id = `${formId}-${f.name}`
          const props = { id, value: values[f.name], required: f.required, placeholder: f.placeholder, onChange: (e) => set(f.name, e.target.value) }
          return (
            <div key={f.name} className={`field ${f.span ?? ''}`}>
              <label htmlFor={id}>{f.label}{f.required && <em aria-hidden> *</em>}</label>
              {f.type === 'custom' ? f.render(values[f.name], (v) => set(f.name, v), values, id)
                : f.type === 'textarea' ? <textarea rows={f.rows ?? 3} {...props} />
                  : f.type === 'select' ? <select {...props}>{f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                    : <input type={f.type ?? 'text'} min={f.min} max={f.max} step={f.step} autoComplete={f.type === 'password' ? 'new-password' : 'off'} {...props} />}
              {f.hint && <small>{typeof f.hint === 'function' ? f.hint(values) : f.hint}</small>}
            </div>
          )
        })}
      </div>
      {typeof children === 'function' ? children(values) : children}
      {error && <div className="form-error" role="alert"><AlertTriangle size={17} aria-hidden /><span>{error.message}</span>
        {error.code === 'ALLERGY' && <Button kind="danger" small onClick={() => run({ confirmAllergy: true })}>Baribir tayinlash</Button>}</div>}
      <div className="form-foot">{onCancel && <Button kind="light" onClick={onCancel}>Bekor qilish</Button>}<button className="btn primary" disabled={busy}>{busy ? 'Saqlanmoqda' : submit}</button></div>
    </form>
  )
}

export function PatientPicker({ value, onChange, id }) {
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState(null)
  const list = useData(q.trim() && !value ? 'patients.list' : null, { q })
  useEffect(() => { if (value && picked?.id !== value) query('patients.get', { id: value }).then((r) => setPicked(r.patient)).catch(() => {}) }, [value])
  if (value && picked) return <div className="picked"><Person name={picked.name} sub={`${picked.cardNo}, ${picked.phone}`} /><button type="button" className="icon-btn" aria-label="Boshqa bemor tanlash" onClick={() => { onChange(''); setQ('') }}><X size={17} /></button></div>
  return (
    <div className="picker">
      <div className="search"><Search size={16} aria-hidden /><input id={id} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ism, telefon yoki karta raqami" autoComplete="off" /></div>
      {list.data && <ul>{list.data.slice(0, 6).map((p) => <li key={p.id}><button type="button" onClick={() => { setPicked(p); onChange(p.id) }}><Person name={p.name} sub={`${p.cardNo}, ${p.phone}`} /></button></li>)}{!list.data.length && <li className="none">Bemor topilmadi</li>}</ul>}
    </div>
  )
}

// Tasdiqlash oynasi: ask(savol, tugma, amal)
export function useConfirm() {
  const [q, setQ] = useState(null)
  const close = () => setQ(null)
  const node = q && <Modal title="Tasdiqlang" onClose={close}><p className="question">{q.text}</p><Form fields={[]} submit={q.label} onCancel={close} onSubmit={async () => { await q.run(); close() }} /></Modal>
  return [(text, label, run) => setQ({ text, label, run }), node]
}

// Berilgan varaqni bosmaga chiqaradi: ekranda ko'rinmaydi, faqat qog'ozda.
export function usePrint() {
  const [sheet, setSheet] = useState(null)
  const { settings } = useApp()
  const print = (node) => { flushSync(() => setSheet(node)); window.print(); setSheet(null) }
  const portal = sheet && createPortal(
    <div className="print-sheet"><div className="print-head"><b>{settings.clinicName}</b><span>{[settings.address, settings.phone].filter(Boolean).join(', ')}</span></div>{sheet}</div>, document.body)
  return [print, portal]
}
