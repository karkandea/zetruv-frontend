import { useEffect, useState } from 'react'
import { getCompleteCategoryProducts } from '../services/catalogService'
import { groupGameProducts } from '../services/gameDiscovery'
import { Bone, SkeletonItems } from './Skeleton'
import { formatCopy } from '../services/storefrontCopy'
import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import { useCarouselPages } from '../hooks/useCarouselPages'

export default function JockeyGames({ loading = false, limit = 10 }) {
  const copy = useStorefrontCopy()
  const [items,setItems] = useState([])
  const [pending,setPending] = useState(true)
  const [failed,setFailed] = useState(false)
  const [retry,setRetry] = useState(0)
  useEffect(()=>{
    const controller=new AbortController()
    setPending(true);setFailed(false)
    getCompleteCategoryProducts('Joki',{signal:controller.signal})
      .then(products=>{if(!controller.signal.aborted)setItems(groupGameProducts(products,'Joki'))})
      .catch(()=>{if(!controller.signal.aborted){setFailed(true);setItems([])}})
      .finally(()=>{if(!controller.signal.aborted)setPending(false)})
    return ()=>controller.abort()
  },[retry])
  const displayItems = items.slice(0,Math.max(1,Math.min(10,limit)))
  const busy = loading || pending
  const { rowRef, pageCount, activePage, updateActivePage, showPage } = useCarouselPages(displayItems.length, 2)

  return (
    <section className="jockey-section" id="jockey" aria-labelledby="jockey-title">
      <header className="jockey-section__header">
        <h2 id="jockey-title">{copy.gameBoosting}</h2>
        {!busy && !failed && items.length>0 && <a className="yellow-button jockey-section__mobile-link" href="/search?kind=Joki">{copy.viewAll}</a>}
      </header>
      <div className="jockey-grid" id="jockey-slides" ref={rowRef} onScroll={updateActivePage}>
        {busy ? <SkeletonItems className="jockey-card" count={6}>
          <div className="jockey-card__image"><Bone variant="media" /></div>
          <div className="jockey-card__caption"><Bone width="70%" /></div>
        </SkeletonItems> : displayItems.map((game) => (
          <a className="jockey-card" href={game.browseHref || `/product/joki/${encodeURIComponent(game.slug)}`} key={game.id}>
            <div className="jockey-card__image">{game.thumbnailUrl && <img src={game.thumbnailUrl} alt={game.name} loading="lazy" decoding="async" />}</div>
            <div className="jockey-card__caption">
              <strong>{game.name}</strong>
              <span>{game.productCount != null ? game.productCount + " " + copy.discoveryProductCount : game.publisher}</span>
            </div>
          </a>
        ))}
        {!busy && failed && <p role="alert">{copy.weCouldnTLoadTheCatalogPlease} <button type="button" onClick={()=>setRetry(n=>n+1)}>{copy.tryAgain}</button></p>}
        {!busy && !failed && displayItems.length === 0 && <p role="status">{copy.gameBoostingIsCurrentlyUnavailable}</p>}
      </div>
      {pageCount > 1 && (
        <div className="homepage-slider-dots jockey-section__dots" role="group" aria-label={copy.selectAGameBoostingPage}>
          {Array.from({ length: pageCount }, (_, page) => (
            <button
              key={page}
              type="button"
              aria-label={formatCopy(copy.showGameBoostingPage, { number: formatCopy(copy.of, { current: page + 1, total: pageCount }) })}
              aria-controls="jockey-slides"
              aria-current={page === activePage ? 'true' : undefined}
              onClick={() => showPage(page)}
            />
          ))}
        </div>
      )}
      {!busy && !failed && items.length>0 && <a className="yellow-button jockey-section__button" href="/search?kind=Joki">{copy.viewAll}</a>}
    </section>
  )
}
