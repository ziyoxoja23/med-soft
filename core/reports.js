// Hisobotlar: tushum, chiqim, foyda va zarar, qabullar, bemorlar. finance.js ichida ishlaydi.
import { INCOMES } from './schema.js'
import { addDays, diffMinutes, today } from './time.js'

const MONEY = ['accountant', 'ceo', 'admin'], CHIEFS = ['ceo', 'admin']

export function reportActions({ store, tools, report, lastMonths }) {
  const { nameMap, range } = tools
  const sum = (rows, key = 'amount') => rows.reduce((n, r) => n + (r[key] ?? 0), 0)
  const change = (now, before) => (before > 0 ? Math.round(((now - before) / before) * 100) : null)
  // Tanlangan davr va undan oldingi xuddi shuncha kun: kartalardagi foiz shu ikkisini solishtiradi.
  const periods = (p) => {
    const { from, to, where } = range(p), days = Math.round(diffMinutes(`${to}T00:00:00`, `${from}T00:00:00`) / 1440) + 1
    return { from, to, where, days, before: { from: addDays(from, -days), to: addDays(from, -1) }, whereBefore: { createdAt: { gte: addDays(from, -days), lte: `${addDays(from, -1)}T23:59:59` } } }
  }
  const spark = (rows, key, { from, days }) => { // davrni 6 bo'lakka bo'lib, har biridagi soni
    const step = Math.max(1, Math.ceil(days / 6)), slots = Array(Math.min(6, Math.ceil(days / step))).fill(0)
    for (const r of rows) { const at = Math.floor(diffMinutes(`${r[key].slice(0, 10)}T00:00:00`, `${from}T00:00:00`) / 1440 / step); if (slots[at] !== undefined) slots[at]++ }
    return slots
  }
  return {
    'reports.income': [MONEY, (u, p) => {
      const { where, whereBefore } = periods(p), patients = nameMap('patients'), doctors = nameMap('users'), invoices = new Map(store.all('invoices').map((i) => [i.id, i]))
      const payments = store.all('payments', where), earlier = store.all('payments', whereBefore)
      const of = (rows, sources) => sum(rows.filter((x) => !sources || sources.includes(invoices.get(x.invoiceId)?.source ?? 'service')))
      const total = of(payments), card = (key, sources) => { const amount = of(payments, sources); return { key, amount, share: total > 0 ? Math.round((amount / total) * 100) : 0, change: change(amount, of(earlier, sources)) } }
      const about = (i) => ({ name: i?.items.map((x) => x.name).join(', ') ?? '', source: i?.source ?? 'service', doctor: doctors.get(i?.doctorId) ?? null })
      const open = store.all('invoices', where).filter((i) => ['unpaid', 'partial'].includes(i.status))
      return {
        cards: [card('total'), card('appointment', ['appointment']), card('pharmacy', ['pharmacy', 'injection']), card('lab', ['lab'])],
        rows: [
          ...payments.map((x) => ({ id: `p${x.id}`, at: x.createdAt, amount: x.amount, method: x.method, invoiceId: x.invoiceId, patientId: x.patientId, patient: patients.get(x.patientId), status: x.amount < 0 ? 'back' : 'paid', ...about(invoices.get(x.invoiceId)) })),
          ...open.map((i) => ({ id: `i${i.id}`, at: i.createdAt, amount: i.total - i.paid, method: null, invoiceId: i.id, patientId: i.patientId, patient: patients.get(i.patientId), status: 'waiting', ...about(i) })),
        ].sort((a, b) => b.at.localeCompare(a.at)),
      }
    }],
    'reports.expenses': [MONEY, (u, p) => {
      const { where, whereBefore } = periods(p), users = nameMap('users')
      const rows = store.all('expenses', where), earlier = store.all('expenses', whereBefore), total = sum(rows)
      const of = (list, key) => sum(list.filter((x) => x.category === key))
      const top = [...new Set(rows.map((x) => x.category))].sort((a, b) => of(rows, b) - of(rows, a)).slice(0, 3)
      return {
        cards: [{ key: 'total', amount: total, share: total > 0 ? 100 : 0, change: change(total, sum(earlier)) }, ...top.map((key) => ({ key, amount: of(rows, key), share: Math.round((of(rows, key) / total) * 100), change: change(of(rows, key), of(earlier, key)) }))],
        rows: rows.reverse().map((x) => ({ id: x.id, at: x.createdAt, category: x.category, note: x.note, amount: x.amount, method: x.method || 'cash', author: users.get(x.createdBy), person: users.get(x.userId) ?? null })),
      }
    }],
    // Oxirgi olti oy ustun-ustun: kirim turlari, xarajat turlari, har oyning natijasi.
    'reports.profit': [MONEY, () => {
      const invoices = new Map(store.all('invoices').map((i) => [i.id, i])), months = lastMonths(today().slice(0, 7), 6).map((m) => report(m))
      const line = (key, value) => { const cells = months.map(value); return { key, cells, total: cells.reduce((a, b) => a + b, 0) } }
      const income = Object.keys(INCOMES).map((key) => line(key, (m) => sum(m.payments.filter((x) => (invoices.get(x.invoiceId)?.source ?? 'service') === key))))
      const kinds = [...new Set(months.flatMap((m) => m.spent.map((x) => x.category)))]
      const expense = [line('salary', (m) => m.total.gross), line('social', (m) => m.total.social), ...kinds.map((key) => line(key, (m) => sum(m.spent.filter((x) => x.category === key))))]
      return { months: months.map((m) => m.month), income: income.filter((l) => l.cells.some(Boolean)), expense: expense.filter((l) => l.cells.some(Boolean)), totals: { income: line('income', (m) => m.income), expense: line('expense', (m) => m.expense), profit: line('profit', (m) => m.profit) } }
    }],
    'reports.appointments': [CHIEFS, (u, p) => {
      const t = periods(p), patients = new Map(store.all('patients').map((x) => [x.id, x])), doctors = new Map(store.all('users').map((x) => [x.id, x]))
      const rows = store.all('appointments', { date: { gte: t.from, lte: t.to } }), earlier = store.all('appointments', { date: { gte: t.before.from, lte: t.before.to } })
      const card = (key, test) => { const list = rows.filter(test); return { key, count: list.length, change: change(list.length, earlier.filter(test).length), series: spark(list, 'date', t) } }
      return {
        cards: [card('all', () => true), card('done', (a) => a.status === 'done'), card('cancelled', (a) => a.status === 'cancelled'), card('waiting', (a) => ['waiting', 'in_progress'].includes(a.status))],
        rows: rows.map((a) => { const d = doctors.get(a.doctorId), who = patients.get(a.patientId); return { id: a.id, date: a.date, time: a.time, patientId: a.patientId, patient: who.name, invoiceId: a.invoiceId ?? null, doctorId: a.doctorId, doctor: d.name, specialty: d.specialty, room: d.room, status: a.status } })
          .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`)),
      }
    }],
    'reports.patients': [CHIEFS, (u, p) => {
      const t = periods(p), users = nameMap('users'), all = store.all('patients'), visits = Map.groupBy(store.all('appointments').filter((a) => a.status !== 'cancelled'), (a) => a.patientId)
      const owed = Map.groupBy(store.all('invoices').filter((i) => ['unpaid', 'partial'].includes(i.status)), (i) => i.patientId)
      const seen = (from, to) => all.filter((x) => visits.get(x.id)?.some((a) => a.date >= from && a.date <= to)), born = (from, to) => all.filter((x) => x.createdAt.slice(0, 10) >= from && x.createdAt.slice(0, 10) <= to)
      const again = (from, to) => seen(from, to).filter((x) => visits.get(x.id).length > 1)
      const card = (key, value) => ({ key, count: value(t.from, t.to).length, change: change(value(t.from, t.to).length, value(t.before.from, t.before.to).length) })
      const people = new Set([...born(t.from, t.to), ...seen(t.from, t.to)])
      return {
        cards: [{ key: 'total', count: all.length, change: null }, card('new', born), card('seen', seen), card('again', again)],
        rows: [...people].map((x) => {
          const list = (visits.get(x.id) ?? []).toSorted((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`)), last = list.find((a) => a.date <= today())
          return { id: x.id, name: x.name, cardNo: x.cardNo, birth: x.birth, gender: x.gender, phone: x.phone, doctor: users.get(last?.doctorId) ?? null, last: last?.date ?? null, visits: list.length, debt: (owed.get(x.id) ?? []).reduce((n, i) => n + i.total - i.paid, 0) }
        }).sort((a, b) => (b.last ?? '').localeCompare(a.last ?? '')),
      }
    }],
  }
}
