import { useEffect, useRef, useState } from 'react'

const formats = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']

function releaseCapture(current) {
  clearTimeout(current?.timer)
  current?.stream?.getTracks().forEach(track => track.stop())
  if (current?.audio && current.audio.state !== 'closed') current.audio.close().catch(() => {})
}

export function useRecorder() {
  const capture = useRef(null)
  const [stage, setStage] = useState('idle')
  const [error, setError] = useState('')
  const canRecord = Boolean(window.MediaRecorder && navigator.mediaDevices?.getUserMedia)
  const canPreview = Boolean(window.AudioContext && window.AudioWorkletNode)

  useEffect(() => () => {
    const current = capture.current
    capture.current = null
    releaseCapture(current)
  }, [])

  async function record({ onAudio, onPreview, onFrame, onFailure }) {
    if (!canRecord || capture.current) return
    const current = {}
    capture.current = current
    setError('')
    setStage('permission')
    function release() {
      releaseCapture(current)
      if (capture.current !== current) return false
      capture.current = null
      setStage('idle')
      return true
    }

    if (onPreview && canPreview) {
      try {
        current.audio = new AudioContext({ sampleRate: 16000 })
        current.audio.resume().catch(() => {})
      } catch { /* Continue with a complete clip if live capture is unavailable. */ }
    }

    try {
      current.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      if (capture.current !== current) { release(); return }
      const mimeType = formats.find(type => MediaRecorder.isTypeSupported(type))
      if (!mimeType) throw new Error('इस browser का audio format समर्थित नहीं है।')
      const recorder = new MediaRecorder(current.stream, { mimeType })
      current.recorder = recorder
      const chunks = []
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      recorder.onstop = () => {
        if (!release()) return
        const blob = new Blob(chunks, { type: recorder.mimeType || mimeType })
        if (blob.size < 200) { onFailure(); setError('Recording बहुत छोटी थी। बोलकर फिर रोकें।'); return }
        if (blob.size > 8 * 1024 * 1024) { onFailure(); setError('Recording बहुत बड़ी है। छोटा संदेश रिकॉर्ड करें।'); return }
        onAudio(blob)
      }
      recorder.onerror = () => {
        if (!release()) return
        onFailure()
        setError('Recording बीच में रुक गई। माइक जाँचकर फिर कोशिश करें।')
      }
      recorder.start()
      setStage('recording')
      current.timer = setTimeout(() => { if (recorder.state === 'recording') recorder.stop() }, 25_000)
      const audio = current.audio
      if (audio?.audioWorklet) {
        audio.audioWorklet.addModule(`${import.meta.env.BASE_URL}dictation-worklet.js`).then(() => {
          if (capture.current !== current || recorder.state !== 'recording') return
          const node = new AudioWorkletNode(audio, 'dictation-capture', { numberOfOutputs: 0 })
          node.port.onmessage = event => {
            if (capture.current !== current || recorder.state !== 'recording') return
            if (event.data.pcm) onFrame(event.data.pcm)
            if (event.data.wav) onPreview(new Blob([event.data.wav], { type: 'audio/wav' }))
          }
          audio.createMediaStreamSource(current.stream).connect(node)
        }).catch(onFailure)
      } else onFailure()
    } catch (failure) {
      if (!release()) return
      onFailure()
      const errors = {
        NotAllowedError: 'Browser की माइक permission चालू करें और फिर बोलें।',
        NotFoundError: 'माइक नहीं मिला। फ़ोन या हेडसेट की माइक जाँचें।',
        NotReadableError: 'माइक किसी दूसरे app में चल रहा हो सकता है। उसे बंद करके फिर कोशिश करें।',
      }
      setError(errors[failure.name] ?? 'इस browser में recording चालू नहीं हुई।')
    }
  }

  function stop() {
    const recorder = capture.current?.recorder
    if (recorder?.state === 'recording') recorder.stop()
  }

  return { canRecord, canPreview, record, stop, stage, error, clearError: () => setError('') }
}
