import LoadingButton from '../components/LoadingButton.js'
import GameServiceTabs from '../components/GameServiceTabs'
import ResponsiveArtwork from '../components/ResponsiveArtwork'
import { ProductSkeleton } from '../components/Skeleton'
import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import { useEffect, useRef, useState } from 'react'
import { Info, Minus, Plus, ArrowRight, ChevronRight, Check, Clock3 } from 'lucide-react'
import Navbar from '../components/Navbar'
import ManualServiceNotice from '../components/ManualServiceNotice'
import ProductReviews, { ProductRating } from '../components/ProductReviews'
import { searchAssets } from '../data/searchAssets'
import { getCatalogProduct } from '../services/catalogService'
import { addCartItem, awaitCartPersistence, readCart } from '../services/cartService'
import { getCartSyncStatus, readCustomerSession } from '../services/customerCartSync'
import { getDigitalPricing } from '../services/digitalCartPricing'
import '../styles/special-product.css'
import '../styles/special-product-polish.css'

const rupiah = (value = 0) => `Rp${new Intl.NumberFormat('id-ID').format(value)}`

function ProductState({ state, retry, joki = false, gameItem = false }) {
  const copy = useStorefrontCopy()
  const loading = state === 'loading'
  const failed = state === 'error'
  return <div className="special-product-shell"><Navbar homepageMobileMenu />
    {loading ? <main className="special-product-page">
      <ProductSkeleton label={copy.loadingProduct} hero={`special-product-hero special-product-hero--${joki ? 'joki' : 'voucher'}`}
        heroContent="special-product-hero__content" cover="special-product-hero__visual" heroCopy="special-product-hero__copy"
        layout="special-product-layout" panel="special-product-packages"
        grid="special-product-grid" card="skeleton-row" aside="special-product-summary" />
    </main> : <main className="special-product-page special-product-state">
      <div role={failed ? 'alert' : 'status'}>
        <h1>{failed ? copy.productCouldnTBeLoaded : copy.productNotFound}</h1>
        {state === 'not-found' && <p>{copy.thisProductIsUnavailableInTheCatalog}</p>}
      </div>
      {failed && <button type="button" className="special-secondary" onClick={retry}>{copy.tryAgain}</button>}
      <a href={gameItem ? '/search?kind=GameItem' : joki ? '/search?kind=Joki' : '/search?kind=GameVoucher'}>{joki ? copy.backToBoosting : copy.backToCatalog}</a>
    </main>}
  </div>
}

function LiveManualProduct({ slug, kind }) {
  const gameItem = kind === 'GameItem'
  const isVoucher = kind === 'GameVoucher'
  const [result, setResult] = useState({ state: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    getCatalogProduct(slug, { signal: controller.signal }).then((product) => {
      if (controller.signal.aborted) return
      setResult(product?.kind === kind ? { state: 'ready', product } : { state: 'not-found' })
    }).catch((error) => {
      if (!controller.signal.aborted) setResult({ state: error.status === 404 ? 'not-found' : 'error' })
    })
    return () => controller.abort()
  }, [slug, kind, attempt])

  if (result.state !== 'ready') return <ProductState joki={!gameItem} gameItem={gameItem} state={result.state} retry={() => {
    setResult({ state: 'loading' })
    setAttempt((value) => value + 1)
  }} />

  return <SpecialProduct product={result.product} slug={slug} joki={!gameItem && !isVoucher} gameItem={gameItem} voucher={isVoucher} />
}

function packagePrice(variant) {
  return Number(variant.effectivePrice ?? variant.price)
}

function isPurchasable(variant) {
  return variant.isAvailable && (variant.stockQuantity == null || variant.stockQuantity > 0) &&
    Number.isFinite(packagePrice(variant)) && packagePrice(variant) > 0
}

function PackageArtwork({ variant, joki }) {
  const [failed, setFailed] = useState([])
  const urls = joki && variant.rankFromIconUrl && variant.rankToIconUrl
    ? [variant.rankFromIconUrl, variant.rankToIconUrl] : variant.iconUrl ? [variant.iconUrl] : []
  if (!urls.length || urls.some(url => failed.includes(url))) return null
  return <span className="special-package-art" aria-hidden="true">
    {urls.map((url, index) => <span key={index} className="special-package-art__part">{index > 0 && <ArrowRight size={14}/>}<img src={url} alt="" loading="lazy" onError={() => setFailed(old => [...old,url])}/></span>)}
  </span>
}

