import { Bone, LoadingRegion, SkeletonItems, SkeletonPanel } from '../components/Skeleton'
import { formatCopy } from '../services/storefrontCopy'
import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import Navbar from '../components/Navbar'
import MerchandiseCard, { MerchandiseCardSkeletons } from '../components/MerchandiseCard'
import ProductReviews, { ProductRating } from '../components/ProductReviews'
import CatalogPage, { CatalogSearch } from '../components/CatalogPage'
import { Bookmark, ArrowDownUp, ChevronDown, Check, Minus, Plus } from 'lucide-react'
import { getCatalogProduct, getCatalogProducts } from '../services/catalogService'
import { isFavorite, toggleFavorite, subscribeFavorites } from '../services/favoritesService'
import { addPhysicalCartItem } from '../services/physicalCartService'
import '../styles/physical-purchase.css'
const rupiah = (value) => `Rp${new Intl.NumberFormat('id-ID').format(Number(value))}`

function Availability({ available }) {
  const copy = useStorefrontCopy()
  return <span className={`physical-stock physical-stock--${available ? 'ok' : 'low'}`}>{available ? copy.available2 : copy.unavailable2}</span>
}

function MerchandiseSort({ value, onChange }) {
  const copy = useStorefrontCopy()
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const trigger = useRef(null)
  const id = useId()
  const options = [{ value: 'newest', label: copy.catalogOrder }, { value: 'low', label: copy.lowestPrice }, { value: 'high', label: copy.highestPrice }]
  useEffect(() => {
    if (!open) return
    function outside(event) { if (!root.current?.contains(event.target)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])
  function focusOption(index) { requestAnimationFrame(() => root.current?.querySelectorAll('[role="menuitemradio"]')[index]?.focus()) }
  return <div ref={root} className={`merch-sort-menu${open ? ' is-open' : ''}`}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}
    onKeyDown={event => {
      if (event.key === 'Escape' && open) { event.preventDefault(); setOpen(false); trigger.current?.focus() }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      const items = Array.from(root.current.querySelectorAll('[role="menuitemradio"]'))
      const index = items.indexOf(document.activeElement)
      if (!open) { setOpen(true); focusOption(event.key === 'ArrowUp' || event.key === 'End' ? options.length - 1 : 0); return }
      focusOption(event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (index + (event.key === 'ArrowUp' ? -1 : 1) + options.length) % options.length)
    }}>
    <button ref={trigger} type="button" className="merch-sort-control" aria-label={`${copy.sortMerchandise}: ${options.find(o => o.value === value)?.label}`}
      aria-haspopup="menu" aria-expanded={open} aria-controls={id}
      onClick={() => { setOpen(!open); if (!open) focusOption(options.findIndex(o => o.value === value)) }}>
      <ArrowDownUp size={17} aria-hidden="true" /><span>{options.find(o => o.value === value)?.label}</span><ChevronDown size={15} aria-hidden="true" />
    </button>
    <div id={id} className="cart-dropdown merch-sort-dropdown" role="menu" aria-label={copy.sortMerchandise} hidden={!open}>
      {options.map(option => <button key={option.value} type="button" className="nav-language-option" role="menuitemradio" aria-checked={value === option.value}
        onClick={() => { onChange(option.value); setOpen(false); trigger.current?.focus() }}>
        <span>{option.label}</span>{value === option.value && <Check size={16} className="nav-language-option__check" aria-hidden="true" />}
      </button>)}
    </div>
  </div>
}

export function LivePhysicalCatalogPage() {
  const copy = useStorefrontCopy()
  const [products, setProducts] = useState([])
  const [state, setState] = useState('loading')
  const [sort, setSort] = useState('newest')
  const [query, setQuery] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    getCatalogProducts({ kind: 'Merchandise', pageSize: 50, signal: controller.signal })
      .then((page) => { if (!controller.signal.aborted) { setProducts(page.items || []); setState('ready') } })
      .catch(() => { if (!controller.signal.aborted) setState('error') })
    return () => controller.abort()
  }, [])

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase()
    const items = products.filter(product => product.name.toLowerCase().includes(term))
    if (sort === 'low') return items.sort((a, b) => (a.minPrice ?? Infinity) - (b.minPrice ?? Infinity))
    if (sort === 'high') return items.sort((a, b) => (b.minPrice ?? -Infinity) - (a.minPrice ?? -Infinity))
    return items
  }, [products, sort, query])

  function search(event) {
    event.preventDefault()
  }

  const sortControl = <MerchandiseSort value={sort} onChange={setSort} />

  return (
    <CatalogPage browseLanding activeKind="Merchandise" query={query} onQueryChange={setQuery} onSubmit={search} tabletSearchAction={sortControl}>
      <div className="merch-catalog-search-row">
        <CatalogSearch browse label={copy.searchGamesOrCategories} query={query} onQueryChange={setQuery} onSubmit={search} />
        {sortControl}
      </div>
      <div className="catalog-header merch-catalog-mobile-header">
        <h2 className="browse-list-title catalog-heading">{copy.merchandise}</h2>
        <div className="merch-mobile-sort">{sortControl}</div>
      </div>
      {state === 'loading' && <LoadingRegion label={copy.loadingMerchandise}>
        <div className="catalog-merch-grid">
          <MerchandiseCardSkeletons count={4} />
        </div>
      </LoadingRegion>}
      {state === 'error' && <p role="alert">{copy.weCouldnTLoadTheMerchandiseCatalog}</p>}
      {state === 'ready' && visible.length === 0 && <p role="status">{query.trim()
        ? copy.noProductsMatchYourSearch
        : copy.noMerchandiseHasBeenPublishedInThe}</p>}
      {state === 'ready' && <div className="catalog-merch-grid">{visible.map((product) => <MerchandiseCard product={product} key={product.id} />)}</div>}
    </CatalogPage>
  )
}

