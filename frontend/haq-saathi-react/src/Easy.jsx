import { useEffect, useRef, useState } from 'react'
import { DEFAULT_API_KEY, generateGroundedReply, transcribeAudio } from './gemini.js'
import { synthesizeSpeech } from './geminiSpeech.js'
import { openLiveDictation } from './liveDictation.js'
import { useRecorder } from './useRecorder.js'
import { useSpeech } from './useSpeech.js'
import { languages } from './languages.js'
import RouteLink from './RouteLink.jsx'
import './easy.css'
import { audible, confirmation } from './easyVoice.js'

const topics = [
  ['📚','बच्चे की पढ़ाई','Education','शिक्षण'],
  ['🏥','इलाज','Health','उपचार'],
  ['👶','बच्चे का जन्म','New baby','बाळाचा जन्म'],
  ['💍','शादी','Marriage','लग्न'],
  ['👷','मजदूर कार्ड','Worker card','कामगार कार्ड'],
  ['🎁','सभी लाभ बताओ','All benefits','सर्व लाभ'],
]
const answers = [
  ['✅','हाँ','Yes','हो'], ['❌','नहीं','No','नाही'],
  ['🤷','पता नहीं','I don’t know','माहीत नाही'],
  ['⏭','छोड़ दो','Skip','पुढे जा'],
  ['✋','जवाब सुधारना है','Correct my answer','उत्तर बदलायचे आहे'],
  ['💡','आसान भाषा में समझाओ','Explain simply','सोपे सांगा'],
]
const instructions = 'Guest voice conversation. Never ask for login, identifiers, bank details or prepare an application. Start from the need. Ask just one short spoken question at a time. Collect only relevant profile facts conversationally. Accept skips and unknowns without guessing. Read back important numbers, location and corrections for confirmation before matching. Latest confirmed corrections replace older facts. Use the eligibility tool with all confirmed facts and rerun after corrections. Explain one relevant result simply: possible benefit, missing fact or failed condition and next step. Never promise approval. If unavailable say try later without technical terms. Offer more by voice.'

export function ReadPage({ language = sessionStorage.getItem('haq-saathi:language') || 'hi', apiKey = DEFAULT_API_KEY }) {
  const speech = useSpeech(apiKey)
  const [active, setActive] = useState(false)
  function read() {
    if (active) {
      speech.stop()
      setActive(false)
      return
    }
    const main = document.querySelector('main')
    const text = Array.from(main?.querySelectorAll('h1,h2,p,summary,label,button,dt,dd,li') ?? [])
      .filter(node => node.getClientRects().length && !node.closest('.read-page, [hidden]'))
      .map(node => node.innerText.trim()).filter(Boolean).join('. ')
    setActive(true)
    speech.speak(text.replace(/[0-9०-९][0-9०-९ -]{8,}[0-9०-९]/g,'…').slice(0, 1400), languages[language].locale)
  }
  return <div className="read-page">
    <button type="button" onClick={read}>{active ? '⏹' : '🔊'} {active ? languages[language].stop : languages[language].listen}</button>
    <audio ref={speech.audio} controls={Boolean(speech.error && speech.hasAudio)} onEnded={() => setActive(false)} />
    {speech.error && <small>{speech.error}</small>}
  </div>
}

