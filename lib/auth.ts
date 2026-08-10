const SECRET = 'tweet-dashboard-secret-1404'

function sign(payload: string): string {
  let h = 5381
  const s = payload + SECRET
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) + h + s.charCodeAt(i)) | 0
  }
  return String(h)
}

export function makeToken(username: string): string {
  const exp = Date.now() + 7 * 24 * 3600 * 1000
  const payload = username + '.' + exp
  return payload + '.' + sign(payload)
}

export function checkToken(token?: string): string | null {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [username, exp, sig] = parts
  if (sign(username + '.' + exp) !== sig) return null
  if (Date.now() > Number(exp)) return null
  return username
}
