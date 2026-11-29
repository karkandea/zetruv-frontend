import { useEffect, useState } from 'react'
import { ChevronRight, ChevronLeft, Gamepad2, RefreshCw, PackageOpen } from 'lucide-react'
import Navbar from '../components/Navbar'
import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import { getCatalogProducts } from '../services/catalogService'
import { searchProductHref } from '../services/navbarSearchHelpers'
import { gameServiceOrder, gameServiceLabels } from '../services/gameDiscovery'
import '../styles/game-discovery.css'
import '../styles/game-service-listing.css'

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

function ListingArtwork({url}) {
  const [failed,setFailed]=useState(false)
  useEffect(()=>setFailed(false),[url])
  return <span className="discovery-list__art">{url && !failed ? <img src={url} alt="" loading="lazy" decoding="async" onError={()=>setFailed(true)}/> : <Gamepad2 size={32} aria-hidden="true"/>}</span>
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
  const category=copy[gameServiceLabels[kind]]
  const browse='/search?kind='+encodeURIComponent(kind)
  const rupiah=value=>'Rp'+new Intl.NumberFormat('id-ID').format(value)
  return <div className="search-site-shell">
    <Navbar homepageMobileMenu/>
    <main className="search-page search-page--browse game-service-listing-page">
      <section className="discovery-list">
        <nav className="discovery-list__breadcrumb" aria-label={copy.productBreadcrumb}><a href="/">{copy.home}</a><ChevronRight size={14} aria-hidden="true"/><a href={browse}>{category}</a><ChevronRight size={14} aria-hidden="true"/><span aria-current="page">{name}</span></nav>
        <header className="discovery-list__heading">
          <div><p className="discovery-list__category">{category}</p><h1>{name}</h1>{items[0]?.publisher && <p className="discovery-list__publisher">{items[0].publisher}</p>}</div>
          {!loading && !error && <span className="discovery-list__count">{result?.totalItems ?? items.length} {copy.discoveryProductCount}</span>}
        </header>
        {loading ? <div className="discovery-list__grid" role="status" aria-label={copy.loadingCatalog}>{Array.from({length:3},(_,i)=><div key={i} className="discovery-list__skeleton"><span/><span/><span/></div>)}</div> : error || items.length===0 ? <div className="discovery-list__empty" role={error?'alert':'status'}>
          {error?<RefreshCw size={26} aria-hidden="true"/>:<PackageOpen size={26} aria-hidden="true"/>}
          <h2>{error?copy.weCouldnTLoadTheCatalogPlease:copy.discoveryEmptyTitle}</h2>
          {!error && <p>{copy.discoveryEmptyHint}</p>}
          {error?<button type="button" onClick={()=>setRetry(n=>n+1)}>{copy.tryAgain}</button>:<a href={browse}>{copy.backToCatalog}</a>}
        </div> :
          <div className="discovery-list__grid">{items.map(item=><a className="discovery-list__product" key={item.id} href={searchProductHref(item)}>
            <ListingArtwork url={item.thumbnailUrl}/>
            <div className="discovery-list__body">
              <strong className="discovery-list__name">{item.name}</strong>
              <div className="discovery-list__price">
                {item.isAvailable===false ? <small>{copy.discoveryUnavailable}</small> : item.minPrice!=null && <><small>{item.maxPrice>item.minPrice?copy.discoveryPriceFrom:null}</small><strong>{rupiah(item.minPrice)}</strong></>}
              </div>
              <div className="discovery-list__action">{copy.discoveryViewDetails}<ChevronRight size={16} aria-hidden="true"/></div>
            </div>
          </a>)}</div>}
        {!loading && !error && result?.totalPages>1 && <div className="discovery-list__pagination"><button disabled={page<=1} onClick={()=>setPage(n=>n-1)} aria-label={copy.previous}><ChevronLeft size={18}/></button><span>{page} / {result.totalPages}</span><button disabled={page>=result.totalPages} onClick={()=>setPage(n=>n+1)} aria-label={copy.next}><ChevronRight size={18}/></button></div>}
      </section>
    </main>
  </div>
}
