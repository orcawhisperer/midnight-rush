import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demoCalendar } from '../src/calendar.ts'
import {
  Run,
  makeCourse,
  practice,
  finish,
  mark,
  rampGuide,
  assistedCommand,
  command,
} from '../rush/course.js'
import { openReplay, pack } from '../rush/replay.js'

function profile(name = 'marin') {
  return { ...demoCalendar(), demo: false, name }
}

test('the profile and the entire dated calendar determine the route, including equal totals', () => {
  const first = profile(),
    same = structuredClone(first),
    other = structuredClone(first)
  const a = makeCourse(first),
    b = makeCourse(same)
  const keys = (c) => [
    c.id,
    c.ramps,
    c.rings,
    c.pylons,
    c.traffic,
    c.cells.map((cell) => c.curve(cell.d)),
  ]
  assert.deepEqual(keys(a), keys(b))
  const i = other.days.findIndex((day) => day.count !== other.days[0].count)
  ;[other.days[0].count, other.days[i].count] = [other.days[i].count, other.days[0].count]
  const changed = makeCourse(other)
  assert.equal(changed.stats.total, a.stats.total)
  assert.notEqual(a.id, changed.id)
  assert.notDeepEqual(a.ramps, changed.ramps)
  assert.notDeepEqual(a.pylons, changed.pylons)
  assert.notEqual(a.curve(3500), changed.curve(3500))
  assert.notEqual(a.id, makeCourse(profile('sara')).id)
  assert.equal(a.cells.length, 365)
  assert.equal(a.cells[364].date, '2026-12-31')
  assert.throws(() => makeCourse({ ...first, days: first.days.slice(1) }))
})

test('the channel and its heading stay continuous at every weekly join', () => {
  const busy = profile('busy')
  for (const day of busy.days) Object.assign(day, { count: 100, level: 4 })
  for (const calendar of [demoCalendar(), profile(), busy]) {
    const { curve, weeks, id } = makeCourse(calendar)
    const eps = 0.001
    for (const { d } of weeks) {
      const left = (curve(d) - curve(d - eps)) / eps
      const right = (curve(d + eps) - curve(d)) / eps
      const where = `${id} at ${d} m`
      assert.ok(Math.max(Math.abs(left), Math.abs(right)) < 1.5, `Sideways jump on ${where}`)
      assert.ok(Math.abs(left - right) < 0.0001, `Heading discontinuity on ${where}`)
    }
  }
})

test('every possible annual peak has a reachable mega ramp outside tunnels, including boundary dates', () => {
  for (let i = 0; i < 365; i++) {
    const calendar = profile()
    calendar.days[i].count = 9876
    const c = makeCourse(calendar)
    const peak = c.ramps.find((r) => r.big)
    assert.equal(peak.end, mark(i))
    assert.ok(peak.end + 150 < c.tunnel[0] || peak.end > c.tunnel[1] + 60)
    assert.ok(peak.end + 155 < finish)
    assert.ok(c.ramps.every((r, j) => !j || r.end - c.ramps[j - 1].end > 272))
    assert.ok(c.pylons.every((p) => p.d < peak.end - 82 || p.d > peak.end + 185))
  }
})
test('empty and packed calendars stay playable and never invent contribution activity', () => {
  for (const count of [0, 1000]) {
    const cal = profile()
    for (const d of cal.days) {
      d.count = count
      d.level = count ? 4 : 0
    }
    const c = makeCourse(cal)
    assert.equal(c.stats.total, count * 365)
    assert.equal(c.stats.longest, count ? 365 : 0)
    assert.equal(c.peak, count ? 0 : -1)
    assert.equal(
      c.rings.some((k) => k.chain),
      !!count,
    )
    assert.ok(c.ramps.length >= 8)
    const run = practice(c)
    assert.ok(run.landed >= 7)
    assert.ok(run.endTime > 65 && run.endTime < 105)
  }
})
test('ghost input yields identical steering, boosts, scores and tricks on different frame rates', async () => {
  const c = makeCourse(profile())
  const driver = practice(c)
  const token = await pack(driver)
  const { course, result, tape } = await openReplay('https://example.test/#race=' + token)
  assert.deepEqual(course.calendar, c.calendar)
  assert.equal(result.score, driver.score)
  assert.deepEqual(result.events, driver.events)
  assert.equal(result.endTime, driver.endTime)
  assert.ok(driver.events.some((e) => e.name === 'roll'))
  assert.ok(driver.events.some((e) => e.name === 'flip'))
  assert.ok(driver.events.some((e) => e.name === 'nitro'))
  const r1 = new Run(c, tape),
    r2 = new Run(course, tape)
  for (let i = 1; i <= 96; i++) {
    for (let frame = 1; frame <= 30; frame++) r1.advance(i - 1 + frame / 30)
    for (let frame = 1; frame <= 60; frame++) r2.advance(i - 1 + frame / 60)
    for (const k of ['x', 'y', 'd', 'score', 'air', 'landed', 'endTime']) assert.equal(r1[k], r2[k])
  }
  assert.equal(result.score, r1.score)
  await assert.rejects(openReplay(token.slice(0, -6)))
  await assert.rejects(openReplay('1.abcdef'))
  await assert.rejects(pack(new Run(c)))
})
test('the demo ghost is replayable with its original course and no online lookup', async () => {
  const c = makeCourse(demoCalendar())
  const challenge = await openReplay(await pack(practice(c)))
  assert.equal(challenge.course.id, c.id)
  assert.equal(challenge.result.landed, c.ramps.length)
})

