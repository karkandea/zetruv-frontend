import { validCustomerEmail } from './registrationVerification.js'

const KEY = 'zetruv-remembered-login-email-v1'

function browserStorage() {
  try { return globalThis.window?.localStorage ?? null } catch { return null }
}

export function readRememberedEmail(storage = browserStorage()) {
  try {
    const email = storage?.getItem(KEY)
    return validCustomerEmail(email) ? email.trim() : ''
  } catch { return '' }
}

// Call after successful sign-in, or with false when the user clears the preference.
// Never accepts or stores a password, access token, or session data.
export function updateRememberedEmail(email, remember, storage = browserStorage()) {
  try {
    if (remember && validCustomerEmail(email)) storage?.setItem(KEY, email.trim())
    else storage?.removeItem(KEY)
  } catch { /* A blocked preference must never prevent sign-in. */ }
}
