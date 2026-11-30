import { normalizeAdminError } from './adminValidation'
import { apiRequest } from '../api/httpClient'

const notifyAdmin = (message, tone = 'success') => window.dispatchEvent(
  new CustomEvent('zetruv:admin-feedback', { detail: { message, tone } }),
)

const SESSION_KEY = 'zetruv.admin.session.v2'
const LEGACY_SESSION_KEY = 'zetruv.admin.session'

function asAdminError(error) {
  const result = new Error(normalizeAdminError(error))
  result.status = error?.status
  result.code = error?.code
  result.details = error?.details
  return result
}

export function getAdminSession() {
  try {
    // Remove any legacy browser-readable JWT. Admin credentials now live only in an HttpOnly cookie.
    try { window.localStorage.removeItem(LEGACY_SESSION_KEY) } catch { /* storage may be blocked */ }
    const raw = window.sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const session = JSON.parse(raw)
    if (!session?.expiresAt || !session?.email || !session?.role) return null
    if (!Number.isFinite(Date.parse(session.expiresAt)) || Date.parse(session.expiresAt) <= Date.now()) {
      window.sessionStorage.removeItem(SESSION_KEY)
      return null
    }
    return session
  } catch {
    try { window.sessionStorage.removeItem(SESSION_KEY) } catch { /* storage may be blocked */ }
    return null
  }
}

export async function loginAdmin(email, password) {
  try {
    const session = await apiRequest('/cms/auth/login', {
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    })
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      expiresAt: session.expiresAt,
      email: session.email,
      role: session.role,
    }))
    return session
  } catch (error) {
    throw asAdminError(error)
  }
}

export function logoutAdmin() {
  try { window.sessionStorage.removeItem(SESSION_KEY) } catch { /* storage may be blocked */ }
  try { window.localStorage.removeItem(LEGACY_SESSION_KEY) } catch { /* storage may be blocked */ }
  try {
    void apiRequest('/cms/auth/logout', {
      method: 'POST',
      credentials: 'include',
    }).catch(() => {})
  } catch { /* the local session is cleared even when the API is unavailable */ }
}

export async function cmsRequest(path, options = {}) {
  const session = getAdminSession()
  if (!session) {
    window.dispatchEvent(new Event('zetruv:admin-session-expired'))
    throw new Error('Sesi login berakhir. Masuk kembali untuk melanjutkan.')
  }

  try {
    const headers = { ...(options.headers || {}) }
    delete headers.Authorization
    delete headers.authorization
    const result = await apiRequest('/cms' + path, {
      ...options,
      credentials: 'include',
      headers,
    })
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(options.method || 'GET').toUpperCase()) && !path.startsWith('/media/')) {
      notifyAdmin('Perubahan diterima server.')
    }
    return result
  } catch (error) {
    if (error?.status === 401) {
      logoutAdmin()
      window.dispatchEvent(new Event('zetruv:admin-session-expired'))
    }
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(options.method || 'GET').toUpperCase()) &&
        error?.status !== 401 && error?.name !== 'AbortError' && !path.startsWith('/media/')) {
      notifyAdmin('Perubahan belum terkonfirmasi. Periksa pesan pada form.', 'error')
    }
    throw asAdminError(error)
  }
}
