import LoadingButton from './LoadingButton.js'
import { useEffect, useId, useRef, useState } from 'react'
import { Bookmark, ImageOff, Star, ShoppingCart } from 'lucide-react'
import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import { isFavorite, subscribeFavorites, toggleFavorite } from '../services/favoritesService'
import { formatCopy } from '../services/storefrontCopy'
import { Bone, SkeletonItems, SkeletonLines } from './Skeleton'
import { getCatalogProduct } from '../services/catalogService'
import { addPhysicalCartItem, savePhysicalBuyNow, readPhysicalCart } from '../services/physicalCartService'
import { readPhysicalCheckoutAttempt } from '../services/physicalCheckoutAttempt'
import '../styles/physical-purchase.css'
import '../styles/merchandise-card.css'

export function MerchandiseCardSkeletons({ count }) {
  return <SkeletonItems className="merch-card" count={count}>
    <div className="merch-card__image"><Bone variant="media" /></div>
    <div className="merch-card__body"><SkeletonLines /></div>
    <div className="merch-card__actions"><Bone variant="control" /><Bone variant="control" /></div>
  </SkeletonItems>
}

export default function MerchandiseCard({ product }) {
  const copy = useStorefrontCopy()
  const href = `/merchandise/${encodeURIComponent(product.slug)}`
  const favoriteId = `merchandise:${product.slug}`
  const [saved, setSaved] = useState(() => isFavorite(favoriteId))
  const [brokenImage, setBrokenImage] = useState(null)
  const [action, setAction] = useState(null)
  const [detail, setDetail] = useState(null)
  const [variantId, setVariantId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const dialogRef = useRef(null)
  const triggerRef = useRef(null)
  const requestRef = useRef(null)
  const titleId = useId()
  useEffect(() => () => requestRef.current?.abort(), [])
  useEffect(() => { if (action && !dialogRef.current.open) dialogRef.current.showModal() }, [action])
  useEffect(() => subscribeFavorites((items) => setSaved(items.some(({ id }) => id === favoriteId))), [favoriteId])

  const thumbnail = product.thumbnailUrl || product.image
  const price = product.minPrice ?? product.price ?? product.maxPrice
  const priceText = price != null ? `Rp${new Intl.NumberFormat('id-ID').format(price)}` : copy.priceUnavailable
  const sold = product.soldQuantity ?? product.sold
  const hasRating = product.rating > 0
  const unavailable = product.isAvailable === false

  const options = (detail?.variants || []).filter(v => v.isAvailable && v.stockQuantity !== 0 && (v.effectivePrice ?? v.price) != null)
  function closePicker() {
    requestRef.current?.abort()
    dialogRef.current?.close()
    setAction(null)
    setBusy(false)
    setError('')
    triggerRef.current?.focus()
  }
  function complete(mode, data, variant) {
    if (!data?.isAvailable || !variant?.isAvailable || variant.stockQuantity === 0) return
    const item = { productId: data.id, slug: data.slug || product.slug, variantId: variant.id, name: data.name,
      size: variant.name, qty: 1, price: variant.effectivePrice ?? variant.price,
      image: data.thumbnailUrl || thumbnail || '', category: copy.merchandise, stockQuantity: variant.stockQuantity }
    try {
      if (mode === 'buy') {
        if (readPhysicalCheckoutAttempt()) {
          window.location.assign('/checkout?flow=physical')
          return
        }
        savePhysicalBuyNow(item)
        window.location.assign('/checkout?flow=physical&buyNow=1')
      } else {
        const before = readPhysicalCart().find(row => row.variantId === item.variantId)?.qty || 0
        const after = addPhysicalCartItem(item).find(row => row.variantId === item.variantId)?.qty || 0
        if (after <= before || !readPhysicalCart().some(row => row.variantId === item.variantId && row.qty === after)) {
          setError(copy.merchandiseCartLimit)
          return
        }
        setNotice(copy.addedToCart)
        closePicker()
      }
    } catch { setError(copy.merchandiseActionFailed) }
  }
  async function start(mode, event) {
    triggerRef.current = event.currentTarget
    setNotice('')
    setError('')
    setDetail(null)
    setVariantId('')
    setAction(mode)
    setBusy(true)
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    try {
      const data = await getCatalogProduct(product.slug, { signal: controller.signal })
      if (controller.signal.aborted) return
      if (data.kind !== 'Merchandise' || !data.isAvailable) { setError(copy.notAvailableYet); return }
      const available = (data.variants || []).filter(v => v.isAvailable && v.stockQuantity !== 0 && (v.effectivePrice ?? v.price) != null)
      setDetail(data)
      if (!available.length) { setError(copy.notAvailableYet); return }
      if (available.length === 1) { setVariantId(available[0].id); complete(mode, data, available[0]) }
    } catch { if (!controller.signal.aborted) setError(copy.productCouldnTBeLoaded3) }
    finally { if (!controller.signal.aborted) setBusy(false) }
  }

  return <article className="merch-card">
    <a className="merch-card__link" href={href}>
      <div className="merch-card__image">
        {thumbnail && brokenImage !== thumbnail ? (
          <img src={thumbnail} alt="" loading="lazy" decoding="async" onError={() => setBrokenImage(thumbnail)} />
        ) : <ImageOff size={22} role="img" aria-label={copy.photoUnavailable} />}
      </div>
      <div className="merch-card__body">
        <h3 title={product.name}>{product.name}</h3>
        <strong>{priceText}</strong>
        {(sold > 0 || hasRating || unavailable) && <div className="merch-card__meta">
          {unavailable && <span>{copy.unavailable2}</span>}
          {sold > 0 && <span>{new Intl.NumberFormat('id-ID').format(sold)} {copy.sold}</span>}
          {hasRating && <span className="merch-card__rating">
            <Star size={13} fill="currentColor" aria-hidden="true" />{product.rating}
          </span>}
        </div>}
      </div>
    </a>
    <div className="merch-card__actions">
      <LoadingButton loading={busy && action === 'buy'} type="button" className="physical-btn physical-btn--primary merch-card__buy" disabled={unavailable || busy}
        aria-label={copy.buyNow} onClick={event => start('buy', event)}>{copy.buyNow}</LoadingButton>
      <LoadingButton loading={busy && action === 'cart'} type="button" className="physical-btn physical-btn--outline merch-card__cart" disabled={unavailable || busy}
        aria-label={copy.addToCart} title={copy.addToCart} onClick={event => start('cart', event)}><ShoppingCart size={19} aria-hidden="true" /></LoadingButton>
    </div>
    {notice && <p className="merch-card__notice" role="status">{notice} <a href="/cart?flow=physical">{copy.viewCart}</a></p>}
    {action && <dialog ref={dialogRef} className="nav-help-dialog merch-variant-dialog" aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); closePicker() }}
      onClick={event => { if (event.target === event.currentTarget) closePicker() }}>
      <div className="nav-help-dialog__body">
        <button type="button" className="physical-btn physical-btn--outline merch-variant-close" onClick={closePicker}>{copy.close}</button>
        <h2 id={titleId}>{product.name}</h2>
        {busy ? <p role="status">{copy.loadingProduct}</p> : <>
          {options.length > 0 && <>
            <p>{copy.chooseAnOption}</p>
            <div className="physical-size-options merch-variant-options">{options.map(v => <button key={v.id} type="button"
              className={variantId === v.id ? 'is-active' : ''} aria-pressed={variantId === v.id}
              onClick={() => { setVariantId(v.id); setError('') }}>{v.name} · Rp{new Intl.NumberFormat('id-ID').format(v.effectivePrice ?? v.price)}</button>)}</div>
            <button type="button" className="physical-btn physical-btn--primary merch-variant-confirm" disabled={!variantId}
              onClick={() => complete(action, detail, options.find(v => v.id === variantId))}>{action === 'buy' ? copy.buyNow : copy.addToCart}</button>
          </>}
          {error && <p role="alert">{error}</p>}
        </>}
      </div>
    </dialog>}
    <button type="button" className="merch-card__bookmark"
      aria-label={formatCopy(saved ? copy.removeBookmark : copy.addBookmark, { product: product.name })}
      aria-pressed={saved}
      onClick={() => setSaved(toggleFavorite({
        id: favoriteId, name: product.name, type: 'Merchandise',
        href, image: thumbnail, price: priceText,
      }))}>
      <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  </article>
}
