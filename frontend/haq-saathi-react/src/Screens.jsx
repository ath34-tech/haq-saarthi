import { ReadPage } from './Easy.jsx'
import { useEffect, useState } from 'react'
import RouteLink from './RouteLink.jsx'
import { DEMO_PHONE, digits, fields, readWorker, validateField } from './worker.js'
import { districts } from './districts.js'
import { atalResult, atalDocuments, atalDocumentLabels, boardLink } from './eligibility.js'
import { buildBackendProfile } from './schemeFields.js'
import { matchSchemes } from './backendMatch.js'
import { document_guides } from '../../../llm-communication/document-guides.json'
import { localize } from './localize.js'
import { languages } from './languages.js'
import { translate } from './english.js'
import Icon from './Icon.jsx'
import DocumentGuide from './DocumentGuide.jsx'

const guideById = new Map(document_guides.map(g => [g.id, g]))
function guideName(id, language) {
  const guide = guideById.get(id)
  return guide ? localize(guide, 'name_hi', language) : id
}
const atalStatusLabels = { match: 'प्रारंभिक मेल', unknown: 'जानकारी बाकी', mismatch: 'शर्त पूरी नहीं' }

function districtLabel(value, english, t) {
  const district = districts.find(item => item.en === value || item.hi === value)
  return district ? district[english ? 'en' : 'hi'] : t(({ outside: 'उत्तर प्रदेश से बाहर', unknown: 'पता नहीं' })[value] ?? value)
}

export function Landing({ language, onLanguage }) {
  const english = language === 'en'
  const t = translate(language)
  return <div className="landing">
    <a className="skip-link" href="#main-content">{t('मुख्य सामग्री पर जाएँ')}</a>
    <header className="app-header nav">
      <div className="header-inner wrap">
        <span className="brand">{t('हक़ साथी')}</span>
        <ReadPage language={language} /><label className="header-language"><span className="sr-only">{t('भाषा')}</span>
          <select value={language} onChange={event => onLanguage(event.target.value)}>
            {Object.entries(languages).map(([id, option]) => <option key={id} value={id}>{t(option.label)}</option>)}
          </select>
        </label>
      </div>
    </header>
    <main id="main-content" tabIndex={-1}>
      <section className="hero hero--split" data-enter>
        <div className="wrap"><div className="hero-text hero-grid">
          <div className="hero-intro">
            <p className="region"><Icon name="map-pin" />{english ? 'Uttar Pradesh · 75 districts' : 'उत्तर प्रदेश · 75 ज़िले'}</p>
            <h1>{english ? 'Find schemes for' : 'निर्माण श्रमिकों की'} <span>{english ? 'construction workers' : 'योजनाएँ खोजें'}</span></h1>
            <p className="hero-copy hero__lead">{t('उत्तर प्रदेश की योजनाओं के बारे में बोलकर या लिखकर पूछें। पात्रता और आवेदन के दस्तावेज़ देखें।')}</p>
            <RouteLink className="button primary btn hero-action" to="/login">{english ? 'Sign in with mobile' : language === 'mr' ? 'मोबाइल नंबरने लॉगिन करा' : 'मोबाइल नंबर से लॉगिन करें'} <span aria-hidden="true">→</span></RouteLink>
            <RouteLink style={{color:'white'}} to="/easy">{english ? 'Talk without signing in' : language === 'mr' ? 'लॉगिनशिवाय बोला' : 'बिना लॉगिन बातचीत करें'}</RouteLink>
          </div>
          <img className="worker-photo" data-enter-media src="/crew.webp" fetchPriority="high" alt={english ? 'Construction workers in Andhra Pradesh' : 'आंध्र प्रदेश में निर्माण श्रमिक'} />
        </div></div>
      </section>
      <section className="help-topics">
        <div className="wrap">
          <h2>{english ? 'What would you like help with?' : 'आपको किस काम में मदद चाहिए?'}</h2>
          <div className="topic-grid">
            {[
              ['clipboard-list', 'पात्रता कैसे जाँचें?', 'अपना ज़िला, उम्र और काम बताइए। हर योजना के लिए देखिए कि कौन-सी शर्त पूरी है और कहाँ जानकारी बाकी है।', 'Do I qualify?', 'Share your district, age and work details to see which conditions you meet and what information is missing.'],
              ['file-text', 'कौन से कागज़ चाहिए?', 'योजना की सूची से अपने कागज़ मिलाइए। जहाँ गाइड उपलब्ध है, वहाँ जानिए कि कागज़ कहाँ और कैसे बनवाएँ।', 'Which documents do I need?', 'Compare your papers with the scheme checklist. Open available guides to see where and how to get missing documents.'],
              ['message-circle', 'बोलकर कैसे पूछें?', 'बातचीत में माइक दबाएँ और अपना सवाल बोलें। स्क्रीन पर लिखे शब्द जाँचकर भेजें। जवाब सुनने के लिए सुनें दबाएँ।', 'How do I ask by voice?', 'Tap the microphone in chat and speak. Check the words on screen before sending. Tap Listen to hear the reply.'],
            ].map(([icon, title, body, enTitle, enBody]) =>
              <details key={icon}>
                <summary><Icon name={icon} />{english ? enTitle : title}</summary>
                <p>{english ? enBody : body}</p>
                <RouteLink to="/login">{t('बातचीत शुरू करें')} →</RouteLink>
              </details>
            )}
          </div>
        </div>
      </section>
    </main>
    <footer className="photo-credit"><a href="/photos.html">{english ? 'Photo credits' : 'तस्वीरों के स्रोत'}</a></footer>
  </div>
}

