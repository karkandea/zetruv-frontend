import { searchProductHref } from './navbarSearchHelpers.js'

export const gameServiceOrder = ['TopUpGame', 'GameItem', 'TopUpLogin', 'Joki', 'GameVoucher', 'GameAccount']
export const gameServiceLabels = {TopUpGame:'discoveryTopUp', GameItem:'discoveryItems', TopUpLogin:'discoveryLogin', Joki:'gameBoosting', GameVoucher:'gameVouchers', GameAccount:'gameAccounts'}

export function gameServiceHref(gameSlug, service) {
  if (!gameSlug || !gameServiceOrder.includes(service?.kind)) return '/search'
  if (service.productCount === 1 && service.productSlug) return searchProductHref({kind:service.kind,slug:service.productSlug,gameSlug})
  return '/game/'+encodeURIComponent(gameSlug)+'?kind='+encodeURIComponent(service.kind)
}

export const groupedBrowseKinds = ['TopUpGame','TopUpLogin','GameItem','Joki']

// Use the complete published catalog for counts, never the capped homepage preview.
export function groupGameProducts(products, kind) {
  if (!groupedBrowseKinds.includes(kind)) return products
  const groups = new Map()
  for (const product of products) {
    if (product.kind !== kind || !product.slug || !product.id) continue
    const key = product.gameSlug ? 'game:'+product.gameSlug : 'product:'+product.id
    if (!groups.has(key)) groups.set(key, new Map())
    groups.get(key).set(product.id, product)
  }
  return [...groups].map(([key, entries]) => {
    const all = [...entries.values()]
    const first = all.find(p=>p.isAvailable!==false) || all[0]
    if (!first.gameSlug) return first
    const available = all.filter(p=>p.isAvailable!==false)
    const prices = available.map(p=>p.minPrice).filter(p=>p!=null&&Number.isFinite(Number(p))).map(Number)
    const maximums = available.map(p=>p.maxPrice??p.minPrice).filter(p=>p!=null&&Number.isFinite(Number(p))).map(Number)
    const service = {kind,productCount:all.length,productSlug:all.length===1?first.slug:null}
    return {...first,id:kind+':'+key,name:first.gameName||first.name,
      productCount:all.length,isAvailable:available.length>0,isFeatured:all.some(p=>p.isFeatured),
      minPrice:prices.length?Math.min(...prices):null,maxPrice:maximums.length?Math.max(...maximums):null,
      browseHref:gameServiceHref(first.gameSlug,service),
      browseFavoriteId:all.length>1?'catalog:'+kind+':game:'+first.gameSlug:undefined}
  })
}
