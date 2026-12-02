const KEY = 'zetruv-physical-checkout-attempt-v1'
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const METHOD = /^[A-Z0-9_]{2,32}$/

function getStorage(storage) {
  if (storage !== undefined) return storage
  try { return globalThis.sessionStorage } catch { return null }
}

export function readPhysicalCheckoutAttempt(storage) {
  try {
    const value = JSON.parse(getStorage(storage)?.getItem(KEY) || 'null')
    return value?.version === 1 && UUID_V4.test(value.key) && METHOD.test(value.methodCode || '')
      ? { key: value.key, methodCode: value.methodCode, ...(value.source === 'buyNow' ? { source: 'buyNow' } : {}) }
      : null
  } catch { return null }
}

export function preservePhysicalCheckoutAttempt(key, methodCode, storage, source = 'cart') {
  if (!UUID_V4.test(key || '') || !METHOD.test(methodCode || ''))
    throw new Error('Kunci checkout fisik tidak valid.')
  const target = getStorage(storage)
  const existing = readPhysicalCheckoutAttempt(target)
  if (existing && (existing.key !== key || existing.methodCode !== methodCode || (existing.source || 'cart') !== source))
    throw new Error('Masih ada checkout merchandise yang harus dipulihkan.')
  if (existing) return existing
  if (!target) throw new Error('Penyimpanan sesi browser tidak tersedia.')
  const value = { version: 1, key, methodCode, ...(source === 'buyNow' ? { source } : {}), createdAt: new Date().toISOString() }
  target.setItem(KEY, JSON.stringify(value))
  return { key, methodCode, ...(source === 'buyNow' ? { source } : {}) }
}

export function clearPhysicalCheckoutAttempt(storage) {
  try { getStorage(storage)?.removeItem(KEY) } catch { /* unavailable storage */ }
}