function PanelPage({ children, t }) {
  return <>
    <a className="skip-link" href="#main-content">{t('मुख्य सामग्री पर जाएँ')}</a>
    <header className="app-header"><div className="header-inner"><RouteLink className="brand" to="/">{t('हक़ साथी')}</RouteLink><ReadPage /></div></header>
    <main id="main-content" className="standalone entry" tabIndex={-1}><img src="/crew.webp" alt="" /><section className="panel">{children}</section></main>
  </>
}

export function Login({ initialPhone, onLogin, t }) {
  const [phone, setPhone] = useState(initialPhone)
  const [error, setError] = useState('')
  function submit(event) {
    event.preventDefault()
    const number = digits(phone).trim().replace(/^\+91[ -]*/, '').replace(/[ -]/g, '')
    if (!/^\d{10}$/.test(number)) { setError('10 अंकों का मोबाइल नंबर लिखें।'); return }
    onLogin(number)
  }

  return <PanelPage t={t}>
    <h1>{t('अपना मोबाइल नंबर डालें')}</h1>
    <form className="stack" onSubmit={submit}>
      <label htmlFor="phone">{t('मोबाइल नंबर')}</label>
      <div className="phone-input"><span>+91</span><input id="phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={17} value={phone} onChange={event => { setPhone(event.target.value); setError('') }} /></div>
      {error && <p className="error" role="alert">{t(error)}</p>}
      <button className="button primary" type="submit">{t('आगे बढ़ें')}</button>
    </form>
    <p className="muted">{t('डेमो चलाने के लिए अपना असली नंबर देने की ज़रूरत नहीं है।')}</p>
    <button className="button secondary" type="button" onClick={() => onLogin(DEMO_PHONE)}>{t('डेमो नंबर इस्तेमाल करें')}</button>
  </PanelPage>
}

function Field({ field, value, onChange, t, english }) {
  if (field.aadhaar) return <input id={`field-${field.key}`} aria-label={t(field.label)} inputMode="numeric" maxLength={14} placeholder="XXXX XXXX XXXX" value={value ?? ''} onChange={event => onChange(event.target.value)} />
  if (field.key === 'district') return <select id={`field-${field.key}`} aria-label={t(field.label)} value={districts.find(district => district.hi === value)?.en ?? value ?? ''} onChange={event => onChange(event.target.value)}>
    <option value="" disabled>{t('अपना ज़िला चुनें')}</option>
    {districts.map(district => <option key={district.en} value={district.en}>{english ? district.en : district.hi + ' · ' + district.en}</option>)}
    <option value="outside">{t('उत्तर प्रदेश से बाहर')}</option><option value="unknown">{t('पता नहीं')}</option>
  </select>
  if (field.options) return <fieldset className="choices">
    <legend>{t(field.label)}</legend>
    {field.options.map(option => <label className="choice" key={option}><input type="radio" name={field.key} checked={value === option} onChange={() => onChange(option)} />{t(option)}</label>)}
  </fieldset>
  return <input id={`field-${field.key}`} aria-label={t(field.label)} inputMode={field.min === undefined ? 'text' : 'numeric'} maxLength={field.min === undefined ? 80 : 3} value={value ?? ''} onChange={event => onChange(event.target.value)} />
}

