import { useState } from 'react'
import { BellRing, Download, Share, Smartphone, SquarePlus, X } from 'lucide-react'
import { CHROME_IOS, IOS, installed, useInstall, usePush } from './lib/install.js'
import { Button, Modal } from './ui.jsx'

const STEPS = [
  [Share, CHROME_IOS ? 'Chrome tepasidagi manzil qatorida "Ulashish" belgisini bosing' : 'Brauzerdagi "Ulashish" belgisini bosing'],
  [SquarePlus, 'Ro\'yxatni pastga suring va "На экран Домой" (Add to Home Screen) ni tanlang'],
  [Download, 'O\'ngda tepadagi "Добавить" (Add) ni bosing'],
]
const Steps = () => <ol className="steps">{STEPS.map(([Icon, text]) => <li key={text}><Icon size={22} aria-hidden /><span>{text}</span></li>)}</ol>

// Kirish sahifasi va sozlamalardagi karta.
export function InstallCard() {
  const { show, run } = useInstall()
  if (!show) return null
  return (
    <section className="card install"><h2>Telefonga o'rnatish</h2><p className="muted">Bosh ekranda belgisi turadi va ilovadek to'liq ekranda ochiladi</p>
      {run ? <Button icon={Download} onClick={run}>O'rnatish</Button> : IOS ? <Steps /> : <><p>Telefonda Chrome orqali shu manzilni oching:</p><code>{location.href.split('#')[0]}</code></>}
    </section>
  )
}

const LATER = 'med-soft-install-later'
const hidden = () => { try { return Number(localStorage.getItem(LATER)) > Date.now() } catch { return false } }
// Eslatma sahifasidagi qator: avval o'rnatish, keyin eslatmaga ruxsat.
export function AppPermits() {
  const { show, run } = useInstall(), [push, allow] = usePush(), [open, setOpen] = useState(false), [closed, setClosed] = useState(hidden)
  if (push === 'ask' && (!IOS || installed())) return <button type="button" className="permit" onClick={allow}><BellRing size={22} aria-hidden /><span><b>Eslatma hali yoqilmagan</b><small>Yoqilsa, ilova yopiq bo'lsa ham ukol vaqtida xabar keladi</small></span></button>
  if (push === 'off') return <p className="permit"><BellRing size={22} aria-hidden /><span><b>Eslatmaga ruxsat berilmagan</b><small>Telefon sozlamalaridan Med Soft uchun xabarnomalarni yoqing</small></span></p>
  if (!show || closed || !(run || IOS)) return null
  const later = () => { try { localStorage.setItem(LATER, Date.now() + 7 * 864e5) } catch { /* faqat shu safar */ } setClosed(true) }
  return <>
    <div className="permit offer"><button type="button" onClick={run ?? (() => setOpen(true))}><Smartphone size={22} aria-hidden /><span><b>Telefonga o'rnating</b><small>Bosh ekrandan bir bosishda ochiladi</small></span></button><button type="button" className="icon-btn" aria-label="Keyinroq" onClick={later}><X size={18} /></button></div>
    {open && <Modal title="Telefonga o'rnatish" onClose={() => setOpen(false)}><Steps /></Modal>}
  </>
}
