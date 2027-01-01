import track from './anthem.mp3?url'
import { smooth, rng, outro } from './course.js'
const duration = 135

import { finale } from './finale.js'

const mp3 = fetch(track).then((r) => r.arrayBuffer())
const random = rng(927)
export async function music(ctx) {
  return ctx.decodeAudioData((await mp3).slice(0))
}

// An identical Web Audio graph drives the performance and offline video mix.
export class SoundRig {
  constructor(ctx, score, start = ctx.currentTime) {
    this.ctx = ctx
    this.start = start
    const gain = (v, output) => {
      const g = ctx.createGain()
      g.gain.value = v
      g.connect(output)
      return g
    }
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -6
    comp.ratio.value = 5
    comp.knee.value = 7
    comp.attack.value = 0.002
    comp.release.value = 0.14
    this.output = gain(1, ctx.destination)
    comp.connect(this.output)
    const main = (this.main = gain(0.94, comp))
    this.sources = []
    this.pulse = 0
    const song = ctx.createBufferSource()
    song.buffer = score
    this.filter = ctx.createBiquadFilter()
    this.filter.type = 'lowpass'
    this.filter.frequency.value = 15000
    song.loop = true
    song.loopStart = 35
    song.loopEnd = 95
    this.songLevel = gain(1.03, main)
    song.connect(this.filter).connect(this.songLevel)
    this.sources.push(song)
    // A quiet octave double follows the harmony of the current bar. It
    // blooms during sustained streaks and the gold month.
    this.score = score
    song.start(start)
    const effects = (this.fx = gain(1.12, main))
    // Wide short tunnel return. The send follows the actual tunnel boundaries.
    const send = (this.send = ctx.createGain())
    send.gain.value = 0
    const echo = ctx.createDelay()
    echo.delayTime.value = 0.137
    send.connect(echo)
    echo.connect(effects)
    this.noise = ctx.createBuffer(2, ctx.sampleRate * 2, ctx.sampleRate)
    for (let i = 0; i < 2; i++) {
      const channel = this.noise.getChannelData(i)
      for (let j = 0; j < channel.length; j++) channel[j] = random() * 2 - 1
    }
    const layer = (freq, Q, type) => {
      const src = ctx.createBufferSource()
      src.buffer = this.noise
      src.loop = true
      const bp = ctx.createBiquadFilter()
      bp.type = type
      bp.Q.value = Q
      bp.frequency.value = freq
      src.connect(bp)
      const out = gain(0, effects)
      bp.connect(out)
      out.connect(send)
      src.start(start, random())
      this.sources.push(src)
      src.stop(start + duration)
      return out.gain
    }
    this.wind = layer(515, 0.55, 'lowpass')
    this.wake = layer(1950, 0.55, 'bandpass')
    this.fizz = layer(5500, 0.71, 'highpass')
    this.rumble = layer(145, 1.7, 'lowpass')
    // Two closely detuned outboards. The low harmonics supply exhaust noise,
    // while the turbine harmonics rise with the throttle.
    this.motors = []
    const coefs = [
      0, 1, 0.18, 0.33, 0.45, 0.15, 0.1, 0.015, 0.15, 0.025, 0.06, 0.08, 0.03, 0.012, 0.02, 0.06,
    ]
    const wave = ctx.createPeriodicWave(new Float32Array(coefs.length), new Float32Array(coefs))
    for (let pan of [-0.44, 0.44]) {
      const o = ctx.createOscillator(),
        lr = ctx.createStereoPanner()
      lr.pan.value = pan
      o.setPeriodicWave(wave)
      const level = gain(0.064, effects)
      level.connect(send)
      o.connect(lr).connect(level)
      o.start(start)
      this.sources.push(o)
      o.stop(start + duration)
      this.motors.push([o, level.gain])
    }
    this.count = 0
  }
  celebrate(midnight) {
    this.scheduled = true
    // The last 310 m have a fixed speed. Crossfade to the recorded rise so
    // the musical downbeat at 90.0 s lands on the player's actual finish.
    const c = this.ctx,
      at = this.start + midnight
    const close = c.createBufferSource(),
      level = c.createGain()
    close.buffer = this.score
    close.connect(level).connect(this.main)
    level.gain.setValueAtTime(0, at - 3.8)
    level.gain.linearRampToValueAtTime(1.15, at - 2.92)
    this.songLevel.gain.setValueAtTime(1.03, at - 3.8)
    this.songLevel.gain.linearRampToValueAtTime(0, at - 2.92)
    close.start(at - 3.8, 86.2)
    this.sources.push(close)
    const master = this.main.gain
    master.setValueAtTime(0.94, this.start + midnight + outro - 1.1)
    master.linearRampToValueAtTime(0, this.start + midnight + outro)
    for (let n = 4; n >= 0; n--)
      this.tone(
        midnight - n,
        n ? 880 : 1320,
        n ? 880 : 1320,
        n ? 0.107 : 0.46,
        'sine',
        n ? 0.063 : 0.084,
      )
    for (const [delay, x, , size] of finale) {
      const t = midnight + delay,
        pan = x * 1.8
      const strength = size / 0.22
      this.burst(t - 0.51, 540, 4100, 0.6, 0.075 * strength, pan)
      this.burst(t + 0.052, 295, 60, 1.05, 0.47 * strength, pan)
      this.burst(t + 0.061, 7400, 850, 0.29, 0.095 * strength, pan)
      this.tone(t + 0.06, 79, 25, 0.65, 'sine', 0.079 * strength)
      for (let j = 0; j < 7; j++) {
        this.burst(
          t + 0.13 + j * 0.061 + random() * 0.05,
          8600,
          1900,
          0.076,
          (0.027 + random() * 0.048) * strength,
          pan + (random() - 0.5) * 0.37,
        )
      }
    }
  }
  // Events are positioned against the music clock, including on slower devices.
  transient(t, len, peak, pan = 0) {
    const c = this.ctx,
      at = Math.max(c.currentTime, t + this.start)
    const g = c.createGain(),
      lr = c.createStereoPanner()
    lr.pan.value = pan
    g.gain.setValueAtTime(0.0001, at)
    g.gain.linearRampToValueAtTime(peak, at + 0.013)
    g.gain.exponentialRampToValueAtTime(0.0001, at + len)
    g.connect(lr)
    lr.connect(this.fx)
    lr.connect(this.send)
    return { g, at }
  }
  tone(t, f, f2, len, kind, vol) {
    const { g, at } = this.transient(t, len, vol)
    const osc = this.ctx.createOscillator()
    osc.type = kind
    osc.frequency.setValueAtTime(f, at)
    osc.frequency.exponentialRampToValueAtTime(f2, at + len)
    osc.connect(g)
    osc.start(at)
    osc.stop(at + len)
  }
  burst(t, f, f2, len, peak, pan = 0) {
    const { g, at } = this.transient(t, len, peak, pan)
    const src = this.ctx.createBufferSource(),
      bp = this.ctx.createBiquadFilter()
    src.buffer = this.noise
    src.loop = true
    bp.type = 'lowpass'
    bp.Q.value = 1.52
    bp.frequency.setValueAtTime(f, at)
    bp.frequency.exponentialRampToValueAtTime(f2, at + len)
    src.connect(bp).connect(g)
    src.start(at, random())
    src.stop(at + len)
  }
  event({ t, name, side, combo }) {
    if (name === 'coin') {
      // Climb a short pentatonic phrase with the combo. A broken chain
      // returns the next pickup to its first note.
      const note = [659.26, 739.99, 880, 987.77, 1108.73][Math.min(4, combo)]
      this.tone(t, note, note * 1.5, 0.13, 'sine', 0.072)
      this.tone(t + 0.056, note * 1.5, note * 1.5, 0.21, 'sine', 0.047)
    } else if (name === 'pass') {
      this.burst(t, 1590, 230, 0.48, 0.37, side * 0.86)
      this.tone(t, 309, 96, 0.28, 'triangle', 0.056)
    } else if (name === 'nitro') {
      this.burst(t, 5700, 215, 1.17, 0.22)
      this.tone(t, 137, 39, 0.72, 'sine', 0.19)
      this.tone(t, 285, 1630, 0.84, 'triangle', 0.074)
    } else if (name === 'jump') {
      this.tone(t, 395, 998, 0.52, 'triangle', 0.12)
      this.burst(t, 2900, 7900, 0.54, 0.107)
      this.tone(t + 0.5, 880, 880, 0.38, 'sine', 0.058)
      this.tone(t + 0.59, 1320, 1320, 0.41, 'sine', 0.044)
    } else if (name === 'flip' || name === 'roll') {
      const side = name === 'flip' ? 0.12 : 0.88
      this.burst(t + 0.16, 1750, 5300, 0.65, 0.12, -side)
      this.burst(t + 0.51, 5450, 640, 0.69, 0.16, side)
    } else if (name === 'land') {
      for (const [i, hz] of [660, 880, 1320].entries()) {
        this.tone(t + 0.092 + i * 0.068, hz, hz, 0.36, 'sine', 0.084)
      }
    } else if (name === 'splash' || name === 'hit') {
      this.tone(t, 148, 34, 0.62, 'sine', 0.25)
      this.burst(t, 720, 132, 0.8, 0.52)
      this.burst(t + 0.065, 5680, 1340, 1.16, 0.196)
      this.burst(t + 0.155, 3540, 514, 0.95, 0.15)
    }
  }
  musicLayer(r) {
    const { cell, course } = r
    const streak = Math.min(1, cell.streak / 7)
    const peak = cell.month === course.bestMonth
    // Schedule 16th notes on the 144 BPM grid. Skipped frames never queue
    // a backlog of drums, and no race decisions depend on the audio clock.
    const sixteenth = 60 / 144 / 4
    const ctx = this.ctx
    const intensity = Math.min(1, cell.heat + 0.15 * r.jet + streak * 0.45 + (peak ? 0.26 : 0))
    this.pulse = Math.max(this.pulse, Math.ceil((r.t - 0.04) / sixteenth))
    while (this.pulse * sixteenth < r.t + 0.145 && !r.endTime) {
      const step = this.pulse++,
        beat = step * sixteenth
      if (step % 4 === 2 || intensity > 0.66) {
        const { g, at } = this.transient(
          beat,
          step % 4 === 2 ? 0.128 : 0.065,
          0.012 + 0.065 * intensity,
          step % 2 ? -0.42 : 0.42,
        )
        const hat = ctx.createBufferSource(),
          hp = ctx.createBiquadFilter()
        hat.buffer = this.noise
        hp.type = 'highpass'
        hp.frequency.value = 6900
        hat.connect(hp).connect(g)
        hat.start(at, random())
        hat.stop(at + 0.15)
      }
      if (!this.scheduled && step % 4 === 0 && (peak || streak > 0.35 || r.jet > 0.75)) {
        const { g, at } = this.transient(
          beat,
          0.43,
          0.21 + 0.28 * intensity,
          step % 8 ? -0.48 : 0.48,
        )
        const echo = ctx.createBufferSource()
        echo.buffer = this.score
        echo.playbackRate.value = 2
        echo.connect(g)
        echo.start(at, beat < 95 ? beat : beat - 60)
        echo.stop(at + 0.44)
      }
    }
  }
  update(r) {
    const { tunnel } = r.course
    if (!this.scheduled && r.countdown >= -4.06) this.celebrate(r.t - r.countdown)
    this.musicLayer(r)
    const at = Math.max(this.ctx.currentTime + 0.012, this.start + r.t)
    const put = (p, val) => p.linearRampToValueAtTime(val, at)
    const air = smooth(0.1, 3, r.y)
    const tunnelMix =
      smooth(tunnel[0] - 12, tunnel[0] + 8, r.d) * smooth(tunnel[1] + 18, tunnel[1] - 7, r.d)
    put(this.filter.frequency, (8000 + 6700 * r.cell.heat + 2600 * r.jet) * (1 - 0.78 * tunnelMix))
    const energy = smooth(4, 62, r.v)
    const pitch = 39 + 0.84 * r.v + air * 22 + Math.sin(r.t * 72) * 1.34 + Math.sin(r.t * 8) * 1.42
    this.motors.forEach(([osc, g], i) => {
      put(osc.frequency, pitch * (i ? 1.014 : 0.996))
      put(g, (0.038 + energy * 0.049 + r.jet * 0.017) * (1 - air * 0.4))
    })
    put(this.rumble, 0.145 * energy)
    put(this.wind, 0.065 + 0.131 * energy + 0.13 * r.jet + 0.08 * air)
    put(this.wake, (0.049 + 0.054 * energy + 0.06 * r.slam) * (1 - air * 0.95))
    put(this.fizz, 0.015 * energy * (1 - air))
    put(this.send.gain, tunnelMix * 0.46)
    while (this.count < r.events.length) this.event(r.events[this.count++])
  }
  stop() {
    for (const source of this.sources) source.stop(this.ctx.currentTime + 0.1)
    const g = this.main.gain
    g.cancelScheduledValues(this.ctx.currentTime)
    g.setTargetAtTime(0, this.ctx.currentTime, 0.014)
  }
}