export function Onboarding({ onComplete, t, english }) {
  const [step, setStep] = useState(0)
  const [profile, setProfile] = useState({})
  const [error, setError] = useState('')
  const field = fields[step]

  function next(event) {
    event.preventDefault()
    const result = validateField(field, profile[field.key])
    if (result.error) { setError(result.error); return }
    const updated = { ...profile, [field.key]: result.value }
    if ('verified' in result) updated[`${field.key}_verified`] = result.verified
    if (step + 1 === fields.length) { onComplete(updated); return }
    setProfile(updated)
    setStep(step + 1)
    setError('')
  }

  return <PanelPage t={t}>
    <RouteLink to="/login" className="text-link">{t('मोबाइल नंबर बदलें')}</RouteLink>
    <p className="muted">{t('सवाल {0} / {1}', step + 1, fields.length)}</p>
    <progress value={step + 1} max={fields.length} aria-label={t('प्रोफ़ाइल की प्रगति')} />
    <h1>{t(field.question)}</h1>
    <form className="stack" onSubmit={next}>
      {!field.options && <label htmlFor={`field-${field.key}`}>{t(field.label)}</label>}
      <Field t={t} english={english} key={field.key} field={field} value={profile[field.key]} onChange={value => { setProfile({ ...profile, [field.key]: value }); setError('') }} />
      {error && <p className="error" role="alert">{t(error, field.min, field.max)}</p>}
      <div className="actions">
        {step > 0 && <button className="button secondary" type="button" onClick={() => { setStep(step - 1); setError('') }}>{t('पीछे')}</button>}
        <button className="button primary" type="submit">{t(step + 1 === fields.length ? 'बातचीत शुरू करें' : 'आगे बढ़ें')}</button>
      </div>
    </form>
  </PanelPage>
}

export function Profile({ worker, commit, onDelete, t, english }) {
  const [edit, setEdit] = useState(null)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const documents = [
    ['श्रमिक कार्ड', worker.profile.card === 'हाँ' ? 'है' : 'नहीं है'],
    ['आधार कार्ड', worker.profile.aadhaar ? (worker.profile.aadhaar_verified ? 'फ़ॉर्मेट सत्यापित' : 'दर्ज है') : 'अभी नहीं दिया'],
    ['बैंक पासबुक', 'अभी नहीं पूछा'],
  ]
  function save(event, field) {
    event.preventDefault()
    const result = validateField(field, draft)
    if (result.error) { setError(result.error); return }
    const patch = { [field.key]: result.value }
    if ('verified' in result) patch[`${field.key}_verified`] = result.verified
    commit({ ...worker, profile: { ...worker.profile, ...patch } })
    setEdit(null)
  }

  return <section className="page stack">
    <header className="account-banner"><div><h1>{worker.profile.name}</h1><p>+91 {worker.phone}</p></div><img src="/crew.webp" alt="" /></header>
    <div className="panel"><h2>{t('आपकी जानकारी')}</h2><dl className="facts">
      {fields.map(field => <div key={field.key} className="fact">
        <dt>{t(field.label)}</dt>
        <dd>{edit === field.key ? <form className="stack" onSubmit={event => save(event, field)}>
          {!field.options && <label htmlFor={`field-${field.key}`}>{t(field.label)}</label>}
          <Field t={t} english={english} field={field} value={draft} onChange={value => { setDraft(value); setError('') }} />
          {error && <p className="error" role="alert">{t(error, field.min, field.max)}</p>}
          <div className="actions"><button className="button secondary" type="button" onClick={() => setEdit(null)}>{t('रद्द')}</button><button className="button primary" type="submit">{t('सहेजें')}</button></div>
        </form> : <><span>{field.key === 'district' ? districtLabel(worker.profile[field.key], english, t) : field.options ? t(worker.profile[field.key]) : worker.profile[field.key]}</span><button className="text-link" type="button" aria-label={t('{0} बदलें', t(field.label))} onClick={() => { setEdit(field.key); setDraft(worker.profile[field.key]); setError('') }}>{t('बदलें')}</button></>}</dd>
      </div>)}
    </dl></div>
    <div className="panel"><h2>{t('दस्तावेज़')}</h2><ul className="documents">{documents.map(([name, status]) => <li key={name}><span>{t(name)}</span><span className="pill" data-status={status}>{t(status)}</span></li>)}</ul></div>
    {confirm ? <div className="panel"><p>{t('इस टैब की प्रोफ़ाइल और बातचीत मिटाएँ?')}</p><div className="actions"><button className="button secondary" onClick={() => setConfirm(false)}>{t('रद्द')}</button><button className="button danger" onClick={onDelete}>{t('हाँ, मिटाएँ')}</button></div></div> : <button className="button danger" onClick={() => setConfirm(true)}>{t('डेटा मिटाएँ')}</button>}
  </section>
}

