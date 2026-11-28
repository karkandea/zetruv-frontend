import { searchProductHref } from './navbarSearchHelpers'

export const gameServiceOrder = ['TopUpGame', 'GameItem', 'TopUpLogin', 'Joki', 'GameVoucher', 'GameAccount']
export const gameServiceLabels = {TopUpGame:'discoveryTopUp', GameItem:'discoveryItems', TopUpLogin:'discoveryLogin', Joki:'gameBoosting', GameVoucher:'gameVouchers', GameAccount:'gameAccounts'}

export function gameServiceHref(gameSlug, service) {
  if (!gameSlug || !gameServiceOrder.includes(service?.kind)) return '/search'
  if (service.productCount === 1 && service.productSlug) return searchProductHref({kind:service.kind,slug:service.productSlug,gameSlug})
  return '/game/'+encodeURIComponent(gameSlug)+'?kind='+encodeURIComponent(service.kind)
}
