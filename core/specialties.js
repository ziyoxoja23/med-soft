// Shifoxona yo'nalishlari. Har birining ko'rik varaqasida umumiy maydonlardan tashqari o'z maydonlari chiqadi.
// Maydon: [kalit, nomi, tanlov ro'yxati yoki namuna matn]
export const SPECIALTIES = {
  therapy: ['Terapiya', [['lungs', "O'pka auskultatsiyasi", 'Vezikulyar nafas'], ['heart', 'Yurak tonlari', 'Aniq, ritmik'], ['abdomen', 'Qorin paypaslanishi', "Yumshoq, og'riqsiz"], ['edema', 'Shishlar', ["Yo'q", 'Oyoqlarda', 'Yuzda', 'Umumiy']]]],
  cardiology: ['Kardiologiya', [['ecg', 'EKG xulosasi', 'Sinus ritmi'], ['echo', 'ExoKG, EF %', '60'], ['pain', "Ko'krak og'rig'i", ["Yo'q", 'Zo\'riqishda', 'Tinch holatda']], ['nyha', 'NYHA sinfi', ['I', 'II', 'III', 'IV']], ['edema', 'Shishlar', ["Yo'q", 'Oyoqlarda', 'Yuzda', 'Umumiy']], ['spo2', 'SpO2, %', '98']]],
  neurology: ['Nevrologiya', [['mind', 'Hushi', ['Aniq', 'Somnolent', 'Sopor', 'Koma']], ['pupils', "Qorachiqlar", 'D=S, reaksiya jonli'], ['reflexes', 'Pay reflekslari', 'D=S'], ['strength', 'Mushak kuchi, ball', '5'], ['sensation', 'Sezuvchanlik', "Buzilmagan"], ['romberg', 'Romberg holati', ['Turgun', 'Beqaror']]]],
  pediatrics: ['Pediatriya', [['height', "Bo'yi, sm", '110'], ['head', 'Bosh aylanasi, sm', '50'], ['feeding', 'Ovqatlanishi', "Ko'krak suti"], ['vaccines', 'Emlashlar', ["Yoshiga mos", 'Kechikkan', 'Emlanmagan']], ['growth', 'Rivojlanishi', ['Yoshiga mos', 'Orqada qolgan']], ['throat', "Tomog'i", 'Toza']]],
  gynecology: ['Ginekologiya va akusherlik', [['lmp', 'Oxirgi hayz sanasi', '01.12.2026'], ['pregnancy', 'Homiladorlik haftasi', '12'], ['parity', "Homiladorlik va tug'ruqlar soni", '2 / 1'], ['fetal', 'Homila yurak urishi', '140'], ['mirrors', "Ko'zguda ko'rik", 'Shilliq qavat toza'], ['bimanual', 'Bimanual tekshiruv', 'Bachadon normal kattalikda']]],
  surgery: ['Jarrohlik', [['local', 'Mahalliy holat', "Yara chetlari toza"], ['operation', 'Operatsiya nomi', 'Appendektomiya'], ['operationDate', 'Operatsiya sanasi', '27.12.2026'], ['anesthesia', "Og'riqsizlantirish", ['Mahalliy', 'Spinal', 'Umumiy']], ['course', 'Operatsiya borishi', 'Asoratsiz'], ['wound', 'Yara holati', ['Toza', 'Yiringli', 'Bitgan']]]],
  traumatology: ['Travmatologiya va ortopediya', [['injury', 'Shikastlanish holati va vaqti', "Yiqilgan, 2 soat oldin"], ['zone', 'Shikastlangan joy', "O'ng bilak"], ['movement', "Bo'g'im harakati", ["To'liq", 'Cheklangan', 'Imkonsiz']], ['xray', 'Rentgen xulosasi', 'Sinish belgisi yo\'q'], ['fixation', 'Immobilizatsiya', ["Yo'q", 'Gips', 'Ortez', 'Osteosintez']]]],
  dentistry: ['Stomatologiya', [['tooth', 'Tish raqami', '36'], ['state', 'Tish holati', ['Karies', 'Pulpit', 'Periodontit', "Yo'q tish", 'Plomba', 'Koronka']], ['percussion', 'Perkussiya', ["Og'riqsiz", "Og'riqli"]], ['gums', 'Milk holati', "Och pushti"], ['bite', 'Prikus', 'Ortognatik'], ['work', 'Bajarilgan ish', 'Plomba qo\'yildi']]],
  ent: ['LOR (quloq, tomoq, burun)', [['ears', 'Otoskopiya', "Nog'ora parda butun"], ['nose', 'Rinoskopiya', 'Shilliq qavat pushti'], ['throat', 'Faringoskopiya', 'Bodomchalar kattalashmagan'], ['larynx', 'Laringoskopiya', 'Ovoz boylamlari harakatchan'], ['hearing', 'Eshitish', ["Normal", "O'ngda pasaygan", 'Chapda pasaygan', 'Ikki tomonda pasaygan']]]],
  ophthalmology: ['Oftalmologiya', [['visOd', "Ko'rish o'tkirligi, OD", '1.0'], ['visOs', "Ko'rish o'tkirligi, OS", '1.0'], ['iop', "Ko'z ichi bosimi, OD / OS", '16 / 16'], ['refraction', 'Refraksiya', 'Sph -1.0'], ['anterior', "Ko'z oldingi qismi", 'Muhit shaffof'], ['fundus', "Ko'z tubi", 'Disk och pushti, chegarasi aniq']]],
  urology: ['Urologiya va nefrologiya', [['urination', 'Siydik chiqarish', ['Erkin', 'Tez-tez', "Og'riqli", 'Qiyinlashgan']], ['kidneys', "Buyrak sohasiga urish belgisi", ['Manfiy', "O'ngda musbat", 'Chapda musbat', 'Ikki tomonda musbat']], ['prostate', 'Prostata tekshiruvi', "Kattalashmagan"], ['ultrasound', 'UTT xulosasi', 'Buyraklar normal kattalikda']]],
  dermatology: ['Dermatologiya', [['zone', 'Toshma joyi', 'Bilaklar'], ['elements', 'Toshma turi', ["Dog'", 'Papula', 'Pufakcha', 'Yiringcha', 'Eroziya', 'Tangacha']], ['itch', 'Qichishish', ["Yo'q", 'Yengil', 'Kuchli']], ['duration', 'Qachondan beri', '2 hafta'], ['dermoscopy', 'Dermatoskopiya', 'Xususiyatsiz']]],
  endocrinology: ['Endokrinologiya', [['glucose', 'Glyukoza, mmol/l', '5.4'], ['hba1c', 'HbA1c, %', '5.6'], ['thyroid', 'Qalqonsimon bez', ['Kattalashmagan', '1-daraja', '2-daraja', '3-daraja']], ['height', "Bo'yi, sm", '170'], ['foot', 'Diabetik panja', ["Yo'q", 'Xavf ostida', 'Yara bor']]]],
  gastro: ['Gastroenterologiya', [['abdomen', 'Qorin paypaslanishi', "Yumshoq, og'riqsiz"], ['liver', 'Jigar chegarasi', "Qovurg'a yoyi chetida"], ['stool', 'Ich kelishi', ['Normal', 'Qabziyat', 'Ich ketishi']], ['endoscopy', 'EGDFS xulosasi', 'Eroziyasiz'], ['tongue', 'Til holati', 'Nam, toza']]],
  oncology: ['Onkologiya', [['site', "O'sma joylashuvi", 'Ko\'krak bezi'], ['tnm', 'TNM', 'T1N0M0'], ['stage', 'Bosqichi', ['I', 'II', 'III', 'IV']], ['ecog', 'ECOG holati', ['0', '1', '2', '3', '4']], ['histology', 'Gistologiya', 'Natija kutilmoqda'], ['cycle', 'Kimyoterapiya kursi', '1-kurs']]],
  psychiatry: ['Psixiatriya va narkologiya', [['mood', 'Kayfiyati', ['Barqaror', 'Tushkun', "Ko'tarinki", 'Xavotirli']], ['thinking', 'Tafakkuri', "Izchil"], ['sleep', 'Uyqusi', ['Normal', 'Buzilgan']], ['risk', "O'ziga zarar yetkazish xavfi", ["Yo'q", 'Bor']], ['insight', "Kasalligini anglashi", ["To'liq", 'Qisman', 'Anglamaydi']]]],
  pulmonology: ['Pulmonologiya va ftiziatriya', [['spo2', 'SpO2, %', '98'], ['breath', 'Nafas soni, daqiqada', '16'], ['lungs', "O'pka auskultatsiyasi", 'Vezikulyar nafas'], ['spirometry', 'Spirometriya, FEV1 %', '90'], ['xray', 'Rentgen xulosasi', "O'pka maydonlari toza"], ['smoking', 'Chekishi', ["Yo'q", 'Chekadi', 'Tashlagan']]]],
  infectious: ['Yuqumli kasalliklar', [['contact', "Kasal bilan aloqa", ["Yo'q", 'Bor', "Noma'lum"]], ['onset', 'Kasallik boshlangan kun', '3 kun oldin'], ['rash', 'Toshma', "Yo'q"], ['nodes', 'Limfa tugunlari', 'Kattalashmagan'], ['isolation', 'Ajratish kerakmi', ["Yo'q", 'Ha']]]],
  rehab: ['Fizioterapiya va reabilitatsiya', [['goal', 'Davolash maqsadi', 'Harakatni tiklash'], ['procedures', 'Muolajalar', 'Magnit, massaj'], ['sessions', 'Seanslar soni', '10'], ['pain', "Og'riq, 0 dan 10 gacha", '4'], ['progress', "O'zgarish", ['Yaxshilandi', "O'zgarmadi", 'Yomonlashdi']]]],
  diagnostics: ['UTT va diagnostika', [['method', 'Tekshiruv turi', ['UTT', 'Rentgen', 'KT', 'MRT', 'EKG', 'Endoskopiya']], ['organ', "Tekshirilgan a'zo", 'Qorin bo\'shlig\'i'], ['findings', 'Topilmalar', "A'zolar normal kattalikda"], ['conclusion', 'Xulosa', 'Patologiya aniqlanmadi']]],
}
export const DEPARTMENTS = Object.fromEntries(Object.entries(SPECIALTIES).map(([key, [name]]) => [key, name]))
export const fieldsOf = (department) => SPECIALTIES[department]?.[1] ?? []

