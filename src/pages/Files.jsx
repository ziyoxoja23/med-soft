import { useEffect, useRef, useState } from 'react'
import { Camera, Download, ExternalLink, FileSpreadsheet, FileText, ScanLine, Trash2, X } from 'lucide-react'
import { FILES, FILE_LIMIT, FILE_TYPES } from '../../core/schema.js'
import { EMBEDDED, readFile, send, upload } from '../lib/client.js'
import { stamp } from '../lib/format.js'
import { native } from '../lib/native.js'
import { Badge, Button, Card, Empty, Form, Modal, useConfirm } from '../ui.jsx'

const typeOf = (name) => name.split('.').at(-1).toLowerCase()
const isImage = (type) => FILE_TYPES[type]?.startsWith('image/')
const weight = (bytes) => (bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`)
const dataUrl = (blob) => new Promise((done, failed) => { const r = new FileReader(); r.onload = () => done(r.result); r.onerror = () => failed(r.error); r.readAsDataURL(blob) })

// Ro'yxatda ko'rinadigan kichik rasm. Asl fayl o'zgarmaydi.
async function thumbnail(file) {
  if (!isImage(typeOf(file.name))) return ''
  try {
    const image = await createImageBitmap(file), scale = Math.min(1, 280 / Math.max(image.width, image.height))
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(image.width * scale)), height: Math.max(1, Math.round(image.height * scale)) })
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
    image.close()
    return canvas.toDataURL('image/jpeg', 0.7)
  } catch { return '' }
}

export function FileForm({ patientId, order, orders = [], onClose }) {
  const input = useRef(null)
  const [progress, setProgress] = useState('')
  const sent = useRef(new Set())
  const open = orders.filter((o) => o.status !== 'cancelled')
  const pick = (value, set) => (
    <div className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); set([...value, ...e.dataTransfer.files]) }}>
      <button type="button" className="btn light" onClick={() => input.current.click()}><Camera size={16} aria-hidden />Fayl tanlash yoki suratga olish</button>
      <input ref={input} type="file" multiple hidden accept={Object.keys(FILE_TYPES).map((t) => `.${t}`).join()} onChange={(e) => { set([...value, ...e.target.files]); e.target.value = '' }} />
      <small>Rasm, PDF, DICOM, Word yoki Excel. Bittasi 30 MB gacha</small>
      {value.length > 0 && <ul>{value.map((f, i) => <li key={i}><span>{f.name}</span><small>{weight(f.size)}</small><button type="button" className="icon-btn small" aria-label="Olib tashlash" onClick={() => set(value.filter((_, j) => j !== i))}><X size={14} /></button></li>)}</ul>}
    </div>
  )
  return <Modal title="Hujjat yuklash" onClose={onClose}><Form submit="Yuklash" onCancel={onClose} fields={[
    { name: 'files', label: 'Fayllar', type: 'custom', span: 'full', value: [], render: pick },
    { name: 'kind', label: 'Turi', type: 'select', value: order ? 'lab' : 'xray', options: Object.entries(FILES) },
    ...(open.length ? [{ name: 'orderId', label: 'Qaysi tahlilga tegishli', type: 'select', options: [['', 'Tanlanmagan'], ...open.map((o) => [o.id, o.name])] }] : []),
    { name: 'note', label: 'Izoh', span: 'full', placeholder: "Ko'krak qafasi, to'g'ri proyeksiya" }]}
    onSubmit={async ({ files, kind, note, orderId }) => {
      if (!files.length) throw new Error('Avval faylni tanlang')
      const wrong = files.find((f) => !Object.hasOwn(FILE_TYPES, typeOf(f.name)))
      if (wrong) throw new Error('Bu turdagi fayl qabul qilinmaydi. Rasm, PDF, DICOM, Word yoki Excel yuklang')
      if (files.some((f) => f.size > FILE_LIMIT)) throw new Error("Fayl juda katta. Eng ko'pi 30 MB")
      try {
        for (const [i, file] of files.entries()) {
          if (sent.current.has(file)) continue // aloqa uzilib qayta bosilganda ikki marta yuklanmaydi
          setProgress(`${i + 1} / ${files.length}`)
          await upload({ patientId, orderId: order?.id ?? (Number(orderId) || null), kind, note, name: file.name, thumb: await thumbnail(file) }, file)
          sent.current.add(file)
        }
      } finally { setProgress('') }
      onClose()
    }}>{progress && <p className="muted" role="status">Yuklanmoqda: {progress}</p>}</Form></Modal>
}

function Viewer({ file, onClose }) {
  const [state, setState] = useState({})
  const type = FILE_TYPES[file.type]
  useEffect(() => {
    let off = false, url
    readFile(file.id).then(async (raw) => {
      const blob = new Blob([raw], { type }), data = isImage(file.type) || native ? await dataUrl(blob) : null
      if (off) return
      url = URL.createObjectURL(blob)
      setState({ url, data })
    }).catch((error) => { if (!off) setState({ error: error.message }) })
    return () => { off = true; if (url) URL.revokeObjectURL(url) }
  }, [file.id])
  const save = () => Object.assign(document.createElement('a'), { href: state.url, download: file.name }).click()
  return (
    <Modal wide title={file.name} onClose={onClose}>
      <p className="muted"><span>{FILES[file.kind]}</span>, {stamp(file.createdAt)}, {file.author}{file.note && `. ${file.note}`}</p>
      <div className="viewer">
        {state.error ? <p className="form-error" role="alert">{state.error}</p> : !state.url ? <p className="muted">Yuklanmoqda</p>
          : isImage(file.type) ? <img src={state.data} alt={file.name} />
            : EMBEDDED ? <Empty>Bu sinov sahifasida faqat rasm ochiladi. Klinika serverida bu fayl ham ochiladi</Empty>
              : file.type === 'pdf' && !native ? <iframe src={state.url} title={file.name} />
                : <Empty>Bu fayl alohida dasturda ochiladi</Empty>}
      </div>
      {state.url && !EMBEDDED && <div className="form-foot">{native ? <Button icon={ExternalLink} onClick={() => native.openFile(file.name, type, state.data.slice(state.data.indexOf(',') + 1))}>Boshqa ilovada ochish</Button> : <Button icon={Download} onClick={save}>Yuklab olish</Button>}</div>}
    </Modal>
  )
}

export function FileList({ files, empty, bare }) {
  const [shown, setShown] = useState(null)
  const [ask, dialog] = useConfirm()
  if (!files.length) return bare ? null : <Card><Empty>{empty}</Empty></Card>
  const Icon = (type) => (type === 'dcm' ? ScanLine : type.startsWith('xls') ? FileSpreadsheet : FileText)
  return (
    <>
      {dialog}
      <ul className="files">{files.map((f) => { const Sign = Icon(f.type); return (
        <li key={f.id}><button type="button" onClick={() => setShown(f)}><span className="thumb">{f.thumb ? <img src={f.thumb} alt="" /> : <><Sign size={34} aria-hidden /><small>{f.type.toUpperCase()}</small></>}</span><b>{f.name}</b><Badge tone="blue">{FILES[f.kind]}</Badge><small>{stamp(f.createdAt)}, {weight(f.size)}</small><small>{f.author}</small>{f.note && <small>{f.note}</small>}</button>
          {f.mine && <button type="button" className="icon-btn small" aria-label="O'chirish" onClick={() => ask(`${f.name} o'chirilsinmi? Uni qaytarib bo'lmaydi.`, "Ha, o'chirilsin", () => send('files.remove', { id: f.id }))}><Trash2 size={14} /></button>}</li>) })}</ul>
      {shown && <Viewer file={shown} onClose={() => setShown(null)} />}
    </>
  )
}
