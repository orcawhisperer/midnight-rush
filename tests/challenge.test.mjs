import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demoCalendar } from '../src/calendar.ts'
import { packChallenge, unpackChallenge, challengeFromText, compareScore } from '../src/challenge.ts'
import { makeCourse } from '../src/dive.ts'
import { Race, regatta } from '../src/race.ts'

test('a profile or demo invite exactly reproduces every date, level, score and course', () => {
  const realShape = { ...demoCalendar(), demo: false, name: 'test-Seed' }
  realShape.days[0].count = 1324
  realShape.days[364].count = 1000000
  const quiet = demoCalendar()
  quiet.days.forEach((d) => {
    d.count = 0
    d.level = 0
  })
  for (const calendar of [demoCalendar(), realShape, quiet]) {
    for (const vehicle of ['boat', 'sub']) {
      const input = { calendar, vehicle, score: vehicle === 'boat' ? 6240 : 0 }
      const token = packChallenge(input)
      assert.match(token, /^[a-z0-9._-]+$/i)
      assert.ok(token.length < 600)
      const decoded = challengeFromText(' https://example.com/#challenge=' + token + ' ')
      assert.deepEqual(decoded, input)
      assert.deepEqual(makeCourse(decoded.calendar), makeCourse(calendar))
      assert.deepEqual(regatta(decoded.calendar), regatta(calendar))
    }
  }
})
test('invalid, edited and incomplete challenges fail closed', () => {
  const input = { calendar: demoCalendar(), score: 800, vehicle: 'sub' }
  const token = packChallenge(input)
  for (const bad of [
    token.slice(0, -1),
    token + 'xx',
    token.replace('.800.', '.900.'),
    token.replace('1.', '5.'),
    '#challenge=',
    'x'.repeat(3000),
    '<script>',
  ]) {
    assert.equal(unpackChallenge(bad), null)
  }
  for (const score of [-1, Infinity, 1.1]) assert.throws(() => packChallenge({ ...input, score }))
  input.calendar.days[21].date = input.calendar.days[12].date
  assert.throws(() => packChallenge(input))
})
test('ties do not count as winning', () => {
  assert.equal(compareScore(0, 0).heading, 'It’s a tie!')
  assert.equal(compareScore(999, 1000).detail, 'You needed 2 points to win.')
  assert.equal(compareScore(1001, 1000).detail, 'You beat the target by 1 point')
})
test('each active week creates a crest on the day with the highest count', () => {
  const c = demoCalendar()
  const waves = regatta(c).filter((g) => g.type === 'wave')
  for (let day = 0; day < 365; day += 7) {
    const high = Math.max(...c.days.slice(day, day + 7).map((d) => d.count))
    const crest = waves.filter((g) => g.day >= day && g.day < day + 7)
    assert.equal(crest.length, high ? 1 : 0)
    if (high) assert.equal(c.days[crest[0].day].count, high)
  }
})
test('steering, wave jumps and turbo reward active play and a faster finish', () => {
  const play = (active) => {
    const game = new Race(demoCalendar())
    const dt = 1 / 120
    for (let i = 0; i < 120 * 92 && game.status === 'playing'; i++) {
      const next = game.gates.find((g) => !g.done && g.type === 'ring')
      if (active) {
        game.turbo()
        if (
          game.gates.some(
            (g) => g.type === 'wave' && !g.done && g.day >= game.position && g.day - game.position < 1.1
          )
        )
          game.jump()
      }
      game.advance(dt, { horizontal: 0, targetX: active ? next?.x : 0 })
    }
    assert.equal(game.dayIndex, 364)
    assert.equal(game.status, 'won')
    const score = game.score
    game.advance(dt, { horizontal: 1 })
    game.turbo()
    game.jump()
    assert.equal(game.score, score)
    return game
  }
  const idle = play(false)
  const racer = play(true)
  assert.ok(racer.rings >= 45 && racer.jumps > 10)
  assert.ok(racer.score > idle.score * 2)
  assert.ok(racer.time < idle.time)
  assert.ok(racer.bonus > idle.bonus)
})
