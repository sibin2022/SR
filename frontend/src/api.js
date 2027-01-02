export async function api(path, body, method = body === undefined ? 'GET' : 'POST') {
  let res
  try {
    res = await fetch(`/api${path}`, body === undefined ? { method } : {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.')
  }
  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const detail = data?.detail
    const message = Array.isArray(detail) ? detail[0]?.msg : detail
    const error = new Error(message?.replace(/^Value error, /, '') || 'The server is not responding. Check that the backend is running.')
    error.status = res.status
    throw error
  }
  return data
}

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
export const money = (value) => currency.format(Number(value))
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
export function ago(value) {
  const minutes = Math.round((new Date(value) - Date.now()) / 60_000)
  if (minutes > -1) return 'just now'
  if (minutes > -60) return relative.format(minutes, 'minute')
  if (minutes > -1440) return relative.format(Math.round(minutes / 60), 'hour')
  return relative.format(Math.round(minutes / 1440), 'day')
}
// A calendar day such as 2027-01-31, with no time zone.
export const day = (value) =>
  new Date(`${value}T00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' })
// Without the year, for recent dates in narrow tables.
export const recent = (value) => new Date(value).toLocaleString(undefined, {
  day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
})
export const date = (value) =>
  new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
