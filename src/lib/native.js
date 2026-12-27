// Android ilovasi (mobile/) bilan ko'prik. Oddiy brauzerda `native` bo'lmaydi.
import { useEffect, useState } from 'react'
import { useData } from './client.js'
import { getLevel, getSound } from './alarm.js'
import { lang } from './i18n.js'
import { markDone } from './mark.js'

export const native = globalThis.MedApp ?? null
// Ilovaning veb-sayti (ilova.html): doktor va hamshira uchun shu ilovaning o'zi, istalgan brauzerda.
export const webapp = document.documentElement.classList.contains('webapp')

// Ukol jadvalini telefonga berib turadi. Jiringlashni telefonning o'zi bajaradi, shuning uchun ilova yopiq bo'lsa ham ishlaydi.
export function NativeSync() {
  const { data } = useData('app.sync', {}, 10e3, true)
  useEffect(() => { if (data) native.sync(JSON.stringify({ ...data, sound: getSound(), volume: getLevel(), lang: lang() })) }, [data])
  const role = data?.role
  useEffect(() => { if (role) native.firstRun(role) }, [role])
  // Telefon eslatmasidagi "Qildim" bosilganda ilova ochiladi va ukol shu yerda belgilanadi.
  useEffect(() => {
    if (!data || !native.takeDone) return
    const run = () => { const id = Number(native.takeDone()); if (id) markDone({ id, patient: data.doses.find((d) => d.id === id)?.patient ?? '' }) }
    run(); addEventListener('med-done', run)
    return () => removeEventListener('med-done', run)
  }, [data])
  return null
}

// Telefon ovozli eslatmaga ruxsat berganmi. Ruxsat sozlamadan qaytganda qayta tekshiriladi.
export function useAlertsReady() {
  const [ready, setReady] = useState(() => !native || native.alertsReady())
  useEffect(() => {
    if (!native) return
    const timer = setInterval(() => setReady(native.alertsReady()), 2000)
    return () => clearInterval(timer)
  }, [])
  return ready
}
