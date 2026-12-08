import test from 'node:test'
import assert from 'node:assert/strict'
import { confirmation, audible } from '../src/easyVoice.js'

test('spoken confirmations distinguish replacements from consent', () => {
  for (const word of ['हाँ।','Yes!','हो','सही है']) assert.equal(confirmation(word),'yes')
  for (const word of ['नहीं','No','नाही']) assert.equal(confirmation(word),'no')
  assert.equal(confirmation('नहीं, उम्र 45 है'),'replace')
})
test('quiet audio does not extend the speaking timer', () => {
  assert.equal(audible(new Int16Array(320).buffer),false)
  assert.equal(audible(new Int16Array([900,-900]).buffer),true)
})
