import { validateAadhaarChecksum } from './aadhaar.js'

export const DEMO_PHONE = '9999999999'
export const ACTIVE_PHONE = 'haq-saathi:active-phone'

export const fields = [
  { key: 'name', label: 'नाम', question: 'आपका नाम क्या है?' },
  { key: 'age', label: 'उम्र', question: 'आपकी उम्र कितनी है?', min: 1, max: 120 },
  { key: 'days', label: 'काम के दिन', question: 'पिछले 12 महीनों में आपने निर्माण का काम कितने दिन किया?', min: 0, max: 366 },
  { key: 'card', label: 'श्रमिक कार्ड', question: 'क्या आपके पास उत्तर प्रदेश का निर्माण श्रमिक कार्ड है?', options: ['हाँ', 'नहीं'] },
  { key: 'aadhaar', label: 'आधार कार्ड नंबर', question: 'अपना 12 अंकों का आधार कार्ड नंबर डालें, ताकि आपकी जानकारी भरोसेमंद बने। हम सिर्फ नंबर का फ़ॉर्मेट जाँचते हैं, इसे कहीं नहीं भेजते।', aadhaar: true },
  { key: 'district', label: 'ज़िला', question: 'आप उत्तर प्रदेश के किस ज़िले में काम करते हैं?' },
  { key: 'telegram', label: 'Telegram (वैकल्पिक)', question: 'अगर आप Telegram पर भी हक़ साथी से बात करना चाहते हैं, तो अपना Telegram यूज़रनेम या मोबाइल नंबर डालें। नहीं चाहें तो खाली छोड़कर आगे बढ़ें।', optional: true },
]

export function digits(value) {
  return value.replace(/[०-९]/g, character => String(character.charCodeAt(0) - 0x0966))
}

export function validateField(field, raw) {
  const value = String(raw ?? '').trim()
  if (field.aadhaar) {
    if (!value) return field.optional ? { value: '', verified: false } : { error: 'आधार नंबर डालें।' }
    const normalized = digits(value).replace(/\D/g, '')
    if (!/^\d{12}$/.test(normalized)) return { error: '12 अंकों का सही आधार नंबर डालें।' }
    if (!validateAadhaarChecksum(normalized)) return { error: 'यह आधार नंबर सही नहीं लग रहा। दोबारा जाँचकर डालें।' }
    return { value: normalized, verified: true }
  }
  if (field.optional && !value) return { value: '' }
  if (field.options) return field.options.includes(value) ? { value } : { error: 'एक जवाब चुनें।' }
  if (field.min === undefined) return value ? { value } : { error: 'अपना जवाब लिखें।' }
  const normalized = digits(value)
  const number = Number(normalized)
  if (!/^\d+$/.test(normalized) || number < field.min || number > field.max) {
    return { error: '{0} से {1} तक की पूरी संख्या लिखें।' }
  }
  return { value: number }
}

const storageKey = phone => `haq-saathi:worker:${phone}`

export function readWorker(phone) {
  try { return JSON.parse(sessionStorage.getItem(storageKey(phone)) ?? 'null') }
  catch { return null }
}

export function saveWorker(worker) {
  sessionStorage.setItem(storageKey(worker.phone), JSON.stringify(worker))
  return worker
}

export function eraseWorker(phone) {
  sessionStorage.removeItem(storageKey(phone))
  sessionStorage.removeItem(ACTIVE_PHONE)
}