export function Schemes({ worker, commit, t, language }) {
  const [filter, setFilter] = useState('all')
  const [data, setData] = useState(null)
  const [fetchError, setFetchError] = useState('')
  const [loading, setLoading] = useState(true)
  const checked = worker.documents ?? {}

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setFetchError('')
    matchSchemes(buildBackendProfile(worker.profile), language)
      .then(result => { if (!cancelled) setData(result) })
      .catch(() => { if (!cancelled) setFetchError('सर्वर से योजना जानकारी नहीं मिल पाई। बैकएंड सर्वर (uvicorn) चालू है या नहीं देखें।') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [worker.profile, language])

  function check(id, value) { commit({ ...worker, documents: { ...checked, [id]: value } }) }

  const allSchemes = data ? [...data.matches, ...data.not_eligible] : []
  const filters = [['all', 'सभी'], ['eligible', 'एलिजिबल'], ['not_eligible', 'एलिजिबल नहीं'], ['missing', 'जानकारी बाकी']]
  const visible = allSchemes.filter(result => {
    if (filter === 'all') return true
    if (filter === 'eligible') return result.eligible
    if (filter === 'missing') return result.missing_criteria.length > 0
    if (filter === 'not_eligible') return !result.eligible && result.missing_criteria.length === 0
    return true
  })
  const atal = atalResult(worker.profile)

  return <section className="page stack">
    <header className="account-banner"><h1>{t('आपके लिए योजनाएँ')}</h1><img src="/site.webp" alt="" /></header>
    <p className="muted">{t('आपके जवाबों से प्रारंभिक जाँच। आवेदन से पहले बोर्ड या ज़िला श्रम कार्यालय से वर्तमान शर्तें और दस्तावेज़ की पुष्टि करें।')}</p>
    <RouteLink to="/chat" className="button primary">{t('पात्रता के सवाल भरें')}</RouteLink>
    {loading && <p className="panel" role="status">{t('योजनाओं की जाँच हो रही है…')}</p>}
    {fetchError && <p className="panel error" role="alert">{t(fetchError)}</p>}
    {data?.gate_passed === false && <p className="panel error" role="alert">{data.gate_error_hi}</p>}
    {data && <>
      <div className="actions" aria-label={t('नतीजे छाँटें')}>
        {filters.map(([id, label]) => <button className="button secondary" key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{t(label)}</button>)}
      </div>
      {!visible.length && <p className="panel">{t('इस श्रेणी में अभी कोई योजना नहीं है।')}</p>}
      {visible.map(result => <details className="panel scheme" data-status={result.eligible ? 'match' : result.missing_criteria.length ? 'unknown' : 'mismatch'} key={result.scheme_id}>
        <summary>
          <div className="scheme-title"><strong>{result.name_hi}</strong><Icon name="chevron-down" /></div>
          <div className="scheme-meta">
            <span className="muted">{result.benefit_hi}</span>
            <b className="status-chip" data-status={result.eligible ? 'match' : 'unknown'}><Icon name={result.eligible ? 'check' : 'clock'} />{result.eligible ? t('एलिजिबल') : `${result.score}%`}</b>
          </div>
          <p className="muted scheme-reason">{result.reason_hi}</p>
        </summary>
        <div className="stack scheme-detail">
          {result.met_criteria.length > 0 && <section><h2><Icon name="check" />{t('पूरी दिखने वाली शर्तें')}</h2><ul className="status-list">{result.met_criteria.map(item => <li key={item}><Icon name="check" />{item}</li>)}</ul></section>}
          {result.missing_criteria_detail.length > 0 && <section><h2><Icon name="clock" />{t('क्या जानकारी चाहिए')}</h2><ul className="status-list">{result.missing_criteria_detail.map(item => <li key={item.field}><Icon name="clock" />{item.message_hi}</li>)}</ul></section>}
          <section><h2>{t('आवेदन के लिए दस्तावेज़')}</h2>
            <ul className="document-checks">{result.documents_required.map(id => <li key={id}><label><input type="checkbox" checked={checked[id] ?? false} onChange={event => check(id, event.target.checked)} />{guideName(id, language)}</label><DocumentGuide documentId={id} t={t} language={language} /></li>)}</ul>
          </section>
          {result.documents_to_become_eligible?.length > 0 && <section><h2>{t('एलिजिबल बनने के लिए दस्तावेज़')}</h2>
            <ul className="document-checks">{result.documents_to_become_eligible.map(id => <li key={id}><span>{guideName(id, language)}</span><DocumentGuide documentId={id} t={t} language={language} /></li>)}</ul>
          </section>}
          {result.apply_at && <section><h2>{t('कहाँ आवेदन करें')}</h2><p>{result.apply_at}</p></section>}
        </div>
      </details>)}
    </>}
    <details className="panel scheme" data-status={atal.status} key="atal">
      <summary>
        <div className="scheme-title"><strong>{t(atal.name)}</strong><Icon name="chevron-down" /></div>
        <div className="scheme-meta"><span className="muted">{t(atal.category)}</span><b className="status-chip" data-status={atal.status}><Icon name={{ match: 'check', unknown: 'clock', mismatch: 'circle-x' }[atal.status]} />{t(atalStatusLabels[atal.status])}</b></div>
        {atal.status === 'mismatch' && <p className="muted scheme-reason">{t(atal.failed[0])}</p>}
      </summary>
      <div className="stack scheme-detail">
        {[['पूरी दिखने वाली शर्तें', atal.met, 'check'], ['अभी मेल क्यों नहीं दिखता', atal.failed, 'circle-x'], ['क्या जानकारी चाहिए', atal.missing, 'clock']].map(([label, items, icon]) => items.length > 0 && <section key={label}><h2>{t(label)}</h2><ul className="status-list">{items.map(item => <li key={item}><Icon name={icon} />{t(item)}</li>)}</ul></section>)}
        <section><h2>{t('दस्तावेज़ की तैयारी')}</h2><p className="muted">{t('जो उपलब्ध है उस पर निशान लगाएँ। कोई दस्तावेज़ अपलोड नहीं होता।')}</p>
          <ul className="document-checks">{atal.docs.map(id => {
            const backendId = atalDocuments[id]
            return <li key={id}><label><input type="checkbox" checked={checked[id] ?? (id === 'card' && worker.profile.card === 'हाँ')} onChange={event => check(id, event.target.checked)} />{backendId ? (guideName(backendId, language)) : t(atalDocumentLabels[id])}</label>{backendId && <DocumentGuide documentId={backendId} t={t} language={language} />}</li>
          })}</ul>
        </section>
        <section><h2>{t('अगला कदम')}</h2><p>{t(atal.next)}</p></section>
        {atal.exam && <section><h2>{t('लखनऊ प्रवेश परीक्षा में क्या पूछा जाता है')}</h2><p>{t(atal.exam)}</p></section>}
        <a className="text-link" href={atal.source} target="_blank" rel="noreferrer">{t('इस योजना का स्रोत')}</a>
      </div>
    </details>
    <a className="text-link" href={boardLink} target="_blank" rel="noreferrer">{t('बोर्ड और श्रम विभाग के लिंक')}</a>
  </section>
}

export function Admin({ t }) {
  const [demo, setDemo] = useState(() => readWorker(DEMO_PHONE))
  const [matches, setMatches] = useState(null)
  useEffect(() => {
    if (!('BroadcastChannel' in window)) return
    const channel = new BroadcastChannel('haq-saathi-demo')
    channel.onmessage = event => { if (event.data && Object.hasOwn(event.data, 'demo')) setDemo(event.data.demo) }
    const refresh = () => channel.postMessage('read-demo')
    refresh()
    const timer = setInterval(refresh, 3000)
    return () => { clearInterval(timer); channel.close() }
  }, [])
  useEffect(() => {
    if (!demo) { setMatches(null); return }
    let cancelled = false
    matchSchemes(buildBackendProfile(demo.profile)).then(result => { if (!cancelled) setMatches(result) }).catch(() => { if (!cancelled) setMatches(null) })
    return () => { cancelled = true }
  }, [demo])
  return <main className="admin stack" lang="en">
    <h1>Haq Saathi Demo Inspector</h1><p className="muted">Demo worker · +91 {DEMO_PHONE}</p>
    <div className="admin-grid">
      <section className="panel"><h2>Worker profile</h2><pre>{JSON.stringify(demo ? { ...demo.profile, card: t(demo.profile.card) } : {}, null, 2)}</pre></section>
      <section className="panel"><h2>Scheme results (backend)</h2>{matches ? <ul>
        {matches.matches.map(result => <li key={result.scheme_id}>{result.name_hi} · eligible · {result.score}%</li>)}
        {matches.not_eligible.map(result => <li key={result.scheme_id}>{result.name_hi} · not eligible · {result.score}%</li>)}
      </ul> : <p>Waiting for demo onboarding or backend unreachable.</p>}</section>
    </div>
    <section className="panel"><h2>Last five messages</h2>{demo?.messages.length ? <ol>{demo.messages.slice(-5).map(({ role, text }, index) => <li key={index}><strong>{role}</strong> · {text}</li>)}</ol> : <p>Waiting for a conversation.</p>}</section>
  </main>
}
