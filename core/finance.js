// Moliya: oylik hisoblash, oy yakuni, kassani topshirish, qarzlar. api.js ichida ishlaydi.
import { EXPENSES, INCOMES, METHODS } from './schema.js'
import { reportActions } from './reports.js'
import { addDays, now, today, weekday } from './time.js'

const FINANCE = ['accountant', 'ceo', 'admin'], KEEPERS = ['accountant', 'ceo'], DRAWER = ['cashier', ...KEEPERS]
const SHIFTS = ['doctor', 'nurse'] // ish kuni hisobga olinadigan lavozimlar
const TAXES = { incomeTax: 12, socialTax: 12 } // CEO o'zgartirmaguncha: daromad solig'i va ijtimoiy soliq, foizda
export const RATES = ['salary', 'share', 'shareOrders', 'perShift', 'perDose']

export function financeActions({ store, tools }) {
  const { fail, str, int, oneOf, need, notify, byRole, nameMap, range } = tools
  const sum = (rows, key = 'amount') => rows.reduce((n, r) => n + (r[key] ?? 0), 0)
  const monthOf = (value) => (/^20\d\d-(0[1-9]|1[0-2])$/.test(value ?? '') && value <= today().slice(0, 7) ? value : fail("Oy noto'g'ri"))
  const bounds = (month) => { const next = addDays(`${month}-28`, 4).slice(0, 7); return { from: `${month}-01`, to: addDays(`${next}-01`, -1) } }
  const during = ({ from, to }) => ({ gte: from, lte: `${to}T23:59:59` })
  const taxes = () => Object.fromEntries(Object.entries(TAXES).map(([key, value]) => { const row = store.all('settings', { key })[0]; return [key, row ? Number(row.value) : value] }))
  const invoicesById = () => new Map(store.all('invoices').map((i) => [i.id, i]))
  const cut = (amount, percent) => Math.round((amount * percent) / 100)

  // Tasdiqlangan oy payrolls jadvalidan o'qiladi, tasdiqlanmagani har safar qaytadan hisoblanadi.
  const payroll = (month, only) => {
    const { from, to } = bounds(month), when = during({ from, to }), saved = store.all('payrolls', { month }), rate = taxes()
    const spent = store.all('expenses', { month }), changes = store.all('payAdjust', { month })
    const invoices = saved.length ? null : invoicesById(), payments = saved.length ? [] : store.all('payments', { createdAt: when })
    const given = saved.length ? [] : store.all('injections', { status: 'done', doneAt: when }), marks = saved.length ? [] : store.all('attendance', { date: { gte: from, lte: to } })
    const last = to < today() ? to : today(), closable = addDays(to, -5) <= today()
    // Oy o'rtasida belgilangan oylik o'tgan kunlarga bo'linadi, oy oxirida to'liq bo'ladi.
    const days = Number(to.slice(8)), gone = closable ? days : Number(today().slice(8))
    const parts = (u) => {
      const own = (sources) => sum(payments.filter((p) => { const i = invoices.get(p.invoiceId); return i?.doctorId === u.id && sources.includes(i.source) }))
      const list = []
      if (u.salary) list.push({ key: 'salary', base: gone, rate: days, amount: Math.round((u.salary * gone) / days) })
      if (u.share) { const base = own(['appointment']); list.push({ key: 'share', base, rate: u.share, amount: cut(base, u.share) }) }
      if (u.shareOrders) { const base = own(['injection', 'lab']); list.push({ key: 'shareOrders', base, rate: u.shareOrders, amount: cut(base, u.shareOrders) }) }
      if (u.perShift && SHIFTS.includes(u.role)) {
        let days = 0
        for (let d = u.createdAt.slice(0, 10) > from ? u.createdAt.slice(0, 10) : from; d <= last; d = addDays(d, 1)) if (marks.filter((m) => m.userId === u.id && m.date === d).at(-1)?.here ?? (!u.workDays?.length || u.workDays.includes(weekday(d)))) days++
        list.push({ key: 'perShift', base: days, rate: u.perShift, amount: days * u.perShift })
      }
      if (u.perDose) { const count = given.filter((d) => d.doneBy === u.id).length; list.push({ key: 'perDose', base: count, rate: u.perDose, amount: count * u.perDose }) }
      return list
    }
    const rows = store.all('users').filter((u) => (!only || u.id === only) && u.createdAt.slice(0, 10) <= to).map((u) => {
      const kept = saved.find((s) => s.userId === u.id), adjusts = changes.filter((x) => x.userId === u.id), paid = spent.filter((x) => x.userId === u.id)
      const about = { id: u.id, name: u.name, role: u.role, specialty: u.specialty, active: u.active, rates: Object.fromEntries(RATES.map((k) => [k, u[k] ?? 0])), adjusts, payments: paid }
      const calc = kept ?? (() => {
        // Tasdiqlangan oyda ro'yxatda bo'lmagan odamga keyin oylik yozilmaydi.
        const list = saved.length ? [] : parts(u), bonus = sum(adjusts.filter((x) => x.kind === 'bonus')), fine = sum(adjusts.filter((x) => x.kind === 'fine'))
        const gross = sum(list) + bonus, tax = Math.max(0, cut(gross, rate.incomeTax))
        return { parts: list, bonus, fine, gross, tax, social: Math.max(0, cut(gross, rate.socialTax)), net: gross - tax - fine }
      })()
      const { parts: list, bonus, fine, gross, tax, social, net } = calc
      return { ...about, parts: list, bonus, fine, gross, tax, social, net, paid: sum(paid), left: net - sum(paid) }
    }).filter((r) => only || r.gross || r.paid || r.fine || (r.active && !['ceo', 'admin'].includes(r.role)))
    const head = saved[0]
    return { month, from, to, approved: !!head, approvedAt: head?.createdAt ?? null, approvedBy: head ? nameMap('users').get(head.createdBy) : null, closable: !head && closable, taxes: rate, rows, total: Object.fromEntries(['gross', 'tax', 'social', 'net', 'paid', 'left'].map((k) => [k, sum(rows, k)])) }
  }
  const openMonth = (month) => { if (store.all('payrolls', { month }).length) fail('Bu oy tasdiqlangan. Avval CEO oyni qayta ochsin', 409) }
  const spend = (u, fields) => store.insert('expenses', { note: '', userId: null, month: null, billId: null, createdBy: u.id, createdAt: now(), ...fields })

  const report = (month, invoices) => {
    const when = during(bounds(month)), payments = store.all('payments', { createdAt: when })
    const spent = store.all('expenses', { createdAt: when }).filter((x) => !x.userId), { total } = payroll(month)
    const income = sum(payments), other = sum(spent), staff = total.gross + total.social
    return { month, income, other, staff, expense: other + staff, profit: income - other - staff, payments, spent, total, invoices }
  }
  const lastMonths = (month, count) => { const list = [month]; while (list.length < count) list.unshift(addDays(`${list[0]}-01`, -1).slice(0, 7)); return list }

  // Kassadagi naqd pul: oxirgi topshirishda qolgani + keyingi naqd to'lovlar - keyingi naqd chiqimlar.
  // Hali birorta sanoq bo'lmasa, faqat bugungi pul hisoblanadi.
  const counted = (last, x, key) => x.createdAt < last.createdAt || (x.createdAt === last.createdAt && x.id <= last[key])
  const drawer = () => {
    const last = store.all('cashCounts').at(-1), flow = (name, key) => sum(store.all(name).filter((x) => (x.method || 'cash') === 'cash' && (last ? !counted(last, x, key) : x.createdAt.slice(0, 10) === today())))
    const income = flow('payments', 'paymentId'), out = flow('expenses', 'expenseId'), start = last ? last.counted - last.handed : 0
    return { first: !last, since: last?.createdAt ?? null, start, income, out, expected: start + income - out }
  }
  const debtors = () => {
    const patients = new Map(store.all('patients').map((p) => [p.id, p]))
    return Object.values(Object.groupBy(store.all('invoices').filter((i) => ['unpaid', 'partial'].includes(i.status)), (i) => i.patientId)).map((list) => {
      const p = patients.get(list[0].patientId)
      return { id: p.id, name: p.name, phone: p.phone, count: list.length, debt: list.reduce((n, i) => n + i.total - i.paid, 0), since: list.map((i) => i.createdAt).sort()[0] }
    }).sort((a, b) => b.debt - a.debt)
  }
  const openBills = () => store.all('bills').filter((b) => b.status === 'open')

  return {
    ...reportActions({ store, tools, report, lastMonths }),
    'finance.month': [FINANCE, (u, p) => {
      const month = monthOf(p.month), invoices = invoicesById(), now6 = lastMonths(month, 6).map((m) => report(m)), { payments, spent, ...r } = now6.at(-1)
      const people = debtors(), bills = openBills()
      return {
        ...r, sources: Object.keys(INCOMES).map((key) => ({ key, amount: sum(payments.filter((x) => (invoices.get(x.invoiceId)?.source ?? 'service') === key)) })).filter((x) => x.amount),
        methods: Object.keys(METHODS).map((key) => ({ key, amount: sum(payments.filter((x) => x.method === key)) })).filter((x) => x.amount),
        categories: Object.entries(Object.groupBy(spent, (x) => x.category)).map(([key, list]) => ({ key, amount: sum(list) })).sort((a, b) => b.amount - a.amount),
        months: now6.map(({ month: m, income, expense, profit }) => ({ month: m, income, expense, profit })),
        debt: sum(people, 'debt'), owed: bills.reduce((n, b) => n + b.amount - b.paid, 0), cash: drawer().expected,
      }
    }],
    'finance.debts': [[...FINANCE, 'cashier'], (u) => ({ patients: debtors(), bills: u.role === 'cashier' ? [] : openBills().map((b) => ({ ...b, left: b.amount - b.paid })).reverse() })],
    'finance.taxes': [['ceo'], (u, p) => {
      for (const key of Object.keys(TAXES)) {
        const value = String(int(p[key], 'Soliq foizi', { max: 50 })), row = store.all('settings', { key })[0]
        if (row) store.update('settings', row.id, { value }); else store.insert('settings', { key, value })
      }
    }, true],

    // ---- Oylik ----
    'payroll.list': [FINANCE, (u, p) => payroll(monthOf(p.month))],
    'payroll.mine': [Object.keys(tools.ROLES), (u, p) => { const { rows, ...rest } = payroll(monthOf(p.month), u.id); return { ...rest, total: undefined, row: rows[0] ?? null } }],
    'payroll.rates': [['ceo'], (u, p) => {
      const user = need('users', p.userId, 'Xodim')
      store.update('users', user.id, { salary: int(p.salary || 0, 'Oylik'), share: int(p.share || 0, 'Foiz', { max: 100 }), shareOrders: int(p.shareOrders || 0, 'Foiz', { max: 100 }), perShift: int(p.perShift || 0, 'Smena haqi'), perDose: int(p.perDose || 0, 'Ukol haqi') })
      return { ok: true }
    }, true],
    'payroll.adjust': [KEEPERS, (u, p) => {
      const user = need('users', p.userId, 'Xodim'), month = monthOf(p.month)
      openMonth(month)
      return store.insert('payAdjust', { userId: user.id, month, kind: oneOf(p.kind, { bonus: 1, fine: 1 }, 'Turi'), amount: int(p.amount, 'Summa', { min: 1 }), note: str(p.note, 'Sabab', { required: true, max: 200 }), createdBy: u.id, createdAt: now() })
    }, true],
    'payroll.unadjust': [KEEPERS, (u, p) => { const row = need('payAdjust', p.id, 'Yozuv'); openMonth(row.month); store.remove('payAdjust', { id: row.id }) }, true],
    'payroll.pay': [KEEPERS, (u, p) => {
      const user = need('users', p.userId, 'Xodim'), month = monthOf(p.month), amount = int(p.amount, 'Summa', { min: 1 })
      const { approved, rows } = payroll(month, user.id)
      if (approved && amount > (rows[0]?.left ?? 0)) fail("Summa qolgan oylikdan ko'p")
      const row = spend(u, { category: 'Oylik', amount, method: oneOf(p.method, METHODS, "To'lov turi"), note: str(p.note, 'Izoh', { max: 200 }) || (approved ? '' : 'Avans'), userId: user.id, month })
      notify([user], 'money', approved ? 'Oylik berildi' : 'Avans berildi', `${amount} so'm`, '/my-pay')
      return row
    }, true],
    'payroll.approve': [['ceo'], (u, p) => {
      const month = monthOf(p.month), { rows, closable } = payroll(month)
      openMonth(month)
      if (!closable) fail("Oy hali tugamagan. Tasdiqlash oxirgi besh kunda ochiladi")
      if (!rows.length) fail("Bu oyda oylik hisoblanadigan xodim yo'q")
      for (const r of rows) store.insert('payrolls', { month, userId: r.id, parts: r.parts, bonus: r.bonus, fine: r.fine, gross: r.gross, tax: r.tax, social: r.social, net: r.net, createdBy: u.id, createdAt: now() })
      notify(byRole('accountant'), 'money', 'Oyliklar tasdiqlandi', month, '/finance/pay')
    }, true],
    'payroll.reopen': [['ceo'], (u, p) => { store.remove('payrolls', { month: monthOf(p.month) }) }, true],

    // ---- Chiqimlar ----
    'expenses.list': [['cashier', ...FINANCE], (u, p) => {
      const users = nameMap('users')
      return store.all('expenses', range(p).where).reverse().map((x) => ({ ...x, method: x.method || 'cash', author: users.get(x.createdBy), person: users.get(x.userId) ?? null }))
    }],
    'expenses.create': [DRAWER, (u, p) => spend(u, { category: oneOf(p.category, EXPENSES, 'Turi'), amount: int(p.amount, 'Summa', { min: 1 }), method: oneOf(p.method || 'cash', METHODS, "To'lov turi"), note: str(p.note, 'Izoh') }), true],
    'expenses.remove': [KEEPERS, (u, p) => {
      const row = need('expenses', p.id, 'Chiqim'), last = store.all('cashCounts').at(-1)
      if ((row.method || 'cash') === 'cash' && last && counted(last, row, 'expenseId')) fail("Bu chiqim topshirilgan kassaga kirgan, uni o'chirib bo'lmaydi", 409)
      if (row.billId) { const bill = store.get('bills', row.billId); store.update('bills', bill.id, { paid: bill.paid - row.amount, status: 'open' }) }
      store.remove('expenses', { id: row.id })
    }, true],

    // ---- Yetkazib beruvchiga qarz ----
    'bills.pay': [KEEPERS, (u, p) => {
      const bill = need('bills', p.id, 'Qarz'), amount = int(p.amount, 'Summa', { min: 1 })
      if (bill.status !== 'open') fail('Bu qarz yopilgan', 409)
      if (amount > bill.amount - bill.paid) fail("Summa qarzdan ko'p")
      store.update('bills', bill.id, { paid: bill.paid + amount, status: bill.paid + amount === bill.amount ? 'paid' : 'open' })
      return spend(u, { category: 'Dori-darmon', amount, method: oneOf(p.method, METHODS, "To'lov turi"), note: bill.supplier, billId: bill.id })
    }, true],
    'bills.cancel': [KEEPERS, (u, p) => {
      const bill = need('bills', p.id, 'Qarz')
      if (bill.paid || bill.status !== 'open') fail("Puli to'langan qarzni bekor qilib bo'lmaydi", 409)
      store.update('bills', bill.id, { status: 'void' })
    }, true],

    // ---- Kassani topshirish ----
    'cash.state': [['cashier', ...FINANCE], () => {
      const users = nameMap('users')
      return { ...drawer(), counts: store.all('cashCounts').slice(-30).reverse().map((x) => ({ ...x, author: users.get(x.createdBy) })) }
    }],
    'cash.count': [DRAWER, (u, p) => {
      const { first, expected } = drawer(), real = int(p.counted, 'Sanalgan pul'), handed = int(p.handed || 0, 'Topshirilgan pul')
      if (handed > real) fail("Topshirilgan pul sanalgan puldan ko'p")
      const diff = first ? 0 : real - expected, note = str(p.note, 'Farq sababi', { required: diff !== 0, max: 300 })
      const row = store.insert('cashCounts', { expected: first ? real : expected, counted: real, handed, diff, note, paymentId: store.all('payments').at(-1)?.id ?? 0, expenseId: store.all('expenses').at(-1)?.id ?? 0, createdBy: u.id, createdAt: now() })
      notify([...byRole('ceo'), ...byRole('accountant')].filter((x) => x.id !== u.id), diff ? 'warning' : 'money', diff ? 'Kassada farq chiqdi' : 'Kassa topshirildi', `${u.name}: ${diff ? `farq ${diff} so'm` : `${handed} so'm`}`, '/finance/cash')
      return row
    }, true],
  }
}
