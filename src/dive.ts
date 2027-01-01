import { randomStream, calendarStats, type Calendar } from './calendar.ts'

export const HEIGHT = 600,
  WIDTH = 960,
  DAY = 42,
  RADIUS = 262
export const START = -5 * DAY,
  PILOT = 198
export const ZONE_TIME = 13
export const ZONES = ['Sunken City', 'Jade Forest', 'Prism Caves', 'Ember Rift', 'The Kraken']
export const BOSS_HP = 60
const BOUNDARIES = [-5, 70, 155, 255, 365]

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
export type Item = { x: number; y: number; kind: 'mine' | 'pearl' | 'gold' | 'cell'; taken: boolean }
export type Event =
  | 'pearl'
  | 'gold'
  | 'hit'
  | 'pulse'
  | 'pop'
  | 'won'
  | 'lost'
  | 'fire'
  | 'boost'
  | 'danger'
  | 'laser'
  | 'dash'
type Point = { x: number; y: number }
export type Burst = Point & { time: number; color: string; text: string; big: boolean }
export type Drone = Point & {
  base: number
  armored: boolean
  phase: number
  hp: number
  fire: number
  flash: number
}
export type Shot = Point & { vx: number; vy: number; enemy: boolean; boost: boolean }
type Input = { direction: number; horizontal?: number; target?: number; targetX?: number }
type Formation = { at: number; base: number; count: number; armored: boolean }
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export function scrollAt(time: number) {
  if (time >= 4 * ZONE_TIME) return DAY * 365
  const i = Math.floor(time / ZONE_TIME)
  return (BOUNDARIES[i] + (BOUNDARIES[i + 1] - BOUNDARIES[i]) * (time / ZONE_TIME - i)) * DAY
}

export function makeCourse(calendar: Calendar) {
  const { days } = calendar
  const seed = days.reduce((h, d) => Math.imul(h ^ (d.count + 31 * d.level), 16777619), 8271)
  const rand = randomStream(seed)
  // The rock tops are data, with a logarithmic scale so a single outlier
  // doesn't flatten the rest of the year. Decorative coral is separate.
  const peak = Math.max(1, calendarStats(days).peak.count)
  const floor = days.map((d) => Math.round(530 - (160 * Math.log1p(d.count)) / Math.log1p(peak)))
  const items: Item[] = []
  const formations: Formation[] = []
  const cells = new Set<number>()
  for (let z = 0; z < 4; z++) {
    const start = Math.max(0, BOUNDARIES[z])
    const end = BOUNDARIES[z + 1]
    const zone = days.slice(start, end)
    const stats = calendarStats(zone)
    if (stats.peak.count) cells.add(days.indexOf(stats.peak))
    // Active weeks bring larger formations. Rest days give a faster pulse.
    for (let wave = 0; wave < 4 + z; wave++) {
      const phase = wave / (4 + z)
      const week = Math.floor(zone.length * phase)
      const active = zone.slice(week, week + 7).filter((d) => d.count > 0).length
      formations.push({
        at: ZONE_TIME * z + 0.45 + phase * 11.35,
        base: 170 + rand() * 148,
        count: 2 + Number(active >= 4) + Number(z >= 2),
        armored: z > 0 && (wave % 2 === 0 || z === 3),
      })
    }
  }

  // Depth changes follow activity across the week, with occasional alternate
  // routes for bonus points. Items are game pieces, never contribution counts.
  let streak = 0,
    y = 282,
    target = y,
    nextMine = 11
  days.forEach(({ level }, i) => {
    streak = level ? streak + 1 : 0
    const x = i * DAY
    if (i % 6 === 0) {
      const activity = days.slice(i, i + 6).reduce((sum, d) => sum + d.level, 0) / 24
      target = clamp(327 - activity * 148 + (rand() - 0.5) * 196, 151, 411)
      target = Math.min(target, Math.min(...floor.slice(Math.max(0, i - 3), i + 13)) - 58)
    }
    y = clamp(
      y + clamp((target - y) * 0.34, -33, 33),
      147,
      Math.min(...floor.slice(Math.max(0, i - 2), i + 4)) - 51
    )
    if (cells.has(i)) items.push({ x, y: y < 222 ? 312 : 157, kind: 'cell', taken: false })
    else if (level || i % 3 === 0 || i < 4)
      items.push({
        x,
        y,
        kind: level === 4 || (streak && streak % 5 === 0) ? 'gold' : 'pearl',
        taken: false,
      })
    if (i === nextMine) {
      const high = Math.min(...floor.slice(i - 1, i + 2)) - 35
      const depth = y > 236 ? 148 + rand() * (y - 230) : Math.min(high, y + 92 + rand() * 46)
      items.push({ x, y: depth, kind: 'mine', taken: false })
      nextMine += Math.floor(rand() * 5) + (i < 100 ? 12 : 9)
    }
  })
  return { floor, items, formations }
}

