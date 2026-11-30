import { Bone, LoadingRegion, SkeletonItems, SkeletonLines } from '../components/Skeleton'
import { formatCopy } from '../services/storefrontCopy'
import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import { useEffect, useMemo, useState } from 'react'
import Navbar from '../components/Navbar'
import BrowseMobileControls from '../components/BrowseMobileControls'
import CatalogSidebar from '../components/CatalogSidebar'
import SupportChat from '../components/SupportChat'
import { searchAssets } from '../data/searchAssets'
import { getCatalogCategories, getCatalogProducts, getCompleteCategoryProducts } from '../services/catalogService'
import { isFavorite, readFavorites, setFavorite, subscribeFavorites, toggleFavorite } from '../services/favoritesService'
import { Bookmark, ImageOff, Search } from 'lucide-react'
import CategoryIcon from '../components/CategoryIcon'
import { assets } from '../data/assets'
import { groupedBrowseKinds, groupGameProducts } from '../services/gameDiscovery'
import '../styles/search.css'
import '../styles/search-login.css'

const CATEGORY_ORDER = ['TopUpGame', 'TopUpLogin', 'Joki', 'GameAccount', 'GameVoucher', 'GameItem', 'Merchandise']
const CATEGORY_PRESENTATION = {
  TopUpGame: {
    key: 'player-id',
    browseLabel: 'gameTopUpById',
    loginLabel: 'topUpById',
    icon: searchAssets.categoryPlayerId,
  },
  TopUpLogin: {
    key: 'login',
    browseLabel: 'gameTopUpByLogin',
    loginLabel: 'topUpByLogin',
    icon: searchAssets.categoryLogin,
  },
  GameVoucher: {
    key: 'voucher',
    browseLabel: 'gameVouchers',
    loginLabel: 'gameVouchers',
    icon: searchAssets.categoryItems,
  },
  Joki: {
    key: 'joki',
    browseLabel: 'gameBoosting',
    loginLabel: 'gameBoosting',
    icon: searchAssets.categoryJoki || searchAssets.categoryItems,
  },
  GameItem: { key: 'game-items', browseLabel: 'gameItems', loginLabel: 'gameItems', icon: searchAssets.categoryItems },
  GameAccount: {
    key: 'accounts',
    browseLabel: 'gameAccounts',
    loginLabel: 'gameAccounts',
    icon: searchAssets.categoryAccounts,
  },
  Merchandise: {
    key: 'merchandise',
    browseLabel: 'merchandise',
    loginLabel: 'merchandise',
    icon: searchAssets.categoryMerchandise,
  },
}

const FALLBACK_CATEGORIES = CATEGORY_ORDER.map((kind, index) => ({
  id: `fallback-category-${index + 1}`,
  kind,
  slug: CATEGORY_PRESENTATION[kind].key,
  iconUrl: CATEGORY_PRESENTATION[kind].icon,
}))