// Laboratoriya andozalari: [ko'rsatkich, birlik, kattalar uchun taxminiy me'yor]. Laborant me'yorni o'zgartira oladi.
export const PANELS = {
  free: ['Erkin shakl', []],
  cbc: ['Umumiy qon tahlili', [['Gemoglobin', 'g/l', '120-160'], ['Eritrotsitlar', '10¹²/l', '3.9-5.5'], ['Leykotsitlar', '10⁹/l', '4-9'], ['Trombotsitlar', '10⁹/l', '150-400'], ['Gematokrit', '%', '36-48'], ['EChT', 'mm/soat', '2-15'], ['Limfotsitlar', '%', '19-37']]],
  urine: ['Peshob tahlili', [['Solishtirma zichlik', '', '1.010-1.025'], ['pH', '', '5-7'], ['Oqsil', 'g/l', '0-0.1'], ['Glyukoza', 'mmol/l', '0-0.8'], ['Leykotsitlar', "ko'rish maydonida", '0-5'], ['Eritrotsitlar', "ko'rish maydonida", '0-2']]],
  glucose: ['Qondagi qand', [['Glyukoza', 'mmol/l', '3.9-6.1']]],
  biochem: ['Biokimyo', [['ALT', 'U/l', '0-41'], ['AST', 'U/l', '0-40'], ['Umumiy bilirubin', 'mkmol/l', '3.4-20.5'], ['Kreatinin', 'mkmol/l', '53-115'], ['Mochevina', 'mmol/l', '2.5-8.3'], ['Umumiy oqsil', 'g/l', '64-83'], ['Xolesterin', 'mmol/l', '0-5.2']]],
  thyroid: ['Qalqonsimon bez gormonlari', [['TTG', 'mME/l', '0.4-4.0'], ['T4 erkin', 'pmol/l', '10-23'], ['T3 erkin', 'pmol/l', '3.1-6.8']]],
  coagulation: ['Koagulogramma', [['PTI', '%', '80-105'], ['MNO', '', '0.85-1.15'], ['Fibrinogen', 'g/l', '2-4']]],
}
const number = (text) => { const v = String(text ?? '').trim().replace(',', '.'); return /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : null }
// Natija me'yordan past ('low'), baland ('high') yoki baholab bo'lmaydi / me'yorda ('').
export function flagOf(value, norm) {
  const v = number(value), m = /^\s*([\d.,]+)\s*-\s*([\d.,]+)\s*$/.exec(norm ?? '')
  if (v === null || !m) return ''
  return v < number(m[1]) ? 'low' : v > number(m[2]) ? 'high' : ''
}
