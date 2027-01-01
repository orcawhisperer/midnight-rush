import { test, expect, type Page } from '@playwright/test'
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { demoCalendar } from '../src/calendar.ts'
import { packChallenge } from '../src/challenge.ts'
test.use({
  launchOptions: {
    executablePath: existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined,
    args: ['--enable-unsafe-swiftshader'],
  },
})
test('Classic bookmarks and invitations keep the correct game and vehicle', async ({ page }) => {
  await page.goto('/classic/')
  await expect(page.locator('#sub')).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/?mode=boat')
  await expect(page.locator('#boat')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#rush').click()
  await expect(page.locator('#launch')).toBeVisible()

  // Older invitations only change the fragment if Rush is already open.
  const calendar = demoCalendar()
  const boat = packChallenge({ calendar, score: 4321, vehicle: 'boat' })
  await page.goto('/#challenge=' + boat)
  await expect(page.locator('#reef')).toContainText('Speedboat')
  await page.locator('#decline').click()
  await page.reload()
  await expect(page.locator('#boat')).toHaveAttribute('aria-pressed', 'true')

  await page.locator('#challenges').click()
  const join = page.locator('#invite')
  await join.fill('https://example.org/elsewhere/#practice')
  await join.press('Enter')
  await expect(page.locator('#heading')).toHaveText('Demo ghost')
  await page.locator('#exit').click()
  await page.locator('#challenge').click()
  const sub = packChallenge({ calendar, score: 1234, vehicle: 'sub' })
  await join.fill('https://example.org/#challenge=' + sub)
  await join.press('Enter')
  await expect(page.locator('#reef')).toContainText('Submarine')
  await expect(page.locator('#sub')).toHaveAttribute('aria-pressed', 'true')
})

async function clock(page: Page) {
  await page.addInitScript(() => {
    let time = 0
    Object.defineProperty(AudioContext.prototype, 'currentTime', { get: () => time })
    const game = window as Window & { jumpClock?: (t: number) => void }
    game.jumpClock = (t) => {
      time = t
    }
  })
}
async function advance(page: Page, time: number) {
  await page.evaluate(async (time) => {
    ;(window as unknown as Window & { jumpClock: (t: number) => void }).jumpClock(time)
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  }, time)
}
test('2026 lookup, race and share an exact 3D replay across devices and offline', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(85000)
  const errors: string[] = []
  await page.setViewportSize({ width: 1280, height: 720 })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (c) => {
    if (c.type() === 'error') errors.push(c.text().slice(0, 400))
  })
  let writes = 0
  page.on('request', (req) => {
    if (req.url().endsWith('/api/replays') && req.method() === 'POST') writes++
  })
  const cal = demoCalendar()
  cal.days[0].count = 231
  await page.route('**/api/calendar?year=2026&user=marin', (r) => r.fulfill({ json: cal.days }))
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await clock(page)
  await page.goto('/')
  await page.screenshot({ path: info.outputPath('menu.png') })
  await page.locator('#user').fill('https://github.com/Marin')
  await page.locator('#start').click()
  await expect(page.locator('#dayInfo')).toContainText('231 contributions')
  const identity = await page.locator('.eyebrow').textContent()
  await page.screenshot({ path: info.outputPath('season.png') })
  await page.locator('#accept').click()
  await expect(page.locator('#pause')).toBeVisible()
  await page.keyboard.down('ArrowLeft')
  await page.keyboard.press('Space')
  await advance(page, 1.6)
  await page.keyboard.up('ArrowLeft')
  await page.keyboard.press('p')
  await expect(page.locator('#heading')).toHaveText('Race paused')
  await page.locator('#resume').click()
  await advance(page, 41)
  await page.screenshot({ path: info.outputPath('night.png') })
  await advance(page, 70)
  await advance(page, 113)
  await expect(page.locator('#points')).toBeVisible()
  await expect(page.locator('#modal')).toBeHidden()
  await expect(page.locator('.new-year')).toContainText('Happy New Year')
  const score = await page.locator('#points').innerText()
  await expect(page.locator('#share-result')).toHaveText('Share race')
  const harbour = () => page.screenshot({ clip: { x: 450, y: 305, width: 380, height: 220 } })
  const firstFrame = await harbour()
  await expect.poll(async () => (await harbour()).equals(firstFrame)).toBe(false)
  await page.locator('#motion').click()
  await expect(page.locator('#motion')).toHaveAccessibleName('Play background')
  const paused = await harbour()
  expect(paused.equals(firstFrame)).toBe(false)
  expect((await harbour()).equals(paused)).toBe(true)
  await page.locator('#finish-sound').click()
  await expect(page.locator('#finish-sound')).toHaveAccessibleName('Enable sound')
  await page.locator('#motion').click()
  await expect(page.locator('#motion')).toHaveAccessibleName('Pause background')
  await expect.poll(async () => (await harbour()).equals(paused)).toBe(false)
  await page.screenshot({ path: info.outputPath('results.png') })
  await expect(page.locator('#points')).toHaveText(score)
  expect(writes).toBe(0)
  await page.locator('#share-result').click()
  await page.locator('#copy-link').click()
  await expect(page.locator('#share-status')).toHaveText('Challenge link copied!')
  const link = await page.locator('#link-text').inputValue()
  expect(link).toMatch(/\/r\/[a-zA-Z0-9_-]{12}$/)
  expect(writes).toBe(1)
  await page.screenshot({ path: info.outputPath('sharing.png') })
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link)
  for (const id of ['mail', 'whatsapp', 'post-x', 'telegram', 'linkedin']) {
    expect(decodeURIComponent((await page.locator('#' + id).getAttribute('href')) || '')).toContain(
      link,
    )
  }
  await page.locator('#qr-toggle').click()
  await expect(page.locator('#qr')).toBeVisible()
  for (const [id, name] of [
    ['card', 'card.png'],
    ['save-player', 'midnight.html'],
  ]) {
    const download = page.waitForEvent('download')
    await page.locator('#' + id).click()
    await (await download).saveAs(info.outputPath(name))
  }
  await page.locator('#back').click()
  await expect(page.locator('#points')).toBeVisible()
  await page.locator('#home').click()
  await expect(page.locator('#ambient')).toBeHidden()
  await page.reload()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: info.outputPath('phone.png') })
  await page.locator('#log').click()
  await page.locator('.entry').first().click()
  await expect(page.locator('#points')).toHaveText(score)
  expect(writes).toBe(1)
  await expect(page.locator('#motion')).toBeVisible()
  await expect(page.locator('#share-result')).toBeInViewport({ ratio: 1 })
  await page.locator('#share-result').click()
  await expect(page.locator('#link-text')).toHaveValue(link)
  await page.screenshot({ path: info.outputPath('sharing-phone.png') })
  await page.locator('#self').click()
  await expect(page.locator('#watch')).toBeVisible()
  await page.locator('#exit').click()
  await page.locator('#log').click()
  await expect(page.locator('.entry')).toHaveCount(1)
  await page.locator('#exit').click()
  for (const url of [
    new URL(link).pathname,
    pathToFileURL(info.outputPath('midnight.html')).href,
  ]) {
    const friend = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
    friend.on('request', (r) => {
      if (
        r.url().includes('/api/calendar') ||
        (url.startsWith('file:') && r.url().startsWith('http'))
      )
        errors.push(r.url())
    })
    friend.on('pageerror', (e) => errors.push(e.message))
    await clock(friend)
    await friend.goto(url)
    await expect(friend.locator('.eyebrow')).toHaveText(identity!)
    await expect(friend.locator('.hero-score')).toHaveText(score)
    await friend.locator('#accept').tap()
    await expect(friend.locator('#pause')).toBeVisible()
    await friend.touchscreen.tap(210, 450)
    await advance(friend, 2)
    await friend.screenshot({ path: info.outputPath('ghost.png') })
    await advance(friend, 113)
    await expect(friend.locator('#share-result')).toHaveText('Share rematch')
    await expect(friend.locator('#modal')).toBeHidden()
    await friend.screenshot({ path: info.outputPath('rematch.png') })
    await friend.locator('#share-result').tap()
    await expect(friend.locator('#copy-link')).toBeEnabled()
    await expect(friend.locator('.target')).toBeVisible()
    const rematch = await friend.locator('#link-text').inputValue()
    expect(rematch).not.toEqual(link)
    expect(rematch).toMatch(url.startsWith('file:') ? /#race=1\./ : /\/r\/[a-zA-Z0-9_-]{12}$/)
    await friend.close()
  }
  expect(errors).toEqual([])
})

