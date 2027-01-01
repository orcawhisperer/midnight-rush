import worker from '../server/worker.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { practice, route } from '../rush/course.js'
import { pack } from '../rush/replay.js'
import { replayResponse } from '../server/replays.ts'

const api = 'https://example.test/api/replays'
const read = (id, store) => replayResponse(new Request(api + '/' + id), store)
const write = (body, store, headers = {}) =>
  replayResponse(
    new Request(api, {
      method: 'POST',
      headers: { 'content-type': 'application/octet-stream', ...headers },
      body,
    }),
    store,
  )

function memory() {
  const files = new Map()
  return {
    files,
    async get(key) {
      if (!files.has(key)) return null
      return { text: async () => files.get(key) }
    },
    async put(key, token, opts) {
      assert.equal(opts.onlyIf.etagDoesNotMatch, '*')
      if (files.has(key)) return null
      files.set(key, token)
      return true
    },
  }
}
test('short links resolve to the exact immutable replay and duplicate shares reuse a code', async () => {
  const store = memory()
  const token = await pack(practice(route))
  const res = await write(token, store)
  assert.equal(res.status, 201)
  const { id } = await res.json()
  assert.match(id, /^[A-Za-z0-9_-]{12}$/)
  assert.equal(store.files.size, 1)
  assert.deepEqual(await (await read(id, store)).json(), { token })
  assert.deepEqual(await (await write(token, store)).json(), { id })
  store.files.set('races/' + id, 'different')
  assert.equal((await write(token, store)).status, 409)
  assert.equal(store.files.get('races/' + id), 'different')
})
test('unavailable, corrupt and oversized submissions never create a replay', async () => {
  const store = memory()
  assert.equal((await read('abcdefgh1234', store)).status, 404)
  assert.equal((await write('test')).status, 503)
  for (const invalid of ['1.abcdefghijkl', '1.a', 'https://example.test/', '1.' + 'X'.repeat(5500)])
    assert.equal((await write(invalid, store)).status, 400)
  assert.equal((await write('test', store, { 'sec-fetch-site': 'cross-site' })).status, 403)
  assert.equal((await write('test', store, { 'content-type': 'text/plain' })).status, 415)
  assert.equal(store.files.size, 0)
})

test('only our GitHub Pages origin gets cross-site access to the API', async () => {
  const env = { REPLAYS: memory() }
  const origin = 'https://orcawhisperer.github.io'
  const headers = {
    origin,
    'sec-fetch-site': 'cross-site',
    'content-type': 'application/octet-stream',
  }
  const send = (method, extra = {}, body) =>
    worker.fetch(new Request(api, { method, headers: { ...headers, ...extra }, body }), env)
  const allowed = (res) => assert.equal(res.headers.get('access-control-allow-origin'), origin)
  const preflight = await send('OPTIONS')
  assert.equal(preflight.status, 204)
  allowed(preflight)
  const body = await pack(practice(route))
  const post = await send('POST', {}, body)
  assert.equal(post.status, 201)
  allowed(post)
  const result = await worker.fetch(
    new Request(api + '/' + (await post.json()).id, { headers }),
    env,
  )
  allowed(result)
  assert.equal((await result.json()).token, body)
  allowed(await worker.fetch(new Request('https://example.test/api/calendar', { headers }), env))
  const other = { origin: 'https://unrelated.github.io' }
  assert.equal((await send('OPTIONS', other)).status, 403)
  assert.equal((await send('POST', other, body)).status, 403)
})
