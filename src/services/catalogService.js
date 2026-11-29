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