function SpecialProduct({ product, slug, joki = false, gameItem = false, voucher = false }) {
  const polished = joki || gameItem
  const manual = joki || gameItem || voucher
  const copy = useStorefrontCopy()
  const variants = product.variants || []
  const available = variants.filter((variant) => product.isAvailable && isPurchasable(variant))
  const [selectedId, setSelectedId] = useState(available[0]?.id || variants[0]?.id || '')
  const [quantity, setQuantity] = useState(1)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [savingAction, setSavingAction] = useState('')
  const saving = Boolean(savingAction)
  const addGuard = useRef(false)
  // An out-of-stock voucher can be selected for viewing, never for purchase.
  const selected = variants.find((item) => item.id === selectedId) || available[0] || variants[0]
  const selectedPurchasable = Boolean(selected && available.includes(selected))
  const image = product.thumbnailUrl || product.image || product.game?.imageUrl || (voucher ? searchAssets.categoryItems : gameItem ? searchAssets.categoryItems : searchAssets.categoryJoki)
  const hero = product.images?.[0]?.url || product.hero || image
  const publisher = manual ? product.game?.publisher : product.publisher
  const description = product.shortDescription || product.description
  const entry = selectedPurchasable ? {
    accountKey: 'checkout-required',
    productId: product.id,
    productSlug: product.slug || slug,
    productName: product.name,
    productKind: product.kind,
    fulfillmentMethod: product.fulfillmentMethod,
    thumbnailUrl: image,
    gameName: manual ? product.game?.name || product.name : product.name,
    variantId: selected.id,
    variantName: selected.name, variantIconUrl: selected.iconUrl, rankFrom: selected.rankFrom, rankTo: selected.rankTo, rankFromIconUrl: selected.rankFromIconUrl, rankToIconUrl: selected.rankToIconUrl,
    unitPrice: packagePrice(selected),
    regularPrice: selected.price,
    quantity,
    maxQuantity: manual ? 1 : 9,
    requiresGameAccountValidation: Boolean(product.requiresGameAccountValidation),
  } : null
  const pricing = entry ? getDigitalPricing([entry]) : null
  const voucherServiceFee = voucher ? 2000 : 0

  async function add(goToCart) {
    if (!entry || !selectedPurchasable || addGuard.current) return
    addGuard.current = true
    setSavingAction(goToCart?'buy':'cart')
    setNotice('')
    setError('')
    try {
      if (readCustomerSession() && getCartSyncStatus().state !== 'synced') {
        throw Error('cartNotSynced')
      }
      const alreadyAdded = readCart().some((item) => item.variantId === entry.variantId)
      if (!alreadyAdded) addCartItem(entry)
      await awaitCartPersistence()
      const sync = getCartSyncStatus()
      if (sync.state === 'error' || sync.state === 'conflict') throw Error(sync.message)
      if (goToCart) window.location.href = '/cart'
      else setNotice(alreadyAdded ? 'packageAlreadyInCart' : 'theProductWasAddedToYourCart')
    } catch (failure) {
      setError(failure.message === 'cartNotSynced' ? 'cartNotSynced' : 'weCouldnTAddThisPackagePlease')
    } finally {
      addGuard.current = false
      setSavingAction('')
    }
  }

  return (
    <div className={`special-product-shell${polished ? " special-product-shell--polished" : ""}`}>
      <Navbar variant="catalog" homepageMobileMenu />
      <main className={`special-product-page${polished && entry ? " special-product-page--has-mobile-cart" : ""}`}>
        <section className={`special-product-hero special-product-hero--${joki ? 'joki' : gameItem ? 'item' : 'voucher'}`}>
          <ResponsiveArtwork className="special-product-hero__background" desktop={product.heroDesktopUrl || hero} mobile={product.heroMobileUrl} fallback={hero} alt="" />
          <div className="special-product-hero__scrim" />
          {polished && <nav className="special-product-breadcrumb" aria-label={copy.productBreadcrumb}><a href="/">{copy.home}</a><ChevronRight size={14} aria-hidden="true"/><a href={`/search?kind=${product.kind}`}>{gameItem ? copy.gameItems : copy.gameBoosting}</a><ChevronRight size={14} aria-hidden="true"/><span aria-current="page">{product.name}</span></nav>}
          <div className="special-product-hero__content">
            <div className="special-product-hero__visual"><img src={image} alt="" /></div>
            <div className="special-product-hero__copy">
              <span>{gameItem ? copy.gameItems : joki ? copy.gameBoosting : copy.gameVouchers}</span>
              <h1>{product.name}</h1>
              {publisher && <p>{publisher}</p>}
              <ProductRating product={product} />
              {!polished && description && <small>{description}</small>}
            </div>
          </div>
        </section>

        <div className="special-product-layout">
          <section className="special-product-packages">
            <h2>{gameItem ? copy.chooseGameItem : joki ? copy.chooseABoostingPackage : copy.chooseAVoucherValue}</h2>
                  <GameServiceTabs product={product}/>
            {polished && product.shortDescription?.trim() && <p className="special-product-intro">{product.shortDescription.trim()}</p>}
            {joki ? <ManualServiceNotice compact /> : (!polished || selectedPurchasable) && <p className={gameItem ? 'special-product-delivery' : undefined}>{gameItem && <Clock3 size={16} aria-hidden="true"/>}{gameItem ? copy.gameItemDeliveryAfterPayment : copy.theDigitalCodeWillBeSentAfter}</p>}
            {(polished ? !available.length : !selected) && <p role="status">{gameItem ? copy.gameItemUnavailable : copy.thereAreNoPackagesToChooseFrom}</p>}
            {voucher && available.length === 0 && (
              <p role="status" className="special-product-stock-note">{copy.voucherStockUnavailable}</p>
            )}
            <div className="special-product-grid">
              {variants.map((item) => (
                <button className={selected?.id === item.id && (!polished || selectedPurchasable) ? 'is-active' : ''} type="button"
                  disabled={!voucher && !available.includes(item)} aria-pressed={selected?.id === item.id && (!polished || selectedPurchasable)}
                  onClick={() => { setSelectedId(item.id); setQuantity(1); setNotice(''); setError('') }} key={item.id}>
                  {polished && <PackageArtwork key={item.id} variant={item} joki={joki}/>}
                  {polished && selected?.id === item.id && selectedPurchasable && <Check className="special-package-check" size={16} aria-hidden="true"/>}
                  <strong>{item.name}</strong>
                  <span>{voucher ? `${rupiah(packagePrice(item))}${available.includes(item) ? '' : ` · ${copy.voucherStockLabel}`}` : available.includes(item) ? rupiah(packagePrice(item)) : gameItem && Number.isFinite(packagePrice(item)) && packagePrice(item) > 0 ? `${rupiah(packagePrice(item))} · ${copy.unavailable2}` : copy.unavailable2}</span>
                </button>
              ))}
            </div>
            {voucher && <div className="special-product-note"><Info size={18} aria-hidden="true" /><span>{copy.checkThatTheVoucherRegionMatchesYour}</span></div>}
            {polished && product.description?.trim() && product.description.trim() !== product.shortDescription?.trim() && <section className="special-product-description"><h2>{copy.specialProductDetails}</h2><p>{product.description.trim()}</p></section>}
            <ProductReviews product={manual ? product : { slug }} />
          </section>

          {entry && <aside className="special-product-summary">
            <h2>{polished ? copy.specialOrderSummary : copy.summary}</h2>
            <div className="special-product-selected">
              {polished ? <div className="special-product-selected__info"><img src={image} alt="" onError={e=>{e.currentTarget.hidden=true}}/><div><strong>{selected.name}</strong><span>{product.game?.name || product.name}</span><span>{rupiah(entry.unitPrice)} / item</span></div></div> : <div><strong>{selected.name}</strong><span>{rupiah(entry.unitPrice)} / item</span></div>}
              {voucher && <div className="special-product-qty"><button type="button" aria-label={copy.decreaseQuantity} disabled={quantity <= 1} onClick={() => setQuantity((v) => Math.max(1, v - 1))}><Minus size={16} aria-hidden="true" /></button><strong aria-live="polite">{quantity}</strong><button type="button" aria-label={copy.increaseQuantity} disabled={quantity >= 9} onClick={() => setQuantity((v) => Math.min(9, v + 1))}><Plus size={16} aria-hidden="true" /></button></div>}
            </div>
            <div className="special-summary-row"><span>{copy.subtotal}</span><strong>{rupiah(pricing.subtotal)}</strong></div>
            {pricing.discount > 0 && <div className="special-summary-row"><span>{copy.discount}</span><strong>−{rupiah(pricing.discount)}</strong></div>}
            {voucher && <div className="special-summary-row"><span>{copy.serviceFee}</span><strong>{rupiah(voucherServiceFee)}</strong></div>}
            <hr />
            <div className="special-summary-total"><span>{copy.total}</span><strong>{rupiah(pricing.total + voucherServiceFee)}</strong></div>
            {notice && <p role="status" className="special-product-success">{copy[notice]}</p>}
            {error && <p role="alert">{copy[error]}</p>}
            {polished ? <div className="special-product-actions">
              <LoadingButton loading={savingAction === 'buy'} className="special-primary" type="button" disabled={saving} onClick={() => add(true)}>{copy.addAndViewCart}</LoadingButton>
              <LoadingButton loading={savingAction === 'cart'} className="special-secondary" type="button" disabled={saving} onClick={() => add(false)}>{copy.addToCart}</LoadingButton>
            </div> : <>
              <LoadingButton loading={savingAction === 'cart'} className="special-secondary" type="button" disabled={saving} onClick={() => add(false)}>{copy.addToCart}</LoadingButton>
              <LoadingButton loading={savingAction === 'buy'} className="special-primary" type="button" disabled={saving} onClick={() => add(true)}>{copy.addAndViewCart}</LoadingButton>
            </>}
          </aside>}
        </div>
        {polished && entry && <div className="special-mobile-cart">
          {(error || notice) && <p role={error ? 'alert' : 'status'} className={error ? 'special-mobile-cart__error' : 'special-product-success'}>{copy[error || notice]}</p>}
          <div className="special-mobile-cart__row"><div><span>{copy.total}</span><strong>{rupiah(pricing.total)}</strong></div><LoadingButton loading={savingAction === 'buy'} type="button" className="special-primary" disabled={saving} onClick={() => add(true)}>{copy.addAndViewCart}</LoadingButton></div>
        </div>}
      </main>
    </div>
  )
}

export default function SpecialProductPage({ type = 'voucher', slug }) {
  return <LiveManualProduct key={slug} slug={slug}
    kind={type === 'item' ? 'GameItem' : type === 'joki' ? 'Joki' : 'GameVoucher'} />
}
