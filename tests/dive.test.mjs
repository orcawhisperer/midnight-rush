import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demoCalendar, calendarStats, gridPosition, username } from '../src/calendar.ts'
import { readCalendar } from '../server/github.ts'
import { Dive, DAY, makeCourse, scrollAt, ZONE_TIME } from '../src/dive.ts'

const demo = demoCalendar()
const artificial = (level) => ({
  ...demo,
  days: demo.days.map((d) => ({ ...d, count: level * 5, level })),
})
const empty = artificial(0)
const full = artificial(4)

test('accepts handles and profile URLs, rejects paths and invalid names', () => {
  assert.equal(username(' @A-b '), 'A-b')
  assert.equal(username('https://github.com/octocat/'), 'octocat')
  for (const bad of ['user/repository', '-user', 'a--b', 'user-', '.'.repeat(2), 'x'.repeat(40)])
    assert.equal(username(bad), '')
})

test('calendar sorts weekday rows and joins counts by tooltip target', () => {
  const html = `
  <td id="contribution-day-B" data-level="4" data-date="2026-05-03"></td>
  <td data-date="2026-05-02" id="contribution-day-A" data-level="0"></td>
  <tool-tip for="contribution-day-A">No contributions on May 2nd</tool-tip>
  <tool-tip for="contribution-day-B">1,230 contributions on May 3rd</tool-tip>`
  assert.deepEqual(readCalendar(html), [
    { date: '2026-05-02', count: 0, level: 0 },
    { date: '2026-05-03', count: 1230, level: 4 },
  ])
})

test('calendar aligns weekdays and exposes exact daily aggregates', () => {
  assert.deepEqual(gridPosition(demo, 0), { column: 0, row: 4 })
  assert.deepEqual(gridPosition(demo, 3), { column: 1, row: 0 })
  assert.deepEqual(gridPosition(demo, 364), { column: 52, row: 4 })
  assert.equal(calendarStats(empty.days).total, 0)
  assert.equal(calendarStats(full.days).longest, 365)
  assert.equal(calendarStats(demo.days).active, 249)
})

test('reef heights depend only on the count and year peak', () => {
  const replay = makeCourse(demo)
  assert.deepEqual(replay, makeCourse(demoCalendar()))
  const { floor, items } = replay
  const peak = calendarStats(demo.days).peak.count
  demo.days.forEach((d, i) => {
    assert.equal(floor[i], Math.round(530 - (160 * Math.log1p(d.count)) / Math.log1p(peak)))
  })
  assert.equal(items.filter((o) => o.kind === 'cell').length, 4)
  assert.ok(makeCourse(empty).floor.every((y) => y === 530))
  assert.ok(makeCourse(full).floor.every((y) => y === 370))
  assert.equal(makeCourse(full).items.filter((i) => i.kind === 'gold').length, 361)
})

test('steering, dashing, firing and scoring chains are separate mechanics', () => {
  const g = new Dive(demo)
  const startX = g.px
  g.advance(0.01, { direction: -1, horizontal: 1 })
  assert.ok(g.px > startX && g.y < 282)
  g.dash()
  g.hurt()
  assert.equal(g.lives, 4)
  for (let i = 0; i < 26; i++) g.advance(1 / 60, { direction: 0 })
  assert.ok(g.shots.length > 0)
  assert.equal(g.dashTime, 0)
  g.dash()
  assert.equal(g.dashTime, 0)
  for (let i = 0; i < 25; i++) g.reward(1)
  assert.equal(g.multiplier, 4)
  g.hurt()
  assert.equal(g.multiplier, 1)
  assert.equal(g.lives, 3)
})

test('all four zones and the Kraken can be beaten with real player inputs', () => {
  for (const calendar of [empty, artificial(1), artificial(2), artificial(3), full, demo]) {
    const g = new Dive(calendar)
    const zones = new Set()
    for (let i = 0; i < 60 * 94 && g.status === 'playing'; i++) {
      zones.add(g.zone)
      const item = g.items.find((i) => i.kind !== 'mine' && !i.taken && i.x > g.x + 20)
      let target = g.fighting ? g.boss.y - 30 : (item?.y ?? 260)
      if (g.boss.aimed) target = g.boss.beamY < 280 ? g.boss.beamY + 100 : g.boss.beamY - 100
      if (!g.fighting || g.boss.aimed) g.pulse()
      if (g.shots.some((s) => s.enemy && Math.abs(s.y - g.y) < 28 && s.x - g.px > 0 && s.x - g.px < 68))
        g.dash()
      g.advance(1 / 60, { direction: 0, target })
    }
    assert.equal(zones.size, 5)
    assert.equal(g.status, 'won')
    assert.equal(g.boss.hp, 0)
    assert.ok(g.kills > 0)
    assert.equal(g.dayIndex, 364)
  }
})

test('sonar interrupts the laser and awards the boss bonus only once', () => {
  const g = new Dive(demo)
  g.time = ZONE_TIME * 4 + 2.4
  g.advance(1 / 60, { direction: 0 })
  assert.equal(g.boss.aimed, true)
  g.pulse()
  assert.equal(g.boss.aimed, false)
  g.damageBoss(100)
  g.damageBoss(100)
  assert.equal(g.score, 500)
})

test('idling costs four hearts, after which the simulation stops', () => {
  for (const calendar of [demo, empty, full]) {
    const game = new Dive(calendar)
    for (let t = 0; t < 75 * 60; t++) game.advance(1 / 60, { direction: 0 })
    assert.equal(game.status, 'lost')
    assert.equal(game.lives, 0)
    assert.ok(game.time < 40)
    const end = game.x
    game.advance(1 / 60, { direction: 1 })
    assert.equal(game.x, end)
  }
})

test('sonar sweeps pearls and mines once, with faster recharge during breaks', () => {
  for (const c of [empty, full]) {
    const game = new Dive(c)
    game.items = [
      { x: game.x + DAY * 2, y: game.y, kind: 'mine', taken: false },
      { x: game.x + DAY * 3, y: game.y + 77, kind: 'gold', taken: false },
    ]
    game.pulse()
    for (let i = 0; i < 60; i++) game.advance(1 / 60, { direction: 0 })
    assert.equal(game.lives, 4)
    assert.equal(game.score, 8 + 5) // One cleared mine and one gold pearl.
    assert.equal(game.pearls, 1)
    assert.ok(Math.abs(game.charge - (c === empty ? 0.34 : 0.135)) < 0.001)
    game.pulse()
    assert.ok(game.charge > 0)
    assert.ok(Math.abs(game.x - scrollAt(1)) < 0.01)
  }
})
