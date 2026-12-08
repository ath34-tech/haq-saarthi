import { useEffect, useRef, useState } from 'react'
import { DEFAULT_MODEL, DEFAULT_API_KEY, BACKEND_URL, generateGroundedReply, transcribeAudio } from './gemini.js'
import { useSpeech } from './useSpeech.js'
import { useRecorder } from './useRecorder.js'
import { languages } from './languages.js'
import { translate } from './english.js'
import { openLiveDictation } from './liveDictation.js'
import Icon from './Icon.jsx'
import DocumentGuide from './DocumentGuide.jsx'
import { document_guides } from '../../../llm-communication/document-guides.json'
import { localize } from './localize.js'

const guideById = new Map(document_guides.map(g => [g.id, g]))
function guideName(id, language) {
  const guide = guideById.get(id)
  return guide ? localize(guide, 'name_hi', language) : id
}

function GeminiSettings({ gemini, onSave, onClose, hasRecording, t }) {
  const [apiKey, setKey] = useState(gemini.apiKey)
  const [model, setModel] = useState(gemini.model)

  return <form className="panel settings" onSubmit={event => {
    event.preventDefault()
    onSave({ apiKey: apiKey.trim(), model: model.trim() || DEFAULT_MODEL })
  }}>
    <h2>{t('Gemini सेटिंग')}</h2>
    <label htmlFor="gemini-key">API key</label>
    <input id="gemini-key" type="password" value={apiKey} onChange={event => setKey(event.target.value)} autoComplete="off" spellCheck={false} required />
    <label htmlFor="gemini-model">Model</label>
    <input id="gemini-model" value={model} onChange={event => setModel(event.target.value)} placeholder={DEFAULT_MODEL} />
    <p className="muted">{t('Key page refresh तक रहेगी। Chat का टेक्स्ट और Gemini से लिखवाई गई recording सीधे Google को जाती है।')}</p>
    <div className="actions">
      <button className="button primary" type="submit" disabled={!apiKey.trim()}>{t(hasRecording ? 'Key सहेजें और recording लिखें' : 'सहेजें')}</button>
      <button className="button secondary" type="button" onClick={onClose}>{t('बंद करें')}</button>
      {gemini.apiKey && gemini.apiKey !== DEFAULT_API_KEY && <button className="button danger" type="button" onClick={() => onSave({ apiKey: DEFAULT_API_KEY, model: DEFAULT_MODEL })}>{t('अपनी Key हटाकर डिफ़ॉल्ट पर जाएँ')}</button>}
    </div>
  </form>
}

