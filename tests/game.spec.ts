import { test, expect, type Page } from '@playwright/test'
import { demoCalendar } from '../src/calendar.ts'
import { Dive } from '../src/dive.ts'

// Simulate one frame at a time to exercise the actual browser loop and
// inputs without waiting in real time for each run.
async function frames(page: Page) {
  await page.addInitScript(() => {
    const callbacks: FrameRequestCallback[] = []
    window.requestAnimationFrame = (f) => callbacks.push(f)
    let time = performance.now()
    Object.assign(window, {
      tick(ms: number) {
        time = Math.max(performance.now(), time) + ms
        for (const f of callbacks.splice(0)) f(time)
      },
    })
  })
}
declare global {
  interface Window {
    tick: (ms: number) => void
  }
}

test('demo, sonar, pause, resume, loss, log and replay', async ({ page }) => {
  await page.addInitScript(() => {
    // Observe the decoded track at the Web Audio output, including restarts.
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if ((this.buffer?.duration ?? 0) > 60 && this.context.state === 'running')
        document.documentElement.dataset.music = 'playing'
      return start.apply(this, args)
    }
  })
  await page.goto('/classic.html')
  await page.getByText('How to play').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByText('Got it').click()
  await page.locator('#demo').click()
  await expect(page.locator('html')).toHaveAttribute('data-music', 'playing')
  await page.keyboard.press('Shift')
  await expect(page.locator('#dash-label')).toHaveText(/s$/)
  await page.keyboard.press('Space')
  await expect(page.locator('#charge')).toHaveText(/%/)
  await page.keyboard.press('p')
  await expect(page.getByRole('heading', { name: 'Dive paused' })).toBeVisible()
  await page.locator('#scrub').fill('0')
  await expect(page.locator('#inspected')).toHaveText(/Jan 1, 2026/)
  await page.locator('#resume').click()
  await expect(page.locator('dialog')).toBeHidden()
  await page.locator('#pause').click()
  await page.locator('#again').click()
  await expect(page.locator('#heading')).toHaveText('Out of hearts!', { timeout: 30000 })
  await page.locator('#quit').click()
  await page.reload()
  await page.locator('#log').click()
  await expect(page.locator('#entries')).toContainText('Demo reef')
})

test('touch layout and profile input, including errors', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  await page.route('**/api/calendar?*', (route) => {
    if (route.request().url().endsWith('missing'))
      return route.fulfill({ status: 404, json: { error: 'No GitHub profile found.' } })
    return route.fulfill({ json: demoCalendar().days })
  })
  await page.goto('/classic.html')
  const field = page.locator('#user')
  await field.fill('bad name')
  await page.locator('#start').tap()
  await expect(page.getByRole('alert')).toContainText('valid')
  await field.fill('missing')
  await field.press('Enter')
  await expect(page.getByRole('alert')).toContainText('No GitHub profile')
  await field.fill('https://github.com/tester')
  await field.press('Enter')
  await expect(page.locator('#name')).toHaveText('@tester')
  await page.touchscreen.tap(230, 270)
  await page.locator('#dash').tap()
  await expect(page.locator('#dash-label')).toHaveText(/s$/)
  await page.locator('#pulse').tap()
  await expect(page.locator('#charge')).toHaveText(/%/)
  await page.locator('#pause').tap()
  await page.locator('#quit').tap()
  await expect(field).toHaveValue('tester')
  await page.close()
})

test('a full browser dive reaches the results and exports a PNG', async ({ page }) => {
  await frames(page)
  const g = new Dive(demoCalendar())
  const inputs: { y: number; pulse: boolean }[] = []
  for (let tick = 0; tick < 800 && g.status === 'playing'; tick++) {
    const next = g.items.find((o) => o.kind !== 'mine' && !o.taken && o.x > g.x + 20)
    let y = g.fighting ? g.boss.y - 30 : (next?.y ?? 260)
    if (g.boss.aimed) y = g.boss.beamY < 280 ? g.boss.beamY + 100 : g.boss.beamY - 100
    const pulse = g.charge === 1 && (!g.fighting || g.boss.aimed)
    if (pulse) g.pulse()
    inputs.push({ y, pulse })
    for (let i = 0; i < 12; i++) g.advance(0.1 / 12, { target: y, direction: 0 })
  }
  await page.goto('/classic.html', { waitUntil: 'networkidle' })
  await page.locator('#demo').evaluate((b: HTMLButtonElement) => b.click())
  await page.evaluate((inputs) => {
    const canvas = document.querySelector('canvas')!
    for (const { y, pulse } of inputs) {
      canvas.dispatchEvent(
        new PointerEvent('pointerdown', {
          pointerId: 1,
          clientX: (198 / 960) * canvas.width,
          clientY: (y * canvas.height) / 600,
        })
      )
      if (pulse) document.querySelector<HTMLButtonElement>('#pulse')!.click()
      window.tick(100)
    }
    window.tick(100)
  }, inputs)
  await expect(page.locator('#heading')).toHaveText('Kraken defeated!')
  const downloading = page.waitForEvent('download')
  await page.locator('#save').evaluate((b: HTMLButtonElement) => b.click())
  const dl = await downloading
  expect(dl.suggestedFilename()).toMatch(/^git-dive-demo-\d+\.png$/)
  expect(await dl.failure()).toBeNull()
})

