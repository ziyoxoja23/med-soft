import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { AlertTriangle, ArrowLeft, ArrowRight, ChevronDown, Globe, Inbox, MoreVertical, Search, X } from 'lucide-react'
import { initials, num } from './lib/format.js'
import { LANGS, lang, setLang } from './lib/i18n.js'
import { Spark } from './charts.jsx'
import { query, useData } from './lib/client.js'

export const App = createContext(null)
export const useApp = () => useContext(App)

export const Button = ({ kind = 'primary', small, icon: Icon, children, ...rest }) => (
  <button type="button" className={`btn ${kind}${small ? ' small' : ''}`} {...rest}>{Icon && <Icon size={small ? 15 : 17} aria-hidden />}{children}</button>
)
// Rangli kvadrat ichidagi belgi (menyu, tugma, xabar)
export const Tile = ({ icon: Icon, tone = 'blue', size = 17, big }) => <span className={`tile ${tone}${big ? ' big' : ''}`} aria-hidden><Icon size={size} /></span>
export const Badge = ({ tone = 'gray', outline, children }) => <span className={`badge ${tone}${outline ? ' outline' : ''}`}>{children}</span>
const TINTS = ['blue', 'cyan', 'orange', 'teal', 'purple', 'rose']
const tint = (name = '') => TINTS[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % TINTS.length]
// Xodimning rasmi bo'lsa rasm, bo'lmasa ismining bosh harflari chiqadi.
export const Avatar = ({ name, size = 36, square }) => {
  const photo = useApp()?.photos?.[name]
  return <span className={`avatar ${tint(name)}${square ? ' square' : ''}`} style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden>{photo ? <img src={photo} alt="" width={size} height={size} /> : initials(name)}</span>
}
// Bemor va doktor sahifasi tepasidagi rangli yo'l-yo'l bezak
export const Banner = () => <svg className="banner" viewBox="0 0 330 160" preserveAspectRatio="xMidYMid slice" aria-hidden><defs><linearGradient id="b1" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#2E37A4" /><stop offset="1" stopColor="#2E37A4" stopOpacity=".08" /></linearGradient><linearGradient id="b2" x1="1" y1="0" x2="0" y2="1"><stop stopColor="#00D3C7" /><stop offset="1" stopColor="#00D3C7" stopOpacity=".08" /></linearGradient></defs><path d="M0 0H110L190 105 160 130z" fill="url(#b1)" /><path d="M215 0H300L210 160H120z" fill="url(#b2)" /></svg>
export const Person = ({ name, sub }) => <span className="person"><Avatar name={name} /><span><b>{name}</b>{sub && <small>{sub}</small>}</span></span>
// Telefonda sahifa nomi yuqori to'q qatorda turadi, uni Layout chizadi.
let barTitle = ''
const barWatch = new Set()
const small = matchMedia('(max-width: 640px)')
// Telefonda doktor va hamshira ishi bitta eslatma ekranida turadi.
export const usePhone = () => useSyncExternalStore((run) => { small.addEventListener('change', run); return () => small.removeEventListener('change', run) }, () => small.matches)
export const useBarTitle = () => useSyncExternalStore((run) => { barWatch.add(run); return () => barWatch.delete(run) }, () => barTitle)
export function useTitle(title) { useLayoutEffect(() => { barTitle = title; barWatch.forEach((run) => run()) }, [title]) }
export function PageHead({ title, sub, count, children }) {
  useTitle(title)
  return <header className="page-head"><div><h1>{title}{count && <span className="count">{count}</span>}</h1>{sub && <p>{sub}</p>}</div><div className="actions">{children}</div></header>
}
export const Facts = ({ items, square }) => <dl className={`facts${square ? ' square' : ''}`}>{items.map(([Icon, label, value, ok]) => <div key={label}><span aria-hidden><Icon size={16} /></span><div><dt>{label}</dt><dd>{ok !== undefined && value !== '-' && <i className={ok ? 'ok' : 'bad'} title={ok ? "Me'yorda" : "Me'yordan tashqarida"} />}{value}</dd></div></div>)}</dl>
export const Card = ({ title, action, children, className = '' }) => (
  <section className={`card ${className}`}>{(title || action) && <div className="card-head"><h2>{title}</h2>{action}</div>}{children}</section>
)
export const Stat = ({ icon: Icon, label, value, note, tone = 'blue' }) => (
  <div className={`card stat ${tone}`}><span className={`stat-icon ${tone}`}><Icon size={19} aria-hidden /></span><div><p>{label}</p><strong>{value}</strong>{note && <small>{note}</small>}</div></div>
)
const COLORS = { blue: '#2E37A4', orange: '#E04F16', cyan: '#06AED4', teal: '#0E9384' }
export const TrendCard = ({ icon: Icon, label, value, change, series, tone = 'blue', good = 1 }) => (
  <div className={`card trend ${tone}`}>
    <svg className="deco" viewBox="0 0 120 124" aria-hidden><path d="M0 0H62L108 124H0z" opacity=".5" /><path d="M0 0H40L62 70 0 96z" opacity=".5" /></svg>
    <div className="trend-top"><span className={`stat-icon round ${tone}`}><Icon size={20} aria-hidden /></span>
      <div>{change !== null && <span className={`pill ${change * good >= 0 ? 'up' : 'down'}`}>{change > 0 ? '+' : ''}{change}%</span>}<small>oxirgi 7 kunda</small></div></div>
    <p>{label}</p><div className="trend-value"><strong>{value}</strong><Spark series={series} color={COLORS[tone]} kind={{ blue: 'accent', orange: 'area', cyan: 'bars', teal: 'area' }[tone]} /></div>
  </div>
)