const FALLBACK_PRODUCTS = {
  TopUpGame: [
    { id: 'fallback-mlbb', kind: 'TopUpGame', slug: 'mobile-legends', name: 'Mobile Legends', publisher: 'Moonton', thumbnailUrl: searchAssets.mobileLegends, isAvailable: true },
    { id: 'fallback-pubg', kind: 'TopUpGame', slug: 'pubg-mobile', name: 'PUBG Mobile', publisher: 'Tencent', thumbnailUrl: searchAssets.pubgMobile, isAvailable: true },
    { id: 'fallback-valorant', kind: 'TopUpGame', slug: 'valorant', name: 'Valorant', publisher: 'Riot Games', thumbnailUrl: searchAssets.valorant, isAvailable: true },
    { id: 'fallback-genshin', kind: 'TopUpGame', slug: 'genshin-impact', name: 'Genshin Impact', publisher: 'HoYoverse', thumbnailUrl: searchAssets.genshinImpact, isAvailable: true },
    { id: 'fallback-codm', kind: 'TopUpGame', slug: 'call-of-duty-mobile', name: 'Call of Duty Mobile', publisher: 'Activision', thumbnailUrl: searchAssets.callOfDutyMobile, isAvailable: true },
    { id: 'fallback-star-rail', kind: 'TopUpGame', slug: 'honkai-star-rail', name: 'Honkai: Star Rail', publisher: 'HoYoverse', thumbnailUrl: searchAssets.starRail, isAvailable: true },
  ],
  TopUpLogin: [
    { id: 'login-genshin', kind: 'TopUpLogin', slug: 'genshin-impact', name: 'Genshin Impact', publisher: 'HoYoverse', thumbnailUrl: searchAssets.genshinImpact, isAvailable: true },
  ],
  GameVoucher: [
    { id: 'voucher-steam', kind: 'GameVoucher', slug: 'steam-wallet-idr', name: 'Steam Wallet IDR', publisher: 'Steam', thumbnailUrl: searchAssets.categoryItems, isAvailable: true },
    { id: 'voucher-google', kind: 'GameVoucher', slug: 'google-play-gift-code', name: 'Google Play Gift Code', publisher: 'Google Play', thumbnailUrl: searchAssets.categoryItems, isAvailable: true },
    { id: 'voucher-ps', kind: 'GameVoucher', slug: 'playstation-store', name: 'PlayStation Store', publisher: 'PlayStation', thumbnailUrl: searchAssets.categoryItems, isAvailable: true },
  ],
  Joki: [
    { id: 'joki-ml', kind: 'Joki', slug: 'mobile-legends-rank-push', name: 'Mobile Legends Rank Push', publisher: 'Joki Game', thumbnailUrl: searchAssets.mobileLegends, isAvailable: true },
    { id: 'joki-valorant', kind: 'Joki', slug: 'valorant-rank-boost', name: 'Valorant Rank Boost', publisher: 'Joki Game', thumbnailUrl: searchAssets.valorant, isAvailable: true },
    { id: 'joki-genshin', kind: 'Joki', slug: 'genshin-daily-abyss', name: 'Genshin Daily & Abyss', publisher: 'Joki Game', thumbnailUrl: searchAssets.genshinImpact, isAvailable: true },
  ],
  GameAccount: [
    { id: 'account-dota', kind: 'GameAccount', slug: 'dota-2', name: 'Dota 2 Accounts', publisher: 'Game Account', thumbnailUrl: searchAssets.categoryAccounts, isAvailable: true },
    { id: 'account-ml', kind: 'GameAccount', slug: 'mobile-legends', name: 'Mobile Legends Accounts', publisher: 'Game Account', thumbnailUrl: searchAssets.mobileLegends, isAvailable: true },
  ],
  Merchandise: [
    { id: 'merch-jersey', kind: 'Merchandise', slug: 'zetruv-gaming-jersey', name: 'Zetruv Gaming Jersey', publisher: 'Merchandise', thumbnailUrl: searchAssets.categoryMerchandise, isAvailable: true },
    { id: 'merch-keychain', kind: 'Merchandise', slug: 'zetruv-crest-keychain', name: 'Zetruv Crest Keychain', publisher: 'Merchandise', thumbnailUrl: searchAssets.categoryMerchandise, isAvailable: true },
    { id: 'merch-scarf', kind: 'Merchandise', slug: 'zetruv-supporter-scarf', name: 'Zetruv Supporter Scarf', publisher: 'Merchandise', thumbnailUrl: searchAssets.categoryMerchandise, isAvailable: true },
  ],
}

const BROWSE_PRODUCT_MATCHERS = [
  (value) => value.includes('mobile legend'),
  (value) => value.includes('pubg'),
  (value) => value.includes('valorant'),
  (value) => value.includes('genshin'),
  (value) => value.includes('call of duty') || value.includes('codm'),
  (value) => value.includes('star rail'),
]

const alphabet = ['#', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'R', 'S', 'T', 'V', 'W']