import { pathToFileURL } from 'node:url'
import { challengeFromText, packChallenge } from '../src/challenge.ts'

const press = (page: Page, id: string) =>
  page.locator('#' + id).evaluate((b: HTMLButtonElement) => b.click())
async function fastForward(page: Page, frames = 850) {
  await page.evaluate((n) => {
    for (let i = 0; i < n; i++) {
      if (document.querySelector('#panel')?.getAttribute('data-page') === 'result') break
      window.tick(100)
    }
  }, frames)
}

test('race a profile, share a score and play the exact challenge on another device and offline', async ({
  page,
  browser,
}, testInfo) => {
  test.setTimeout(70000)
  const calendar = { ...demoCalendar(), demo: false, name: 'taylor' }
  calendar.days[0].count = 345
  await page.route('**/api/calendar?*', (route) => route.fulfill({ json: calendar.days }))
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await frames(page)
  await page.goto('/classic.html', { waitUntil: 'networkidle' })
  await press(page, 'boat')
  await press(page, 'challenges')
  await press(page, 'set-score')
  await expect(page.locator('#start-label')).toHaveText('Set my score')
  await page.locator('#user').fill(calendar.name)
  await press(page, 'start')
  await expect(page.locator('#day')).toContainText('345 contributions')
  await press(page, 'dash')
  await press(page, 'pulse')
  await fastForward(page, 3)
  await expect(page.locator('#dash-label')).toHaveText(/s$/)
  await expect(page.locator('#combo')).toHaveText(/Boost/)
  await page.keyboard.press('p')
  await expect(page.locator('#heading')).toHaveText('Race paused')
  await press(page, 'resume')
  await fastForward(page)
  await expect(page.locator('#heading')).toHaveText('Finish line!')
  await press(page, 'share-result')
  const link = await page.locator('#link-text').inputValue()
  expect(new URL(link).pathname).toMatch(/\/classic\.html$/)
  expect(new URL(link).searchParams.get('mode')).toBe('boat')
  const data = challengeFromText(link)!
  expect(data.calendar).toEqual(calendar)
  expect(data.vehicle).toBe('boat')
  expect(data.score).toBeGreaterThan(0)
  await press(page, 'copy-link')
  await expect(page.locator('#share-status')).toContainText('copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link)
  for (const id of ['mail', 'whatsapp', 'post-x']) {
    const href = await page.locator('#' + id).getAttribute('href')
    expect(decodeURIComponent(href!)).toContain(link)
  }
  await press(page, 'qr-toggle')
  await expect(page.locator('#qr')).toBeVisible()
  const download = page.waitForEvent('download')
  await press(page, 'save-player')
  const output = testInfo.outputPath('race.html')
  await (await download).saveAs(output)
  await press(page, 'back')
  await press(page, 'quit')
  await page.reload({ waitUntil: 'networkidle' })
  await press(page, 'log')
  await page.locator('.log-share').evaluate((el: HTMLButtonElement) => el.click())
  await expect(page.locator('#link-text')).toHaveValue(link)
  for (const url of ['/' + new URL(link).hash, pathToFileURL(output).href]) {
    const friend = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
    const requests: string[] = []
    friend.on('request', (req) => {
      if (
        req.url().includes('/api/calendar') ||
        (url.startsWith('file:') && req.url().startsWith('http'))
      )
        requests.push(req.url())
    })
    const errors: string[] = []
    friend.on('pageerror', (e) => errors.push(e.message))
    await friend.goto(url)
    await expect(friend.locator('#reef')).toHaveText('@taylor · Speedboat')
    await friend.locator('#accept').tap()
    await expect(friend.locator('#target-text')).toHaveText('Beat ' + data.score.toLocaleString('en-US'))
    await friend.touchscreen.tap(40, 430)
    await friend.locator('#pause').tap()
    await friend.locator('#scrub').fill('0')
    await expect(friend.locator('#inspected')).toContainText('345 contributions')
    await friend.locator('#quit').tap()
    await expect(friend.locator('#home')).toBeVisible()
    expect(requests).toEqual([])
    expect(errors).toEqual([])
    await friend.close()
  }
})

test('paste a dive invite, beat it and send a rematch with the new score', async ({ page }) => {
  await frames(page)
  await page.goto('/#challenge=broken', { waitUntil: 'networkidle' })
  await expect(page.locator('#heading')).toHaveText('Link unavailable')
  await press(page, 'decline')
  await press(page, 'challenges')
  const token = packChallenge({ calendar: demoCalendar(), vehicle: 'sub', score: 0 })
  await page.locator('#invite').fill('https://example.org/#challenge=' + token)
  await page.locator('#invite').press('Enter')
  await press(page, 'accept')
  await fastForward(page)
  await expect(page.locator('#heading')).toHaveText('Challenge won!')
  await expect(page.locator('#share-result')).toHaveText('Challenge back')
  await press(page, 'share-result')
  const replay = challengeFromText(await page.locator('#link-text').inputValue())!
  expect(replay.calendar).toEqual(demoCalendar())
  expect(replay.score).toBeGreaterThan(0)
  expect(replay.vehicle).toBe('sub')
})
