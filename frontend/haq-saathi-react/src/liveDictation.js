const endpoint = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent'

export function openLiveDictation({ key, languageCodes, onText, onUnavailable }) {
  const url = new URL(endpoint)
  url.searchParams.set('key', key)
  const socket = new WebSocket(url)
  socket.binaryType = 'arraybuffer'

  const queued = []
  const finalized = []
  let interim = ''
  let ready = false
  let closed = false
  let finishResult
  let finishTimer
  let finalCountAtStop
  const setupTimer = setTimeout(() => unavailable(), 5000)

  const send = message => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
    else unavailable()
  }
  const text = () => [...finalized, interim].filter(Boolean).join(' ')

  function close(result = null) {
    if (closed) return
    closed = true
    clearTimeout(setupTimer)
    clearTimeout(finishTimer)
    queued.length = 0
    if (socket.readyState < WebSocket.CLOSING) socket.close()
    finishResult?.(result)
  }

  function unavailable() {
    if (closed) return
    close()
    onUnavailable()
  }

  function sendAudio(buffer) {
    if (socket.bufferedAmount > 512 * 1024) { unavailable(); return }
    const data = btoa(String.fromCharCode(...new Uint8Array(buffer)))
    send({ realtimeInput: { audio: { data, mimeType: 'audio/pcm;rate=16000' } } })
  }

  socket.onopen = () => {
    if (closed) return
    send({ setup: {
      model: 'models/gemini-3.5-transcribe-live',
      generationConfig: { responseModalities: ['TEXT'] },
      inputAudioTranscription: { languageCodes, mode: 'VERBATIM' },
    } })
  }
  socket.onmessage = event => {
    if (closed) return
    let message
    try { message = JSON.parse(typeof event.data === 'string' ? event.data : new TextDecoder().decode(event.data)) }
    catch { unavailable(); return }
    if (message.error) { unavailable(); return }
    if (message.setupComplete) {
      ready = true
      clearTimeout(setupTimer)
      queued.splice(0).forEach(buffer => { if (!closed) sendAudio(buffer) })
    }
    const content = message.serverContent
    if (!content) return
    const finalText = content.inputTranscription?.text?.trim()
    if (finalText) {
      finalized.push(finalText)
      interim = ''
    }
    if (content.interimInputTranscription?.text) interim = content.interimInputTranscription.text.trim()
    if (finalText || interim) onText(text())
    if (finishResult && content.turnComplete && finalized.length > finalCountAtStop && !interim) close(text())
  }
  socket.onerror = unavailable
  socket.onclose = unavailable

  return {
    push(buffer) {
      if (closed || finishResult) return
      if (ready) sendAudio(buffer)
      else if (queued.length < 50) queued.push(buffer)
    },
    finish() {
      if (closed || !ready) { close(); return Promise.resolve(null) }
      return new Promise(resolve => {
        finishResult = resolve
        finalCountAtStop = finalized.length
        finishTimer = setTimeout(() => close(finalized.length && !interim ? text() : null), 1200)
        send({ realtimeInput: { audioStreamEnd: true } })
      })
    },
    close,
  }
}
