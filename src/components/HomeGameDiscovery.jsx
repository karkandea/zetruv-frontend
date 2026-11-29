import { Gamepad2, ChevronRight } from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import { assets } from '../data/assets'
import { identifyHomepageGame } from '../services/homeArtwork'
import CategoryIcon from './CategoryIcon'
import { Bone, SkeletonItems } from './Skeleton'
import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import { gameServiceHref, gameServiceLabels } from '../services/gameDiscovery'
import '../styles/game-discovery.css'

const knownArtwork = {
  mlbb: assets.popularMl, genshin: assets.genshin, pubg: assets.popularPubg,
  valorant: assets.popularValorant, freeFire: assets.popularFreeFire, codm: assets.codm,
}

function GameTile({ card }) {
  const knownGame = identifyHomepageGame(card.game.name)
  const fallback = knownArtwork[knownGame]
  const source = card.game.imageUrl || fallback
  const [failedSource, setFailedSource] = useState(null)
  const image = failedSource === source ? (fallback === source ? null : fallback) : source
  const [failedFallback, setFailedFallback] = useState(null)
  const name = knownGame === 'mlbb' ? 'Mobile Legends' : card.game.name
  return <a className="discovery-game-tile" href={gameServiceHref(card.game.slug,card.service)} aria-label={card.game.name}>
    <span className="discovery-game-tile__art">{image && failedFallback !== image ? <img src={image} alt="" loading="lazy" decoding="async" onError={()=>image===source ? setFailedSource(source) : setFailedFallback(image)}/> : <Gamepad2 size={28} aria-hidden="true"/>}</span>
    <span className="discovery-game-tile__name" title={card.game.name}>{name}</span>
  </a>
}
// Decorative motion is active only while the panels are visible and the tab is active.
function useVisibleGlow(enabled) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (!enabled || !ref.current || !('IntersectionObserver' in window)) return
    let intersects = false
    const update = () => setVisible(intersects && document.visibilityState === 'visible')
    const observer = new IntersectionObserver(([entry]) => { intersects = entry.isIntersecting; update() }, { threshold: 0.2 })
    observer.observe(ref.current)
    document.addEventListener('visibilitychange', update)
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', update) }
  }, [enabled])
  return [ref, visible]
}

function Section({kind,items,loading,total}){
  const copy=useStorefrontCopy()
  const cards = (items || []).filter(c => c.game?.slug && c.service?.kind === kind)
  const paired = kind !== 'TopUpGame'
  const [glowRef, glowVisible] = useVisibleGlow(paired && !loading && cards.length > 0)
  if (!loading && !cards.length) return null
  const count = loading ? 4 : cards.length
  return <section className={'discovery-section discovery-section--'+kind} aria-label={copy[gameServiceLabels[kind]]}>
    <header><h2><CategoryIcon kind={kind}/>{copy[gameServiceLabels[kind]]}</h2>{!loading && (total ?? cards.length) > 10 && <a href={'/search?kind='+kind}>{copy.viewAll}<ChevronRight size={16}/></a>}</header>
    <div ref={glowRef} className={paired ? 'discovery-panel' : 'discovery-panel--plain'} data-glow={glowVisible ? 'active' : 'idle'}>
    <div className="discovery-game-grid" data-dense={count > 4 ? 'true' : 'false'}>
      {loading ? <SkeletonItems className="discovery-game-tile" count={4}><Bone className="discovery-game-tile__art" variant="thumb"/><Bone width="80%"/></SkeletonItems> : cards.map(card=><GameTile key={card.game.id} card={card}/>)}
    </div>
    </div>
  </section>
}
export default function HomeGameDiscovery({topUpGames=[],itemGames=[],topUpLoginGames=[],counts={},loading=false}){
  if(!loading && !topUpGames.length && !itemGames.length && !topUpLoginGames.length) return null
  return <div className="home-game-discovery">
    <Section kind="TopUpGame" items={topUpGames} total={counts.topUpGames} loading={loading}/>
    <div className="discovery-pair"><Section kind="GameItem" items={itemGames} total={counts.itemGames} loading={loading}/><Section kind="TopUpLogin" items={topUpLoginGames} total={counts.topUpLoginGames} loading={loading}/></div>
  </div>
}
