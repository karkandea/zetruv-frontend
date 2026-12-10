import { apiRequest } from '../api/httpClient'

// Short-lived, bounded cache for public catalog browsing only. Never use it for checkout/detail.
const browseEntries = new Map()
const BROWSE_TTL = 30_000
const MAX_BROWSE_ENTRIES = 48
async function browseRequest(path, signal, enabled) {
  if (signal?.aborted) throw new DOMException('Aborted','AbortError')
  const hit = browseEntries.get(path)
  if (enabled && hit && Date.now() - hit.time < BROWSE_TTL) return hit.data
  const data = await apiRequest(path,{signal,cache:'no-store'})
  if (enabled && !signal?.aborted) {
    browseEntries.delete(path)
    browseEntries.set(path,{data,time:Date.now()})
    while (browseEntries.size > MAX_BROWSE_ENTRIES) browseEntries.delete(browseEntries.keys().next().value)
  }
  return data
}

export async function getCatalogGames({kind,signal,browseCache=false} = {}) {
  return browseRequest('/catalog/games' + (kind ? '?kind=' + encodeURIComponent(kind) : ''),signal,browseCache)
}

export async function getCatalogCategories() {
  return apiRequest('/catalog/categories')
}

export async function getCatalogProducts({
  kind,
  game,
  search = '',
  page = 1,
  pageSize = 50,
  signal,
  browseCache = false,
} = {}) {
  const params = new URLSearchParams()

  if (kind) params.set('kind', kind)
  if (game) params.set('game', game)
  if (search.trim()) params.set('q', search.trim())
  params.set('page', String(page))
  params.set('pageSize', String(pageSize))

  return browseRequest(`/catalog/products?${params.toString()}`,signal,browseCache && !search.trim())
}

export async function getCatalogProduct(slug, { signal } = {}) {
  return apiRequest(`/catalog/products/${encodeURIComponent(slug)}`, { signal })
}

export function getProductReviews(slug, offset, signal) {
  return apiRequest(`/catalog/products/${encodeURIComponent(slug)}/reviews?offset=${offset}`, {
    cache: 'no-store',
    signal,
  })
}

// Category discovery needs all published products, not just the first 50.
export async function getCompleteCategoryProducts(kind, {signal,search="",browseCache=false} = {}) {
  const first = await getCatalogProducts({kind,page:1,pageSize:50,signal,search,browseCache})
  const items = [...(first.items || [])]
  for (let page=2;page<=(first.totalPages || 1);page++) {
    const result = await getCatalogProducts({kind,page,pageSize:50,signal,search,browseCache})
    items.push(...(result.items || []))
  }
  return items
}