test('ramp guide predicts drift, assists approaches and leaves deliberate inputs alone', async () => {
  const course = makeCourse(profile())
  const r = new Run(course)
  const sign = Math.sign(r.next.x)
  r.v = 86
  r.d = r.next.end - 180
  assert.ok(rampGuide(r))
  r.d += 120
  assert.equal(assistedCommand(r, { assist: true }), command({}))
  r.x = -sign * 4
  assert.equal(assistedCommand(r, { assist: true }), command({}))
  r.x = r.next.x - sign * 4.35
  r.vx = sign * 13
  assert.ok(rampGuide(r).aligned)
  for (const input of [{ direction: -1 }, { direction: 1 }, { target: 0 }, { target: -sign * 5 }])
    assert.equal(assistedCommand(r, { ...input, assist: true }), command(input))
  const target = r.next.x - sign * 3
  const cmd = assistedCommand(r, { assist: true, target, boost: true, trick: 'flip' })
  assert.equal(cmd, command({ target: target + sign, boost: true, trick: 'flip' }))
  r.vx = 0
  r.x = target
  r.advance(1.7, { assist: true, trick: 'roll' })
  assert.equal(r.jump, 1)
  assert.equal(rampGuide(r), null)
  assert.ok(Math.abs(r.x - r.course.ramps[0].x) < 0.7)
})

test('assisted steering is recorded exactly and unassisted playback stays unchanged', async () => {
  const course = makeCourse(profile())
  const run = new Run(course)
  while (!run.endTime && run.t < 121) {
    const guide = rampGuide(run)
    const input = { assist: true, target: guide ? run.next.x * 0.52 : 0, trick: 'roll' }
    for (let i = 0; i < 8; i++) run.step(input)
  }
  assert.ok(run.landed >= 6)
  const { result } = await openReplay(await pack(run))
  assert.equal(result.score, run.score)
  assert.deepEqual(result.record, run.record)
  assert.deepEqual(result.events, run.events)
  const original = practice(course)
  const old = new Run(course, original.record).advance(130, { assist: true })
  assert.equal(old.score, original.score)
  assert.deepEqual(old.events, original.events)
})

test('an early trick and a short tap survive sampling, then play back without assistance', async () => {
  const c = makeCourse(demoCalendar())
  const r = new Run(c)
  const ramp = r.next
  const input = { assist: true, tapEnd: 0.14, target: -4 }
  r.advance(0.5, input)
  assert.ok(r.x < -0.7)
  assert.equal(input.target, null)
  input.target = ramp.x
  while (!rampGuide(r)) r.step(input)
  assert.ok(r.next.end - r.d > 105)
  input.trick = 'flip'
  for (let i = 0; i < 15; i++) r.step(input)
  assert.equal(input.trick, 'flip')
  while (!r.air) r.step(input)
  assert.equal(r.trick.type, 'flip')
  r.advance(130, input)
  const replay = await openReplay(await pack(r))
  assert.deepEqual(replay.result.events, r.events)
  assert.equal(replay.result.score, r.score)
})
