class DictationCapture extends AudioWorkletProcessor {
  constructor() {
    super()
    this.samples = []
    this.length = 0
    this.lastSnapshot = 0
    this.frame = new Int16Array(Math.round(sampleRate * 0.1))
    this.frameOffset = 0
  }

  process(inputs) {
    const channel = inputs[0]?.[0]
    if (!channel?.length) return true

    const pcm = Int16Array.from(channel, value => Math.max(-1, Math.min(1, value)) * (value < 0 ? 32768 : 32767))
    this.samples.push(pcm)
    for (const sample of pcm) {
      this.frame[this.frameOffset++] = sample
      if (this.frameOffset === this.frame.length) {
        this.port.postMessage({ pcm: this.frame.buffer }, [this.frame.buffer])
        this.frame = new Int16Array(Math.round(sampleRate * 0.1))
        this.frameOffset = 0
      }
    }
    this.length += channel.length
    if (this.length - this.lastSnapshot < sampleRate * 2.5) return true
    this.lastSnapshot = this.length

    const buffer = new ArrayBuffer(44 + this.length * 2)
    const view = new DataView(buffer)
    const tag = (offset, name) => [...name].forEach((letter, index) => view.setUint8(offset + index, letter.charCodeAt(0)))
    tag(0, 'RIFF')
    view.setUint32(4, buffer.byteLength - 8, true)
    tag(8, 'WAVE')
    tag(12, 'fmt ')
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, 1, true)
    view.setUint32(24, sampleRate, true)
    view.setUint32(28, sampleRate * 2, true)
    view.setUint16(32, 2, true)
    view.setUint16(34, 16, true)
    tag(36, 'data')
    view.setUint32(40, this.length * 2, true)
    let offset = 44
    for (const segment of this.samples) {
      for (const sample of segment) {
        view.setInt16(offset, sample, true)
        offset += 2
      }
    }
    this.port.postMessage({ wav: buffer }, [buffer])
    return true
  }
}

registerProcessor('dictation-capture', DictationCapture)
