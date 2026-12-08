// Verhoeff checksum validation for a 12-digit Aadhaar number.
//
// This is a REAL, public, well-known algorithm — the same check-digit
// scheme UIDAI itself prints the 12th digit with — so it genuinely catches
// typos and made-up numbers before anything is stored. It is NOT a live
// government lookup: fetching a worker's actual Aadhaar record from UIDAI
// requires licensed AUA/KUA e-KYC agency status and an OTP-based consent
// flow, which isn't something a hackathon project can access or should
// fake. So Haq Saathi calls this "फ़ॉर्मेट सत्यापित" (format verified),
// never "UIDAI से सत्यापित" (verified by UIDAI) — an honest label for what
// it actually checked.
const d = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5], [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7], [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3], [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
]
const p = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4], [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7], [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
]

export function validateAadhaarChecksum(rawNumber) {
  const number = String(rawNumber ?? '').replace(/\D/g, '')
  if (number.length !== 12) return false
  let check = 0
  const reversedDigits = number.split('').reverse().map(Number)
  for (let i = 0; i < reversedDigits.length; i++) {
    check = d[check][p[i % 8][reversedDigits[i]]]
  }
  return check === 0
}