function fallbackProductImage(product) {
  if (['GameVoucher', 'GameItem'].includes(product.kind)) return searchAssets.categoryItems
  if (product.kind === 'Joki') return searchAssets.categoryJoki || searchAssets.categoryItems
  if (product.kind === 'GameAccount') return searchAssets.categoryAccounts
  if (product.kind === 'Merchandise') return searchAssets.categoryMerchandise

  const value = `${product.name || ''} ${product.gameName || ''}`.toLowerCase()
  if (value.includes('mobile legend')) return assets.popularMl
  if (value.includes('pubg')) return searchAssets.pubgMobile
  if (value.includes('valorant')) return searchAssets.valorant
  if (value.includes('genshin')) return searchAssets.genshinImpact
  if (value.includes('call of duty') || value.includes('codm')) return assets.codm
  if (value.includes('star rail')) return searchAssets.starRail
  return searchAssets.categoryPlayerId
}

function publisherForProduct(product, fallback) {
  if (product.publisher) return product.publisher
  if (product.gamePublisher) return product.gamePublisher
  if (product.game?.publisher) return product.game.publisher
  if (['GameVoucher', 'Joki', 'GameAccount', 'GameItem', 'Merchandise'].includes(product.kind)) return product.gameName || fallback

  const value = `${product.name || ''} ${product.gameName || ''}`.toLowerCase()
  if (value.includes('mobile legend')) return 'Moonton'
  if (value.includes('pubg')) return 'Tencent'
  if (value.includes('valorant')) return 'Riot Games'
  if (value.includes('genshin')) return 'HoYoverse'
  if (value.includes('call of duty') || value.includes('codm')) return 'Activision'
  if (value.includes('efootball')) return 'Konami'
  if (value.includes('star rail')) return 'HoYoverse'
  return fallback
}

function productHref(product) {
  if (product.kind === 'GameItem') return `/product/item/${encodeURIComponent(product.slug)}`
  // Out-of-stock vouchers remain discoverable; their purchase actions stay guarded in detail.
  if (product.isAvailable === false && product.kind !== 'GameVoucher') return undefined
  if (product.kind === 'TopUpGame') return `/product/${product.slug}`
  if (product.kind === 'TopUpLogin') return `/product/${product.slug}/login`
  if (product.kind === 'GameVoucher') return `/product/voucher/${product.slug}`
  if (product.kind === 'Joki') return `/product/joki/${product.slug}`
  if (product.kind === 'GameAccount') return product.gameSlug ? `/game-accounts/${encodeURIComponent(product.gameSlug)}/${encodeURIComponent(product.slug)}` : '/game-accounts'
  if (product.kind === 'Merchandise') return `/merchandise/${encodeURIComponent(product.slug)}`
  return undefined
}

function FavoriteGameCover({ image }) {
  const [brokenImage, setBrokenImage] = useState(null)
  return <span className="favorite-game__cover">
    {image && brokenImage !== image
      ? <img src={image} alt="" loading="lazy" onError={() => setBrokenImage(image)} />
      : <ImageOff size={18} aria-hidden="true" />}
  </span>
}

const favoriteGameLabels = new Map([
  ['Mobile Legends: Bang Bang', 'Mobile Legends'],
  ['Call of Duty Mobile CP', 'Call of Duty Mobile'],
  ['eFootball Coins', 'eFootball'],
  ['eFootball Mobile', 'eFootball'],
])