// Uch nuqtali menyu. items: [nomi, amal, xavfli]
export function Kebab({ items, label = 'Amallar', text }) {
  const [at, setAt] = useState(null)
  const box = useRef(null)
  const list = items.filter(Boolean)
  useEffect(() => {
    if (!at) return
    const close = (e) => { if (e.type !== 'keydown' ? !box.current?.contains(e.target) : e.key === 'Escape') setAt(null) }
    const events = ['pointerdown', 'keydown', 'scroll']
    events.forEach((n) => addEventListener(n, close, true))
    return () => events.forEach((n) => removeEventListener(n, close, true))
  }, [at])
  if (!list.length) return null
  const open = (e) => { const r = e.currentTarget.getBoundingClientRect(); setAt(at ? null : { right: innerWidth - r.right, ...(r.bottom + 44 * list.length + 20 > innerHeight ? { bottom: innerHeight - r.top + 4 } : { top: r.bottom + 4 }) }) }
  return <span className="kebab" ref={box} onClick={(e) => e.stopPropagation()}><button type="button" className={text ? 'btn light' : 'icon-btn small'} aria-label={text ? undefined : label} aria-expanded={!!at} onClick={open}>{text ? <>{text}<ChevronDown size={14} aria-hidden /></> : <MoreVertical size={15} aria-hidden />}</button>
    {at && <span className="menu" style={at}>{list.map(([name, run, danger]) => <button key={name} type="button" className={danger ? 'danger' : ''} onClick={() => { setAt(null); run() }}>{name}</button>)}</span>}</span>
}

// Ro'yxatni sahifalarga bo'ladi: [shu sahifadagi qatorlar, pastki panel]
export function usePages(rows, reset) {
  const [size, setSize] = useState(10)
  const [page, setPage] = useState(0)
  useEffect(() => setPage(0), [size, reset])
  const pages = Math.max(1, Math.ceil(rows.length / size)), at = Math.min(page, pages - 1)
  return [rows.slice(at * size, (at + 1) * size), rows.length > 10 && <Pager key="pager" page={at} pages={pages} onPage={setPage} size={size} onSize={setSize} />]
}
export function Pager({ page, pages, onPage, size, onSize, total }) {
  const numbers = [...new Set([0, page - 1, page, page + 1, pages - 1])].filter((n) => n >= 0 && n < pages)
  return (
    <div className="pager">{onSize ? <label>Ko'rsatish <span className="select"><select value={size} onChange={(e) => onSize(Number(e.target.value))}>{[10, 25, 50].map((n) => <option key={n}>{n}</option>)}</select><ChevronDown size={14} aria-hidden /></span> ta natija</label> : <label>{num(total)} ta yozuv</label>}
      <nav aria-label="Sahifalar"><button type="button" aria-label="Oldingi" disabled={!page} onClick={() => onPage(page - 1)}><ArrowLeft size={15} /></button>
        {numbers.map((n, i) => <span key={n}>{i > 0 && n - numbers[i - 1] > 1 && <i>...</i>}<button type="button" aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{n + 1}</button></span>)}
        <button type="button" aria-label="Keyingi" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}><ArrowRight size={15} /></button></nav></div>
  )
}
export const Empty = ({ children }) => <div className="empty"><Inbox size={28} aria-hidden /><p>{children}</p></div>

