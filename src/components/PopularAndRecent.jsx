import { Bone, SkeletonItems } from './Skeleton'
import { ChevronLeft, ChevronRight, Gamepad2 } from 'lucide-react'
import { useState, useRef, useEffect } from 'react'
import '../styles/popular-games-featured.css'
import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import { assets } from '../data/assets'
import { identifyHomepageGame } from '../services/homeArtwork'

const gameArtwork = {
  mlbb: assets.popularMl,
  genshin: assets.genshin,
  pubg: assets.popularPubg,
  valorant: assets.popularValorant,
  freeFire: assets.popularFreeFire,
  codm: assets.codm,
}

function displayGameName(name) {
  return identifyHomepageGame(name) === 'mlbb' ? 'Mobile Legends' : name
}

function MiniItem({ item, href }) {
  const fallback = gameArtwork[identifyHomepageGame(item.name)] || assets.homepageCategoryAccount
  const artwork = item.image || fallback
  const Tag = href ? 'a' : 'article'
  return (
    <Tag className="mini-game" href={href}>
      <span className="mini-game__image"><img src={artwork} alt="" loading="lazy" decoding="async" onError={(event) => { if (event.currentTarget.src !== new URL(fallback, window.location.origin).href) event.currentTarget.src = fallback }} /></span>
      <span>{href ? displayGameName(item.name) : item.name}</span>
    </Tag>
  )
}

function FeaturedGame({ item }) {
  const fallback = gameArtwork[identifyHomepageGame(item.name)]
  const source = item.image || fallback
  const [failed, setFailed] = useState([])
  const image = [source, fallback].find(value => value && !failed.includes(value))
  return <a className="featured-game" href={`/game/${encodeURIComponent(item.slug)}`} aria-label={item.name}>
    <span className="featured-game__art">{image ?
      <img src={image} alt="" loading="lazy" decoding="async" onError={() => setFailed(old => [...old, image])}/> :
      <Gamepad2 size={32} aria-hidden="true"/>}</span>
    <span className="featured-game__body">
      <span className="featured-game__name" title={item.name}>{displayGameName(item.name)}</span>
      {item.publisher && <span className="featured-game__publisher" title={item.publisher}>{item.publisher}</span>}
    </span>
  </a>
}

export default function PopularAndRecent({ popular = [], total, recent = [], loading = false }) {
  const copy = useStorefrontCopy()
  const games = popular.filter(item => item.slug)
  const canSlide = !loading && (total ?? games.length) > 10
  const gridRef = useRef(null)
  const [edges, setEdges] = useState({previous:false, next:false})
  useEffect(() => {
    const el = gridRef.current
    if (!canSlide || !el) return
    const update = () => {
      const max = Math.max(0, el.scrollWidth - el.clientWidth)
      setEdges({previous:el.scrollLeft > 1, next:el.scrollLeft < max - 1})
    }
    const ro = new ResizeObserver(update)
    ro.observe(el)
    el.addEventListener('scroll', update, {passive:true})
    update()
    return () => {ro.disconnect(); el.removeEventListener('scroll', update)}
  }, [canSlide, games.length])
  function advance(direction) {
    const el = gridRef.current
    if (!el) return
    const max = Math.max(0, el.scrollWidth - el.clientWidth)
    el.scrollTo({left:Math.max(0, Math.min(max, el.scrollLeft + direction * el.clientWidth))})
  }
  const showRecent = !loading && recent.length > 0
  if (!loading && !games.length && !showRecent) return null

  return (
    <section className={showRecent && games.length ? 'popular-recent popular-recent--paired' : 'popular-recent'} aria-label={showRecent ? copy.popularGamesAndRecentPurchases : copy.popularGames}>
      {(loading || games.length > 0) && <div className="popular-recent__column featured-games">
        <header className="compact-heading featured-games__heading">
          <div><img src={assets.popularHeader} alt="" loading="lazy" decoding="async" /><h2>{copy.popularGames}</h2></div>
          {canSlide && <div className="featured-games__controls">
            <button type="button" aria-label={copy.previous} disabled={!edges.previous} onClick={()=>advance(-1)}><ChevronLeft size={18}/></button>
            <button type="button" aria-label={copy.next} disabled={!edges.next} onClick={()=>advance(1)}><ChevronRight size={18}/></button>
            <a className="featured-games__all" href="/search" aria-label={copy.browseProducts}>{copy.viewAll}<ChevronRight size={16} aria-hidden="true"/></a>
          </div>}
        </header>
        <div ref={gridRef} className={`featured-games__grid${canSlide ? " featured-games__grid--carousel" : ""}`} style={{ '--featured-count': loading ? 4 : Math.min(5, games.length) }}>
          {loading ? <SkeletonItems className="featured-game" count={4}><Bone className="featured-game__art" variant="thumb"/><span className="featured-game__body"><Bone width="80%"/><Bone width="55%"/></span></SkeletonItems> : games.map(item => <FeaturedGame key={item.id} item={item}/>)}
        </div>
      </div>}

      {showRecent && <div className="popular-recent__column">
        <header className="compact-heading">
          <div><img src={assets.recentHeader} alt="" loading="lazy" decoding="async" /><h2>{copy.recentPurchases}</h2></div>
        </header>
        <div className="mini-panel mini-panel--recent">
          {recent.slice(0, 3).map((item) => <MiniItem item={item} key={item.id} />)}
        </div>
      </div>}
    </section>
  )
}
