// Raqamli sog'liqni saqlash platformasi (DHP, DMED ma'lumotlari shu yerga birlashtiriladi) uchun FHIR R5 xabari.
// Asos: UZ Core qo'llanmasi (dhp.uz/fhir/core, github.com/uzinfocom-org/digital-health-ig).
const CORE = 'https://dhp.uz/fhir/core/StructureDefinition/'
const TERMS = 'https://terminology.dhp.uz/fhir/core/CodeSystem/'
const at = (stamp) => `${stamp}+05:00`
const concept = (system, code, display) => ({ coding: [{ system, code, ...(display && { display }) }] })
const number = (text) => { const v = String(text ?? '').trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(v) ? Number(v) : null }

export function visitBundle({ patient, record, doctor, courses, orders, uuid }) {
  const entry = []
  const add = (type, profile, body) => {
    const fullUrl = `urn:uuid:${uuid()}`
    entry.push({ fullUrl, resource: { resourceType: type, meta: { profile: [CORE + profile] }, language: 'uz', ...body }, request: { method: 'POST', url: type } })
    return { reference: fullUrl }
  }
  const subject = add('Patient', 'uz-core-patient', {
    // JShShIR bo'lmasa, UZ Core qoidasi bo'yicha qiymat o'ylab topilmaydi, "noma'lum" deb belgilanadi.
    identifier: [!patient.pinfl ? { use: 'temp', _value: { extension: [{ url: 'http://hl7.org/fhir/StructureDefinition/data-absent-reason', valueCode: 'unknown' }] } } : { use: 'official', type: concept('http://terminology.hl7.org/CodeSystem/v2-0203', 'NI'), system: 'https://dhp.uz/fhir/core/sid/pid/uz/ni', value: patient.pinfl }],
    active: true, name: [{ use: 'official', text: patient.name }], gender: patient.gender, ...(patient.birth && { birthDate: patient.birth }),
  })
  // Takror yuborilganda yangi bemor ochilmasin
  if (patient.pinfl) entry[0].request.ifNoneExist = `identifier=https://dhp.uz/fhir/core/sid/pid/uz/ni|${patient.pinfl}`
  const encounter = add('Encounter', 'uz-core-encounter', {
    status: 'completed', class: [concept('http://terminology.hl7.org/CodeSystem/v3-ActCode', 'AMB')], type: [concept(TERMS + 'encounter-type-cs', 'mserv-0001-00003', 'Konsultativ')],
    subject, participant: [{ type: [concept('http://terminology.hl7.org/CodeSystem/v3-ParticipationType', 'ATND')], actor: { display: doctor } }],
    actualPeriod: { start: at(record.createdAt), end: at(record.createdAt) },
  })
  add('Condition', 'uz-core-condition', {
    clinicalStatus: concept('http://terminology.hl7.org/CodeSystem/condition-clinical', 'active'), verificationStatus: concept('http://terminology.hl7.org/CodeSystem/condition-ver-status', 'confirmed'),
    extension: [{ url: CORE + 'diagnosis-type', valueCodeableConcept: concept(TERMS + 'diagnosis-type-cs', 'gencl-0001-00003', 'Asosiy tashxis') }],
    code: { ...(record.icd && concept('http://hl7.org/fhir/sid/icd-10', record.icd.toUpperCase())), text: record.diagnosis }, subject, encounter, recordedDate: at(record.createdAt),
    ...(record.treatment && { note: [{ text: record.treatment }] }),
  })
  const observe = (category, code, value, extra = {}) => add('Observation', 'uz-core-observation', {
    status: 'final', category: [concept('http://terminology.hl7.org/CodeSystem/observation-category', category)], code, subject, encounter, effectiveDateTime: at(record.createdAt), ...value, ...extra,
  })
  const loinc = (code, display) => concept('http://loinc.org', code, display)
  const quantity = (value, unit, code = unit) => ({ valueQuantity: { value, unit, system: 'http://unitsofmeasure.org', code } })
  const pressure = /^\s*(\d{2,3})\s*\/\s*(\d{2,3})\s*$/.exec(record.pressure ?? '')
  if (pressure) {
    observe('vital-signs', loinc('85354-9', 'Blood pressure panel with all children optional'), {
      component: [['8480-6', 'Systolic blood pressure', 1], ['8462-4', 'Diastolic blood pressure', 2]].map(([code, name, i]) => ({ code: loinc(code, name), ...quantity(Number(pressure[i]), 'mmHg', 'mm[Hg]') })),
    })
  }
  for (const [value, code, name, unit, ucum] of [[record.temperature, '8310-5', 'Body temperature', '°C', 'Cel'], [record.pulse, '8867-4', 'Heart rate', '/min', '/min'], [record.weight, '29463-7', 'Body weight', 'kg', 'kg']]) {
    if (number(value) !== null) observe('vital-signs', loinc(code, name), quantity(number(value), unit, ucum))
  }
  for (const o of orders) for (const r of o.results) {
    observe('laboratory', { text: `${o.name}: ${r.name}` }, number(r.value) === null ? { valueString: r.value } : { valueQuantity: { value: number(r.value), ...(r.unit && { unit: r.unit }) } }, {
      effectiveDateTime: at(o.doneAt), ...(r.norm && { referenceRange: [{ text: r.norm }] }),
    })
  }
  for (const c of courses) {
    add('MedicationRequest', 'uz-core-medicationrequest', {
      status: { active: 'active', done: 'completed', cancelled: 'stopped' }[c.status], intent: 'order', medication: { concept: { text: c.drug } }, subject, encounter, authoredOn: at(c.createdAt), requester: { display: doctor },
      dosageInstruction: [{ text: `${c.dose}, ${c.days} kun, soat ${c.times.join(', ')}`, timing: { repeat: { boundsDuration: { value: c.days, unit: 'd', system: 'http://unitsofmeasure.org', code: 'd' }, timeOfDay: c.times.map((t) => `${t}:00`) } } }],
    })
  }
  return { resourceType: 'Bundle', type: 'transaction', entry }
}
