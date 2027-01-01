import type { Event } from './dive.ts'

// The music and cues share one Web Audio clock. Resume it during the input
// gesture, even if the calendar still needs to come across the network.
export class Sound {
  private context?: AudioContext
  private master?: GainNode
  private score?: AudioBuffer
  private source?: AudioBufferSourceNode
  private music?: GainNode
  private noise?: AudioBuffer
  private playing = false
  private offset = 0
  private started = 0
  private pickup = 0
  private lastPickup = 0
  private motor?: OscillatorNode
  active = true

  engine(knots: number, airborne: boolean) {
    const ctx = this.context
    if (!ctx || !this.active || !this.playing) return
    if (!this.motor) {
      this.motor = ctx.createOscillator()
      this.motor.type = 'sawtooth'
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 259
      const gain = ctx.createGain()
      gain.gain.value = 0.078
      this.motor.connect(filter).connect(gain).connect(this.master!)
      this.motor.start()
    }
    this.motor.frequency.setTargetAtTime(39 + knots * 0.66 + (airborne ? 30 : 0), ctx.currentTime, 0.065)
  }

  constructor() {
    try {
      this.active = localStorage.getItem('git-dive:muted') !== 'yes'
    } catch {}
  }

  unlock() {
    if (!this.active || !window.AudioContext) return
    if (!this.context) {
      const ctx = (this.context = new AudioContext())
      this.master = ctx.createGain()
      this.master.gain.value = 0.8
      this.master.connect(ctx.destination)
      this.music = ctx.createGain()
      this.music.gain.value = 0.64
      this.music.connect(this.master)
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const samples = this.noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      void fetch(import.meta.env.BASE_URL + 'audio/rip-current.mp3')
        .then((r) => r.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((track) => {
          this.score = track
          if (this.playing) this.startTrack(this.position())
        })
        .catch(() => {
          /* Cues still work when the track is unavailable. */
        })
    }
    if (this.context.state !== 'running') void this.context.resume()
  }

  private position() {
    const elapsed = this.offset + (this.context?.currentTime ?? 0) - this.started
    return elapsed >= 78 ? 52 + ((elapsed - 52) % 26) : Math.max(0, elapsed)
  }

  private startTrack(offset: number) {
    const ctx = this.context
    if (!ctx || !this.score) return
    this.source?.stop()
    const src = (this.source = ctx.createBufferSource())
    src.buffer = this.score
    src.loop = true
    src.loopStart = 52
    src.loopEnd = 78
    src.connect(this.music!)
    src.start(0, offset)
  }

  start(offset = 0) {
    this.unlock()
    this.playing = true
    this.offset = offset
    this.started = this.context?.currentTime ?? 0
    this.startTrack(offset)
  }

  pause() {
    if (!this.playing) return
    this.offset = this.position()
    this.playing = false
    this.motor?.stop()
    this.motor = undefined
    this.source?.stop()
    this.source = undefined
  }
  resume() {
    if (!this.playing) this.start(this.offset)
  }

  set(on: boolean, time?: number) {
    this.active = on
    try {
      localStorage.setItem('git-dive:muted', on ? 'no' : 'yes')
    } catch {}
    if (on) this.unlock()
    const ctx = this.context
    if (ctx) {
      this.master!.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.01)
      if (on && time !== undefined) this.start(time < 78 ? time : 52 + ((time - 52) % 26))
    }
    if (on) this.play('tap')
  }

  private tone(
    from: number,
    to: number,
    length: number,
    volume: number,
    kind: OscillatorType = 'sine',
    delay = 0
  ) {
    const ctx = this.context!
    const time = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    osc.type = kind
    osc.frequency.setValueAtTime(from, time)
    osc.frequency.exponentialRampToValueAtTime(to, time + length)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0, time)
    env.gain.linearRampToValueAtTime(volume, time + 0.008)
    env.gain.exponentialRampToValueAtTime(0.0001, time + length)
    osc.connect(env).connect(this.master!)
    osc.start(time)
    osc.stop(time + length + 0.01)
  }
  private splash(cutoff: number, length: number, level: number) {
    const ctx = this.context!
    const now = ctx.currentTime
    const noise = ctx.createBufferSource()
    noise.buffer = this.noise!
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(cutoff, now)
    filter.frequency.exponentialRampToValueAtTime(110, now + length)
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(level, now)
    amp.gain.exponentialRampToValueAtTime(0.001, now + length)
    noise.connect(filter).connect(amp).connect(this.master!)
    noise.start(now)
    noise.stop(now + length)
  }

  play(cue: Event | 'tap' | 'start') {
    const ctx = this.context
    if (!ctx || !this.active) return
    const riff = (notes: number[], interval = 0.075, volume = 0.13) =>
      notes.forEach((f, i) => this.tone(f, f, 0.29, volume, 'triangle', i * interval))
    switch (cue) {
      case 'start':
        this.splash(4600, 0.64, 0.27)
        riff([330, 494, 659, 988])
        break
      case 'tap':
        riff([740])
        break
      case 'pearl':
      case 'gold': {
        if (ctx.currentTime - this.lastPickup < 0.06) return
        if (ctx.currentTime - this.lastPickup > 0.65) this.pickup = 0
        this.lastPickup = ctx.currentTime
        const freq = [659, 784, 880, 988, 1175, 1318][this.pickup++ % 6]
        this.tone(freq, freq, 0.18, 0.094)
        if (cue === 'gold') this.tone(freq * 1.5, freq * 1.5, 0.26, 0.074, 'sine', 0.062)
        break
      }
      case 'fire':
        this.tone(840, 195, 0.106, 0.046, 'triangle')
        break
      case 'pop':
        this.splash(3600, 0.24, 0.22)
        this.tone(188, 52, 0.18, 0.18)
        break
      case 'hit':
        this.splash(2800, 0.65, 0.54)
        this.tone(172, 38, 0.5, 0.2, 'sawtooth')
        break
      case 'dash':
        this.splash(5900, 0.32, 0.25)
        this.tone(98, 755, 0.28, 0.16, 'triangle')
        break
      case 'boost':
        riff([392, 494, 659, 784, 988, 1318], 0.05, 0.16)
        break
      case 'pulse':
        this.splash(920, 0.77, 0.26)
        this.tone(1288, 955, 0.65, 0.16)
        this.tone(1110, 990, 0.69, 0.11, 'sine', 0.21)
        break
      case 'danger':
        this.tone(330, 493, 0.22, 0.084, 'square')
        this.tone(330, 493, 0.2, 0.07, 'square', 0.31)
        break
      case 'laser':
        this.tone(480, 45, 0.67, 0.12, 'sawtooth')
        this.splash(6200, 0.78, 0.33)
        break
      case 'won':
        riff([392, 494, 587, 784, 988, 1175, 1568], 0.12, 0.22)
        this.splash(3600, 0.9, 0.35)
        break
      case 'lost':
        riff([440, 392, 330, 247, 164], 0.145, 0.21)
        break
    }
  }
}
