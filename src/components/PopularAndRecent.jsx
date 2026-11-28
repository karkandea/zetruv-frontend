import { Bone, SkeletonItems } from './Skeleton'
import { ChevronRight, Gamepad2 } from 'lucide-react'
import { useState } from 'react'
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

export default function PopularAndRecent({ popular = [], recent = [], loading = false }) {
  const copy = useStorefrontCopy()
  const games = popular.filter(item => item.slug)
  const showRecent = !loading && recent.length > 0
  if (!loading && !games.length && !showRecent) return null

  return (
    <section className={showRecent && games.length ? 'popular-recent popular-recent--paired' : 'popular-recent'} aria-label={showRecent ? copy.popularGamesAndRecentPurchases : copy.popularGames}>
      {(loading || games.length > 0) && <div className="popular-recent__column featured-games">
        <header className="compact-heading featured-games__heading">
          <div><img src={assets.popularHeader} alt="" loading="lazy" decoding="async" /><h2>{copy.popularGames}</h2></div>
          <a className="featured-games__all" href="/search" aria-label={copy.browseProducts}>{copy.viewAll}<ChevronRight size={16} aria-hidden="true"/></a>
        </header>
        <div className="featured-games__grid" style={{ '--featured-count': loading ? 4 : Math.min(5, games.length) }}>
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
