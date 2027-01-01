export const shortPath = /^\/r\/([A-Za-z0-9_-]{12})\/?$/
export const shortHash = /^#r=([A-Za-z0-9_-]{12})$/
export const codePattern = /^[A-Za-z0-9_-]{12}$/

// Extract the invitation only. A pasted link never controls the host we
// navigate to or the API used to resolve a short code.
export function rushInvite(text: string) {
  const value = text.trim()
  if (!value) return null
  if (codePattern.test(value)) return '#r=' + value
  if (/^1\.[A-Za-z0-9_-]{8,5400}$/.test(value)) return '#race=' + value
  let url: URL
  try {
    url = new URL(value, 'https://example.invalid/')
  } catch {
    return null
  }
  const { hash, pathname } = url
  if (hash === '#practice' || /^#race=1\.[A-Za-z0-9_-]{8,5400}$/.test(hash)) return hash
  const code = shortHash.exec(hash)?.[1] ?? shortPath.exec(pathname)?.[1]
  return code ? '#r=' + code : null
}
