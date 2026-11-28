import { useEffect, useState } from 'react'
import Navbar from '../components/Navbar'
import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import { getCatalogProducts } from '../services/catalogService'
import { searchProductHref } from '../services/navbarSearchHelpers'
import { gameServiceOrder, gameServiceLabels } from '../services/gameDiscovery'
import '../styles/game-discovery.css'

const servicePriority = ['TopUpGame', 'TopUpLogin', 'GameVoucher', 'Joki', 'GameAccount', 'GameItem']

export default function PopularGamePage({ slug }) {
  const requestedKind = new URLSearchParams(window.location.search).get('kind')
  if (gameServiceOrder.includes(requestedKind)) return <GameServiceListing slug={slug} kind={requestedKind}/>
  return <DefaultGamePage slug={slug}/>
}

function DefaultGamePage({ slug }) {
  const copy = useStorefrontCopy()
  const [state, setState] = useState('loading')

  useEffect(() => {
    const controller = new AbortController()
    getCatalogProducts({ game: slug, pageSize: 100, signal: controller.signal })
      .then(({ items }) => {
        if (controller.signal.aborted) return
        const available = (items || []).filter((item) => item.slug && item.isAvailable !== false)
        const product = servicePriority
          .map((kind) => available.find((item) => item.kind === kind))
          .find(Boolean)
        if (product) window.location.replace(searchProductHref(product))
        else setState('empty')
      })
      .catch(() => {
        if (!controller.signal.aborted) setState('error')
      })
    return () => controller.abort()
  }, [slug])

  return (
    <div className="search-site-shell">
      <Navbar homepageMobileMenu />
      <main className="search-page search-page--browse">
        <div className="search-page__container">
          <p className="search-breadcrumb"><a href="/">{copy.home}</a> {copy.popularGames}</p>
          <div className="search-empty search-empty--browse" role="status">
            {state === 'loading' && copy.loadingCatalog}
            {state === 'empty' && copy.noProductsMatchYourSearch}
            {state === 'error' && copy.weCouldnTLoadTheCatalogPlease}
            {state !== 'loading' && <p><a href="/search">{copy.browseProducts}</a></p>}
          </div>
        </div>
      </main>
    </div>
  )
}

function GameServiceListing({slug,kind}){
  const copy=useStorefrontCopy()
  const [page,setPage]=useState(1)
  const [result,setResult]=useState(null)
  const [error,setError]=useState(false)
  const [retry,setRetry]=useState(0)
  const [loading,setLoading]=useState(true)
  useEffect(()=>{
    const controller=new AbortController()
    setLoading(true);setError(false)
    getCatalogProducts({game:slug,kind,page,pageSize:24,signal:controller.signal})
      .then(data=>{if(!controller.signal.aborted){setResult(data);setLoading(false)}})
      .catch(()=>{if(!controller.signal.aborted){setError(true);setLoading(false)}})
    return ()=>controller.abort()
  },[slug,kind,page,retry])
  const items=result?.items||[]
  const name=items[0]?.gameName || slug.replaceAll('-',' ')
  return <div className="search-site-shell">
    <Navbar homepageMobileMenu/>
    <main className="search-page search-page--browse">
      <section className="discovery-list">
        <p className="search-breadcrumb"><a href="/">{copy.home}</a> / <a href={'/search?kind='+kind}>{copy[gameServiceLabels[kind]]}</a></p>
        <h1>{name} · {copy[gameServiceLabels[kind]]}</h1>
        {loading ? <p role="status">{copy.loadingCatalog}</p> : error ? <div role="alert"><p>{copy.weCouldnTLoadTheCatalogPlease}</p><button type="button" onClick={()=>setRetry(n=>n+1)}>{copy.tryAgain}</button></div> : items.length===0 ? <p role="status">{copy.noProductsMatchYourSearch}</p> :
          <div className="discovery-list__grid">{items.map(item=><a className="discovery-list__product" key={item.id} href={searchProductHref(item)}>
            {item.thumbnailUrl && <img src={item.thumbnailUrl} alt="" loading="lazy"/>}
            <span><strong>{item.name}</strong>{item.isAvailable===false ? <small>{copy.discoveryUnavailable}</small> : item.minPrice!=null && <small>Rp{new Intl.NumberFormat('id-ID').format(item.minPrice)}</small>}</span>
          </a>)}</div>}
        {!loading && !error && result?.totalPages>1 && <div className="discovery-list__pagination"><button disabled={page<=1} onClick={()=>setPage(n=>n-1)} aria-label="Previous page">‹</button><span>{page} / {result.totalPages}</span><button disabled={page>=result.totalPages} onClick={()=>setPage(n=>n+1)} aria-label="Next page">›</button></div>}
      </section>
    </main>
  </div>
}
