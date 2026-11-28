import { useEffect, useState } from 'react'
import { Flame, Gem } from 'lucide-react'
import ProductBenefits from './ProductBenefits'
import GameServiceTabs from './GameServiceTabs'
import ResponsiveArtwork from './ResponsiveArtwork'
import { ProductRating } from './ProductReviews'
import { productDetailAssets as media } from '../data/productDetailAssets'
import { getTopUpCurrencyArt } from '../data/topUpCurrencyAssets'
import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import '../styles/product-detail.css'
import '../styles/product-detail-improvements.css'
import '../styles/product-detail-sidebar.css'

const rupiah = (value = 0) => `Rp${new Intl.NumberFormat('id-ID').format(value)}`
export const topUpGameArt = product => product?.thumbnailUrl || product?.game?.imageUrl || media.gameCover

export function TopUpCurrencyIcon({ slug, variant, index }) {
  const [iconFailed, setIconFailed] = useState(false)
  useEffect(() => { setIconFailed(false) }, [variant?.iconUrl])
  const currency = getTopUpCurrencyArt(slug, variant, index)
  const image = !iconFailed && variant?.iconUrl ? variant.iconUrl : currency?.image
  if (!image) {
    // Never show a game cover as a denomination's currency logo.
    return <span className="sku-art__placeholder" aria-hidden="true"><Gem size={21} strokeWidth={1.8} /></span>
  }
  return <img src={image} alt="" loading="lazy" decoding="async" onError={() => setIconFailed(true)} />
}

export function TopUpProductHero({ product }) {
  const gameArt = topUpGameArt(product)
  return (
        <section className="product-hero pdp-figma-hero">
          <ResponsiveArtwork className="pdp-hero-image" desktop={product.heroDesktopUrl || (product.slug === 'mobile-legends' ? media.heroBackground : gameArt)} mobile={product.heroMobileUrl} fallback={product.slug === 'mobile-legends' ? media.heroBackground : gameArt} alt="" />
          <div className="product-hero__shade" />
          <div className="product-detail-container product-hero__content">
            <div className="product-game-cover"><img src={gameArt} alt={product.name} /></div>
            <div className="product-hero__copy">
              <h1>{product.name}</h1>
              <div className="product-rating-line">
                <strong>{product.game?.publisher || 'Game'}</strong>
                <ProductRating product={product} />
              </div>
            </div>
            <ProductBenefits />
          </div>
        </section>
  )
}

export function TopUpSelectionPanel({ product, selectedId, selectionWarning, packageGridRef, onSelect, preview = false, children }) {
  const copy = useStorefrontCopy()
  return (
          <section className="product-selection-panel">
            <div className="product-selection-heading"><h2>{copy.chooseAnItem}</h2></div><GameServiceTabs product={product} preview={preview}/>
            {product.shortDescription?.trim() && <p className="topup-short-description">{product.shortDescription.trim()}</p>}
            {selectionWarning && <p className="pdp-variant-warning" role="status">{selectionWarning}</p>}
            <div className="sku-grid" ref={packageGridRef}>
              {(product.variants || []).map((item, index) => (
                <button type="button" key={item.id} className={`sku-card${selectedId === item.id ? ' active' : ''}`}
                  disabled={item.isAvailable === false} aria-disabled={preview || undefined} tabIndex={preview ? -1 : undefined} aria-pressed={selectedId === item.id}
                  onClick={preview ? undefined : () => onSelect?.(item.id)}>
                  <span className="sku-art"><TopUpCurrencyIcon slug={product.slug} variant={item} index={index} /></span>
                  <span className="sku-card__copy">
                    <strong>{item.name}</strong>
                    <small>{rupiah(item.effectivePrice ?? item.price)}{item.isOnSale && Number(item.price) > Number(item.effectivePrice) && <del className="pdp-original-price">{rupiah(item.price)}</del>}</small>
                    {item.isAvailable === false && <small className="sku-card__availability">{copy.unavailable2}</small>}
                  </span>
                  {item.isOnSale && <span className="sku-flash"><Flame size={12} fill="#f0592c" />{copy.flashSale}</span>}
                </button>
              ))}
            </div>

            {preview && !product.variants?.length && <div className="sku-empty">Belum ada varian. Tambahkan melalui tab Harga &amp; Varian.</div>}
            {product.description?.trim() && <section className="topup-product-details"><h2>{copy.loginProductDetails}</h2><p>{product.description.trim()}</p></section>}
            {children}
          </section>
  )
}
