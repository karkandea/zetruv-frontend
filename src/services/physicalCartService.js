const CART_KEY = 'zetruv-physical-cart-v2'
const LEGACY_CART_KEY = 'zetruv-physical-cart-v1'
const CHANGE_EVENT = 'zetruv:physical-cart-changed'
const MAX_QUANTITY = 99

function getStorage(storage) {
  if (storage !== undefined) return storage
  try { return globalThis.sessionStorage } catch { return null }
}

function normalizeItem(value) {
  if (!value || typeof value !== 'object') return null
  const variantId = String(value.variantId ?? value.productVariantId ?? '').trim() || null
  const slug = String(value.slug ?? value.productSlug ?? '').trim()
  const size = String(value.size ?? value.variantName ?? '').trim()
  const quantity = Math.max(1, Math.min(MAX_QUANTITY, Math.floor(Number(value.qty ?? value.quantity) || 1)))
  const price = Number(value.price ?? value.unitPrice)
  if (!Number.isFinite(price) || price < 0) return null
  const stockQuantity = value.stockQuantity == null
    ? null
    : Math.max(0, Math.floor(Number(value.stockQuantity) || 0))
  const legacyKey = variantId ? null : [slug, size, String(value.color || '')].join('|')
  return {
    variantId,
    productId: value.productId || null,
    slug,
    name: String(value.name ?? value.productName ?? 'Merchandise'),
    category: String(value.category || 'Merchandise'),
    color: String(value.color || ''),
    size: size || 'One Size',
    qty: quantity,
    price,
    image: String(value.image ?? value.thumbnailUrl ?? ''),
    stockQuantity,
    needsReadd: !variantId,
    legacyKey,
  }
}

function persist(items, storage) {
  const target = getStorage(storage)
  const normalized = (Array.isArray(items) ? items : [])
    .map(normalizeItem).filter(Boolean)
  try {
    target?.setItem(CART_KEY, JSON.stringify(normalized))
    target?.removeItem(LEGACY_CART_KEY)
  } catch { /* Keep the current in-memory UI usable when storage is blocked. */ }
  if (typeof window !== 'undefined') {
    try { window.dispatchEvent(new Event(CHANGE_EVENT)) } catch { /* no-op */ }
  }
  return normalized
}

export function readPhysicalCart(storage) {
  const target = getStorage(storage)
  if (!target) return []
  try {
    const current = target.getItem(CART_KEY)
    const legacy = current == null ? target.getItem(LEGACY_CART_KEY) : null
    const raw = current ?? legacy
    if (!raw) return []
    const parsed = JSON.parse(raw)
    const rows = Array.isArray(parsed) ? parsed : parsed ? [parsed] : []
    const normalized = rows.map(normalizeItem).filter(Boolean)
    if (legacy != null || !Array.isArray(parsed)) {
      try {
        target.setItem(CART_KEY, JSON.stringify(normalized))
        target.removeItem(LEGACY_CART_KEY)
      } catch { /* Preserve readable data if storage becomes unavailable. */ }
    }
    return normalized
  } catch {
    return []
  }
}

export function writePhysicalCart(items, storage) {
  return persist(items, storage)
}

export function addPhysicalCartItem(item, storage) {
  const incoming = normalizeItem(item)
  if (!incoming?.variantId) throw new Error('Varian produk belum terhubung ke katalog.')
  if (incoming.stockQuantity === 0) throw new Error('Stok varian ini sudah habis.')
  const current = readPhysicalCart(storage)
  const index = current.findIndex(row => row.variantId === incoming.variantId)
  if (index < 0) return persist([...current, { ...incoming, qty: Math.min(incoming.qty, incoming.stockQuantity ?? MAX_QUANTITY) }], storage)
  const next = [...current]
  const existing = next[index]
  const stock = incoming.stockQuantity ?? existing.stockQuantity ?? MAX_QUANTITY
  const quantity = Math.min(stock, MAX_QUANTITY, existing.qty + incoming.qty)
  next[index] = { ...existing, ...incoming, qty: Math.max(1, quantity) }
  return persist(next, storage)
}

export function updatePhysicalCartQuantity(key, quantity, storage) {
  const current = readPhysicalCart(storage)
  const next = current.map(item => {
    if ((item.variantId || item.legacyKey) !== key) return item
    const max = Math.max(1, Math.min(MAX_QUANTITY, item.stockQuantity ?? MAX_QUANTITY))
    return { ...item, qty: Math.max(1, Math.min(max, Math.floor(Number(quantity) || 1))) }
  })
  return persist(next, storage)
}

export function removePhysicalCartItem(key, storage) {
  return persist(readPhysicalCart(storage).filter(item =>
    (item.variantId || item.legacyKey) !== key), storage)
}

// Remove only quantities belonging to a confirmed order; preserve later cart additions.
export function removePurchasedPhysicalCartItems(orderItems, storage) {
  const ordered = new Map()
  for (const item of Array.isArray(orderItems) ? orderItems : []) {
    const id = String(item.productVariantId || '').trim()
    const qty = Math.floor(Number(item.quantity))
    if (id && Number.isFinite(qty) && qty > 0) ordered.set(id, (ordered.get(id) || 0) + qty)
  }
  return persist(readPhysicalCart(storage).flatMap(item => {
    const qty = item.qty - (ordered.get(item.variantId) || 0)
    return qty > 0 ? [{ ...item, qty }] : []
  }), storage)
}

export function clearPhysicalCart(storage) {
  return persist([], storage)
}

export function getPhysicalCartSubtotal(items = readPhysicalCart()) {
  return (Array.isArray(items) ? items : []).reduce(
    (total, item) => total + Number(item.price || 0) * Number(item.qty || 0), 0)
}

export function getPhysicalCartItemCount(items = readPhysicalCart()) {
  return (Array.isArray(items) ? items : []).reduce(
    (total, item) => total + Number(item.qty || 0), 0)
}

export function subscribePhysicalCart(listener) {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener(CHANGE_EVENT, listener)
  const onStorage = event => {
    if (event.key === CART_KEY || event.key === LEGACY_CART_KEY) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener)
    window.removeEventListener('storage', onStorage)
  }
}

// Buy Now uses a separate session draft, never the shopping cart.
const BUY_NOW_KEY = 'zetruv-physical-buy-now-v1'
export function readPhysicalBuyNow(storage) {
  try { const item = normalizeItem(JSON.parse(getStorage(storage)?.getItem(BUY_NOW_KEY) || 'null')); return item?.variantId ? [item] : [] } catch { return [] }
}
export function savePhysicalBuyNow(value, storage) {
  const item = normalizeItem(value)
  const target = getStorage(storage)
  if (!target || !item?.variantId || item.stockQuantity === 0) throw new Error('Invalid merchandise selection')
  item.qty = Math.min(item.qty, item.stockQuantity ?? MAX_QUANTITY)
  target.setItem(BUY_NOW_KEY, JSON.stringify(item))
  return item
}
export function clearPhysicalBuyNow(storage) {
  try { getStorage(storage)?.removeItem(BUY_NOW_KEY) } catch { /* storage unavailable */ }
}