export function Loaded({ state, children, empty }) {
  if (state.error && state.data === undefined) return <div className="empty error"><AlertTriangle size={28} aria-hidden /><p>{state.error.message}</p><Button kind="light" small onClick={state.reload}>Qayta urinish</Button></div>
  if (state.data === undefined) return <div className="skeleton" aria-label="Yuklanmoqda"><i /><i /><i /></div>
  if (empty && Array.isArray(state.data) && !state.data.length) return <Empty>{empty}</Empty>
  return children(state.data)
}

// Jadval joyiga sig'masa, har bir qator alohida kartochka bo'lib chiqadi, ustun nomi data-th dan olinadi.
// Tahlil natijalari (.results) telefonda ham ixcham jadval bo'lib qoladi.
function fit(table) {
  const wrap = table.parentElement
  if (!wrap.clientWidth || wrap.closest('.results')) return
  wrap.classList.remove('cards', 'wide')
  if (!matchMedia('(max-width: 640px)').matches && table.scrollWidth <= wrap.clientWidth + 1) return
  wrap.classList.add('cards')
  wrap.classList.toggle('wide', wrap.clientWidth >= 560)
}
export const Table = ({ head, children }) => {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const names = [...ref.current.tHead.rows[0].cells].map((c) => c.textContent)
    for (const row of ref.current.tBodies[0].rows) if (row.cells.length === names.length) [...row.cells].forEach((c, i) => { if (c.dataset.th !== names[i]) c.dataset.th = names[i] })
    fit(ref.current)
  })
  useEffect(() => {
    let width = 0
    const watch = new ResizeObserver(([entry]) => { const next = Math.round(entry.contentRect.width); if (next !== width && ref.current) { width = next; fit(ref.current) } })
    watch.observe(ref.current.parentElement)
    return () => watch.disconnect()
  }, [])
  return <div className="table-wrap"><table ref={ref}><thead><tr>{head.map((h, i) => <th key={i} className={h?.right ? 'right' : undefined}>{h?.right ?? h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
}
// sub: kompyuterda shu bo'limlar yon menyuda turadi, shuning uchun tepada takrorlanmaydi.
export const Tabs = ({ value, onChange, options, sub }) => (
  <div className={`tabs${sub ? ' sub' : ''}`} role="tablist">{options.map(([key, label, count]) => (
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
export function Form({ fields, initial, onSubmit, onCancel, submit = 'Saqlash', children }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, initial?.[f.name] ?? f.value ?? ''])))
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
                    : <input type={f.type ?? 'text'} min={f.min} max={f.max} step={f.step} autoComplete={f.type === 'password' ? 'new-password' : 'off'} list={f.suggest && `${id}-list`} {...props} />}
              {f.suggest && <datalist id={`${id}-list`}>{f.suggest.map((x) => <option key={x} value={x} />)}</datalist>}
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
  const print = (node) => {
    flushSync(() => setSheet(node))
    if (globalThis.MedApp) { globalThis.MedApp.print('Med Soft'); setTimeout(() => setSheet(null), 60e3) } else { window.print(); setSheet(null) }
  }
  const portal = sheet && createPortal(
    <div className="print-sheet"><div className="print-head"><b>{settings.clinicName}</b><span>{[settings.address, settings.phone].filter(Boolean).join(', ')}</span></div>{sheet}</div>, document.body)
  return [print, portal]
}

export const LanguageSelect = () => <span className="select language"><Globe size={15} aria-hidden /><select aria-label="Til" value={lang()} onChange={(e) => setLang(e.target.value)}>{Object.entries(LANGS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select><ChevronDown size={14} aria-hidden /></span>
