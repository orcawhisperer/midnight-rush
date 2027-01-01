import { calendarStats, demoCalendar, randomStream, gridPosition } from '../src/calendar.ts'
export const rng = randomStream,
  dt = 1 / 120,
  stride = 15,
  start = 124,
  finish = 5760,
  outro = 3.65,
  cruiseSpeed = 27
export const sat = (x) => Math.min(1, Math.max(0, x))
export function smooth(a, b, v) {
  const x = sat((v - a) / (b - a))
  return x * x * (3 - 2 * x)
}
export const tricks = { flip: 'Backflip', roll: 'Barrel roll' }
export const months = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')
export const dayAt = (d) => Math.max(0, Math.min(364, Math.floor((d - start) / stride)))
export const mark = (i) => start + (i + 0.5) * stride
const gravity = 22
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
export function makeCourse(calendar) {
  const { days, name } = calendar
  if (
    days.length !== 365 ||
    days.some(
      ({ date, count, level }, i) =>
        date !== new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10) ||
        !Number.isSafeInteger(count) ||
        count < 0 ||
        count > 1e6 ||
        !Number.isInteger(level) ||
        level < 0 ||
        level > 4,
    )
  )
    throw Error('Incomplete 2026 calendar.')
  const stats = calendarStats(days)
  const peak = stats.total ? days.indexOf(stats.peak) : -1
  const monthly = Array(12).fill(0)
  const offset = gridPosition(calendar, 0).row
  let seen = 0
  let seed = 213701,
    streak = 0
  for (const c of name.toLowerCase()) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619)
  const cells = days.map(({ count, level, date }, i) => {
    seed = Math.imul(seed ^ (count * 5 + level), 16777619) >>> 0
    const month = Number(date.slice(5, 7)) - 1
    monthly[month] += count
    seen += count
    streak = count ? streak + 1 : 0
    return {
      i,
      column: Math.floor((i + offset) / 7),
      row: (i + offset) % 7,
      seen,
      month,
      count,
      level,
      date,
      d: mark(i),
      streak,
      power: count ? Math.log1p(count) / Math.log1p(stats.peak.count) : 0,
    }
  })
  const bestMonth = stats.total ? monthly.indexOf(Math.max(...monthly)) : -1
  const rand = rng(seed),
    id = seed.toString(36).toUpperCase().padStart(7, '0')
  const ramps = [],
    pylons = [],
    traffic = [],
    rings = [],
    gates = []
  const tunnel = [1810, 2280]
  if (peak >= 100 && peak <= 151) {
    tunnel[0] += 790
    tunnel[1] += 790
  }
  const covered = (d) => d > tunnel[0] - 155 && d < tunnel[1] + 65
  const eligible = (d) => !covered(d) && ramps.every((r) => Math.abs(r.end - d) > 272)
  function addRamp(day) {
    const big = day.i === peak
    ramps.push({
      end: day.d,
      day,
      x: (rand() < 0.5 ? -1 : 1) * (4.33 + rand() * 1.94),
      big,
      speed: big ? 18.5 : 13.8,
    })
  }
  if (peak >= 0) addRamp(cells[peak])
  // Keep a big date in each district where two adjacent jumps have enough runway.
  for (const m of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
    const choices = cells
      .filter((c) => c.month === m && eligible(c.d))
      .map((c) => ({ c, rank: c.power + rand() * 0.085 }))
      .sort((a, b) => b.rank - a.rank)
    if (choices.length) addRamp(choices[0].c)
  }
  ramps.sort((a, b) => a.end - b.end)
  const safe = (d) => ramps.every((r) => d < r.end - 82 || d > r.end + (r.big ? 185 : 135))
  const weeks = [],
    bends = []
  for (let i = 0; i < 365; i += 7) {
    const week = cells.slice(i, i + 7)
    const heat = week.reduce((a, c) => a + c.power, 0) / week.length
    const lane = (rand() - 0.5) * 12
    const d = week[0].d
    const weight = week.reduce((a, c, k) => a + (k - 3) * c.power, 0)
    weeks.push({ d, heat, lane })
    bends.push((rand() - 0.5) * (11 + 23 * heat) + weight * 0.72)
    for (const day of week) day.heat = heat
    if ((i / 7) % 2 === 0) gates.push({ d, bright: week[0].month === bestMonth })
    const obstacles = 1 + (rand() < heat * 0.92 ? 1 : 0)
    for (let j = 0; j < obstacles; j++) {
      const pos = d + 12 + 53 * j + rand() * 9
      if (pos > finish - 357 || !safe(pos)) continue
      pylons.push({ d: pos, x: lane > 0 ? -1 - rand() * 7 : 1 + rand() * 7 })
    }
    if ((i / 7) % 3 === 1 && safe(d) && d < finish - 460 && !covered(d)) {
      traffic.push({ pass: d / 64, d, x: lane > 0 ? -6 : 6, speed: 32 + rand() * 9 })
    }
  }
  for (const c of cells) {
    const w = weeks[Math.floor(c.i / 7)]
    const pos = c.d
    const chain = c.streak >= 3
    if ((chain ? c.streak % 2 === 1 : c.i % 7 === 2) && safe(pos) && pos < finish - 340) {
      const x = w.lane * 0.8 + (w.lane >= 0 ? 1 : -1)
      rings.push({ d: pos, x, chain, day: c.i })
    }
  }
  const phase = rand() * 6.28
  function curve(d) {
    const w = clamp((d - mark(0)) / (7 * stride), 0, bends.length - 1)
    const n = Math.floor(w),
      a = bends[n],
      b = bends[n + 1] ?? a
    // Ease within the current week so both position and tangent match at each join.
    const progress = smooth(0, 1, w - n)
    return (
      21 * Math.sin(0.013 * d + phase) +
      11 * Math.cos(d * 0.021 - 1.2) +
      25 * Math.sin(0.006 * d - 0.8) +
      a +
      (b - a) * progress
    )
  }
  return {
    calendar,
    seed,
    id,
    cells,
    stats,
    monthly,
    offset,
    peak,
    bestMonth,
    tunnel,
    ramps,
    traffic,
    pylons,
    rings,
    gates,
    weeks,
    curve,
  }
}
// Rendering uses the active course. The simulation and verifier each take
// an explicit course so opening a challenge cannot mutate a running race.
export let route = makeCourse(demoCalendar())
export function selectRoute(c) {
  route = c
}
export const bend = (d) => route.curve(d)
export const slope = (d) => bend(d + 0.5) - bend(d - 0.5)
export const night = (d) => smooth(route.tunnel[0] - 690, route.tunnel[1], d)
export const rival = (r, t) => ({
  x: r.x + 1.4 * Math.sin((t - r.pass) * 1.5),
  d: r.d + (t - r.pass) * r.speed,
})
// One decision per eight physics ticks. The exact byte used to drive the
// boat also drives the friend's ghost, including touch targets and tricks.
export function command(input) {
  const steering =
    input.target == null
      ? (input.direction || 0) + 1
      : 3 + Math.round(sat(input.target / 20.3 + 0.5) * 28)
  const move = input.trick === 'roll' ? 1 : input.trick === 'flip' ? 2 : 0
  return steering + (input.boost ? 32 : 0) + move * 64
}
// The marker predicts where the boat will settle if the helm is released.
// Keep roughly two seconds of warning even on nitro.
export function rampGuide(r) {
  if (r.air || r.endTime !== null || !r.next) return null
  const distance = r.next.end - r.d
  if (distance > clamp(19 + 1.9 * r.v, 134, 190)) return null
  const aim = clamp(r.x + r.vx * Math.min(0.09, distance / r.v), -10.15, 10.15)
  const shift = r.next.x - aim
  return { distance, aim, shift, aligned: Math.abs(shift) < 3.75 }
}

