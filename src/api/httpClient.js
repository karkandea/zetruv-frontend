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
    error.details = details
    error.priceChanges = details.priceChanges
    throw error
  }

  if (response.status === 204) return null
  return response.json()
}

export async function fetchInvoicePdf(path, token) {
  const cmsInvoice = /^\/cms\/orders\/[0-9a-f-]{36}\/invoice$/i.test(path)
  const customerInvoice = /^\/me\/orders\/[0-9a-f-]{36}\/invoice$/i.test(path)
  if (!baseUrl || (!cmsInvoice && !customerInvoice) || (!token && !cmsInvoice)) throw new Error('Invoice unavailable')
  const headers = { Accept: 'application/pdf' }
  if (token) headers.Authorization = 'Bearer ' + token
  const response = await fetch(baseUrl + path, {
    cache: 'no-store',
    credentials: cmsInvoice ? 'include' : 'same-origin',
    headers,
  })
  if (!response.ok || !response.headers.get('content-type')?.toLowerCase().startsWith('application/pdf')) {
    throw new Error('Invoice unavailable')
  }
  const blob = await response.blob()
  if (!blob.size || blob.size > 2000000) throw new Error('Invalid invoice')
  return blob
}

export async function downloadInvoicePdf(path, token, invoiceNumber) {
  const blob = await fetchInvoicePdf(path, token)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = String(invoiceNumber || 'invoice').replace(/[^a-zA-Z0-9_-]/g, '_') + '.pdf'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function previewInvoicePdf(path, token) {
  // Open synchronously inside the click gesture; waiting for fetch would trigger popup blockers.
  const tab = window.open('about:blank', '_blank')
  if (!tab) throw new Error('Invoice preview was blocked')
  let url
  try {
    tab.opener = null
    const blob = await fetchInvoicePdf(path, token)
    if (tab.closed) return
    url = URL.createObjectURL(blob)
    tab.location.replace(url)
    const timer = window.setInterval(() => {
      if (tab.closed) {
        window.clearInterval(timer)
        URL.revokeObjectURL(url)
      }
    }, 1000)
  } catch (error) {
    if (url) URL.revokeObjectURL(url)
    if (!tab.closed) tab.close()
    throw error
  }
}