export class Dive {
  calendar: Calendar
  floor: number[]
  items: Item[]
  formations: Formation[]
  // Player, shots and enemies use screen coordinates. The reef scrolls beneath.
  scroll = START
  px = PILOT
  y = 282
  vx = 0
  vy = 0
  time = 0
  score = 0
  pearls = 0
  kills = 0
  chain = 0
  bestChain = 0
  lives = 4
  charge = 1
  immune = 0
  boost = 0
  dashTime = 0
  cooldown = 0
  zone = 0
  defeatedAt = 0
  nextShot = 0.15
  lastReward = -5
  shock = 0
  drones: Drone[] = []
  shots: Shot[] = []
  bursts: Burst[] = []
  wave?: Point & { time: number }
  boss = {
    x: 1090,
    y: 248,
    hp: BOSS_HP,
    next: 53.7,
    flash: 0,
    beamY: 0,
    beamAt: 55.3,
    aimed: false,
    fired: false,
  }
  status: 'playing' | 'won' | 'lost' = 'playing'
  emit: (type: Event) => void
  constructor(calendar: Calendar, emit: (type: Event) => void = () => {}) {
    this.calendar = calendar
    const course = makeCourse(calendar)
    this.floor = course.floor
    this.items = course.items
    this.formations = course.formations
    this.emit = emit
  }
  get x() {
    return this.scroll + this.px - PILOT
  }
  get dayIndex() {
    if (this.fighting) return 364
    return clamp(Math.round(this.x / DAY), 0, this.floor.length - 1)
  }
  get day() {
    return this.calendar.days[this.dayIndex]
  }
  get multiplier() {
    return 1 + Math.min(3, Math.floor(this.chain / 6))
  }
  get pilot() {
    return { x: this.px, y: this.y }
  }
  get fighting() {
    return this.zone === 4
  }
  get rush() {
    return this.dashTime > 0 || this.boost > 0
  }

