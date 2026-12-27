// Android ilovasi (mobile/) bilan ko'prik. Oddiy brauzerda `native` bo'lmaydi.
import { useEffect, useState } from 'react'
import { useData } from './client.js'
import { getSound } from './alarm.js'
import { lang } from './i18n.js'

export const native = globalThis.MedApp ?? null

// Ukol jadvalini telefonga berib turadi. Jiringlashni telefonning o'zi bajaradi, shuning uchun ilova yopiq bo'lsa ham ishlaydi.
export function NativeSync() {
  const { data } = useData('app.sync', {}, 10e3, true)
  useEffect(() => { if (data) native.sync(JSON.stringify({ ...data, sound: getSound(), lang: lang() })) }, [data])
  const role = data?.role
  useEffect(() => { if (role) native.firstRun(role) }, [role])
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
