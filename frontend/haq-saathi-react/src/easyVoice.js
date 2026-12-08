export function confirmation(text) {
  const value = text.trim().toLowerCase().replace(/[.!?।,]/gu, '').trim()
  if (/^(yes|correct|right|ok|okay|haan|ha|हाँ|हां|जी हाँ|जी हां|सही|सही है|ठीक है|हो|बरोबर)$/.test(value)) return 'yes'
  if (/^(no|wrong|nahi|नहीं|नही|गलत|गलत है|नाही|चूक)$/.test(value)) return 'no'
  return 'replace'
}

export function audible(buffer) {
  const samples = new Int16Array(buffer)
  let energy = 0
  for (const sample of samples) energy += sample * sample
  return energy > samples.length * 450 ** 2
}
