import { useState } from 'react'
import { questions } from './schemeFields.js'
import RouteLink from './RouteLink.jsx'
import { digits } from './worker.js'

const yesNo = [['yes', 'हाँ'], ['no', 'नहीं']]

export default function Questionnaire({ worker, commit, t }) {
  const [index, setIndex] = useState(0)
  const [draft, setDraft] = useState(null)
  const [error, setError] = useState('')
  const active = questions.filter(question => !question.when || question.when(worker.profile))
  const question = active[index]
  if (!question) return <div className="panel">
    <h2>{t('जवाब सहेज लिए गए')}</h2><p>{t('योजनाओं में देखें कि कौन-सी शर्त पूरी दिखती है, कौन-सी बाकी है और क्या दस्तावेज़ तैयार करने हैं।')}</p>
    <RouteLink to="/schemes" className="button primary">{t('योजना के नतीजे')}</RouteLink>
    <button type="button" className="text-link" onClick={() => setIndex(0)}>{t('जवाब फिर देखें')}</button>
  </div>

  const value = draft ?? worker.profile[question.id] ?? ''
  function save(answer) {
    commit({ ...worker, profile: { ...worker.profile, [question.id]: answer } })
    setDraft(null)
    setError('')
    setIndex(index + 1)
  }

  function submit(event) {
    event.preventDefault()
    if (question.number && !/^\d{1,2}$/.test(digits(String(value)))) { setError('पूरे सालों की संख्या 0 से 99 तक लिखें।'); return }
    if (question.date && !/^\d{4}-\d{2}-\d{2}$/.test(value)) { setError('जन्मतिथि चुनें या पता नहीं दबाएँ।'); return }
    save(question.number ? Number(digits(String(value))) : value)
  }

  return <div className="panel questionnaire">
    <p className="muted">{t('पात्रता का सवाल {0}', index + 1)}</p><h2>{t(question.text)}</h2>
    {question.number || question.date ? <form className="stack" onSubmit={submit}>
      <input aria-label={t(question.text)} type={question.date ? 'date' : 'text'} inputMode={question.number ? 'numeric' : undefined} value={value === 'unknown' ? '' : value} onChange={event => setDraft(event.target.value)} />
      {error && <p className="error" role="alert">{t(error)}</p>}
      <button className="button primary" type="submit">{t('जवाब सहेजें')}</button>
    </form> : <div className="actions">{(question.options ?? yesNo).map(([id, label]) => <button className="button secondary" type="button" key={id} aria-pressed={value === id} onClick={() => save(id)}>{t(label)}</button>)}</div>}
    <div className="actions">
      {index > 0 && <button type="button" className="text-link" onClick={() => { setDraft(null); setError(''); setIndex(index - 1) }}>{t('पिछला सवाल')}</button>}
      <button type="button" className="text-link" onClick={() => save('unknown')}>{t('पता नहीं')}</button>
      <RouteLink to="/schemes" className="text-link">{t('अभी के नतीजे देखें')}</RouteLink>
    </div>
  </div>
}
