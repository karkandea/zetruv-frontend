import { apiRequest } from '../api/httpClient'

export async function getCatalogGames({kind} = {}) {
  return apiRequest('/catalog/games' + (kind ? '?kind=' + encodeURIComponent(kind) : ''))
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
} = {}) {
  const params = new URLSearchParams()

  if (kind) params.set('kind', kind)
  if (game) params.set('game', game)
  if (search.trim()) params.set('q', search.trim())
  params.set('page', String(page))
  params.set('pageSize', String(pageSize))

  return apiRequest(`/catalog/products?${params.toString()}`, { signal })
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
export async function getCompleteCategoryProducts(kind, {signal} = {}) {
  const first = await getCatalogProducts({kind,page:1,pageSize:50,signal})
  const items = [...(first.items || [])]
  for (let page=2;page<=(first.totalPages || 1);page++) {
    const result = await getCatalogProducts({kind,page,pageSize:50,signal})
    items.push(...(result.items || []))
  }
  return items
}
