import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import { gameServiceHref, gameServiceLabels, gameServiceOrder } from '../services/gameDiscovery'
import '../styles/game-discovery.css'

export default function GameServiceTabs({ product, preview = false }) {
  const copy = useStorefrontCopy()
  const byKind = new Map((product.availableCategories || []).filter(s=>s.productCount>0).map(s=>[s.kind,s]))
  if (!byKind.has(product.kind)) byKind.set(product.kind,{kind:product.kind,productCount:1,productSlug:product.slug})
  const kinds=gameServiceOrder.filter(kind=>byKind.has(kind))
  if (!kinds.length) return null
  return <nav className="game-service-tabs" aria-label={copy.discoveryServices}>
    {kinds.map(kind=>(kind===product.kind && byKind.get(kind).productCount<=1) || preview || !product.game?.slug ?
      <span key={kind} className={kind===product.kind?'is-active':''} aria-current={kind===product.kind?'page':undefined}>{copy[gameServiceLabels[kind]]}</span> :
      <a key={kind} className={kind===product.kind?'is-active':undefined} aria-current={kind===product.kind?'page':undefined} href={gameServiceHref(product.game.slug,byKind.get(kind))}>{copy[gameServiceLabels[kind]]}</a>)}
  </nav>
}