export default function Chat({ worker, commit, gemini, onGemini, language, onLanguage }) {
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState('')
  const [settings, setSettings] = useState(false)
  const [voice, setVoice] = useState(false)
  const [error, setError] = useState('')
  const [transcribing, setTranscribing] = useState(false)
  const [recording, setRecording] = useState(null)
  const [voiceDraft, setVoiceDraft] = useState(false)
  const [captureUnavailable, setCaptureUnavailable] = useState(false)
  const request = useRef(null)
  const dictation = useRef(null)
  const transcript = useRef(null)
  const composerInput = useRef(null)
  const speech = useSpeech(gemini.apiKey)
  const recorder = useRecorder()
  const locale = languages[language] ?? languages.hi
  const speechLocale = language === 'hinglish' ? 'hi-IN' : locale.locale
  const greeting = locale.greeting(worker.profile.name)
  const listening = recorder.stage === 'recording'
  const busy = Boolean(pending) || transcribing || recorder.stage === 'permission'
  const exploreSchemes = {
    hi: 'योजनाओं के बारे में जानना है',
    en: 'Tell me about available schemes',
    mr: 'योजनांची माहिती हवी आहे',
    hinglish: 'Yojanaon ke baare mein jaanna hai',
  }[language]
  const canUseMic = window.isSecureContext && recorder.canRecord
  const t = translate(language)

  useEffect(() => () => {
    request.current?.abort()
    dictation.current?.controller?.abort()
    dictation.current?.live?.close()
    dictation.current = null
  }, [])
  useEffect(() => {
    const list = transcript.current
    list.scrollTop = list.scrollHeight
  }, [worker.messages, pending])
  useEffect(() => {
    if (listening && composerInput.current) composerInput.current.scrollLeft = composerInput.current.scrollWidth
  }, [draft, listening])

  async function send(rawText, fromMic = false) {
    const text = rawText.trim().slice(0, 1000)
    if (!text || busy || listening || request.current) return
    if (!gemini.apiKey) {
      setDraft(text)
      setSettings(true)
      return
    }
    const controller = new AbortController()
    request.current = controller
    const timeout = setTimeout(() => controller.abort('timeout'), 30_000)
    const turns = [...worker.messages, { role: 'user', text }]
    setDraft('')
    setError('')
    setPending(text)
    try {
      const { reply, profileUpdates, matchResult, applicationDraft } = await generateGroundedReply({ key: gemini.apiKey, model: gemini.model, turns, language: locale.speech, langCode: language, profile: worker.profile, phone: worker.phone, signal: controller.signal })
      if (controller.signal.aborted) return
      const nextProfile = profileUpdates ? { ...worker.profile, ...profileUpdates } : worker.profile
      commit({ ...worker, profile: nextProfile, messages: [...turns, { role: 'model', text: reply, speechLocale, matches: matchResult, applicationDraft }] })
      setVoiceDraft(false)
      if (voice || fromMic) speech.speak(reply, speechLocale)
    } catch (failure) {
      if (controller.signal.aborted && controller.signal.reason !== 'timeout') return
      setDraft(text)
      setError(controller.signal.aborted ? 'जवाब आने में देर हो गई। फिर भेजें।' : failure.message)
    } finally {
      clearTimeout(timeout)
      request.current = null
      if (!controller.signal.aborted || controller.signal.reason === 'timeout') setPending('')
    }
  }

  function acceptTranscript(text, prefix) {
    setDraft([prefix.trimEnd(), text].filter(Boolean).join(' ').slice(0, 1000))
    setVoiceDraft(true)
    setError('')
  }

  async function handleRecording(blob, connection = gemini, prefix = draft) {
    if (request.current) return
    dictation.current?.controller?.abort()
    dictation.current?.live?.close()
    dictation.current = null
    setRecording({ blob, prefix })
    setError('')
    recorder.clearError()
    if (!connection.apiKey) { setSettings(true); return }
    const controller = new AbortController()
    request.current = controller
    const timeout = setTimeout(() => controller.abort('timeout'), 30_000)
    setTranscribing(true)
    try {
      const text = await transcribeAudio({ key: connection.apiKey, model: connection.model, language: locale.speech, blob, signal: controller.signal })
      if (!controller.signal.aborted) {
        setRecording(null)
        acceptTranscript(text, prefix)
      }
    } catch (failure) {
      if (!controller.signal.aborted || controller.signal.reason === 'timeout') setError(controller.signal.aborted ? 'Recording लिखने में देर हो गई। फिर कोशिश करें।' : failure.message)
    } finally {
      clearTimeout(timeout)
      request.current = null
      if (!controller.signal.aborted || controller.signal.reason === 'timeout') setTranscribing(false)
    }
  }

  async function previewDictation(blob, session) {
    if (dictation.current !== session || session.failed || session.finishing || Date.now() - session.liveAt < 3000) return
    if (session.controller) { session.next = blob; return }

    const controller = new AbortController()
    session.controller = controller
    const timer = setTimeout(() => controller.abort(), 10_000)
    try {
      const text = await transcribeAudio({ key: gemini.apiKey, model: gemini.model, language: locale.speech, blob, signal: controller.signal, partial: true })
      if (text && dictation.current === session && !controller.signal.aborted && !session.finishing) acceptTranscript(text, session.prefix)
    } catch (failure) {
      if ([400, 401, 403, 404, 429].includes(failure.status)) {
        session.failed = true
        if (dictation.current === session && !session.live) setCaptureUnavailable(true)
      }
    } finally {
      clearTimeout(timer)
      session.controller = null
      const next = session.next
      session.next = null
      if (next) previewDictation(next, session)
    }
  }

  async function completeDictation(blob, session) {
    if (dictation.current !== session) return
    session.finishing = true
    session.controller?.abort()
    setTranscribing(true)
    const finalText = await session.live?.finish()
    if (dictation.current !== session) return
    if (finalText) {
      dictation.current = null
      setRecording(null)
      acceptTranscript(finalText, session.prefix)
      setTranscribing(false)
    } else {
      setTranscribing(false)
      handleRecording(blob, gemini, session.prefix)
    }
  }

  function microphone() {
    if (listening) { recorder.stop(); return }
    setError('')
    if (!gemini.apiKey) {
      setSettings(true)
      setError('Live dictation के लिए पहले Gemini जोड़ें।')
      return
    }
    speech.stop()
    dictation.current?.controller?.abort()
    dictation.current?.live?.close()
    const session = { prefix: draft, liveAt: 0 }
    dictation.current = session
    setCaptureUnavailable(false)
    if (recorder.canPreview && window.WebSocket) {
      session.live = openLiveDictation({
        key: gemini.apiKey,
        languageCodes: language === 'hinglish' ? [] : [locale.locale],
        onText(text) {
          if (dictation.current !== session) return
          session.liveAt = Date.now()
          session.controller?.abort()
          setCaptureUnavailable(false)
          acceptTranscript(text, session.prefix)
        },
        onUnavailable() {
          session.live = null
          session.liveAt = 0
          if (dictation.current === session && session.failed) setCaptureUnavailable(true)
        },
      })
    }
    recorder.record({
      onAudio: blob => completeDictation(blob, session),
      onPreview: blob => previewDictation(blob, session),
      onFrame: buffer => session.live?.push(buffer),
      onFailure() {
        session.live?.close()
        session.live = null
        if (dictation.current === session) setCaptureUnavailable(true)
      },
    })
  }

  function selectAudio(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 8 * 1024 * 1024) { setError('ऑडियो फ़ाइल 8 MB से छोटी होनी चाहिए।'); return }
    handleRecording(file)
  }

  function saveSettings(value) {
    onGemini(value)
    setSettings(false)
    setError('')
    if (value.apiKey && recording) handleRecording(recording.blob, value, recording.prefix)
  }

  async function applyDraft(index, draft) {
    setError('')
    try {
      const res = await fetch(`${BACKEND_URL}/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: worker.phone, kind: draft.kind, target_id: draft.target_id, details: draft.details }),
      })
      if (!res.ok) throw new Error()
      const applied = await res.json()
      const messages = worker.messages.map((turn, i) => i === index ? { ...turn, applicationDraft: { ...draft, applied: true, applicationId: applied.id } } : turn)
      commit({ ...worker, messages })
    } catch {
      setError('आवेदन दर्ज नहीं हो पाया। बैकएंड सर्वर (uvicorn) चालू है या नहीं देखें।')
    }
  }

  function bubble({ role, text, speechLocale: savedLocale, matches, applicationDraft }, key) {
    const replyLocale = savedLocale ?? (locale.locale === 'en-IN' && /[\u0900-\u097f]/u.test(text) ? 'hi-IN' : speechLocale)
    return <div className={`bubble ${role}`} key={key}>
      <p><span className="sr-only">{t(role === 'user' ? 'आप' : 'हक़ साथी')}: </span>{text}</p>
      {role === 'model' && speech.canSpeak && <button className="text-link listen" type="button" disabled={listening} onClick={() => speech.speak(text, replyLocale)}><Icon name="volume-2" />{locale.listen}</button>}
      {matches?.gate_passed === false && <p className="muted error">{matches.gate_error_hi}</p>}
      {(matches?.matches?.length > 0 || matches?.not_eligible?.length > 0) && <ul className="chat-matches">
        {[...(matches.matches ?? []), ...(matches.not_eligible ?? [])].map(m => <li key={m.scheme_id}>
          <details className="chat-match-card" data-eligible={m.eligible}>
            <summary>
              <strong>{m.name_hi}</strong>
              <span className="muted">{m.benefit_hi}</span>
              <span className={`status-chip ${m.eligible ? '' : 'muted'}`} data-status={m.eligible ? 'match' : 'unknown'}>
                <Icon name={m.eligible ? 'check' : 'clock'} />{m.eligible ? t('एलिजिबल') : `${m.score}%`}
              </span>
            </summary>
            <div className="stack scheme-detail">
              <p className="muted">{m.reason_hi}</p>
              {m.missing_criteria_detail?.length > 0 && <section><h3>{t('क्या जानकारी चाहिए')}</h3>
                <ul className="status-list">{m.missing_criteria_detail.map(item => <li key={item.field}><Icon name="clock" />{item.message_hi}</li>)}</ul>
              </section>}
              {m.documents_required?.length > 0 && <section><h3>{t('आवेदन के लिए दस्तावेज़')}</h3>
                <ul className="document-checks">{m.documents_required.map(id => <li key={id}><span>{guideName(id, language)}</span><DocumentGuide documentId={id} t={t} language={language} /></li>)}</ul>
              </section>}
              {m.documents_to_become_eligible?.length > 0 && <section><h3>{t('एलिजिबल बनने के लिए दस्तावेज़')}</h3>
                <ul className="document-checks">{m.documents_to_become_eligible.map(id => <li key={id}><span>{guideName(id, language)}</span><DocumentGuide documentId={id} t={t} language={language} /></li>)}</ul>
              </section>}
              {m.apply_at && <p className="muted">{t('कहाँ आवेदन करें')}: {m.apply_at}</p>}
            </div>
          </details>
        </li>)}
      </ul>}
      {applicationDraft && <div className="panel application-draft">
        <h3><Icon name="clipboard-list" />{t(applicationDraft.applied ? 'आवेदन दर्ज हो गया' : 'आपका फ़ॉर्म — जाँच लें')}</h3>
        <p>
          <strong>{applicationDraft.target_name_hi}</strong>{' '}
          <span className="muted">({t(applicationDraft.kind === 'scheme' ? 'योजना' : 'दस्तावेज़')})</span>
        </p>
        {Object.keys(applicationDraft.details ?? {}).length > 0 && <dl className="facts application-draft-fields">
          {Object.entries(applicationDraft.details).map(([field, value]) => <div key={field} className="fact">
            <dt>{t(field.replace(/_/g, ' '))}</dt><dd>{String(value)}</dd>
          </div>)}
        </dl>}
        {applicationDraft.applied
          ? <p className="muted">
              {t('यह आवेदन अब "आवेदन" टैब में दिखेगा। असल में जमा करने के लिए यहाँ जाएँ')}: {applicationDraft.apply_at ?? applicationDraft.online_portal ?? applicationDraft.kahan_banta_hai?.[0] ?? '—'}
            </p>
          : <div className="actions">
              <button className="button primary" type="button" onClick={() => applyDraft(key, applicationDraft)}><Icon name="check" />{t('Apply करें')}</button>
            </div>}
      </div>}
    </div>
  }

  return <section className="chat" aria-label={t('हक़ साथी से बातचीत')}>
    <div className="chat-toolbar">
      <button className="button secondary" type="button" aria-expanded={settings} disabled={busy || listening} onClick={() => setSettings(!settings)}>{t(gemini.apiKey ? 'Gemini सेटिंग' : 'Gemini जोड़ें')}</button>
      {speech.canSpeak && <button className="button secondary" type="button" aria-pressed={voice} onClick={() => { if (voice) speech.stop(); setVoice(!voice) }}>{t('आवाज़ में जवाब')}</button>}
    </div>
    {settings && <GeminiSettings gemini={gemini} hasRecording={Boolean(recording)} t={t} onClose={() => setSettings(false)} onSave={saveSettings} />}
    <div className="transcript" ref={transcript} role="log" aria-live="polite">
      <div className="chat-welcome"><strong>{t('योजना सहायता')}</strong><img src="/crew.webp" alt="" /></div>
      {bubble({ role: 'model', text: greeting }, 'greeting')}
      <div className="actions">
        <button className="button primary" disabled={busy || listening} onClick={() => send(exploreSchemes)}>
          <Icon name="book-open" />{exploreSchemes}
        </button>
        <button className="button secondary" disabled={busy || listening} aria-label={locale.listen + ' ' + exploreSchemes} onClick={() => speech.speak(exploreSchemes, speechLocale)}>
          <Icon name="volume-2" />{locale.listen}
        </button>
      </div>
      {worker.messages.map((turn, index) => bubble(turn, index))}
      {pending && <>{bubble({ role: 'user', text: pending }, 'pending')}<p className="muted" role="status">{locale.thinking}</p></>}
    </div>
    <div className="composer">
      <audio ref={speech.audio} controls preload="none" hidden={!speech.hasAudio} aria-label={t('जवाब की आवाज़')} />
      {speech.loading && <p role="status">{t('जवाब की आवाज़ तैयार हो रही है…')}</p>}
      {speech.error && <p className="muted" role="status">{t(speech.error)}</p>}
      {(error || recorder.error) && <p className="error" role="alert">{t(error || recorder.error)}</p>}
      {recorder.stage === 'permission' && <p role="status">{t('माइक की अनुमति का इंतज़ार है…')}</p>}
      {listening && <p role="status">{captureUnavailable ? t('अभी live text उपलब्ध नहीं है। Recording Stop के बाद लिखी जा सकती है।') : locale.dictating}</p>}
      {transcribing && <p role="status">{t('Gemini recording को लिख रहा है…')}</p>}
      {recording && !busy && !listening && <div className="stack">
        <p role="status">{t(gemini.apiKey ? 'Recording तैयार है।' : 'Recording तैयार है। उसे लिखने के लिए Gemini जोड़ें।')}</p>
        <div className="actions">
          {gemini.apiKey && <button type="button" className="button secondary" onClick={() => handleRecording(recording.blob, gemini, recording.prefix)}>{t('Recording लिखें')}</button>}
          <button type="button" className="text-link" onClick={() => { setRecording(null); setError('') }}>{t('Recording हटाएँ')}</button>
        </div>
      </div>}
      {voiceDraft && !busy && !listening && <p className="muted" role="status">{locale.review}</p>}
      {!canUseMic && <p className="muted">{t(window.isSecureContext ? 'इस browser में माइक उपलब्ध नहीं है।' : 'फ़ोन पर माइक के लिए इस ऐप का HTTPS लिंक खोलें।')}</p>}
      {(!canUseMic || recorder.error) && !busy && !listening && <label className="audio-file">
        <span>{t('ऑडियो फ़ाइल चुनें')}</span><input type="file" accept="audio/*,.m4a,.mp3,.wav,.ogg,.webm" onChange={selectAudio} />
      </label>}
      <form className="composer-row" onSubmit={event => { event.preventDefault(); send(draft, voiceDraft) }}>
        <label htmlFor="chat-message">{locale.message}</label>
        <div className="composer-controls">
          <input ref={composerInput} id="chat-message" aria-label={locale.message} value={draft} maxLength={1000} readOnly={listening || busy} onChange={event => setDraft(event.target.value)} />
          {canUseMic && <button className="button secondary" type="button" disabled={busy} onClick={microphone}><Icon name={listening ? 'square' : 'mic'} />{listening ? locale.stop : locale.mic}</button>}
          <button className="button primary" type="submit" disabled={!draft.trim() || busy || listening}><Icon name="send" />{locale.send}</button>
        </div>
      </form>
    </div>
  </section>
}
