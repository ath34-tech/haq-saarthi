import { useState } from 'react'
import { document_guides } from '../../../llm-communication/document-guides.json'
import Icon from './Icon.jsx'
import Illustration from './Illustration.jsx'
import RouteLink from './RouteLink.jsx'
import { localize } from './localize.js'

const guideById = new Map(document_guides.map(g => [g.id, g]))

// Best-effort: if a requirement line names another document we already have
// a guide for ("Aadhaar card", "Bank passbook...") turn that whole line into
// a link to that guide's own page.
const keywordToGuide = [
  [/aadhaar/i, 'aadhaar'],
  [/bank passbook|passbook/i, 'bank_passbook'],
  [/passport size photo|\bphoto\b/i, 'photo'],
  [/labour card|upbocw/i, 'labour_card'],
  [/\bbpl\b/i, 'bpl_card'],
  [/disability certificate|disability/i, 'disability_certificate'],
  [/death certificate/i, 'death_certificate'],
  [/\bfir\b/i, 'fir_copy'],
  [/school enrollment|bonafide|school certificate/i, 'school_enrollment_certificate'],
  [/land document|land\b/i, 'land_documents'],
  [/nominee/i, 'nominee_id'],
  [/marriage invitation|wedding card/i, 'marriage_invitation'],
  [/college admission/i, 'college_admission_letter'],
  [/fee receipt/i, 'fee_receipt'],
  [/marksheet|mark sheet/i, 'marksheet'],
  [/admission letter/i, 'admission_letter'],
  [/ex.?serviceman/i, 'ex_serviceman_certificate'],
  [/medical prescription|prescription/i, 'medical_prescription'],
  [/age proof/i, 'age_proof'],
  [/birth certificate|birth\b/i, 'birth_certificate'],
]

function findGuideRef(text, excludeId) {
  for (const [pattern, id] of keywordToGuide) {
    if (id !== excludeId && pattern.test(text)) return id
  }
  return null
}

function RequirementItem({ text, excludeId }) {
  const ref = findGuideRef(text, excludeId)
  if (!ref || !guideById.has(ref)) return <li>{text}</li>
  return <li><RouteLink to={`/guides/${ref}`} className="text-link">{text}</RouteLink></li>
}

export default function Guides({ t, language }) {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const visible = q
    ? document_guides.filter(g => g.name_hi.toLowerCase().includes(q) || g.name_en.toLowerCase().includes(q))
    : document_guides

  return <section className="page stack">
    <h1>{t('दस्तावेज़ गाइड')}</h1>
    <p className="muted">{t('हर ज़रूरी दस्तावेज़ कैसे बनवाएँ — कहाँ जाना है, क्या लाना है, कितना समय और शुल्क लगता है। किसी गाइड को खोलने के लिए उस पर क्लिक करें।')}</p>
    <label className="sr-only" htmlFor="guide-search">{t('दस्तावेज़ खोजें')}</label>
    <input id="guide-search" type="search" placeholder={t('दस्तावेज़ खोजें — जैसे Aadhaar, Labour Card')}
      value={query} onChange={event => setQuery(event.target.value)} />
    {!visible.length && <p className="panel">{t('कोई दस्तावेज़ नहीं मिला।')}</p>}
    <div className="guide-grid">
      {visible.map(guide => <RouteLink key={guide.id} to={`/guides/${guide.id}`} className="panel guide-card">
        <Illustration documentId={guide.id} className="guide-card-illustration" />
        <div className="stack" style={{ gap: 4 }}>
          <strong>{localize(guide, 'name_hi', language)}</strong>
          <span className="muted">{localize(guide, 'kya_hai_hi', language)}</span>
        </div>
      </RouteLink>)}
    </div>
  </section>
}

export function GuideDetail({ id, t, language }) {
  const guide = guideById.get(id)
  if (!guide) return <section className="page stack">
    <RouteLink to="/guides" className="text-link"><Icon name="chevron-down" />{t('सभी गाइड')}</RouteLink>
    <p className="panel">{t('यह गाइड नहीं मिली।')}</p>
  </section>

  return <section className="page stack guide-detail-page">
    <RouteLink to="/guides" className="text-link">{t('← सभी गाइड')}</RouteLink>
    <div className="guide-hero">
      <Illustration documentId={guide.id} className="guide-hero-illustration" />
      <div>
        <h1>{localize(guide, 'name_hi', language)}</h1>
        <p className="muted">{localize(guide, 'kya_hai_hi', language)}</p>
      </div>
    </div>

    <section><h2><Icon name="info" />{t('ज़रूरी क्यों है')}</h2><p>{localize(guide, 'kyun_zaroori_hai_hi', language)}</p></section>

    <section><h2><Icon name="map-pin" />{t('कहाँ बनता है')}</h2>
      <ul className="status-list">{localize(guide, 'kahan_banta_hai', language).map(place => <li key={place}><Icon name="map-pin" />{place}</li>)}</ul>
    </section>

    <section><h2><Icon name="list-checks" />{t('क्या चाहिए बनवाने के लिए')}</h2>
      <ul className="status-list">{localize(guide, 'zaroori_dastavez', language).map(item => <RequirementItem key={item} text={item} excludeId={guide.id} />)}</ul>
    </section>

    <section><h2><Icon name="list-ordered" />{t('पूरा प्रोसेस — स्टेप बाय स्टेप')}</h2>
      <ol>{localize(guide, 'process_steps', language).map(step => <li key={step}>{step}</li>)}</ol>
    </section>

    <dl className="guide-stats">
      <div><dt>{t('समय')}</dt><dd>{localize(guide, 'samay_lagta_hai', language)}</dd></div>
      <div><dt>{t('शुल्क')}</dt><dd>{localize(guide, 'fees_hi', language)}</dd></div>
    </dl>

    {guide.online_portal && <p><Icon name="globe" /> <a className="text-link" href={`https://${guide.online_portal}`} target="_blank" rel="noreferrer">{guide.online_portal}</a></p>}

    {guide.tips_hi?.length > 0 && <section><h2><Icon name="lightbulb" />{t('ज़रूरी बातें')}</h2>
      <ul className="status-list">{localize(guide, 'tips_hi', language).map(tip => <li key={tip}><Icon name="check" />{tip}</li>)}</ul>
    </section>}
  </section>
}
