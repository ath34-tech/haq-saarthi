import { document_guides } from '../../../llm-communication/document-guides.json'
import Icon from './Icon.jsx'
import { localize } from './localize.js'

// Old short ids (card/birth/childId/...) are used only by the Atal special
// case (eligibility.js); everywhere else (backend-driven lists, the Guides
// page) a real document-guides.json id is passed straight through.
const guideIds = { card: 'labour_card', birth: 'birth_certificate', childId: 'aadhaar', photo: 'photo', school: 'school_enrollment_certificate', marks: 'marksheet', bank: 'bank_passbook' }
const guides = new Map(document_guides.map(guide => [guide.id, guide]))

export default function DocumentGuide({ documentId, t, language }) {
  const guide = guides.get(guideIds[documentId] ?? documentId)
  if (!guide) return null
  const name = localize(guide, 'name_hi', language)

  return <details className="document-guide">
    <summary className="text-link" aria-label={t('{0} कैसे बनवाएँ', name)}>{t('यह दस्तावेज़ कैसे बनवाएँ')}<Icon name="chevron-down" /></summary>
    <div className="stack">
      <h3>{name}</h3>
      <ul className="status-list">{localize(guide, 'kahan_banta_hai', language).map(place => <li key={place}><Icon name="map-pin" />{place}</li>)}</ul>
      <ol>{localize(guide, 'process_steps', language).map(step => <li key={step}>{step}</li>)}</ol>
      <dl className="guide-stats">
        <div><dt>{t('समय')}</dt><dd>{localize(guide, 'samay_lagta_hai', language)}</dd></div>
        <div><dt>{t('शुल्क')}</dt><dd>{localize(guide, 'fees_hi', language)}</dd></div>
      </dl>
      <p className="muted">{t('समय और शुल्क का अनुमान। आवेदन से पहले पुष्टि करें।')}</p>
    </div>
  </details>
}