function FavoriteGames({ products }) {
  const copy = useStorefrontCopy()
  const [favorites, setFavorites] = useState(readFavorites)
  useEffect(() => subscribeFavorites(setFavorites), [])

  const games = favorites.filter(({ id, href }) => id.startsWith('catalog:TopUpGame:') && (href.startsWith('/product/') || href.startsWith('/game/')))
  const catalogById = new Map(products.filter(({ kind }) => kind === 'TopUpGame')
    .map((product) => [`catalog:TopUpGame:${product.slug || product.id}`, product]))

  return (
    <section className="favorite-games" aria-labelledby="favorite-games-title">
      <h2 id="favorite-games-title">{copy.favoriteGames}</h2>
      {games.length > 0 ? (
        <ul className="favorite-games__grid">
          {games.map((game) => {
            const product = catalogById.get(game.id)
            const name = product?.name || game.name
            const label = favoriteGameLabels.get(name) || product?.gameName || name
            return <li className="favorite-game" key={game.id}>
              <a href={game.href} className="favorite-game__link">
                <FavoriteGameCover image={product?.thumbnailUrl || game.image} />
                <strong title={label}>{label}</strong>
              </a>
            </li>
          })}
        </ul>
      ) : (
        <p className="favorite-games__empty">{copy.noFavoriteGames}</p>
      )}
    </section>
  )
}

export function CatalogCard({ product, categoryLabel, onRemoveFavorite, hrefOverride, favoriteIdOverride, preview = false }) {
  const copy = useStorefrontCopy()
  const href = preview ? undefined : hrefOverride || product.browseHref || productHref(product)
  const available = product.isAvailable !== false
  const showItemPrice = ['GameItem', 'Joki'].includes(product.kind) && product.minPrice != null
  const favoriteId = favoriteIdOverride || product.browseFavoriteId || (product.kind === 'Merchandise'
    ? `merchandise:${product.slug}` : `catalog:${product.kind}:${product.slug || product.id}`)
  const [saved, setSaved] = useState(() => !preview && isFavorite(favoriteId))
  useEffect(() => preview ? undefined : subscribeFavorites(() => setSaved(isFavorite(favoriteId))), [favoriteId, preview])

  const thumbnail = product.thumbnailUrl || fallbackProductImage(product)
  const [failedImages, setFailedImages] = useState([])
  const imageSource = [thumbnail, fallbackProductImage(product)].find((source) => source && !failedImages.includes(source))
  function handleBookmark() {
    const favorite = {
      id: favoriteId, name: product.name, type: categoryLabel || product.kind,
      href: href || '/search', image: thumbnail,
      publisher: product.kind === 'TopUpGame' ? publisherForProduct(product) : undefined,
      price: product.price ? `Rp${new Intl.NumberFormat('id-ID').format(product.price)}` : '',
    }
    const previous = onRemoveFavorite && saved ? readFavorites().find(({ id }) => id === favoriteId) : null
    const next = toggleFavorite(favorite)
    setSaved(next)
    if (previous && !next) onRemoveFavorite(previous)
  }

  return (
    <article className={`search-game-card${!href && !available ? ' is-unavailable' : ''}`}>
      {href && <a className="search-game-card__link" href={href} aria-label={formatCopy(copy.viewProduct, { product: product.name })} />}
      {imageSource ? <img src={imageSource} alt="" onError={() => setFailedImages((current) => [...current, imageSource])} /> : <span className="search-game-card__image-fallback"><CategoryIcon kind={product.kind} /></span>}
      <span className="search-game-card__copy">
        <strong className="catalog-card-title">{product.name}</strong>
        <small className="catalog-card-meta">{product.kind === 'GameItem' && product.gameName
          ? product.gameName : publisherForProduct(product, product.gameName || categoryLabel)}</small>
        {product.productCount != null && <small className="catalog-card-meta">{product.productCount} {copy.discoveryProductCount}</small>}
        {showItemPrice && (
          <small className="search-game-card__item-price">
            {product.minPrice !== product.maxPrice ? `${copy.gameItemPriceFrom} ` : ''}
            {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(product.minPrice)}
            {!available && <span> · {copy.unavailable2}</span>}
          </small>
        )}
        {!available && !showItemPrice && <small>{product.kind === 'GameVoucher' ? copy.voucherStockLabel : copy.unavailable2}</small>}
      </span>
      <button type="button" className={`search-game-card__favorite${saved ? ' is-saved' : ''}`}
        aria-label={saved ? formatCopy(copy.removeBookmark, { product: product.name }) : formatCopy(copy.addBookmark, { product: product.name })}
        aria-pressed={saved} disabled={preview}
        title={onRemoveFavorite && saved ? copy.removeFavoriteGame : undefined}
        onClick={handleBookmark}>
        <Bookmark size={19} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
      </button>
    </article>
  )
}

