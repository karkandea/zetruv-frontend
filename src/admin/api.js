import { normalizeAdminError } from './adminValidation'
import { apiRequest } from '../api/httpClient'

const notifyAdmin = (message,tone='success') => window.dispatchEvent(new CustomEvent('zetruv:admin-feedback',{detail:{message,tone}}))

const SESSION_KEY = 'zetruv.admin.session'

function asAdminError(error) {
  const result = new Error(normalizeAdminError(error))
  result.status = error?.status
  result.code = error?.code
  result.details = error?.details
  return result
}

export function getAdminSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const session = JSON.parse(raw)
    if (!session?.accessToken || !session?.expiresAt) return null
    if (Date.parse(session.expiresAt) <= Date.now()) {
      localStorage.removeItem(SESSION_KEY)
      return null
    }
    return session
  } catch {
    localStorage.removeItem(SESSION_KEY)
    return null
  }
}

export async function loginAdmin(email, password) {
  try {
    const session = await apiRequest('/cms/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    return session
  } catch (error) {
    throw asAdminError(error)
  }
}

export function logoutAdmin() {
  localStorage.removeItem(SESSION_KEY)
}

export async function cmsRequest(path, options = {}) {
  const session = getAdminSession()
  if (!session) {
    window.dispatchEvent(new Event('zetruv:admin-session-expired'))
    throw new Error('Sesi login berakhir. Masuk kembali untuk melanjutkan.')
  }

  try {
    const result = await apiRequest(`/cms${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        ...(options.headers || {}),
      },
    })
    if (['POST','PUT','PATCH','DELETE'].includes(String(options.method || 'GET').toUpperCase()) && !path.startsWith('/media/')) notifyAdmin('Perubahan diterima server.')
    return result
  } catch (error) {
    if (error?.status === 401 && (!getAdminSession() || getAdminSession()?.accessToken === session.accessToken)) {
      logoutAdmin()
      window.dispatchEvent(new Event('zetruv:admin-session-expired'))
    }
    if (['POST','PUT','PATCH','DELETE'].includes(String(options.method || 'GET').toUpperCase()) && error?.status !== 401 && error?.name !== 'AbortError' && !path.startsWith('/media/')) notifyAdmin('Perubahan belum terkonfirmasi. Periksa pesan pada form.', 'error')
    throw asAdminError(error)
  }
}
