import { unpackChallenge } from './challenge.ts'

export const bundledToken = document.documentElement.dataset.invite
// Always use the purpose-built template. Never copy live DOM, extension
// content, browser state or a player's previous scores into a download.
let template = ''

export async function savePlayer(token: string) {
  const challenge = unpackChallenge(token)
  if (!challenge) throw Error('Invalid invite')
  if (!template) {
    const response = await fetch(import.meta.env.BASE_URL + 'challenge-player.txt')
    if (!response.ok) throw Error('Player unavailable')
    const body = await response.text()
    if (!body.includes('data-invite="DIVE_TOKEN"')) throw Error('Invalid template')
    template = body
  }
  const html = template.replace('data-invite="DIVE_TOKEN"', 'data-invite="' + token + '"')
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'git-dive-challenge-' + challenge.score + '.html'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
