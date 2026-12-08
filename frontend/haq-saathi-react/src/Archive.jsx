import { useEffect, useState } from 'react'
import { BACKEND_URL, transcribeAudio } from './gemini.js'
import { useRecorder } from './useRecorder.js'
import { document_guides } from '../../../llm-communication/document-guides.json'
import { localize } from './localize.js'
import Icon from './Icon.jsx'

function kindLabel(kind, t) {
  return kind === 'scheme' ? t('योजना आवेदन') : t('दस्तावेज़ आवेदन')
}

function formatDate(iso, language) {
  try { return new Date(iso).toLocaleDateString(language === 'en' ? 'en-IN' : 'hi-IN') }
  catch { return iso }
}

// Feature 2 (decision-log D-018): one place showing every scheme/document
// application recorded from chat, plus documents the worker already has —
// uploaded here with a name they type OR speak (reuses the same
// record-then-transcribe flow Chat.jsx uses for voice messages).
export default function Archive({ worker, gemini, t, language }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [label, setLabel] = useState('')
  const [documentType, setDocumentType] = useState('')
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const recorder = useRecorder()
  const canUseMic = window.isSecureContext && recorder.canRecord
  const listening = recorder.stage === 'recording'

  function load() {
    setLoading(true)
    setError('')
    fetch(`${BACKEND_URL}/worker/${worker.phone}/archive`)
      .then(res => { if (!res.ok) throw new Error('status ' + res.status); return res.json() })
      .then(setData)
      .catch(() => setError('सर्वर से जानकारी नहीं मिल पाई। बैकएंड सर्वर (uvicorn) चालू है या नहीं देखें।'))
      .finally(() => setLoading(false))
  }

  useEffect(load, [worker.phone])

  async function transcribeLabel(blob) {
    if (!gemini.apiKey) { setError('आवाज़ से नाम लिखने के लिए पहले बातचीत टैब में Gemini जोड़ें।'); return }
    setTranscribing(true)
    setError('')
    try {
      const text = await transcribeAudio({ key: gemini.apiKey, model: gemini.model, language: language === 'en' ? 'en' : 'hi', blob })
      setLabel(current => [current.trim(), text].filter(Boolean).join(' '))
    } catch (failure) {
      setError(failure.message)
    } finally {
      setTranscribing(false)
    }
  }

  function microphone() {
    if (listening) { recorder.stop(); return }
    setError('')
    recorder.record({
      onAudio: blob => transcribeLabel(blob),
      onPreview: () => {},
      onFrame: () => {},
      onFailure: () => setError('रिकॉर्डिंग शुरू नहीं हो पाई। माइक जाँचें।'),
    })
  }

  async function upload(event) {
    event.preventDefault()
    if (!file || !label.trim()) { setError('दस्तावेज़ की फ़ाइल चुनें और नाम लिखें।'); return }
    setUploading(true)
    setError('')
    const form = new FormData()
    form.append('label', label.trim())
    if (documentType) form.append('document_id', documentType)
    form.append('file', file)
    try {
      const res = await fetch(`${BACKEND_URL}/worker/${worker.phone}/documents`, { method: 'POST', body: form })
      if (!res.ok) throw new Error('status ' + res.status)
      setFile(null)
      setLabel('')
      setDocumentType('')
      load()
    } catch {
      setError('अपलोड नहीं हो पाया। सर्वर जाँचकर फिर कोशिश करें।')
    } finally {
      setUploading(false)
    }
  }

  return <section className="page stack archive-page">
    <h1>{t('आपके आवेदन और दस्तावेज़')}</h1>
    <p className="muted">{t('बातचीत में किसी योजना या दस्तावेज़ के लिए आवेदन करने पर वो यहाँ दर्ज हो जाता है। अपने पुराने दस्तावेज़ भी यहाँ अपलोड करके रख सकते हैं।')}</p>

    {error && <p className="error" role="alert">{t(error)}</p>}

    <div className="panel">
      <h2>{t('आवेदन')}</h2>
      {loading && <p role="status">{t('लोड हो रहा है…')}</p>}
      {!loading && data?.applications?.length > 0 && <ul className="status-list">
        {data.applications.map(application => <li key={application.id}>
          <Icon name="clipboard-list" />
          <span>
            <strong>{application.target_name_hi ?? application.target_id}</strong>
            <span className="muted"> — {kindLabel(application.kind, t)} · {formatDate(application.created_at, language)}</span>
          </span>
        </li>)}
      </ul>}
      {!loading && !data?.applications?.length && <p className="muted">{t('अभी कोई आवेदन दर्ज नहीं है। बातचीत में किसी योजना या दस्तावेज़ के लिए आवेदन करने को कहें।')}</p>}
    </div>

    <div className="panel">
      <h2>{t('आपके दस्तावेज़')}</h2>
      {!loading && data?.documents?.length > 0 && <ul className="status-list">
        {data.documents.map(document => <li key={document.id}>
          <Icon name="file-text" />
          <a className="text-link" href={`${BACKEND_URL}${document.url}`} target="_blank" rel="noreferrer">{document.label}</a>
        </li>)}
      </ul>}
      {!loading && !data?.documents?.length && <p className="muted">{t('अभी कोई दस्तावेज़ अपलोड नहीं किया गया है।')}</p>}

      <form className="stack upload-form" onSubmit={upload}>
        <label htmlFor="doc-label">{t('दस्तावेज़ का नाम')}</label>
        <div className="composer-controls">
          <input id="doc-label" value={label} onChange={event => setLabel(event.target.value)} placeholder={t('जैसे: मेरा श्रमिक कार्ड')} />
          {canUseMic && <button type="button" className="button secondary" disabled={transcribing} onClick={microphone}>
            <Icon name={listening ? 'square' : 'mic'} />{t(listening ? 'रोकें' : 'बोलकर बताएँ')}
          </button>}
        </div>
        {transcribing && <p role="status">{t('आवाज़ लिखी जा रही है…')}</p>}

        <label htmlFor="doc-type">{t('किस तरह का दस्तावेज़ है? (वैकल्पिक)')}</label>
        <select id="doc-type" value={documentType} onChange={event => setDocumentType(event.target.value)}>
          <option value="">{t('चुनें')}</option>
          {document_guides.map(guide => <option key={guide.id} value={guide.id}>{localize(guide, 'name_hi', language)}</option>)}
        </select>

        <label htmlFor="doc-file">{t('फ़ाइल चुनें (फ़ोटो या PDF)')}</label>
        <input id="doc-file" type="file" accept="image/*,.pdf" onChange={event => setFile(event.target.files?.[0] ?? null)} />

        <button className="button primary" type="submit" disabled={uploading}><Icon name="upload" />{t(uploading ? 'अपलोड हो रहा है…' : 'अपलोड करें')}</button>
      </form>
    </div>
  </section>
}
