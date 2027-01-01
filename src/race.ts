import { randomStream, type Calendar } from './calendar.ts'
import { clamp, type Event } from './dive.ts'

export const SECTORS = ['Tangerine Bay', 'Coral Keys', 'Palm Straits', 'Sunset Sprint']
export type Gate = {
  day: number
  x: number
  type: 'ring' | 'buoy' | 'wave'
  power: number
  done: boolean
}

// One wave at each active week's peak. The exact counts also seed the racing line.
// Keep rings and buoys in separate lanes and limit the distance between turns.
export function regatta(c: Calendar) {
  const seed = c.days.reduce((h, d) => Math.imul(h ^ (d.count * 7 + d.level), 16777619), 463)
  const random = randomStream(seed)
  const peak = Math.max(1, ...c.days.map((d) => d.count))
  const gates: Gate[] = []
  let lane = 0
  for (let day = 0; day < 365; day += 7) {
    const days = c.days.slice(day, day + 7)
    const high = Math.max(...days.map((d) => d.count))
    if (high > 0)
      gates.push({
        day: day + days.findIndex((d) => d.count === high),
        x: 0,
        type: 'wave',
        power: Math.log1p(high) / Math.log1p(peak),
        done: false,
      })
    if (day < 7 || day > 357) continue
    const turn = random()
    lane = clamp(lane + (turn < 0.38 ? -1 : turn < 0.76 ? 1 : 0), -1, 1)
    const power = days.filter((d) => d.count > 0).length / 7
    gates.push({ day, x: lane * 0.74, type: 'ring', power, done: false })
    if (day >= 21 && random() < 0.54 + power * 0.42) {
      const hazard = lane === 0 ? (random() < 0.5 ? -1 : 1) : random() < 0.6 ? 0 : -lane
      gates.push({ day, x: hazard * 0.74, type: 'buoy', power, done: false })
    }
  }
  return gates.sort((a, b) => a.day - b.day)
}

export class Race {
  calendar: Calendar
  gates: Gate[]
  sound: (cue: Event) => void
  status: 'playing' | 'won' = 'playing'
  position = 0
  time = 0
  speed = 4
  x = 0
  vx = 0
  score = 0
  rings = 0
  jumps = 0
  chain = 0
  bestChain = 0
  charge = 1
  boost = 0
  hit = 0
  air = 0
  flight = 0
  cooldown = 0
  notice = ''
  noticeTime = 0
  bonus = 0
  constructor(c: Calendar, sound: (cue: Event) => void = () => {}) {
    this.calendar = c
    this.gates = regatta(c)
    this.sound = sound
  }
  get dayIndex() {
    return clamp(Math.floor(this.position), 0, 364)
  }
  get day() {
    return this.calendar.days[this.dayIndex]
  }
  get zone() {
    return Math.min(3, Math.floor(this.position / 91.25))
  }
  get multiplier() {
    return 1 + Math.min(3, Math.floor(this.chain / 5))
  }
  get lift() {
    return this.air > 0 ? Math.sin((Math.PI * this.air) / this.flight) * this.flight : 0
  }
  get knots() {
    return Math.round(this.speed * 12)
  }
  message(text: string) {
    this.notice = text
    this.noticeTime = 0.75
  }
  // Jumping just before an incoming crest uses its energy to extend the arc.
  jump() {
    if (this.status !== 'playing' || this.cooldown > 0) return
    const crest = this.gates.find(
      (g) =>
        g.type === 'wave' && g.day >= this.position - 0.35 && g.day <= this.position + this.speed * 0.36
    )
    this.flight = 0.68 + (crest?.power ?? 0) * 0.42
    this.air = this.flight
    this.cooldown = this.flight + 0.25
    if (crest && !crest.done) {
      crest.done = true
      const bonus = 50 + Math.round(crest.power * 10) * 10
      this.score += bonus
      this.jumps++
      this.message('Wave jump  +' + bonus)
      this.sound('gold')
    }
    this.sound('dash')
  }
  turbo() {
    if (this.status !== 'playing' || this.boost > 0 || this.charge < 1) return
    this.charge = 0
    this.boost = 2.5
    this.hit = 0
    this.message('Full throttle!')
    this.sound('boost')
  }
  advance(dt: number, input: { horizontal: number; targetX?: number }) {
    if (this.status !== 'playing') return
    this.time += dt
    this.air = Math.max(0, this.air - dt)
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.hit = Math.max(0, this.hit - dt)
    this.boost = Math.max(0, this.boost - dt)
    this.noticeTime = Math.max(0, this.noticeTime - dt)
    const steer =
      input.targetX === undefined ? input.horizontal : clamp((input.targetX - this.x) * 5, -1, 1)
    this.vx += (steer * 2.8 - this.vx) * (1 - Math.exp(-12 * dt))
    this.x = clamp(this.x + this.vx * dt, -1.06, 1.06)
    const top = this.hit ? 3.3 : this.boost ? 12 : 6.2 + this.zone * 0.65
    this.speed += (top - this.speed) * (1 - Math.exp(-5 * dt))
    const prior = this.position
    this.position += this.speed * dt
    this.charge = Math.min(1, this.charge + dt * (this.day.count ? 0.048 : 0.095))
    for (const gate of this.gates) {
      if (gate.day <= prior || gate.day > this.position || gate.type === 'wave') continue
      gate.done = true
      const diff = Math.abs(gate.x - this.x)
      if (gate.type === 'ring') {
        if (diff > 0.36) {
          this.chain = 0
          continue
        }
        this.rings++
        this.chain++
        this.bestChain = Math.max(this.bestChain, this.chain)
        const points = (50 + Math.round(gate.power * 7) * 5) * this.multiplier
        this.score += points
        this.charge = Math.min(1, this.charge + 0.135)
        if (!this.noticeTime) this.message('+' + points)
        this.sound(this.multiplier > 1 ? 'gold' : 'pearl')
      } else if (diff < 0.31) {
        if (this.air > 0.045 || this.boost) {
          this.score += 100
          this.message(this.boost ? 'Smash  +100' : 'Clear  +100')
          this.sound('pop')
        } else {
          this.hit = 0.82
          this.chain = 0
          this.speed = 2.6
          this.message('Buoy hit!')
          this.sound('hit')
        }
      }
    }
    if (this.position >= 365) {
      this.status = 'won'
      this.bonus = Math.max(0, Math.round((70 - this.time) * 50))
      this.score += this.bonus
      this.sound('won')
    }
  }
}
