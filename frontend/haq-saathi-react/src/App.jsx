import { useEffect, useState } from 'react'
import Easy, { ReadPage } from './Easy.jsx'
import Chat from './Chat.jsx'
import { Admin, Landing, Login, Onboarding, Profile, Schemes } from './Screens.jsx'
import Guides, { GuideDetail } from './Guides.jsx'
import Archive from './Archive.jsx'
import { buildBackendProfile } from './schemeFields.js'
import { syncWorkerProfile } from './backendMatch.js'
import { ACTIVE_PHONE, DEMO_PHONE, eraseWorker, readWorker, saveWorker } from './worker.js'
import { DEFAULT_MODEL, DEFAULT_API_KEY } from './gemini.js'
import RouteLink from './RouteLink.jsx'
import { currentPath, navigate } from './navigation.js'
import { translate } from './english.js'
import { languages } from './languages.js'
import Icon from './Icon.jsx'

const tabs = { '/chat': ['message-circle', 'बातचीत'], '/schemes': ['clipboard-list', 'योजनाएँ'], '/guides': ['book-open', 'गाइड'], '/archive': ['folder', 'आवेदन'], '/profile': ['user-round', 'प्रोफ़ाइल'] }

export default function App() {
  const [path, setPath] = useState(currentPath)
  const [phone, setPhone] = useState(() => sessionStorage.getItem(ACTIVE_PHONE) ?? '')
  const [worker, updateWorker] = useState(() => phone ? readWorker(phone) : null)
  const [language, setLanguage] = useState(() => sessionStorage.getItem('haq-saathi:language') ?? 'hi')
  const [gemini, setGemini] = useState({ apiKey: DEFAULT_API_KEY, model: DEFAULT_MODEL })
  const t = translate(language)

  const isGuideDetail = path.startsWith('/guides/')
  const inTabsArea = path in tabs || isGuideDetail
  const route = inTabsArea && !worker ? (phone ? '/onboarding' : '/login')
    : path === '/onboarding' && (!phone || worker) ? (worker ? '/chat' : '/login') : path
  const activeTab = route.startsWith('/guides/') ? '/guides' : route

  useEffect(() => {
    const handleRoute = () => setPath(currentPath())
    addEventListener('popstate', handleRoute)
    return () => removeEventListener('popstate', handleRoute)
  }, [])
  useEffect(() => {
    if (route !== path) navigate(route, true)
    document.documentElement.lang = language === 'hinglish' ? 'hi-Latn' : language
    document.title = language === 'en' ? 'Haq Saathi' : 'Haq Saathi | हक़ साथी'
  }, [route, path, language])
  useEffect(() => { sessionStorage.setItem('haq-saathi:language', language) }, [language])
  useEffect(() => {
    const viewport = window.visualViewport
    const resize = () => {
      if (viewport?.scale === 1) document.documentElement.style.setProperty('--visible-height', `${viewport.height}px`)
    }
    resize()
    viewport?.addEventListener('resize', resize)
    return () => viewport?.removeEventListener('resize', resize)
  }, [])
  useEffect(() => {
    if (!('BroadcastChannel' in window)) return
    const channel = new BroadcastChannel('haq-saathi-demo')
    channel.onmessage = event => {
      if (event.data === 'read-demo') {
        const demo = readWorker(DEMO_PHONE)
        if (demo) channel.postMessage({ demo })
      }
    }
    return () => channel.close()
  }, [])

  function login(number) {
    const existing = readWorker(number)
    sessionStorage.setItem(ACTIVE_PHONE, number)
    setPhone(number)
    updateWorker(existing)
    navigate(existing ? '/chat' : '/onboarding')
  }

  function commit(nextWorker) { updateWorker(saveWorker(nextWorker)) }

  function complete(profile) {
    commit({ phone, profile, messages: [] })
    syncWorkerProfile(phone, { ...buildBackendProfile(profile), telegram_contact: profile.telegram || undefined })
    navigate('/chat', true)
  }

  function removeProfile() {
    eraseWorker(phone)
    if (phone === DEMO_PHONE && 'BroadcastChannel' in window) {
      const channel = new BroadcastChannel('haq-saathi-demo')
      channel.postMessage({ demo: null })
      channel.close()
    }
    updateWorker(null)
    setPhone('')
    setGemini({ apiKey: DEFAULT_API_KEY, model: DEFAULT_MODEL })
    navigate('/login', true)
  }

  if (route === '/easy') return <Easy key={language} language={language} gemini={gemini} onLanguage={setLanguage} />
  if (route === '/login') return <Login initialPhone={phone} onLogin={login} t={t} />
  if (route === '/onboarding') return <Onboarding key={phone} onComplete={complete} t={t} english={language === 'en'} />
  if (route === '/admin') return <Admin t={t} />
  if (!(route in tabs) && !route.startsWith('/guides/')) return <Landing language={language} onLanguage={setLanguage} />

  return <div className="worker-shell">
    <a className="skip-link" href="#main-content">{t('मुख्य सामग्री पर जाएँ')}</a>
    <header className="app-header">
      <div className="header-inner">
        <RouteLink to="/" className="brand">{t('हक़ साथी')}</RouteLink>
        <ReadPage key={route} language={language} apiKey={gemini.apiKey} />
        <div className="header-right">
          <span className="worker-name">{worker.profile.name}</span>
          <label className="header-language"><span className="sr-only">{t('भाषा')}</span>
            <select aria-label={t('भाषा चुनें — पूरी वेबसाइट इसी भाषा में दिखेगी')} value={language} onChange={event => setLanguage(event.target.value)}>
              {Object.entries(languages).map(([id, option]) => <option key={id} value={id}>{option.label}</option>)}
            </select>
          </label>
        </div>
      </div>
    </header>
    <main id="main-content" className="worker-main" tabIndex={-1}>
      {route === '/chat' && <Chat key={phone} worker={worker} commit={commit} gemini={gemini} onGemini={setGemini} language={language} onLanguage={setLanguage} />}
      {route === '/profile' && <Profile worker={worker} commit={commit} onDelete={removeProfile} t={t} english={language === 'en'} />}
      {route === '/schemes' && <Schemes worker={worker} commit={commit} t={t} language={language} />}
      {route === '/guides' && <Guides t={t} language={language} />}
      {route.startsWith('/guides/') && <GuideDetail id={route.slice('/guides/'.length)} t={t} language={language} />}
      {route === '/archive' && <Archive worker={worker} gemini={gemini} t={t} language={language} />}
    </main>
    <nav className="tabs" aria-label={t('मुख्य नेविगेशन')}>
      <div className="tabs-inner">{Object.entries(tabs).map(([url, [icon, title]]) => <RouteLink key={url} to={url} current={activeTab === url}><Icon name={icon} />{t(title)}</RouteLink>)}</div>
    </nav>
  </div>
}