test('a new visitor can watch a practice ghost and start the same race on touch', async ({
  browser,
}, info) => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, hasTouch: true })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await clock(page)
  await page.goto('/')
  await page.locator('#challenge').tap()
  await page.locator('#practice').tap()
  await expect(page.locator('#heading')).toHaveText('Demo ghost')
  const score = await page.locator('.hero-score').textContent()
  await page.locator('#watch').tap()
  await expect(page.locator('#pause')).toBeVisible()
  await advance(page, 4.5)
  await page.screenshot({ path: info.outputPath('boost-phone.png') })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.screenshot({ path: info.outputPath('boost.png') })
  await page.setViewportSize({ width: 375, height: 812 })
  await advance(page, 40)
  await page.locator('#pause').tap()
  await page.locator('#resume').tap()
  await advance(page, 109)
  await expect(page.locator('#points')).toHaveText(score!)
  await page.locator('#share-result').tap()
  await page.locator('#self').tap()
  await expect(page.locator('#heading')).toHaveText('Your ghost')
  await page.locator('#accept').tap()
  await expect(page.locator('#pause')).toBeVisible()
  await advance(page, 4)
  await page.locator('#pause').tap()
  await page.locator('#exit').tap()
  await expect(page.locator('#profile')).toBeVisible()
  await page.goto('/#practice')
  await expect(page.locator('#heading')).toHaveText('Demo ghost')
  await expect(page.locator('.hero-score')).toHaveText(score!)
  expect(errors).toEqual([])
  await page.close()
})

