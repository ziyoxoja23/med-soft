// Barcha vaqtlar Toshkent vaqtida (UTC+5, yozgi vaqt yo'q) "YYYY-MM-DDTHH:MM:SS" ko'rinishida saqlanadi.
const OFFSET = 5 * 3600e3
const iso = (ms) => new Date(ms).toISOString().slice(0, 19)

export const now = (at = Date.now()) => iso(at + OFFSET)
export const today = () => now().slice(0, 10)
export const addMinutes = (stamp, minutes) => iso(Date.parse(stamp + 'Z') + minutes * 60e3)
export const addDays = (date, days) => iso(Date.parse(date + 'T00:00:00Z') + days * 864e5).slice(0, 10)
// Telefonning budilnigi uchun: Toshkent vaqti dunyo soatidagi millisekundga aylanadi.
export const epoch = (stamp) => Date.parse(stamp + 'Z') - OFFSET
// 1 dushanba ... 7 yakshanba
export const weekday = (date) => ((new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7) + 1
export const diffMinutes = (a, b) => Math.round((Date.parse(a + 'Z') - Date.parse(b + 'Z')) / 60e3)
