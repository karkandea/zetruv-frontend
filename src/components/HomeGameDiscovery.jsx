import { Gamepad2, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import CategoryIcon from './CategoryIcon'
import { Bone, SkeletonItems } from './Skeleton'
import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import { gameServiceHref, gameServiceLabels } from '../services/gameDiscovery'
import '../styles/game-discovery.css'

function GameTile({ card }) {
  const [failed,setFailed]=useState(false)
  return <a className="discovery-game-tile" href={gameServiceHref(card.game.slug,card.service)}>
    <span className="discovery-game-tile__art">{card.game.imageUrl && !failed ? <img src={card.game.imageUrl} alt="" loading="lazy" decoding="async" onError={()=>setFailed(true)}/> : <Gamepad2 size={28} aria-hidden="true"/>}</span>
    <span>{card.game.name}</span>
  </a>
}
function Section({kind,items,loading}){
  const copy=useStorefrontCopy()
  if (!loading && !items?.length) return null
  return <section className={'discovery-section discovery-section--'+kind} aria-label={copy[gameServiceLabels[kind]]}>
    <header><h2><CategoryIcon kind={kind}/>{copy[gameServiceLabels[kind]]}</h2><a href={'/search?kind='+kind}>{copy.viewAll}<ChevronRight size={16}/></a></header>
    <div className="discovery-game-grid">
      {loading ? <SkeletonItems className="discovery-game-tile" count={kind==='TopUpGame'?10:6}><Bone variant="media"/><Bone width="80%"/></SkeletonItems> : items.filter(c=>c.game?.slug && c.service?.kind===kind).map(card=><GameTile key={card.game.id} card={card}/>)}
    </div>
  </section>
}
export default function HomeGameDiscovery({topUpGames=[],itemGames=[],topUpLoginGames=[],loading=false}){
  if(!loading && !topUpGames.length && !itemGames.length && !topUpLoginGames.length) return null
  return <div className="home-game-discovery">
    <Section kind="TopUpGame" items={topUpGames} loading={loading}/>
    <div className="discovery-pair"><Section kind="GameItem" items={itemGames} loading={loading}/><Section kind="TopUpLogin" items={topUpLoginGames} loading={loading}/></div>
  </div>
}