test('finish actions stay in view on small screens and restart cleans up the harbour', async ({
  page,
}, info) => {
  await clock(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#practice')
  await page.locator('#accept').click()
  await expect(page.locator('#pause')).toBeVisible()
  await advance(page, 114)
  await expect(page.locator('#motion')).toHaveAccessibleName('Play background')
  const points = await page.locator('#points').textContent()
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [320, 568],
    [568, 320],
    [800, 600],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height })
    await page.screenshot({ path: info.outputPath('results-' + width + '.png') })
    for (const id of ['share-result', 'home', 'motion', 'points', 'finish-sound', 'retry']) {
      await expect(page.locator('#' + id)).toBeInViewport({ ratio: 0.99 })
    }
  }
  await expect(page.locator('#points')).toHaveText(points!)
  await expect(page.locator('#modal')).toBeHidden()
  // A browser can deny clipboard access or provide its own share sheet.
  // Record only the arguments, without opening any external app.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
    Object.defineProperty(navigator, 'share', {
      value: async (data: ShareData) => {
        document.title = data.url || ''
      },
    })
  })
  await page.locator('#share-result').click()
  await page.locator('#copy-link').click()
  await expect(page.locator('#share-status')).toContainText('Link selected')
  const url = await page.locator('#link-text').inputValue()
  await page.locator('#native-share').click()
  await expect(page).toHaveTitle(url)
  const file = page.waitForEvent('download')
  await page.locator('#card').click()
  expect((await file).suggestedFilename()).toMatch(/^midnight-rush-.+\.png$/)
  await page.locator('#again').click()
  await expect(page.locator('#pause')).toBeVisible()
  await expect(page.locator('#ambient')).toBeHidden()
  await page.locator('#pause').click()
  await page.locator('#exit').click()
  await expect(page.locator('#launch')).toBeVisible()
})

test('join by code, missing races, old links and a failed shortening service', async ({ page }) => {
  await page.goto('/#practice')
  const score = await page.locator('.hero-score').innerText()
  await page.locator('#share').click()
  await expect(page.locator('#copy-link')).toBeEnabled()
  const link = await page.locator('#link-text').inputValue()
  const code = new URL(link).pathname.slice(3)
  expect(code).toHaveLength(12)
  await page.locator('#back').click()
  await page.locator('#exit').click()
  await page.locator('#challenge').click()
  await page.locator('#invite').fill('missing_code')
  await page.locator('#join').click()
  await expect(page.locator('#join-error')).toContainText('was not found')
  await page.locator('#invite').fill(code)
  await page.locator('#join').click()
  await expect(page.locator('#heading')).toHaveText('Beat the ghost')
  await expect(page.locator('.hero-score')).toHaveText(score)
  await page.locator('#exit').click()
  await page.route('**/api/replays', (r) => r.fulfill({ status: 503 }))
  await page.goto('/#practice')
  await page.reload()
  await page.locator('#share').click()
  await expect(page.locator('#share-status')).toContainText('full link still works')
  const hash = new URL(await page.locator('#link-text').inputValue()).hash
  expect(hash.startsWith('#race=1.')).toBe(true)
  await page.goto('/' + hash)
  await expect(page.locator('#heading')).toHaveText('Beat the ghost')
  await expect(page.locator('.hero-score')).toHaveText(score)
})

test('retry and returning to the same year race the personal best without sharing', async ({
  browser,
}) => {
  const page = await browser.newPage({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
  })
  await clock(page)
  const cal = demoCalendar()
  let uploads = 0
  page.on('request', (r) => {
    if (r.url().endsWith('/api/replays') && r.method() === 'POST') uploads++
  })
  await page.route('**/api/calendar?year=2026&user=racer', (r) => r.fulfill({ json: cal.days }))
  const enter = async () => {
    await page.locator('#user').fill('racer')
    await page.locator('#start').tap()
    await expect(page.locator('#accept')).toBeVisible()
  }
  await page.goto('/')
  await enter()
  await expect(page.locator('#best-time')).toHaveCount(0)
  await page.setViewportSize({ width: 568, height: 320 })
  await expect(page.locator('#accept')).toBeInViewport({ ratio: 1 })
  await page.locator('#accept').tap()
  await expect(page.locator('#pause')).toBeVisible()
  await page.locator('#pause').tap()
  await expect(page.locator('#resume')).toBeInViewport({ ratio: 1 })
  await page.locator('#resume').tap()
  await page.setViewportSize({ width: 375, height: 812 })
  await advance(page, 114)
  await expect(page.locator('#race-time')).toContainText('Personal best')
  const time = (await page.locator('#race-time').textContent())!.split(' ')[0]
  await page.locator('#retry').tap()
  await expect(page.locator('#pause')).toHaveAttribute('title', 'Pause · Best ghost ' + time)
  await page.reload()
  await enter()
  await expect(page.locator('#best-time')).toContainText(time)
  await expect(page.locator('#accept')).toHaveText('Race my best')
  await page.locator('#exit').tap()
  cal.days[41].count++
  await enter()
  await expect(page.locator('#best-time')).toHaveCount(0)
  expect(uploads).toBe(0)
  await page.close()
})
