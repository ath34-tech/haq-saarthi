export const SPEECH_MODEL = 'gemini-3.8-flash-lite-tts'

export async function synthesizeSpeech({ key, text, locale, signal }) {
  const style = locale.startsWith('hi')
    ? 'Speak natural Indian Hindi, with clear pronunciation and a warm, unhurried conversational pace.'
    : 'Speak clearly and warmly, at an unhurried conversational pace.'

  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      model: SPEECH_MODEL,
      input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style }] }] }],
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice: 'Kore' }] },
    }),
    signal,
    redirect: 'error',
  })
  if (!response.ok) throw new Error('Gemini से आवाज़ नहीं बन पाई।')

  const result = await response.json()
  const output = result.steps?.filter(step => step.type === 'model_output')
    .flatMap(step => step.content ?? []).findLast(part => part.type === 'audio' && part.data)
  if (!output) throw new Error('Gemini से आवाज़ नहीं बन पाई।')

  const bytes = Uint8Array.from(atob(output.data), character => character.charCodeAt(0))
  return new Blob([bytes], { type: 'audio/wav' })
}