export default function Easy({ language, gemini, onLanguage }) {
  const locale = languages[language]
  const pick = (hi,en,mr) => language === 'en' ? en : language === 'mr' ? mr : hi
  const welcome = pick('नमस्ते! आपको किस काम में मदद चाहिए? आप बस इतना भी बोल सकते हैं कि योजनाओं के बारे में जानना है।','Hello! What do you need help with? You can also say, tell me about schemes.','नमस्कार! कोणती मदत हवी आहे? तुम्ही असेही म्हणू शकता, योजनांची माहिती हवी आहे.')
  const explore = pick('योजनाओं के बारे में जानना है','Tell me about schemes','योजनांची माहिती हवी आहे')
  const overview = pick(
    'निर्माण श्रमिकों के लिए बच्चों की पढ़ाई, इलाज, बच्चे के जन्म और शादी जैसी जरूरतों में मदद की योजनाएँ हैं। आप मजदूर कार्ड के बारे में भी पूछ सकते हैं। पहले किस बारे में बताऊँ? अगर अपने लिए सब देखना है तो बोलें, सभी लाभ बताओ।',
    'Construction workers can explore help with education, health, childbirth and marriage. You can also ask about a worker card. What should we discuss first? Say all benefits to check what may fit you.',
    'बांधकाम कामगारांसाठी शिक्षण, उपचार, बाळाचा जन्म आणि लग्नासाठी मदतीच्या योजना आहेत. कामगार कार्डबद्दलही विचारू शकता. आधी कशाबद्दल सांगू? स्वतःसाठी योजना तपासायला सर्व लाभ सांगा.',
  )
  const retry = pick('फिर कोशिश करें या तस्वीर चुनें।','Try again or choose a picture.','पुन्हा प्रयत्न करा किंवा चित्र निवडा.')
  const [prompt,setPrompt] = useState(welcome)
  const [draft,setDraft] = useState('')
  const [phase,setPhase] = useState('idle')
  const [started,setStarted] = useState(false)
  const [pending,setPending] = useState('')
  const recorder = useRecorder()
  const session = useRef({ turns: [], profile: {}, id: 0 }).current
  const player = useRef(null)
  useEffect(() => {
    if (recorder.stage === 'recording' && phase !== 'listening') recorder.stop()
  }, [recorder,phase])
  const [greet] = useState(() => () => say(welcome + ' ' + pick('पीला माइक दबाकर बोलें।','Tap the yellow microphone to speak.','पिवळे माइक बटण दाबून बोला.'),false))
  useEffect(() => {
    const timer = setTimeout(greet, 100)
    return () => clearTimeout(timer)
  }, [greet])
  useEffect(() => () => {
    session.id++
    session.controller?.abort()
    session.live?.close()
    clearTimeout(session.timer)
    session.audio?.pause()
    if (session.url) URL.revokeObjectURL(session.url)
    window.speechSynthesis?.cancel()
  }, [session])

  function cancel() {
    session.id++
    session.controller?.abort()
    session.live?.close()
    clearTimeout(session.timer)
    recorder.stop()
    player.current?.pause()
    if (session.url) URL.revokeObjectURL(session.url)
    session.url = null
    window.speechSynthesis?.cancel()
    setPhase('idle')
    return session.id
  }

  async function say(text, listen = true) {
    const id = cancel()
    setPhase('speaking')
    const done = () => {
      if (session.id !== id) return
      if (listen) record()
      else setPhase('idle')
    }
    try {
      session.controller = new AbortController()
      const blob = await synthesizeSpeech({key:gemini.apiKey,text,locale:locale.locale,signal:session.controller.signal})
      if (session.id !== id) return
      session.url = URL.createObjectURL(blob)
      const audio = player.current
      session.audio = audio
      audio.src = session.url
      audio.onended = done
      await audio.play()
    } catch {
      if (session.id !== id) return
      if (!window.speechSynthesis) { setPhase('idle'); return }
      const voice = new SpeechSynthesisUtterance(text)
      voice.lang = locale.locale
      voice.onend = done
      voice.onerror = () => { if (id === session.id) setPhase('idle') }
      window.speechSynthesis.speak(voice)
    }
  }

  async function answer(raw) {
    const text = raw.trim()
    if (!text) return
    if (/^(फिर से|दोबारा|repeat|again|पुन्हा)[ ।.!]*$/i.test(text)) return say(session.question || session.last || welcome)
    if (/^(बस|रुको|stop|थांबा)[ ।.!]*$/i.test(text)) { cancel(); return }
    const id = cancel()
    setStarted(true)
    setDraft(text)
    setPhase('thinking')
    session.controller = new AbortController()
    const turns = [...session.turns,{role:'user',text}]
    try {
      const result = await generateGroundedReply({
        key:gemini.apiKey,model:gemini.model,turns,profile:session.profile,
        language:locale.speech+'. '+instructions,langCode:language,signal:session.controller.signal,
      })
      if (session.id !== id) return
      session.turns = [...turns,{role:'model',text:result.reply}]
      if (result.profileUpdates) session.profile = {...session.profile,...result.profileUpdates}
      setPrompt(result.reply)
      session.last = result.reply
      setDraft('')
      say(result.reply)
    } catch {
      if (session.id === id) { setPrompt(retry); say(retry,false) }
    }
  }

  function confirmVoice(text) {
    const response = confirmation(text)
    if (session.pending && response === 'yes') return choose(session.pending)
    if (session.pending && response === 'no') {
      session.pending = ''
      session.question = ''
      setPending('')
      setDraft('')
      return say(pick('ठीक है, सही जवाब फिर बोलिए।','Please say the correct answer again.','योग्य उत्तर पुन्हा सांगा.'))
    }
    if (/^(stop|repeat|again|बस|रुको|दोबारा|फिर से|थांबा|पुन्हा)[ ।.!]*$/i.test(text)) return answer(text)
    session.pending = text
    setPending(text)
    session.question = text + '. ' + pick('क्या मैंने सही सुना? हाँ या नहीं बोलें।','Did I hear you correctly? Say yes or no.','मी बरोबर ऐकले का? हो किंवा नाही सांगा.')
    say(session.question)
  }

  function choose(text) {
    session.pending = ''
    session.question = ''
    setPending('')
    if (text === explore || /^(?:मुझे |मुझे सरकारी )?(?:सरकारी )?(?:योजना(?:ओं|एँ|एं)?|स्कीम)(?: के बारे में)? (?:जानना है|बताओ|जाननी है|की जानकारी चाहिए)|^(?:tell me about (?:government )?schemes|explore schemes|योजनांची माहिती|scheme[s]? ke baare mein)/i.test(text.trim())) {
      session.last = overview
      setStarted(false)
      setDraft('')
      setPrompt(overview)
      say(overview,true)
      return
    }
    answer(text)
  }

  function record() {
    const id = cancel()
    if (document.hidden) return
    if (!recorder.canRecord) { setPrompt(retry); return }
    setDraft('')
    setPhase('listening')
    let heard = ''
    if (window.WebSocket && recorder.canPreview) {
      session.live = openLiveDictation({
        key:gemini.apiKey,languageCodes:[locale.locale],onUnavailable:()=>{},
        onText(value) {
          if (session.id !== id) return
          heard = value
          setDraft(value)
          clearTimeout(session.timer)
          session.timer = setTimeout(recorder.stop,2200)
        },
      })
    }
    recorder.record({
      onPreview:()=>{}, onFrame:buffer=>{
        if (session.id !== id) return
        if (audible(buffer)) {
          clearTimeout(session.timer)
          session.timer = setTimeout(recorder.stop,2200)
        }
        session.live?.push(buffer)
      },
      onFailure:()=>{ if (session.id === id) session.live?.close() },
      async onAudio(blob) {
        if (session.id !== id) return
        if (document.hidden) { cancel(); return }
        clearTimeout(session.timer)
        setPhase('thinking')
        try {
          const live = await session.live?.finish()
          if (session.id !== id) return
          const text = live || heard || await transcribeAudio({key:gemini.apiKey,model:gemini.model,language:locale.speech,blob})
          if (session.id !== id) return
          if (!text?.trim()) throw new Error()
          confirmVoice(text.trim())
        } catch {
          if (session.id === id) { setPrompt(retry); say(retry,false) }
        }
      },
    })
  }

  useEffect(() => {
    function pause() {
      if (document.hidden) cancel()
    }
    document.addEventListener('visibilitychange', pause)
    return () => document.removeEventListener('visibilitychange', pause)
  })
  const busy = phase !== 'idle' && !(phase === 'listening' && recorder.error)
  return <main className="easy">
    <header><RouteLink to="/">⌂ {pick('घर','Home','घर')}</RouteLink>
      <select aria-label="Language" value={language} onChange={e=>onLanguage(e.target.value)}>
        {Object.entries(languages).map(([key,l])=><option key={key} value={key}>{l.label}</option>)}
      </select>
    </header>
    <audio ref={player}/>
    <h1 aria-live="polite">{pending ? session.question : prompt}</h1>
    <button onClick={()=>say(session.question || prompt,false)}>🔊 {locale.listen}</button>
    <button aria-label={busy ? locale.stop : locale.mic} className="talk" onClick={()=>busy ? cancel() : record()}>{busy ? '⏹' : '🎙️'}</button>
    <strong role="status">{busy ? phase === 'listening' ? locale.dictating : phase === 'thinking' ? locale.thinking : locale.stop : locale.mic}</strong>
    {recorder.error && <p>{retry}</p>}
    {draft && <p>{draft}</p>}
    {phase === 'listening' && <button onClick={recorder.stop}>{locale.send}</button>}
    {!started && !pending && <div className="explore-schemes">
      <button onClick={()=>choose(explore)}>📖 {explore}</button>
      <button aria-label={locale.listen+' '+explore} onClick={()=>say(explore,false)}>🔊</button>
    </div>}
    <div className="pictures">{(pending ? answers.slice(0,2) : started ? answers : topics).map(([picture,...labels])=>{
      const label = pick(...labels)
      return <div key={picture}><button onClick={()=>pending ? confirmVoice(label) : choose(label)}><span>{picture}</span>{label}</button>
        <button aria-label={locale.listen+' '+label} onClick={()=>say(label,false)}>🔊</button></div>
    })}</div>
    {started && !pending && <button onClick={()=>{
      cancel()
      setStarted(false)
      setDraft('')
      session.last = welcome
      setPrompt(welcome)
      say(welcome,false)
    }}>🏠 {pick('दूसरी मदद चाहिए','Choose another topic','दुसरी मदत हवी')}</button>}
    <form onSubmit={e=>{e.preventDefault();if (draft.trim()) choose(draft)}}>
      <input aria-label={locale.message} placeholder={locale.message} value={draft} onChange={e=>setDraft(e.target.value)}/>
      <button>{locale.send}</button>
    </form>
    <RouteLink to="/login">{pick('मोबाइल से लॉगिन और बाकी सुविधाएँ','Sign in for more tools','मोबाइल लॉगिन आणि इतर सुविधा')}</RouteLink>
  </main>
}