export function LivePhysicalProductPage({ slug }) {
  const copy = useStorefrontCopy()
  const [product, setProduct] = useState(null)
  const [state, setState] = useState('loading')
  const [variantId, setVariantId] = useState('')
  const [qty, setQty] = useState(1)
  const [selectedImage, setSelectedImage] = useState(0)
  const imageTouchX = useRef(null)
  const [added, setAdded] = useState(false)
  const favoriteId = `merchandise:${slug}`
  const [saved, setSaved] = useState(() => isFavorite(favoriteId))

  useEffect(() => subscribeFavorites(() => setSaved(isFavorite(favoriteId))), [favoriteId])
  useEffect(() => {
    const controller = new AbortController()
    getCatalogProduct(slug).then((data) => {
      if (controller.signal.aborted) return
      if (data.kind !== 'Merchandise') { setState('not-found'); return }
      setProduct(data)
      const first = (data.variants || []).find((variant) => variant.isAvailable)
      setVariantId(first?.id || '')
      setState('ready')
    }).catch((error) => {
      if (!controller.signal.aborted) setState(error.status === 404 ? 'not-found' : 'error')
    })
    return () => controller.abort()
  }, [slug])

  if (state === 'loading') return <div className="physical-shell browse-catalog-shell"><Navbar homepageMobileMenu showMobileCart /><main className="physical-pdp">
    <LoadingRegion label={copy.loadingProduct}>
      <Bone width="36%" />
      <div className="physical-pdp__main">
        <section className="physical-gallery">
          <div className="physical-gallery__thumbs"><SkeletonItems count={3}><Bone variant="thumb" /></SkeletonItems></div>
          <div className="physical-gallery__primary"><Bone variant="media" /></div>
        </section>
        <section className="physical-purchase-panel"><SkeletonPanel /></section>
      </div>
    </LoadingRegion>
  </main></div>

  if (state !== 'ready') return <div className="physical-shell browse-catalog-shell"><Navbar homepageMobileMenu showMobileCart /><main className="physical-pdp" role="status">
    <h1>{state === 'not-found' ? copy.productNotFound : copy.productCouldnTBeLoaded3}</h1>
    <a href="/merchandise">{copy.backToMerchandise}</a>
  </main></div>

  const variants = product.variants || []
  const variant = variants.find((item) => item.id === variantId)
  const images = (product.images || []).map((item) => item.url).filter(Boolean)
  if (!images.length && product.thumbnailUrl) images.push(product.thumbnailUrl)
  const activeImage = Math.min(selectedImage, Math.max(0, images.length - 1))
  const selectGalleryImage = (index) => {
    if (images.length < 2) return
    setSelectedImage((index + images.length) % images.length)
  }
  function handleGalleryTouchStart(event) {
    imageTouchX.current = event.touches[0]?.clientX ?? null
  }
  function handleGalleryTouchEnd(event) {
    const start = imageTouchX.current
    imageTouchX.current = null
    const end = event.changedTouches[0]?.clientX
    if (start == null || end == null || images.length < 2 || Math.abs(end - start) < 44) return
    selectGalleryImage(activeImage + (end < start ? 1 : -1))
  }
  const unitPrice = variant?.effectivePrice ?? variant?.price
  const canAdd = Boolean(product.isAvailable && variant?.isAvailable && unitPrice != null)
  const stockLimit = variant?.stockQuantity == null ? 9 : Math.min(9, variant.stockQuantity)

  function addToCart() {
    if (!canAdd) return
    addPhysicalCartItem({
      productId: product.id,
      slug: product.slug,
      variantId: variant.id,
      name: product.name,
      color: '',
      size: variant.name,
      qty,
      price: unitPrice,
      image: images[0] || product.thumbnailUrl || '',
      category: copy.merchandise,
      stockQuantity: variant.stockQuantity,
    })
    setAdded(true)
  }

  return <div className="physical-shell browse-catalog-shell"><Navbar homepageMobileMenu showMobileCart />
    <main className="physical-pdp">
      <div className="physical-breadcrumb"><a href="/merchandise">{copy.merchandise}</a> <span>/</span> {product.name}</div>
      <div className="physical-pdp__main">
        <section className="physical-gallery physical-gallery--live" aria-label={product.name}>
          {images.length > 0 && <div className="physical-gallery__thumbs">{images.map((src, index) => (
            <button type="button" className={index === activeImage ? 'is-active' : ''} key={`${src}-${index}`}
              onClick={() => setSelectedImage(index)} aria-pressed={index === activeImage}
              aria-label={formatCopy(copy.viewImage, { number: index + 1 })}><img src={src} alt="" loading="lazy" /></button>
          ))}</div>}
          <div className="physical-gallery__primary" onTouchStart={handleGalleryTouchStart} onTouchEnd={handleGalleryTouchEnd}>
            {images.length ? <img key={images[activeImage]} src={images[activeImage]} alt={product.name} decoding="async" /> : <span>{copy.productPhotoUnavailable}</span>}
            {images.length > 1 && (
              <div className="physical-gallery__mobile-dots" role="group" aria-label={product.name}>
                {images.map((src, index) => (
                  <button type="button" key={`${src}-${index}`}
                    className={index === activeImage ? 'is-active' : ''}
                    aria-pressed={index === activeImage}
                    aria-label={formatCopy(copy.viewImage, { number: index + 1 })}
                    onClick={() => setSelectedImage(index)}><span aria-hidden="true" /></button>
                ))}
              </div>
            )}
          </div>
        </section>
        <section className="physical-purchase-panel">
          <div className="physical-purchase-panel__top"><span className="physical-badge">{copy.merchandise2}</span><Availability available={product.isAvailable} /></div>
          <h1>{product.name}</h1>
          <div className="physical-rating-line">
            <ProductRating product={product} />
            <span>{product.soldQuantity ?? 0} {copy.sold}</span>
          </div>
          <strong className="physical-pdp__price">{unitPrice != null ? rupiah(unitPrice) : copy.priceUnavailable}</strong>
          <hr />
          <div className="physical-option-heading"><strong>{copy.chooseAnOption}</strong><span>{copy.stockFromTheCatalog}</span></div>
          <div className="physical-size-options">{variants.map((item) => <button key={item.id} type="button" disabled={!item.isAvailable} aria-pressed={variantId === item.id} className={variantId === item.id ? 'is-active' : ''} onClick={() => { setVariantId(item.id); setQty(1); setAdded(false) }}>
            {item.name} · {rupiah(item.effectivePrice ?? item.price)}
          </button>)}</div>
          {variants.length === 0 && <p>{copy.thereAreNoActiveOptions}</p>}
          <div className="physical-qty-save">
            <div className="physical-qty"><button type="button" aria-label={copy.decreaseQuantity} disabled={!canAdd || qty <= 1} onClick={() => { setQty((v) => Math.max(1, v - 1)); setAdded(false) }}><Minus size={16} aria-hidden="true" /></button><span aria-live="polite">{qty}</span><button type="button" aria-label={copy.increaseQuantity} disabled={!canAdd || qty >= stockLimit} onClick={() => { setQty((v) => Math.min(stockLimit, v + 1)); setAdded(false) }}><Plus size={16} aria-hidden="true" /></button></div>
            <button className={saved ? 'physical-save is-saved' : 'physical-save'} type="button" aria-pressed={saved} aria-label={formatCopy(saved ? copy.removeBookmark : copy.addBookmark, { product: product.name })} onClick={() => setSaved(toggleFavorite({
              id: favoriteId, name: product.name, type: 'Merchandise',
              price: unitPrice != null ? rupiah(unitPrice) : copy.priceUnavailable,
              href: `/merchandise/${product.slug}`, image: images[0],
            }))}><Bookmark size={16} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />{copy.favorites}</button>
          </div>
          <div className="physical-shipping-estimate" role="note"><strong>{copy.merchandiseCartIsADraft}</strong><span>{copy.checkoutShippingAndPaymentForMerchandiseAre}</span></div>
          {added && <p role="status" className="physical-add-confirmation">{copy.draft} {product.name} · {variant.name} · {qty} {copy.itemsSavedToYourCart}</p>}
          <button className="physical-btn physical-btn--primary physical-add-cart" type="button" disabled={!canAdd} onClick={added ? () => { window.location.href = '/cart?flow=physical' } : addToCart}>{added ? copy.viewCart : canAdd ? copy.saveCartDraft : copy.notAvailableYet}</button>
        </section>
      </div>
      <div className="physical-product-info"><section><strong>{copy.description}</strong><p>{product.description || product.shortDescription || copy.descriptionIsUnavailable}</p></section></div>
      <ProductReviews product={product} />
    </main>
  </div>
}
