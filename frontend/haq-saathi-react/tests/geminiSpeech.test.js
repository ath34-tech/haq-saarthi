import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { test } from 'node:test'
import { synthesizeSpeech } from '../src/geminiSpeech.js'
import { generateReply } from '../src/gemini.js'

test('Hindi read-aloud requests Gemini speech audio rather than a device voice', async context => {
  const sample = Buffer.from('RIFF-test-WAVE')
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    const request = JSON.parse(options.body)
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/interactions')
    assert.equal(request.model, 'gemini-3.8-flash-lite-tts')
    assert.equal(request.input[0].content[0].text, 'आपने कितने दिन काम किया?')
    assert.match(request.input[0].content[0].annotations[0].style, /natural Indian Hindi/)
    return Response.json({ steps: [{ type: 'model_output', content: [{ type: 'audio', data: sample.toString('base64') }] }] })
  })

  const audio = await synthesizeSpeech({ key: 'test-key', text: 'आपने कितने दिन काम किया?', locale: 'hi-IN' })
  assert.equal(audio.type, 'audio/wav')
  assert.deepEqual(Buffer.from(await audio.arrayBuffer()), sample)
})

test('chat asks one question and confirms unclear material facts instead of guessing', async context => {
  context.mock.method(globalThis, 'fetch', async (_url, options) => {
    const request = JSON.parse(options.body)
    const prompt = request.systemInstruction.parts[0].text
    assert.match(prompt, /ask one specific, open question/)
    assert.match(prompt, /ordinary typos without interrupting/)
    assert.match(prompt, /ask the worker to confirm or correct it/)
    assert.match(prompt, /Never silently change a name or number/)
    assert.match(prompt, /Hindi in Devanagari/)
    assert.equal(request.contents[0].parts[0].text, 'मैं बनारस में [unclear] दिन काम किया।')
    return Response.json({ candidates: [{ content: { parts: [{ text: 'आपने कितने दिन काम किया?' }] } }] })
  })

  const reply = await generateReply({ key: 'test-key', model: 'gemini-flash-latest', language: 'Hindi in Devanagari', turns: [{ role: 'user', text: 'मैं बनारस में [unclear] दिन काम किया।' }] })
  assert.equal(reply, 'आपने कितने दिन काम किया?')
})
