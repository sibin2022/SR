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
    const error = new Error(message || 'The server is not responding. Check that the backend is running.')
    error.status = res.status
    throw error
  }
  return data
}

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
export const money = (value) => currency.format(Number(value))
export const percent = (value) => `${Number(value)}%`
export const date = (value) =>
  new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
