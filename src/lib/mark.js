// "Qildim" bir marta bosiladi. Adashib bosilgan bo'lsa, pastdagi xabardan qaytariladi.
import { send } from './client.js'

let show = () => {}
export const onMarked = (run) => { show = run }

async function run(action, params, text, undo) {
  try {
    await send(action, params)
    navigator.vibrate?.(40)
    show({ text, undo })
  } catch (e) { show({ text: e.message, bad: true }) }
}
export const markDone = (d) => run('injections.mark', { id: d.id, status: 'done' }, d.patient ? `${d.patient}: ukol qilindi` : 'Ukol qilindi', () => run('injections.unmark', { id: d.id }, 'Belgi qaytarildi'))
export const markTask = (x) => run('tasks.mark', { id: x.id, done: true }, `Bajarildi: ${x.title}`, () => run('tasks.mark', { id: x.id, done: false }, 'Belgi qaytarildi'))