function filterByLetter(items, letter) {
  if (!letter || letter === '#') return items
  return items.filter((item) => item.name.toUpperCase().startsWith(letter))
}

function orderBrowseProducts(items) {
  const ordered = []
  const used = new Set()

  BROWSE_PRODUCT_MATCHERS.forEach((matches) => {
    const item = items.find((product) => !used.has(product.id) && matches(`${product.name || ''} ${product.gameName || ''}`.toLowerCase()))
    if (item) {
      ordered.push(item)
      used.add(item.id)
    }
  })

  items.forEach((item) => {
    if (!used.has(item.id)) ordered.push(item)
  })

  return ordered
}

function initialKind(mode) {
  if (mode === 'login') return 'TopUpLogin'
  const requested = new URLSearchParams(window.location.search).get('kind')
  return CATEGORY_ORDER.includes(requested) ? requested : 'TopUpGame'
}

function filterFallbackProducts(kind, search) {
  const source = FALLBACK_PRODUCTS[kind] || []
  const q = search.trim().toLowerCase()
  if (q.length < 3) return source
  return source.filter((item) => `${item.name} ${item.publisher || ''}`.toLowerCase().includes(q))
}

export default function SearchPage({ mode = 'player-id' }) {
  const copy = useStorefrontCopy()
  const isLoginMode = mode === 'login'
  const rawInitialQuery = new URLSearchParams(window.location.search).get('q') || ''
  const initialQuery = rawInitialQuery.trim().length >= 3 ? rawInitialQuery : ''
  const [query, setQuery] = useState(rawInitialQuery)
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery)
  const [activeKind, setActiveKind] = useState(() => initialKind(mode))
  // /search?q=... is an all-category search, whereas ?kind=... is a category filter.
  const [globalResults, setGlobalResults] = useState(() =>
    !isLoginMode && initialQuery.length >= 3 &&
    !new URLSearchParams(window.location.search).has('kind'))
  const [activeLetter, setActiveLetter] = useState('M')
  const [letterFiltering, setLetterFiltering] = useState(false)
  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [loadingCatalog, setLoadingCatalog] = useState(true)
  const [loadingProducts, setLoadingProducts] = useState(true)
  const [catalogError, setCatalogError] = useState('')
  const [supportOpen, setSupportOpen] = useState(false)
  const [removedFavorite, setRemovedFavorite] = useState(null)

  const groupBrowse = !globalResults && !submittedQuery && groupedBrowseKinds.includes(activeKind)
  const trimmedQuery = query.trim()
  const queryTooShort = trimmedQuery.length > 0 && trimmedQuery.length < 3

  useEffect(() => {
    let cancelled = false
    async function loadCategories() {
      try {
        const result = await getCatalogCategories()
        if (!cancelled) setCategories(result)
      } catch {
        // Sidebar always has complete local category definitions.
      } finally {
        if (!cancelled) setLoadingCatalog(false)
      }
    }
    loadCategories()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const next = query.trim()
    if (next.length > 0 && next.length < 3) return undefined

    const timer = window.setTimeout(() => {
      setSubmittedQuery(next)
      const url = new URL(window.location.href)
      if (next) url.searchParams.set('q', next)
      else url.searchParams.delete('q')
      if (globalResults || (activeKind === 'TopUpGame' && !next)) url.searchParams.delete('kind')
      else url.searchParams.set('kind', activeKind)
      window.history.replaceState({}, '', `${url.pathname}${url.search}`)
    }, 350)

    return () => window.clearTimeout(timer)
  }, [query, activeKind, globalResults])

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()

    async function loadProducts() {
      setLoadingProducts(true)
      setCatalogError('')

      try {
        const items = groupBrowse
          ? await getCompleteCategoryProducts(activeKind, {signal:controller.signal})
          : (await getCatalogProducts({ kind: globalResults ? undefined : activeKind, search: submittedQuery, pageSize: 50, signal:controller.signal })).items || []
        if (!cancelled) setProducts(items)
      } catch (error) {
        if (!cancelled) {
          setProducts([])
          setCatalogError(error.message || 'Catalog products could not be loaded.')
        }
      } finally {
        if (!cancelled) setLoadingProducts(false)
      }
    }

    loadProducts()
    return () => { cancelled = true; controller.abort() }
  }, [activeKind, submittedQuery, globalResults, groupBrowse])

  const categoryDefinitions = useMemo(() => CATEGORY_ORDER.map((kind) => {
    const presentation = CATEGORY_PRESENTATION[kind]
    const fallback = FALLBACK_CATEGORIES.find((category) => category.kind === kind)
    const apiCategory = categories.find((category) => category.kind === kind)
    const category = { ...fallback, ...apiCategory }
    return {
      ...category,
      key: presentation.key,
      label: ['GameAccount', 'GameItem', 'Merchandise'].includes(kind)
        ? copy[presentation.browseLabel]
        : apiCategory?.name || copy[isLoginMode ? presentation.loginLabel : presentation.browseLabel],
      icon: category.iconUrl || presentation.icon,
    }
  }), [categories, isLoginMode, copy])

  const activeCategory = categoryDefinitions.find((category) => category.kind === activeKind)
  const categoryLabel = globalResults ? copy.allCategories : activeCategory?.label || copy.catalog
  const browseCategoryLabel = globalResults ? copy.allCategories : copy[CATEGORY_PRESENTATION[activeKind].loginLabel]
  const showFavorites = !isLoginMode && !globalResults && activeKind === 'TopUpGame'
  // The API is the only source of listed products. Never show preview items as stock.
  const sourceProducts = useMemo(()=>groupBrowse ? groupGameProducts(products,activeKind) : products,[products,activeKind,groupBrowse])
  const effectiveLetter = letterFiltering ? activeLetter : ''
  const filteredProducts = useMemo(() => filterByLetter(sourceProducts, effectiveLetter), [sourceProducts, effectiveLetter])

  const popularProducts = useMemo(() => {
    const featured = filteredProducts.filter((product) => product.isFeatured)
    return featured.length > 0 ? featured.slice(0, 6) : filteredProducts.slice(0, 6)
  }, [filteredProducts])

  const browseProducts = useMemo(() => orderBrowseProducts(filteredProducts), [filteredProducts])
  const browsePrimaryProducts = useMemo(() => browseProducts.slice(0, 6), [browseProducts])
  const browseMoreProducts = useMemo(() => browseProducts.slice(6, groupBrowse ? undefined : 12), [browseProducts,groupBrowse])
  const popularIds = useMemo(() => new Set(popularProducts.map((product) => product.id)), [popularProducts])
  const moreProducts = useMemo(() => filteredProducts.filter((product) => !popularIds.has(product.id)).slice(0, groupBrowse ? undefined : 12), [filteredProducts, popularIds,groupBrowse])

  function handleSearch(event) {
    event.preventDefault()
    const next = query.trim()
    if (next.length > 0 && next.length < 3) return
    setSubmittedQuery(next)
  }

  function undoFavoriteRemoval() {
    const next = setFavorite(removedFavorite, true)
    if (next.some(({ id }) => id === removedFavorite.id)) setRemovedFavorite(null)
  }

  function handleLetter(letter) {
    if (letterFiltering && activeLetter === letter) {
      setLetterFiltering(false)
      return
    }
    setActiveLetter(letter)
    setLetterFiltering(true)
  }

  function handleCategory(kind) {
    if (kind === 'Merchandise') {
      window.location.href = '/merchandise'
      return
    }
    if (kind === 'GameAccount') {
      window.location.href = '/game-accounts'
      return
    }

    setActiveKind(kind)
    setGlobalResults(false)
    setLetterFiltering(false)
    setRemovedFavorite(null)
    setCatalogError('')
    const url = new URL(window.location.href)
    url.pathname = '/search'
    if (kind === 'TopUpGame' && query.trim().length < 3) url.searchParams.delete('kind')
    else url.searchParams.set('kind', kind)
    if (query.trim().length < 3) url.searchParams.delete('q')
    window.history.pushState({}, '', `${url.pathname}${url.search}`)
  }

  const loading = loadingCatalog || loadingProducts
  const hasVisibleFallback = false
  const showLoading = loading && !hasVisibleFallback && !queryTooShort
  const showError = Boolean(catalogError) && !hasVisibleFallback && !queryTooShort
  const noResults = !loading && !queryTooShort && filteredProducts.length === 0

  const searchState = queryTooShort
    ? 'min'
    : showLoading
      ? 'loading'
      : showError
        ? 'error'
        : noResults
          ? 'empty'
          : 'results'

  return (
    <div className={`search-site-shell${isLoginMode ? ' search-site-shell--login' : ''}`}>
      <Navbar variant={isLoginMode ? 'loginCatalog' : 'default'} homepageMobileMenu={!isLoginMode} showMobileCart={!isLoginMode} />

      <main className={`search-page${isLoginMode ? ' search-page--login' : ' search-page--browse'}`}>
        <div className="search-page__container">
          {!isLoginMode && (
            <>
              <p className="search-breadcrumb"><a href="/">{copy.home2}</a> {copy.categories}</p>
              <h1 className="catalog-title">{globalResults ? copy.searchResults : (
                <><span className="browse-title--desktop">{copy.browseCategories}</span><span className="browse-title--mobile">{copy.browse}</span></>
              )}</h1>
              <p className={`search-page__intro catalog-subtitle${globalResults ? ' search-page__intro--results' : ''}`}>{globalResults
                ? formatCopy(copy.resultsForAcrossAllCategories, { query: submittedQuery })
                : copy.findTheGameTopUpMethodOr}</p>
            </>
          )}

          <section className={`search-catalog${isLoginMode ? '' : ' search-catalog--browse'}${showFavorites ? ' search-catalog--with-favorites' : ''}`} aria-label={copy.browseZetruvCategories}>
            {!isLoginMode && (
              <BrowseMobileControls
                activeKind={globalResults ? undefined : activeKind}
                query={query}
                onQueryChange={setQuery}
                onSubmit={handleSearch}
                onCategoryChange={handleCategory}
                showSearch={!showFavorites}
              />
            )}
            <CatalogSidebar
              activeKind={globalResults ? undefined : activeKind}
              definitions={categoryDefinitions}
              loginMode={isLoginMode}
              onCategoryChange={handleCategory}
              onSupport={() => setSupportOpen(true)}
            />

            <div className={`search-catalog__content${isLoginMode ? '' : ' search-catalog__content--browse'}`}>
              {showFavorites && <FavoriteGames products={products} />}
              {showFavorites && <h2 className="browse-list-title catalog-heading">{browseCategoryLabel}</h2>}
              <form className={`catalog-search ${showFavorites ? 'catalog-search--topup' : 'catalog-search--desktop'}`}
                onSubmit={handleSearch} role="search" aria-label={copy.searchTheCatalog}>
                <Search size={18} aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={isLoginMode ? copy.searchGamesOrCategories2 : copy.searchGamesOrProducts}
                  aria-label={isLoginMode ? copy.searchGamesOrCategories2 : copy.searchGamesOrCategories}
                />
                <button type="submit" disabled={queryTooShort}>{isLoginMode ? copy.search3 : copy.search2}</button>
              </form>

              {!isLoginMode && !showFavorites && <h2 className="browse-list-title catalog-heading">{browseCategoryLabel}</h2>}

              <div className="search-query-state" aria-live="polite">
                {searchState === 'min' && <span>{copy.typeAtLeast3CharactersToStart}</span>}
                {searchState === 'error' && <span>{copy.weCouldnTLoadTheLatestResults}</span>}
                {searchState === 'empty' && <span>{submittedQuery
                  ? formatCopy(copy.noResultsFoundForTryAnotherKeyword, { query: submittedQuery })
                  : copy.noProductsFoundInThisCategory}</span>}
              </div>

              {isLoginMode && (
                <details className="alphabet-filter-collapsible">
                  <summary>{copy.filterByLetter} {letterFiltering ? `· ${activeLetter}` : 'A–Z'}</summary>
                  <div className="alphabet-filter" aria-label={copy.filterGamesByLetter}>
                    <strong>A–Z</strong>
                    {alphabet.map((letter) => (
                      <button key={letter} type="button" className={activeLetter === letter && letterFiltering ? 'active' : ''} onClick={() => handleLetter(letter)}>{letter}</button>
                    ))}
                    {letterFiltering && <button type="button" onClick={() => setLetterFiltering(false)}>{copy.clearFilters}</button>}
                  </div>
                </details>
              )}

              {isLoginMode && (
                <div className="search-section-heading">
                  <h2>{copy.popularCategories}</h2>
                  <span>{categoryLabel}</span>
                </div>
              )}

              {searchState === 'results' && (
                <>
                  {(isLoginMode ? popularProducts : browsePrimaryProducts).length > 0 ? (
                    <div className={`search-game-grid${isLoginMode ? '' : ' search-game-grid--browse-primary'}`}>
                      {(isLoginMode ? popularProducts : browsePrimaryProducts).map((product) => (
                        <CatalogCard key={product.id} product={product} categoryLabel={categoryLabel}
                          onRemoveFavorite={showFavorites ? setRemovedFavorite : undefined} />
                      ))}
                    </div>
                  ) : (
                    <div className="search-empty search-empty--browse">{copy.noProductsFoundInThisCategory}</div>
                  )}

                  {(isLoginMode ? moreProducts : browseMoreProducts).length > 0 && (
                    <>
                      <div className="search-section-heading search-section-heading--more search-section-heading--browse-more">
                        <div><h2>{copy.moreProducts}</h2><p>{copy.browseMoreProductsAvailableOnZetruv}</p></div>
                      </div>
                      <div className={`search-game-grid${isLoginMode ? '' : ' search-game-grid--browse-more'}`}>
                        {(isLoginMode ? moreProducts : browseMoreProducts).map((product) => (
                          <CatalogCard key={`more-${product.id}`} product={product} categoryLabel={categoryLabel}
                            onRemoveFavorite={showFavorites ? setRemovedFavorite : undefined} />
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}

              {searchState === 'loading' && <LoadingRegion label={copy.loadingCatalog}>
                <div className={`search-game-grid${isLoginMode ? '' : ' search-game-grid--browse-primary'}`}>
                  <SkeletonItems className="search-game-card" count={6}>
                    <Bone variant="thumb" className="search-game-card__thumb" /><SkeletonLines />
                  </SkeletonItems>
                </div>
              </LoadingRegion>}
              {searchState !== 'results' && searchState !== 'loading' && (
                <div className="search-empty search-empty--browse search-empty--state">
                  {searchState === 'min' && copy.enterAtLeast3CharactersToSearch2}
                  {searchState === 'error' && copy.weCouldnTLoadTheCatalogPlease}
                  {searchState === 'empty' && copy.noProductsMatchYourSearch}
                </div>
              )}
              {showFavorites && removedFavorite && (
                <div className="favorite-games__undo">
                  <span role="status">{formatCopy(copy.favoriteGameRemoved, { game: removedFavorite.name })}</span>
                  <button type="button" onClick={undoFavoriteRemoval}>{copy.undo}</button>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
      <SupportChat open={supportOpen} onOpenChange={setSupportOpen} />
    </div>
  )
}
