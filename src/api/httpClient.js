const configuredBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const baseUrl = configuredBaseUrl || (import.meta.env.PROD ? '/api/v1' : '')

export const hasBackend = Boolean(baseUrl)

export async function apiRequest(path, options = {}) {
  if (!baseUrl) {
    throw new Error('VITE_API_BASE_URL is not configured')
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {}),
    },
  })

  if (!response.ok) {
    const raw = await response.text().catch(() => '')
    let details = {}
    try { details = JSON.parse(raw) || {} } catch { /* plain text response */ }
    const error = new Error(details.message || raw || `Request failed with status ${response.status}`)
    error.status = response.status
    error.code = details.code
    error.priceChanges = details.priceChanges
    throw error
  }

  if (response.status === 204) return null
  return response.json()
}

export async function downloadInvoicePdf(path, token, invoiceNumber) {
  if (!baseUrl || !token || !/^\/(?:me|cms)\/orders\/[0-9a-f-]{36}\/invoice$/i.test(path)) throw new Error('Invoice unavailable')
  const response = await fetch(baseUrl + path, { cache: 'no-store', headers: { Authorization: 'Bearer ' + token, Accept: 'application/pdf' } })
  if (!response.ok || !response.headers.get('content-type')?.toLowerCase().startsWith('application/pdf')) {
    throw new Error('Invoice unavailable')
  }
  const blob = await response.blob()
  if (!blob.size || blob.size > 2000000) throw new Error('Invalid invoice')
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = String(invoiceNumber || 'invoice').replace(/[^a-zA-Z0-9_-]/g, '_') + '.pdf'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