// Apply a small correction to the live helm, before recording it. A ghost
// always plays the exact same bytes, even for races from before this assist.
export function assistedCommand(r, input) {
  if (!input.assist || input.direction) return command(input)
  const guide = rampGuide(r)
  if (!guide || guide.distance > clamp(r.v + 5, 66, 90)) return command(input)
  const helm = input.target ?? guide.aim
  const offset = r.next.x - helm
  if (Math.abs(helm) < 1.2 || Math.abs(offset) > 4.65 || Math.abs(helm) > 10.15)
    return command(input)
  return command({ ...input, target: helm + clamp(offset * 0.4, -1, 1) })
}
export class Run {
  constructor(course, playback = null) {
    Object.assign(this, {
      course,
      playback,
      record: [],
      frame: 0,
      d: 0,
      x: 0,
      vx: 0,
      t: 0,
      y: 0,
      vy: 0,
      v: 38,
      bank: 0,
      pitch: 0,
      air: false,
      hit: 0,
      slam: 0,
      jet: 0,
      boost: 0,
      ready: 0,
      queued: null,
      takeoff: -Infinity,
      trick: null,
      lastTrick: null,
      lastLanding: -Infinity,
      landed: 0,
      jump: 0,
      bonus: 0,
      combo: 0,
      coins: 0,
      lastPickup: -Infinity,
      lastChain: -Infinity,
      chain: 0,
      score: 0,
      impacts: 0,
      events: [],
      message: '',
      until: 0,
      endTime: null,
      steer: 1,
      ringIndex: 0,
      obstacleIndex: 0,
      rampIndex: 0,
      seen: new Set(),
      peakJump: false,
    })
  }
  get cell() {
    return this.course.cells[dayAt(this.d)]
  }
  get next() {
    return this.course.ramps[this.rampIndex]
  }
  get canTrick() {
    if (this.trick || this.endTime) return false
    return this.air ? this.t - this.takeoff <= 0.42 : this.next && this.next.end - this.d <= 105
  }
  get countdown() {
    return this.endTime !== null ? this.t - this.endTime : (this.d - finish) / 76
  }
  get multiplier() {
    return Math.min(4, 1 + Math.floor(this.combo / 4))
  }
  emit(name, side = 0) {
    this.events.push({ name, t: this.t, side, combo: this.combo })
  }
  award(label, amount) {
    this.combo++
    const points = amount * this.multiplier
    this.score += points
    this.message = label + '  +' + points
    this.until = this.t + 0.68
  }
  impact(side) {
    if (this.hit > 0 || this.air) return
    this.hit = 1
    this.impacts++
    this.combo = 0
    this.boost = 0
    this.message = 'IMPACT'
    this.until = this.t + 0.47
    this.emit('hit', side)
  }
  drive(code) {
    this.record.push(code)
    this.steer = code & 31
    if (code & 32 && this.ready <= 0 && this.d < finish - 365) {
      this.boost = 1.65
      this.ready = 5
      this.emit('nitro')
    }
    if (this.canTrick && code >= 64) this.queued = code >= 128 ? 'flip' : 'roll'
  }
  step(input) {
    const { course: c } = this
    if (this.frame % 8 === 0 && this.endTime === null) {
      if (!this.playback && input.tapEnd && this.t >= input.tapEnd) {
        input.target = null
        input.tapEnd = 0
      }
      // The cue appears before the legacy trick window. Hold early choices
      // here and only record them when the existing physics can consume one.
      const early =
        !this.playback && input.assist && input.trick && !this.canTrick && rampGuide(this)
      const code = this.playback
        ? this.playback[this.record.length]
        : assistedCommand(this, early ? { ...input, trick: null } : input)
      if (!Number.isInteger(code) || code >= 192) throw Error('Incomplete replay')
      this.drive(code)
      if (!this.playback) {
        if (!early) input.trick = null
        input.boost = false
      }
    }
    const t = (this.t = ++this.frame * dt)
    const before = this.d
    if (this.endTime !== null) {
      this.v = 76 + (cruiseSpeed - 76) * smooth(0, 3.3, t - this.endTime)
      this.d += this.v * dt
      this.jet *= 0.965
      this.vx *= 0.95
      this.bank *= 0.96
      this.x *= 0.987
      return
    }
    const cell = this.cell
    this.ready = Math.max(0, this.ready - dt * (cell.count ? 1 : 1.85))
    this.boost = Math.max(0, this.boost - dt)
    this.hit = Math.max(0, this.hit - dt * 2)
    this.slam = Math.max(0, this.slam - dt * 2)
    const sprint = smooth(finish - 350, finish - 310, this.d)
    this.jet += dt * 12 * (Math.max(sprint, smooth(0, 0.42, this.boost)) - this.jet)
    const cruise =
      (38 + 24 * smooth(0, 1.2, t) + 3 * Math.sin(2 * t) + 24 * this.jet) * (1 - 0.55 * this.hit)
    this.v = cruise + (76 - cruise) * sprint
    this.d += this.v * dt
    const force =
      this.steer < 3
        ? this.steer - 1
        : clamp((((this.steer - 3) / 28 - 0.5) * 20.3 - this.x) * 0.4, -1, 1)
    this.vx += (force * 15 - this.vx) * dt * 10
    this.x = clamp(this.x + this.vx * dt, -10.15, 10.15)
    const f = c.curve,
      d = this.d
    const curvature = (f(d + 12) + f(d - 12) - 2 * f(d)) / 6
    this.bank += (this.vx * 0.021 - clamp(curvature, -0.35, 0.35) * 0.58 - this.bank) * dt * 8
    const ramp = this.next
    if (ramp) {
      const delta = ramp.end - d
      if (delta <= 0) this.rampIndex++
      if (!this.air && delta < 19) {
        if (Math.abs(this.x - ramp.x) < 4.1) {
          this.y = 2.7 * sat(1 - delta / 19)
          this.pitch = 0.14
          if (delta <= 0) {
            this.air = true
            this.vy = ramp.speed
            this.takeoff = t
            this.jump++
            this.flight = (this.vy + Math.sqrt(this.vy ** 2 + 2 * gravity * this.y)) / gravity
            this.peakJump = ramp.big
            this.emit('jump')
            this.award(ramp.big ? 'PEAK DAY' : 'JUMP', ramp.big ? 350 : 130)
          }
        } else if (this.y > 0) {
          this.air = true
          this.takeoff = -Infinity
        }
      }
    }
    if (this.air && this.queued && this.canTrick) {
      const begin = Math.max(t, this.takeoff + 0.045)
      this.trick = {
        type: this.queued,
        start: begin,
        end: this.takeoff + this.flight - 0.15,
        angle: 0,
      }
      this.emit(this.queued)
    }
    if (!this.canTrick) this.queued = null
    if (this.air) {
      this.vy -= dt * gravity
      this.y += dt * this.vy
      this.pitch = this.vy * 0.012
      if (this.trick) {
        const { start, end } = this.trick
        const a = sat((t - start) / (end - start)) * Math.PI * 2
        this.trick.angle = a - 0.66 * Math.sin(a)
      }
      if (this.y <= 0) {
        this.lastLanding = t
        this.lastTrick = this.trick?.type ?? null
        if (this.trick && t >= this.trick.end) {
          this.landed++
          this.emit('land')
          this.award(tricks[this.trick.type].toUpperCase(), this.peakJump ? 650 : 320)
          this.ready = Math.max(0, this.ready - 1.2)
        }
        this.y = this.pitch = this.vy = 0
        this.takeoff = -Infinity
        this.air = false
        this.slam = 1
        this.peakJump = false
        this.trick = null
        this.emit('splash')
      }
    }
    const ring = c.rings[this.ringIndex]
    if (ring && d >= ring.d) {
      this.ringIndex++
      if (Math.abs(this.x - ring.x) < 3.65 && this.y < 2) {
        this.coins++
        this.lastPickup = t
        this.emit('coin')
        this.ready = Math.max(0, this.ready - 0.45)
        if (ring.chain) {
          this.lastChain = t
          this.boost = Math.max(0.75, this.boost)
          this.chain++
        }
        this.award(ring.chain ? 'STREAK' : 'RING', ring.chain ? 90 : 60)
      } else this.combo = 0
    }
    const p = c.pylons[this.obstacleIndex]
    if (p && d >= p.d) {
      this.obstacleIndex++
      const gap = Math.abs(this.x - p.x)
      if (gap < 2.2) this.impact(Math.sign(p.x - this.x))
      else if (gap < 4.55 && !this.air) {
        this.bonus++
        this.award('NEAR MISS', 80)
        this.emit('pass', Math.sign(p.x - this.x))
      }
    }
    for (const r of c.traffic) {
      if (this.seen.has(r)) continue
      const p = rival(r, t)
      if (before < rival(r, t - dt).d && d >= p.d) {
        this.seen.add(r)
        if (Math.abs(p.x - this.x) < 3.12 && d < finish - 355) this.impact(Math.sign(p.x - this.x))
      }
    }
    if (d >= finish) {
      this.endTime = t
      this.score += Math.max(0, Math.round((105 - t) * 100))
      this.emit('midnight')
    }
  }
  advance(time, input = {}) {
    const frame = Math.round(Math.min(130, time) * 120)
    while (this.frame < frame && (this.endTime === null || this.countdown < outro)) this.step(input)
    return this
  }
}

// A labelled practice ghost for the fictional course. Record it through the
// same controls as a player so its every point can be replayed normally.
export function practice(course) {
  const driver = new Run(course)
  while (driver.endTime === null && driver.t < 120) {
    const day = driver.cell
    const ramp = driver.next
    const ring = course.rings[driver.ringIndex]
    const approach = ramp && ramp.end - driver.d < 118
    const target = approach
      ? ramp.x
      : ring && ring.d - driver.d < 74
        ? ring.x
        : Math.sin(driver.t * 1.9) * 4
    const trick = driver.jump % 2 ? 'flip' : 'roll'
    const boost = day.month % 2 === 0 && day.i % 10 <= 2
    const cmd = { target, trick, boost }
    for (let j = 0; j < 8; j++) driver.step(cmd)
  }
  return driver
}
