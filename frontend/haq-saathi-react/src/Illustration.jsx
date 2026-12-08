// Simple flat-style SVG illustrations per document category — avoids pulling
// in external stock photos (licensing/hotlink risk, network dependency) while
// still giving every guide page something visual and distinct to anchor it,
// in the site's own navy/gold palette instead of a mismatched photo style.

const categories = {
  id_card: <>
    <rect x="14" y="30" width="92" height="60" rx="10" fill="#eaf2ff" stroke="#102f52" strokeWidth="3" />
    <circle cx="36" cy="58" r="12" fill="#ffbf49" stroke="#102f52" strokeWidth="2.5" />
    <rect x="56" y="48" width="38" height="5" rx="2.5" fill="#102f52" />
    <rect x="56" y="60" width="30" height="5" rx="2.5" fill="#9fb3c8" />
    <rect x="56" y="72" width="34" height="5" rx="2.5" fill="#9fb3c8" />
  </>,
  bank: <>
    <rect x="18" y="40" width="84" height="54" rx="6" fill="#eaf2ff" stroke="#102f52" strokeWidth="3" />
    <rect x="18" y="40" width="84" height="16" rx="6" fill="#102f52" />
    <circle cx="60" cy="48" r="5" fill="#ffbf49" />
    <rect x="28" y="66" width="64" height="5" rx="2.5" fill="#9fb3c8" />
    <rect x="28" y="78" width="40" height="5" rx="2.5" fill="#9fb3c8" />
  </>,
  certificate: <>
    <rect x="22" y="18" width="76" height="92" rx="6" fill="#eaf2ff" stroke="#102f52" strokeWidth="3" />
    <rect x="34" y="32" width="52" height="5" rx="2.5" fill="#102f52" />
    <rect x="34" y="44" width="40" height="4" rx="2" fill="#9fb3c8" />
    <rect x="34" y="54" width="44" height="4" rx="2" fill="#9fb3c8" />
    <circle cx="60" cy="88" r="14" fill="#ffbf49" stroke="#102f52" strokeWidth="2.5" />
    <path d="M60 81 l3 6 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1 Z" fill="#102f52" opacity="0.15" />
  </>,
  photo: <>
    <rect x="16" y="38" width="88" height="62" rx="8" fill="#eaf2ff" stroke="#102f52" strokeWidth="3" />
    <rect x="46" y="28" width="28" height="14" rx="4" fill="#102f52" />
    <circle cx="60" cy="70" r="18" fill="#fff" stroke="#102f52" strokeWidth="3" />
    <circle cx="60" cy="70" r="9" fill="#ffbf49" />
  </>,
  house_land: <>
    <path d="M60 20 L104 54 L96 54 L96 100 L24 100 L24 54 L16 54 Z" fill="#eaf2ff" stroke="#102f52" strokeWidth="3" strokeLinejoin="round" />
    <rect x="52" y="72" width="16" height="28" fill="#ffbf49" stroke="#102f52" strokeWidth="2" />
    <rect x="34" y="64" width="14" height="14" fill="#9fb3c8" />
    <rect x="72" y="64" width="14" height="14" fill="#9fb3c8" />
  </>,
  legal_doc: <>
    <path d="M60 16 L100 30 V58 C100 82 84 98 60 106 C36 98 20 82 20 58 V30 Z" fill="#eaf2ff" stroke="#102f52" strokeWidth="3" strokeLinejoin="round" />
    <path d="M44 60 L54 70 L78 44" stroke="#ffbf49" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </>,
  school: <>
    <path d="M60 28 L108 48 L60 68 L12 48 Z" fill="#102f52" />
    <path d="M34 58 V82 C34 90 46 96 60 96 C74 96 86 90 86 82 V58" fill="none" stroke="#102f52" strokeWidth="3" />
    <line x1="104" y1="48" x2="104" y2="80" stroke="#ffbf49" strokeWidth="4" strokeLinecap="round" />
    <circle cx="104" cy="84" r="4" fill="#ffbf49" />
  </>,
  invitation: <>
    <rect x="16" y="32" width="88" height="60" rx="6" fill="#eaf2ff" stroke="#102f52" strokeWidth="3" />
    <path d="M16 36 L60 68 L104 36" fill="none" stroke="#102f52" strokeWidth="3" strokeLinejoin="round" />
    <path d="M60 72 c-10-10-24 2-12 14 l12 10 12-10 c12-12-2-24-12-14 Z" fill="#ffbf49" stroke="#102f52" strokeWidth="2" />
  </>,
  medical: <>
    <rect x="22" y="20" width="76" height="92" rx="8" fill="#eaf2ff" stroke="#102f52" strokeWidth="3" />
    <rect x="34" y="36" width="52" height="5" rx="2.5" fill="#9fb3c8" />
    <rect x="34" y="48" width="40" height="5" rx="2.5" fill="#9fb3c8" />
    <circle cx="60" cy="80" r="18" fill="#ffbf49" stroke="#102f52" strokeWidth="2.5" />
    <path d="M60 71 v18 M51 80 h18" stroke="#102f52" strokeWidth="4" strokeLinecap="round" />
  </>,
}

export const documentCategory = {
  labour_card: 'id_card', aadhaar: 'id_card', bpl_card: 'id_card', nominee_id: 'id_card',
  bank_passbook: 'bank', fee_receipt: 'bank',
  death_certificate: 'certificate', birth_certificate: 'certificate', disability_certificate: 'certificate',
  daughter_birth_certificate: 'certificate', ex_serviceman_certificate: 'certificate', age_proof: 'certificate',
  photo: 'photo',
  land_documents: 'house_land',
  fir_copy: 'legal_doc',
  school_enrollment_certificate: 'school', college_admission_letter: 'school', admission_letter: 'school', marksheet: 'school',
  marriage_invitation: 'invitation',
  medical_prescription: 'medical',
}

export default function Illustration({ documentId, className }) {
  const category = documentCategory[documentId] ?? 'certificate'
  return <svg className={className} viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    {categories[category]}
  </svg>
}
