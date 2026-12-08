import { useEffect, useRef, useState } from 'react'
import { synthesizeSpeech } from './geminiSpeech.js'

function release(current) {
  current?.controller.abort()
  if (current?.url) URL.revokeObjectURL(current.url)
}

export function useSpeech(key) {
  const synth = window.speechSynthesis
  const audio = useRef(null)
  const active = useRef(null)
  const [loading, setLoading] = useState(false)
  const [hasAudio, setHasAudio] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const player = audio.current
    return () => {
      player?.pause()
      release(active.current)
      active.current = null
      synth?.cancel()
    }
  }, [synth])

  function stop() {
    audio.current?.pause()
    release(active.current)
    active.current = null
    synth?.cancel()
    setLoading(false)
    setHasAudio(false)
    setError('')
  }

  function speakWithDevice(text, locale) {
    if (!synth || !window.SpeechSynthesisUtterance) return false
    const prefix = locale.toLowerCase().split('-')[0]
    const voices = synth.getVoices()
    const voice = voices.find(item => item.lang.toLowerCase() === locale.toLowerCase())
      ?? voices.find(item => item.lang.toLowerCase().split('-')[0] === prefix)
    if (!voice && prefix !== 'en') return false
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = locale
    if (voice) utterance.voice = voice
    utterance.onerror = event => {
      if (!['canceled', 'interrupted'].includes(event.error)) setError('इस डिवाइस की आवाज़ नहीं चल पाई।')
    }
    synth.speak(utterance)
    return true
  }

  async function speak(raw, locale) {
    const text = raw.replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, '$1').replace(/[*_`#<>]/g, '').trim()
    if (!text) return
    stop()
    const useCloud = Boolean(key && audio.current && locale !== 'en-IN')
    if (!useCloud) {
      if (!speakWithDevice(text, locale)) setError('इस भाषा की आवाज़ के लिए Gemini जोड़ें या डिवाइस में voice चालू करें।')
      return
    }

    const current = { controller: new AbortController(), url: null }
    active.current = current
    const timeout = setTimeout(() => current.controller.abort(), 15_000)
    setLoading(true)
    try {
      const speech = await synthesizeSpeech({ key, text, locale, signal: current.controller.signal })
      if (active.current !== current) return
      current.url = URL.createObjectURL(speech)
      const player = audio.current
      player.src = current.url
      setHasAudio(true)
      try { await player.play() }
      catch (failure) {
        if (active.current !== current) return
        if (failure.name === 'NotAllowedError') setError('आवाज़ तैयार है। सुनने के लिए Play दबाएँ।')
        else throw failure
      }
    } catch {
      if (active.current !== current) return
      setHasAudio(false)
      release(current)
      active.current = null
      if (!speakWithDevice(text, locale)) setError('Gemini से आवाज़ नहीं चल पाई। फिर सुनने की कोशिश करें।')
    } finally {
      clearTimeout(timeout)
      if (active.current === current || active.current === null) setLoading(false)
    }
  }

  return { speak, stop, canSpeak: Boolean(synth || window.HTMLAudioElement), audio, loading, hasAudio, error }
}