  burst(p: Point, color: string, text = '', big = false) {
    this.bursts.push({ x: p.x, y: p.y, color, text, big, time: this.time })
  }
  reward(value: number) {
    this.chain++
    this.bestChain = Math.max(this.chain, this.bestChain)
    this.lastReward = this.time
    const points = value * this.multiplier
    this.score += points
    return '+' + points
  }
  hurt() {
    if (this.immune || this.rush) return
    this.lives--
    this.immune = 1.95
    this.chain = 0
    this.shock = 0.24
    this.burst(this.pilot, '#ff6280', '−1 ♥', true)
    this.emit('hit')
  }
  dash() {
    if (this.defeatedAt || this.cooldown > 0 || this.status !== 'playing') return
    this.dashTime = 0.33
    this.cooldown = 2.6
    this.emit('dash')
  }
  pulse() {
    if (this.defeatedAt || this.charge < 1 || this.status !== 'playing') return
    this.wave = { ...this.pilot, time: this.time }
    this.charge = 0
    this.emit('pulse')
    // A reflected wave stuns the Kraken and cancels a charged beam.
    if (this.fighting) {
      this.damageBoss(5)
      if (this.boss.aimed) {
        this.boss.beamAt = this.time + 3.6
        this.boss.aimed = this.boss.fired = false
        this.burst(this.boss, '#6ffffe', 'Interrupted!', true)
      }
    }
  }
  swept(p: Point) {
    return !!this.wave && dist(this.wave, p) < RADIUS * Math.min(1, (this.time - this.wave.time) / 0.37)
  }
  move(dt: number, input: Input) {
    const dy =
      input.target === undefined ? 412 * input.direction : clamp((input.target - this.y) * 10, -470, 470)
    const dx =
      input.targetX === undefined
        ? 345 * (input.horizontal ?? 0)
        : clamp((input.targetX - this.px) * 10, -370, 370)
    this.vy += (dy - this.vy) * (1 - Math.exp(-16 * dt))
    this.vx += (dx - this.vx) * (1 - Math.exp(-14 * dt))
    this.px = clamp(this.px + (this.dashTime ? 500 : this.vx) * dt, 58, this.fighting ? 565 : 685)
    const i = this.dayIndex
    let bottom = 491
    if (!this.fighting) {
      for (let j = i - 1; j <= i + 4; j++) {
        if (this.floor[j])
          bottom = Math.min(bottom, this.floor[j] - 27 + Math.max(0, j * DAY - this.x - 54) * 0.78)
      }
    }
    this.y = clamp(this.y + this.vy * dt, 132, bottom)
    if (this.y === bottom || this.y === 132) this.vy = 0
  }
  collect() {
    for (const item of this.items) {
      const x = item.x - this.scroll + PILOT
      if (item.taken || x < 0 || x > WIDTH + 30) continue
      const point = { x, y: item.y }
      const mine = item.kind === 'mine'
      const cell = item.kind === 'cell'
      const sweep = !cell && this.swept(point)
      const reach = mine ? 31 : cell ? 46 : this.boost ? 95 : 35
      if (!sweep && Math.hypot((x - this.px) / 1.42, item.y - this.y) > reach) continue
      item.taken = true
      if (mine) {
        if (!sweep && !this.rush) this.hurt()
        else {
          this.emit('pop')
          this.burst(point, '#ff9043', this.reward(8), true)
        }
      } else if (cell) {
        this.boost = 4.6
        this.lives = Math.min(this.lives + 1, 4)
        this.reward(30)
        this.emit('boost')
        this.burst(point, '#ffed66', 'Overdrive!', true)
      } else {
        this.pearls++
        const gold = item.kind === 'gold'
        this.burst(point, gold ? '#ffe758' : '#ddffff', this.reward(gold ? 5 : 1))
        this.emit(item.kind === 'gold' ? 'gold' : 'pearl')
      }
    }
  }
  waves(dt: number) {
    while (this.formations.length && this.formations[0].at <= this.time) {
      const wave = this.formations.shift()!
      for (let i = 0; i < wave.count; i++) {
        const armored = wave.armored && i === 0
        const base = clamp(wave.base + Math.sin(i * 2.3) * 75, 172, 306)
        this.drones.push({
          x: WIDTH + 32 + i * 80,
          y: base,
          base,
          armored,
          phase: i * 0.55 + wave.at,
          hp: armored ? 3 : 1,
          fire: this.time + 1.16,
          flash: 0,
        })
      }
    }
    for (const d of this.drones) {
      d.x -= dt * (d.armored ? 185 : 258 + this.zone * 25)
      d.y = d.base + Math.sin(this.time * 3 + d.phase) * 41
      if (d.armored && this.time > d.fire && d.x > this.px + 75) {
        this.aim(d, 1, 219)
        d.fire = this.time + 1.7
      }
      if (this.swept(d)) this.destroy(d)
      else if (Math.hypot((d.x - this.px) * 0.76, d.y - this.y) < 37) {
        if (this.rush) this.destroy(d)
        else {
          this.hurt()
          d.hp = 0
        }
      }
    }
    this.drones = this.drones.filter((d) => d.hp > 0 && d.x > -50)
  }
  destroy(d: Drone) {
    d.hp = 0
    this.kills++
    this.burst(d, '#ffaf40', this.reward(d.armored ? 35 : 15), true)
    this.shock = Math.max(this.shock, 0.058)
    this.emit('pop')
  }
  aim(p: Point, count: number, speed: number) {
    const angle = Math.atan2(this.y - p.y, this.px - p.x)
    for (let i = 0; i < count; i++) {
      const a = angle + (i - (count - 1) / 2) * 0.24
      this.shots.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        enemy: true,
        boost: false,
      })
    }
  }
  damageBoss(amount: number) {
    const b = this.boss
    if (!b.hp) return
    b.hp = Math.max(0, b.hp - amount)
    b.flash = this.time + 0.068
    if (b.hp === 0) {
      this.score += 500
      this.defeatedAt = this.time
      this.emit('won')
      b.aimed = b.fired = false
      this.shock = 0.3
    }
  }
  kraken(dt: number) {
    const b = this.boss
    const elapsed = this.time - 4 * ZONE_TIME
    b.x = Math.max(767, b.x - dt * 244)
    b.y = 267 + Math.sin(elapsed * 1.36) * 86 + Math.sin(elapsed * 2.5) * 21
    const angry = b.hp <= BOSS_HP / 2
    if (this.time >= b.next && !b.aimed) {
      this.aim({ x: b.x - 85, y: b.y + 13 }, angry ? 5 : 3, angry ? 265 : 226)
      b.next = this.time + (angry ? 1.25 : 1.66)
    }
    if (!b.aimed && this.time > b.beamAt - 1.15) {
      b.beamY = this.y
      b.aimed = true
      this.emit('danger')
    }
    if (b.aimed && this.time >= b.beamAt) {
      if (!b.fired) {
        this.emit('laser')
        b.fired = true
        this.shock = 0.14
      }
      if (Math.abs(this.y - b.beamY) < 32) this.hurt()
      if (this.time > b.beamAt + 0.46) {
        b.aimed = b.fired = false
        b.beamAt = this.time + (angry ? 3.45 : 4.45)
      }
    }
  }
  weapons(dt: number) {
    if (this.time >= this.nextShot) {
      this.nextShot = this.time + (this.boost ? 0.105 : 0.2)
      this.emit('fire')
      const spread = this.boost || (this.chain >= 24 && !this.fighting)
      for (const vy of spread ? [-142, 0, 142] : [0]) {
        this.shots.push({
          x: this.px + 33,
          y: this.y + 2,
          vx: 805,
          vy,
          enemy: false,
          boost: !!this.boost,
        })
      }
    }
    this.shots = this.shots.filter((shot) => {
      shot.x += shot.vx * dt
      shot.y += shot.vy * dt
      if (shot.x < 0 || shot.x > WIDTH + 20 || shot.y < 82 || shot.y > 545) return false
      if (shot.enemy) {
        if (this.swept(shot)) {
          this.burst(shot, '#68eaff')
          return false
        }
        if (Math.hypot((shot.x - this.px) / 1.4, shot.y - this.y) < 23) {
          this.hurt()
          return false
        }
      } else if (this.fighting) {
        const b = this.boss
        if (Math.hypot(shot.x - b.x, (shot.y - b.y) * 1.22) < 91) {
          const core = Math.abs(shot.y - (b.y - 36)) < 18
          this.damageBoss(core ? 2 : 1)
          this.burst(shot, core ? '#ffdf40' : '#ffe1bc', core ? 'Crit!' : '')
          return false
        }
      } else {
        if (shot.x - this.px > 475) return false
        const d = this.drones.find((d) => d.hp > 0 && dist(shot, d) < (d.armored ? 31 : 26))
        if (d) {
          d.flash = this.time + 0.08
          if (--d.hp <= 0) this.destroy(d)
          else this.burst(shot, '#ffce71')
          return false
        }
      }
      return true
    })
  }
  advance(dt: number, input: Input) {
    if (this.status !== 'playing') return
    this.time += dt
    if (this.defeatedAt) {
      const elapsed = this.time - this.defeatedAt
      this.shots = []
      this.shock = Math.max(0, this.shock - dt)
      this.bursts = this.bursts.filter((b) => this.time - b.time < 0.57)
      this.px += dt * (170 + elapsed * 186)
      this.vy = 0
      if (Math.floor(elapsed * 10) !== Math.floor((elapsed - dt) * 10) && elapsed < 1.1) {
        this.emit('pop')
        this.burst(
          { x: this.boss.x + Math.sin(elapsed * 33) * 88, y: this.boss.y + Math.cos(elapsed * 28) * 76 },
          '#ffbf45',
          '',
          true
        )
      }
      if (elapsed > 1.42) this.status = 'won'
      return
    }
    this.scroll = scrollAt(this.time)
    const zone = Math.min(4, Math.floor(this.time / ZONE_TIME))
    if (this.zone !== zone) {
      this.zone = zone
      if (this.fighting) {
        this.emit('danger')
        this.shots = []
        this.drones = []
        this.boost = 0
        this.charge = 1
        this.lives = Math.min(4, this.lives + 1)
      } else this.emit('boost')
    }
    for (const key of ['immune', 'cooldown', 'dashTime', 'boost', 'shock'] as const)
      this[key] = Math.max(0, this[key] - dt)
    if (this.time - this.lastReward > 1.3) this.chain = 0
    this.charge = Math.min(1, this.charge + dt * (this.fighting ? 0.2 : this.day.count ? 0.135 : 0.34))
    if (this.wave && this.time - this.wave.time > 0.59) this.wave = undefined
    this.bursts = this.bursts.filter((b) => this.time - b.time < 0.57)
    this.move(dt, input)
    if (this.fighting) this.kraken(dt)
    else {
      this.collect()
      this.waves(dt)
    }
    this.weapons(dt)
    if (!this.lives && !this.defeatedAt) {
      this.status = 'lost'
      this.emit('lost')
    }
  }
}
