import test from 'node:test'
import assert from 'node:assert/strict'
import { rushInvite } from '../src/invitations.ts'

test('Rush invitations resolve to a local fragment from either host or a raw code', () => {
  const code = 'aBC_-D123456'
  for (const link of [
    code,
    'https://example.org/r/' + code + '/',
    'https://example.org/midnight-rush/#r=' + code,
  ])
    assert.equal(rushInvite(' ' + link + ' '), '#r=' + code)
  assert.equal(rushInvite('#practice'), '#practice')
  assert.equal(rushInvite('1.' + code), '#race=1.' + code)
  assert.equal(rushInvite('https://example.org/#race=1.' + code), '#race=1.' + code)
})

test('Classic and invalid links cannot be mistaken for a Rush invitation', () => {
  for (const input of ['#challenge=1.abc', '1.a.b.c', '#r=short', '#r=ABC123456789abc', 'http://['])
    assert.equal(rushInvite(input), null)
})
