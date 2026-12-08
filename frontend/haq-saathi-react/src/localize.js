// Picks a language variant of a content field from document-guides.json.
// hiField is the field name holding the (now proper Devanagari) Hindi text,
// e.g. 'kya_hai_hi' or 'kahan_banta_hai'. English/Hinglish variants are the
// same base name with '_en' / '_hinglish' appended (see decision-log.md
// D-015) — 'mr' isn't translated yet, so it falls back to Hindi too.
function baseName(hiField) {
  return hiField.endsWith('_hi') ? hiField.slice(0, -3) : hiField
}

export function localize(obj, hiField, language) {
  const base = baseName(hiField)
  if (language === 'en') return obj[`${base}_en`] ?? obj[hiField]
  if (language === 'hinglish') return obj[`${base}_hinglish`] ?? obj[hiField]
  return obj[hiField]
}
