import { Component } from 'react'
import { RotateCw, TriangleAlert } from 'lucide-react'
import { Button } from './ui.jsx'

// Dastur yangilanganda ochiq oynada eski fayllar qolmaydi: sahifa o'zi bir marta qayta yuklanadi.
const LAST = 'med-soft-reload'
export function refresh() {
  let last = 0
  try { last = Number(sessionStorage.getItem(LAST)); sessionStorage.setItem(LAST, Date.now()) } catch { return false }
  if (Date.now() - last < 20e3) return false
  location.reload()
  return true
}
addEventListener('vite:preloadError', (e) => { if (refresh()) e.preventDefault() })

// Bitta sahifada xato chiqsa, butun dastur yopilib qolmaydi: menyu joyida turadi, sahifani qayta ochish mumkin.
export class Guard extends Component {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  componentDidUpdate(before) { if (this.state.broken && before.at !== this.props.at) this.setState({ broken: false }) }
  render() {
    if (!this.state.broken) return this.props.children
    return <div className="empty error" role="alert"><TriangleAlert size={28} aria-hidden /><p>Sahifa ochilmadi. Ma'lumotlar saqlangan</p><Button kind="light" icon={RotateCw} onClick={() => location.reload()}>Qayta ochish</Button></div>
  }
}
