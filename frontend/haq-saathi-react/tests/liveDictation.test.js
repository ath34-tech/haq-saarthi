import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openLiveDictation } from '../src/liveDictation.js'

test('interim transcript updates before the user ends the audio stream', async () => {
  const messages = []
  let socket
  globalThis.WebSocket = class {
    static OPEN = 1
    static CLOSING = 2
    readyState = 1
    bufferedAmount = 0

    constructor() { socket = this }
    receive(message) { this.onmessage({ data: JSON.stringify(message) }) }
    send(data) { messages.push(JSON.parse(data)) }
    close() { this.readyState = 3 }
  }

  const visible = []
  const dictation = openLiveDictation({ key: 'local-test', languageCodes: ['en-IN'], onText: text => visible.push(text), onUnavailable: () => assert.fail('Socket closed unexpectedly') })
  try {
    socket.onopen()
    dictation.push(new ArrayBuffer(3200))
    assert.equal(messages.length, 1)
    socket.receive({ setupComplete: {} })
    assert.equal(messages[1].realtimeInput.audio.mimeType, 'audio/pcm;rate=16000')

    socket.receive({ serverContent: { interimInputTranscription: { text: 'I need' } } })
    socket.receive({ serverContent: { interimInputTranscription: { text: 'I need school information' } } })
    assert.deepEqual(visible, ['I need', 'I need school information'])
    assert.equal(messages.some(message => message.realtimeInput?.audioStreamEnd), false)

    const finalized = dictation.finish()
    assert.deepEqual(messages.at(-1), { realtimeInput: { audioStreamEnd: true } })
    socket.receive({ serverContent: { inputTranscription: { text: 'I need school information.' }, turnComplete: true } })
    assert.equal(await finalized, 'I need school information.')
  } finally {
    dictation.close()
  }
})
