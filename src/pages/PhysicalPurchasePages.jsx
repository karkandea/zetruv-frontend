import LoadingButton from '../components/LoadingButton.js'
import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import { formatCopy } from '../services/storefrontCopy'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, MapPin } from 'lucide-react'
import CartEmptyIllustration from '../components/CartEmptyIllustration'
import Navbar from '../components/Navbar'
import { apiRequest } from '../api/httpClient'
import AuthModal from '../components/AuthModal'
import { readCustomerSession, setCustomerSession } from '../services/customerCartSync'
import {
  removePurchasedPhysicalCartItems, getPhysicalCartItemCount, readPhysicalBuyNow, clearPhysicalBuyNow,
  getPhysicalCartSubtotal, readPhysicalCart as readPhysicalCartItems,
  removePhysicalCartItem, subscribePhysicalCart,
  updatePhysicalCartQuantity, writePhysicalCart as writePhysicalCartItems,
} from '../services/physicalCartService'
import {
  getCheckoutPaymentOptions, createVerifiedCheckoutOrder, recoverVerifiedCheckoutOrder, startOrderPayment,
} from '../services/checkoutGatewayService'
import {
  storePaymentContext, isMidtransMethod, midtransPaymentLink,
} from '../services/paymentSession'
import {
  readPhysicalCheckoutAttempt, preservePhysicalCheckoutAttempt, clearPhysicalCheckoutAttempt,
} from '../services/physicalCheckoutAttempt'
import PaymentPage from './PaymentPage'
import { isFavorite, toggleFavorite, subscribeFavorites } from '../services/favoritesService'
import { searchAssets } from '../data/searchAssets'
import jerseyCard from '../assets/physical/jersey-card.webp'
import jerseyPro from '../assets/physical/jersey-pro.webp'
import keychain from '../assets/physical/keychain.webp'
import scarf from '../assets/physical/scarf.webp'
import jerseyMain from '../assets/physical/jersey-main.webp'
import '../styles/physical-purchase.css'

const PRODUCTS = [
  {
    slug: 'zetruv-gaming-jersey',
    category: 'Jersey',
    badge: 'JERSEY',
    stock: 'In stock',
    stockTone: 'ok',
    name: 'Zetruv Gaming Jersey',
    meta: 'Black · Size S–XL',
    price: 249000,
    sold: 128,
    rating: '4.9',
    image: jerseyCard,
  },
  {
    slug: 'zetruv-pro-jersey',
    category: 'Jersey',
    badge: 'JERSEY',
    stock: 'In stock',
    stockTone: 'ok',
    name: 'Zetruv Pro Jersey',
    meta: 'Black · Size M–XXL',
    price: 279000,
    sold: 86,
    rating: '4.9',
    image: jerseyPro,
  },
  {
    slug: 'zetruv-crest-keychain',
    category: 'Keychain',
    badge: 'KEYCHAIN',
    stock: 'In stock',
    stockTone: 'ok',
    name: 'Zetruv Crest Keychain',
    meta: 'Navy · Metal',
    price: 79000,
    sold: 54,
    rating: '4.9',
    image: keychain,
  },
  {
    slug: 'zetruv-supporter-scarf',
    category: 'Fan Gear',
    badge: 'FAN GEAR',
    stock: 'Low stock',
    stockTone: 'low',
    name: 'Zetruv Supporter Scarf',
    meta: 'Navy · One size',
    price: 129000,
    sold: 41,
    rating: '4.9',
    image: scarf,
  },
]

const rupiah = (value) => `Rp${new Intl.NumberFormat('id-ID').format(value)}`

function readPhysicalCart() {
  return readPhysicalCartItems()
}

function writePhysicalCart(value) {
  const current = readPhysicalCartItems()
  const rows = Array.isArray(value) ? value : [...current, value]
  return writePhysicalCartItems(rows)
}

function PhysicalButton({ children, tone = 'primary', onClick, href, disabled = false, className = '' }) {
  const cn = `physical-btn physical-btn--${tone} ${className}`.trim()
  if (href && !disabled) return <a className={cn} href={href}>{children}</a>
  return <button className={cn} type="button" onClick={onClick} disabled={disabled}>{children}</button>
}

function ProductCard({ product }) {
  const copy = useStorefrontCopy()
  const favoriteId = `merchandise:${product.slug}`
  const [saved, setSaved] = useState(() => isFavorite(favoriteId))
  useEffect(() => subscribeFavorites(() => setSaved(isFavorite(favoriteId))), [favoriteId])
  return (
    <article className="physical-product-card">
      <a className="physical-product-card__link" href={`/merchandise/${encodeURIComponent(product.slug)}`} aria-label={`Lihat ${product.name}`}>
        <div className="physical-product-card__image"><img src={product.image} alt="" /></div>
        <div className="physical-product-card__meta">
          <span className="physical-badge">{product.badge}</span>
          <span className={`physical-stock physical-stock--${product.stockTone}`}>{product.stock}</span>
        </div>
        <strong className="physical-product-card__name">{product.name}</strong>
        <span className="physical-product-card__variant">{product.meta}</span>
        <strong className="physical-product-card__price">{rupiah(product.price)}</strong>
      </a>
      <button type="button" className={`physical-product-card__favorite${saved ? ' is-saved' : ''}`}
        aria-label={saved ? `Hapus ${product.name} dari favorit` : `Simpan ${product.name} ke favorit`}
        aria-pressed={saved}
        onClick={() => setSaved(toggleFavorite({
          id: favoriteId, name: product.name, type: 'Merchandise',
          price: rupiah(product.price), href: `/merchandise/${product.slug}`, image: product.image,
        }))}>
        {saved ? '♥' : '♡'}
      </button>
    </article>
  )
}

export function PhysicalCatalogPage() {
  const copy = useStorefrontCopy()
  const [category, setCategory] = useState('All')
  const [sort, setSort] = useState('Sort: Newest')

  const visible = useMemo(() => {
    const rows = category === 'All' ? PRODUCTS : PRODUCTS.filter((item) => item.category === category)
    if (sort === 'Sort: Price Low') return [...rows].sort((a, b) => a.price - b.price)
    if (sort === 'Sort: Price High') return [...rows].sort((a, b) => b.price - a.price)
    return rows
  }, [category, sort])

  const categories = [
    [copy.gameTopUpById, searchAssets.categoryPlayerId, '/search'],
    [copy.gameTopUpByLogin, searchAssets.categoryLogin, '/search?kind=TopUpLogin'],
    [copy.gameVouchers, searchAssets.categoryItems, '/search?kind=GameVoucher'],
    [copy.gameBoosting, searchAssets.categoryJoki, '/search?kind=Joki'],
    [copy.gameAccounts2, searchAssets.categoryAccounts, '/game-accounts'],
    [copy.merchandise, searchAssets.categoryMerchandise, '/merchandise'],
  ]

  return (
    <div className="physical-shell">
      <Navbar  homepageMobileMenu />
      <main className="physical-catalog">
        <div className="physical-catalog-layout">
          <aside className="physical-catalog-sidebar">
            <h2>{copy.categories2}</h2>
            <nav>
              {categories.map(([label, icon, href]) => (
                <a className={label === 'Merchandise' ? 'is-active' : ''} href={href} key={label}>
                  <span><img src={icon} alt="" /></span>
                  <strong>{label}</strong>
                  {label === 'Merchandise' && <i aria-hidden="true" />}
                </a>
              ))}
            </nav>
            <a className="physical-catalog-help" href="/order-status">
              <strong>{copy.needHelp}</strong>
              <span>{copy.chatWithOurSupportTeam}</span>
            </a>
          </aside>

          <section className="physical-catalog-content">
            <header className="physical-catalog__heading">
              <div>
                <h1>{copy.merchandise}</h1>
                <p>Jerseys and fan gear for every match day.</p>
              </div>
              <span>{PRODUCTS.length} {copy.products2}</span>
            </header>

            <div className="physical-catalog__toolbar">
              <div className="physical-filter-pills">
                {['All', 'Jersey', 'Keychain', 'Fan Gear'].map((item) => (
                  <button className={category === item ? 'is-active' : ''} type="button" onClick={() => setCategory(item)} key={item}>{item}</button>
                ))}
              </div>
              <label className="physical-sort">
                <select value={sort} onChange={(event) => setSort(event.target.value)}>
                  <option>Sort: Newest</option>
                  <option>Sort: Price Low</option>
                  <option>Sort: Price High</option>
                </select>
              </label>
            </div>

            <div className="physical-catalog__context">
              <strong>{category === 'All' ? 'All products' : category}</strong>
              <span>•</span>
              <span>Variant availability is shown on each product page</span>
            </div>

            <div className="physical-product-grid">
              {visible.map((product) => <ProductCard product={product} key={product.slug} />)}
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}

const jerseyGallery = [
  { src: jerseyMain, alt: 'Zetruv Gaming Jersey — product view', position: 'center center', scale: 1 },
  { src: jerseyCard, alt: 'Zetruv Gaming Jersey — model preview', position: 'center center', scale: 1 },
  { src: jerseyMain, alt: 'Zetruv Gaming Jersey — fabric detail', position: 'center 40%', scale: 1.65 },
  { src: jerseyCard, alt: 'Zetruv Gaming Jersey — jersey detail', position: 'center 30%', scale: 1.55 },
]

function JerseyProductPage() {
  const copy = useStorefrontCopy()
  const [color, setColor] = useState('Black')
  const [size, setSize] = useState('')
  const [qty, setQty] = useState(1)
  const favoriteId = 'merchandise:zetruv-gaming-jersey'
  const [saved, setSaved] = useState(() => isFavorite(favoriteId))
  const [activeImage, setActiveImage] = useState(0)
  const [added, setAdded] = useState(false)

  useEffect(() => subscribeFavorites(() => setSaved(isFavorite(favoriteId))), [])

  const addToCart = () => {
    if (!size) return
    writePhysicalCart({
      slug: 'zetruv-gaming-jersey',
      name: 'Zetruv Gaming Jersey',
      color,
      size,
      qty,
      price: 249000,
      image: jerseyCard,
    })
    setAdded(true)
  }

  return (
    <div className="physical-shell">
      <Navbar  homepageMobileMenu />
      <main className="physical-pdp">
        <div className="physical-breadcrumb">{copy.merchandise} <span>/</span> Jersey <span>/</span> Zetruv Gaming Jersey</div>
        <div className="physical-pdp__main">
          <section className="physical-gallery">
            <div className="physical-gallery__thumbs">
              {jerseyGallery.map((item, index) => <button
                className={activeImage === index ? 'is-active' : ''}
                type="button"
                key={index}
                aria-label={item.alt}
                aria-pressed={activeImage === index}
                onClick={() => setActiveImage(index)}
              ><img src={item.src} alt="" style={{ objectPosition: item.position, transform: `scale(${item.scale})` }} /></button>)}
            </div>
            <div className="physical-gallery__primary"><img
              key={activeImage}
              src={jerseyGallery[activeImage].src}
              alt={jerseyGallery[activeImage].alt}
              style={{ objectPosition: jerseyGallery[activeImage].position, transform: `scale(${jerseyGallery[activeImage].scale})` }}
            /></div>
          </section>

          <section className="physical-purchase-panel">
            <div className="physical-purchase-panel__top">
              <span className="physical-badge">JERSEY</span>
              <span className="physical-stock physical-stock--ok">18 in stock</span>
            </div>
            <h1>Zetruv Gaming Jersey</h1>
            <div className="physical-rating-line"><strong>★ 4.9</strong><span>128 reviews</span><i>•</i><span>128 sold</span></div>
            <strong className="physical-pdp__price">Rp249.000</strong>
            <hr />

            <div className="physical-option-heading"><strong>Color · {color}</strong><span>Choose color</span></div>
            <div className="physical-color-options">
              {['Black','Navy'].map((item) => (
                <button className={color === item ? 'is-active' : ''} type="button" onClick={() => { setColor(item); setAdded(false) }} key={item}>
                  <i className={`is-${item.toLowerCase()}`} />{item}
                </button>
              ))}
            </div>

            <div className="physical-option-heading physical-option-heading--size"><strong>Ukuran · {size || 'Belum dipilih'}</strong><a href="#size-guide">Panduan ukuran</a></div>
            <div className="physical-size-options">
              {['S','M','L','XL','XXL'].map((item) => (
                <button className={size === item ? 'is-active' : ''} type="button" aria-pressed={size === item} disabled={item === 'XXL'} title={item === 'XXL' ? 'Ukuran ini tidak tersedia' : `Pilih ukuran ${item}`} onClick={() => { setSize(item); setAdded(false) }} key={item}>{item}</button>
              ))}
            </div>

            <div className="physical-qty-save">
              <div className="physical-qty">
                <button type="button" onClick={() => { setQty((value) => Math.max(1, value - 1)); setAdded(false) }}>−</button>
                <span>{qty}</span>
                <button type="button" onClick={() => { setQty((value) => Math.min(9, value + 1)); setAdded(false) }}>+</button>
              </div>
              <button
                className={saved ? 'physical-save is-saved' : 'physical-save'}
                type="button"
                aria-pressed={saved}
                aria-label={saved ? 'Hapus dari Favorit' : 'Tambahkan ke Favorit'}
                onClick={() => setSaved(toggleFavorite({
                  id: favoriteId,
                  name: 'Zetruv Gaming Jersey',
                  type: 'Merchandise',
                  price: rupiah(249000),
                  href: '/merchandise/zetruv-gaming-jersey',
                  image: jerseyCard,
                  code: 'JRSY',
                }))}
              ><span>{saved ? '♥' : '♡'}</span> {saved ? 'Tersimpan' : copy.favorites}</button>
            </div>

            <div className="physical-shipping-estimate" role="note"><strong>Ongkir & estimasi belum tersedia</strong><span>Biaya dan waktu kirim harus dihitung berdasarkan alamat dan layanan logistik yang terverifikasi. Belum ada estimasi resmi untuk ditampilkan.</span></div>
            {added && <p className="physical-add-confirmation" role="status">✓ Zetruv Gaming Jersey · ukuran {size} · {qty} item berhasil dimasukkan ke keranjang.</p>}
            <PhysicalButton className="physical-add-cart" onClick={added ? () => { window.location.href = '/cart?flow=physical' } : addToCart} disabled={!size}>{added ? copy.viewCart : size ? copy.addToCart : 'Pilih Ukuran Dulu'}</PhysicalButton>
          </section>
        </div>

        <div className="physical-product-info">
          <section><strong>Description</strong><p>Lightweight dry-fit fabric designed for everyday wear.</p></section>
          <section id="size-guide"><strong>Panduan ukuran</strong><p>Pilih ukuran S, M, L, atau XL di atas. Tabel ukuran resmi (lingkar dada dan panjang baju) belum tersedia, jadi jangan mengandalkan perkiraan. Konfirmasi ukuran dengan admin sebelum membeli.</p></section>
          <section><strong>{copy.shipping2}</strong><p>Ships from Zetruv’s origin address via supported RajaOngkir services.</p></section>
        </div>
      </main>
    </div>
  )
}


export function PhysicalProductPage({ slug = 'zetruv-gaming-jersey' }) {
  if (slug === 'zetruv-gaming-jersey') return <JerseyProductPage />
  return <PhysicalAccessoryProductPage slug={slug} />
}

function PhysicalAccessoryProductPage({ slug }) {
  const copy = useStorefrontCopy()
  const product = PRODUCTS.find((item) => item.slug === slug)
  const [qty, setQty] = useState(1)
  const [size, setSize] = useState('')
  const [selectedImage, setSelectedImage] = useState(0)
  const [added, setAdded] = useState(false)
  const favoriteId = `merchandise:${slug}`
  const [saved, setSaved] = useState(() => isFavorite(favoriteId))
  useEffect(() => subscribeFavorites(() => setSaved(isFavorite(favoriteId))), [favoriteId])

  if (!product) {
    return <div className="physical-shell"><Navbar  homepageMobileMenu /><main className="physical-pdp"><h1>{copy.productNotFound}</h1><a href="/merchandise">{copy.backToMerchandise}</a></main></div>
  }

  const isJersey = product.category === 'Jersey'
  const selectedSize = isJersey ? size : 'One Size'
  const gallery = [
    { src: product.image, zoom: 1, position: 'center center' },
    { src: product.image, zoom: 1.6, position: 'center 45%' },
  ]

  function addToCart() {
    if (isJersey && !size) return
    writePhysicalCart({
      slug: product.slug,
      name: product.name,
      category: product.category,
      color: product.category === 'Keychain' ? 'Navy' : 'Black',
      size: selectedSize,
      qty,
      price: product.price,
      image: product.image,
    })
    setAdded(true)
  }

  return <div className="physical-shell">
    <Navbar  homepageMobileMenu />
    <main className="physical-pdp">
      <div className="physical-breadcrumb"><a href="/merchandise">{copy.merchandise}</a> <span>/</span> {product.category} <span>/</span> {product.name}</div>
      <div className="physical-pdp__main">
        <section className="physical-gallery">
          <div className="physical-gallery__thumbs">
            {gallery.map((image, index) => <button
              type="button"
              key={index}
              className={index === selectedImage ? 'is-active' : ''}
              aria-label={`Lihat gambar ${index + 1}`}
              aria-pressed={selectedImage === index}
              onClick={() => setSelectedImage(index)}
            ><img src={image.src} alt="" style={{ transform: `scale(${image.zoom})`, objectPosition: image.position }} /></button>)}
          </div>
          <div className="physical-gallery__primary">
            <img key={selectedImage} src={gallery[selectedImage].src} alt={product.name} style={{ transform: `scale(${gallery[selectedImage].zoom})`, objectPosition: gallery[selectedImage].position }} />
          </div>
        </section>
        <section className="physical-purchase-panel">
          <div className="physical-purchase-panel__top">
            <span className="physical-badge">{product.badge}</span>
            <span className={`physical-stock physical-stock--${product.stockTone}`}>{product.stock}</span>
          </div>
          <h1>{product.name}</h1>
          <div className="physical-rating-line"><strong>★ {product.rating}</strong><span>{product.sold} sold</span></div>
          <strong className="physical-pdp__price">{rupiah(product.price)}</strong>
          <hr />
          <div className="physical-option-heading"><strong>Variant</strong><span>{product.meta}</span></div>
          {isJersey ? <>
            <div className="physical-option-heading physical-option-heading--size"><strong>Ukuran · {size || 'Belum dipilih'}</strong><a href="#size-guide">Panduan ukuran</a></div>
            <div className="physical-size-options">{['S','M','L','XL','XXL'].map((value) =>
              <button type="button" key={value} className={size === value ? 'is-active' : ''} aria-pressed={size === value} onClick={() => { setSize(value); setAdded(false) }}>{value}</button>)}
            </div>
          </> : <p className="physical-accessory-description">One size · {product.meta}. Produk fisik dikirim ke alamat yang dipilih pada checkout.</p>}
          <div className="physical-qty-save">
            <div className="physical-qty">
              <button type="button" onClick={() => { setQty((v) => Math.max(1, v - 1)); setAdded(false) }}>−</button>
              <span>{qty}</span>
              <button type="button" onClick={() => { setQty((v) => Math.min(9, v + 1)); setAdded(false) }}>+</button>
            </div>
            <button type="button" className={saved ? 'physical-save is-saved' : 'physical-save'}
              onClick={() => setSaved(toggleFavorite({
                id: favoriteId, name: product.name, type: 'Merchandise', price: rupiah(product.price),
                href: `/merchandise/${product.slug}`, image: product.image,
              }))}>{saved ? '♥ Tersimpan' : '♡ Favorit'}</button>
          </div>
          <div className="physical-shipping-estimate" role="note"><strong>Ongkir belum dihitung</strong><span>Biaya dan estimasi kirim hanya dapat ditentukan dari layanan logistik yang aktif dan alamat pengiriman.</span></div>
          {added && <p className="physical-add-confirmation" role="status">✓ {product.name} · {selectedSize} · {qty} item berhasil dimasukkan ke keranjang.</p>}
          <PhysicalButton className="physical-add-cart" onClick={added ? () => { window.location.href = '/cart?flow=physical' } : addToCart} disabled={isJersey && !size}>
            {added ? copy.viewCart : isJersey && !size ? 'Pilih Ukuran Dulu' : copy.addToCart}
          </PhysicalButton>
        </section>
      </div>
      <div className="physical-product-info">
        <section><strong>Description</strong><p>{product.name} · {product.meta}</p></section>
        <section id="size-guide"><strong>{isJersey ? 'Panduan ukuran' : 'Detail produk'}</strong><p>{isJersey ? 'Tabel ukuran resmi belum tersedia. Konfirmasikan lingkar dada dan panjang baju dengan admin sebelum membeli.' : `${product.category} · ${product.meta}.`}</p></section>
        <section><strong>{copy.shipping2}</strong><p>Shipping rates appear at checkout.</p></section>
      </div>
    </main>
  </div>
}

export function PhysicalCartPage() {
  const copy = useStorefrontCopy()
  const [items, setItems] = useState(() => readPhysicalCart())
  const [authMode, setAuthMode] = useState(null)
  useEffect(() => subscribePhysicalCart(() => setItems(readPhysicalCart())), [])
  const subtotal = getPhysicalCartSubtotal(items)
  const itemCount = getPhysicalCartItemCount(items)
  const hasLegacyItems = items.some(item => item.needsReadd)

  const continueCheckout = () => {
    if (hasLegacyItems) return
    if (!items.length) return
    if (readCustomerSession()) {
      window.location.href = '/checkout?flow=physical'
      return
    }
    setAuthMode('login')
  }

  function updateQty(item, quantity) {
    updatePhysicalCartQuantity(item.variantId || item.legacyKey, quantity)
  }

  function removeItem(item) {
    removePhysicalCartItem(item.variantId || item.legacyKey)
  }

  return <div className="physical-shell">
    <Navbar homepageMobileMenu />
    <main className="physical-cart">
      <nav className="zetruv-cart-switch" aria-label="Jenis keranjang">
        <a href="/cart">{copy.digitalCart}</a>
        <a href="/cart?flow=physical" aria-current="page">{copy.merchandiseCart}</a>
      </nav>
      {items.length ? <>
        <header className="physical-cart__heading">
          <div><h1>{copy.merchandiseCart}</h1><p>{itemCount} item · {items.length} varian</p></div>
          <a href="/merchandise">{copy.continueShopping2}</a>
        </header>
        <div className="physical-cart-notice"><strong>INFO</strong><span>{copy.digitalProductsAndMerchandiseUseSeparateCarts}</span></div>
        <div className="physical-cart-layout">
          <div className="physical-cart-left">
            <div className="physical-cart-items">
              {items.map(item => <article className="physical-cart-item" key={item.variantId || item.legacyKey}>
                <img src={item.image || jerseyCard} alt="" />
                <div className="physical-cart-item__copy">
                  <span className="physical-badge">{item.category?.toUpperCase() || copy.merchandise2}</span>
                  <h2>{item.name}</h2>
                  <p>{item.color ? item.color + ' · ' : ''}{item.size === 'One Size' ? copy.oneSize : item.size}</p>
                  {item.needsReadd
                    ? <span className="physical-cart-stock-note">Item lama perlu dipilih ulang dari katalog agar SKU dan stok tervalidasi</span>
                    : <span className="physical-cart-stock-note">{item.stockQuantity == null ? 'Stok diverifikasi saat checkout' : item.stockQuantity + ' stok tersedia saat ditambahkan'}</span>}
                  <div>
                    {item.slug && <a href={'/merchandise/' + encodeURIComponent(item.slug)}>{copy.editOption}</a>}
                    <button type="button" onClick={() => removeItem(item)}>{copy.remove3}</button>
                  </div>
                </div>
                <div className="physical-cart-item__price">
                  <strong>{rupiah(item.price * item.qty)}</strong>
                  <div className="physical-qty">
                    <button type="button" aria-label="Kurangi jumlah" disabled={item.qty <= 1} onClick={() => updateQty(item, item.qty - 1)}>−</button>
                    <span>{item.qty}</span>
                    <button type="button" aria-label="Tambah jumlah" disabled={item.stockQuantity != null && item.qty >= item.stockQuantity} onClick={() => updateQty(item, item.qty + 1)}>+</button>
                  </div>
                  <small>{rupiah(item.price)} / item</small>
                </div>
              </article>)}
            </div>
            <div className="physical-cart-assurance">
              <strong>{copy.shippingAtCheckout}</strong>
              <p>Ongkir dihitung berdasarkan berat varian dan alamat penerima melalui layanan kurir yang aktif.</p>
              <p>Harga dan stok akhir akan divalidasi ulang oleh server sebelum pesanan dibuat.</p>
            </div>
          </div>
          <aside className="physical-cart-summary">
            <h2>{copy.orderSummary2}</h2>
            <div><span>Jumlah item</span><strong>{itemCount}</strong></div>
            <div><span>{copy.subtotal}</span><strong>{rupiah(subtotal)}</strong></div>
            <div><span>{copy.shipping2}</span><span>{copy.calculatedAtCheckout}</span></div>
            <hr />
            <div className="physical-cart-summary__total"><strong>{copy.estimatedTotal2}</strong><b>{rupiah(subtotal)}</b></div>
            {hasLegacyItems && <p role="alert" className="physical-cart-error">Ada item lama yang belum terhubung ke SKU katalog. Hapus item tersebut lalu tambahkan ulang dari halaman merchandise.</p>}
            <PhysicalButton onClick={continueCheckout} disabled={hasLegacyItems || !items.length}>
              {readCustomerSession() ? 'Lanjut ke checkout' : copy.logInToCheckOut}
            </PhysicalButton>
            <div className="physical-login-note"><strong>Checkout merchandise</strong><span>Alamat, ongkir, pembayaran, dan stok akan diverifikasi sebelum pesanan dibuat.</span></div>
          </aside>
        </div>
      </> : <section className="physical-cart-empty" aria-labelledby="merchandise-cart-title">
        <h1 id="merchandise-cart-title">{copy.merchandiseCart}</h1>
        <div className="physical-cart-empty__content">
          <CartEmptyIllustration />
          <strong>Keranjang Merchandise Masih Kosong</strong>
          <p>Pilih merchandise favorit untuk mulai berbelanja.</p>
          <a className="digital-empty-cart__cta" href="/merchandise">{copy.continueShopping2}</a>
        </div>
      </section>}
    </main>
    {authMode && <AuthModal mode={authMode} onModeChange={setAuthMode} onClose={() => setAuthMode(null)}
      onAuthenticated={response => { setCustomerSession(response); window.location.href = '/checkout?flow=physical' }} />}
  </div>
}

export function PhysicalCheckoutPage() {
  const copy = useStorefrontCopy()
  const [session, setSession] = useState(readCustomerSession)
  const [authMode, setAuthMode] = useState(null)
  const buyNow = new URLSearchParams(window.location.search).get('buyNow') === '1'
  const [items, setItems] = useState(() => buyNow ? readPhysicalBuyNow() : readPhysicalCart())
  const [addresses, setAddresses] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [rates, setRates] = useState([])
  const [quoteState, setQuoteState] = useState('idle')
  const [quoteError, setQuoteError] = useState('')
  const [quoteRevision, setQuoteRevision] = useState(0)
  const [selectedQuoteId, setSelectedQuoteId] = useState('')
  const [paymentOptions, setPaymentOptions] = useState([])
  const [paymentState, setPaymentState] = useState('loading')
  const [isSandbox, setIsSandbox] = useState(false)
  const [selectedPaymentCode, setSelectedPaymentCode] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [pendingAttempt, setPendingAttempt] = useState(() => readPhysicalCheckoutAttempt())
  const [recovering, setRecovering] = useState(false)
  const idempotencyRef = useRef({ fingerprint: '', key: '' })

  useEffect(() => buyNow ? undefined : subscribePhysicalCart(() => setItems(readPhysicalCart())), [buyNow])
  const itemsSignature = items.map(item => String(item.variantId || 'legacy') + ':' + item.qty).join('|')
  const selected = addresses?.find(address => address.id === selectedId)
  const selectedRate = rates.find(rate => rate.quoteId === selectedQuoteId)
  const subtotal = getPhysicalCartSubtotal(items)
  const itemCount = getPhysicalCartItemCount(items)
  const hasLegacyItems = items.some(item => item.needsReadd)

  useEffect(() => {
    if (!session?.accessToken) { setAddresses([]); return }
    const controller = new AbortController()
    apiRequest('/me/addresses', {
      cache: 'no-store', signal: controller.signal,
      headers: { Authorization: 'Bearer ' + session.accessToken },
    }).then(data => {
      if (controller.signal.aborted) return
      const rows = data.items || []
      setAddresses(rows)
      setSelectedId(current => rows.some(row => row.id === current)
        ? current : rows.find(row => row.isDefault)?.id || rows[0]?.id || null)
    }).catch(failure => {
      if (!controller.signal.aborted) setError(failure.message || 'Alamat gagal dimuat.')
    })
    return () => controller.abort()
  }, [session?.accessToken])

  useEffect(() => {
    let active = true
    getCheckoutPaymentOptions().then(data => {
      if (!active) return
      const methods = (data.availableMethods || []).filter(method => method?.code && method?.name)
      const canPay = Boolean(data.canAcceptLivePayments && methods.length)
      setIsSandbox(Boolean(data.isSandbox))
      setPaymentOptions(canPay ? methods : [])
      const preferred = methods.find(method => /QRIS/i.test(method.code)) || methods[0]
      setSelectedPaymentCode(canPay ? preferred?.code || '' : '')
      setPaymentState(canPay ? 'ready' : 'unavailable')
    }).catch(failure => {
      if (!active) return
      setPaymentState('error')
      setError(current => current || failure.message || 'Metode pembayaran belum dapat dimuat.')
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!session?.accessToken || !selected || !items.length || hasLegacyItems) {
      setRates([])
      setSelectedQuoteId('')
      setQuoteState(hasLegacyItems ? 'invalid-cart' : 'idle')
      setQuoteError('')
      return
    }
    if (selected.fullAddress.length > 250) {
      setQuoteState('error')
      setQuoteError('Alamat terlalu panjang. Edit alamat dan ringkas detail jalan sebelum menghitung ongkir.')
      setRates([])
      setSelectedQuoteId('')
      return
    }
    const controller = new AbortController()
    setQuoteState('loading')
    setQuoteError('')
    setRates([])
    setSelectedQuoteId('')
    const body = {
      address: {
        recipientName: selected.recipientName,
        phone: selected.recipientPhone,
        addressLine1: selected.fullAddress,
        addressLine2: selected.note || null,
        district: selected.district,
        city: selected.city,
        province: selected.province,
        postalCode: selected.postalCode,
        subdistrict: selected.subdistrict,
      },
      items: items.map(item => ({ productVariantId: item.variantId, quantity: item.qty })),
    }
    apiRequest('/shipping/quotes', {
      method: 'POST', cache: 'no-store', signal: controller.signal,
      headers: { Authorization: 'Bearer ' + session.accessToken },
      body: JSON.stringify(body),
    }).then(data => {
      if (controller.signal.aborted) return
      const validRates = (data.rates || []).filter(rate =>
        rate.quoteId && String(rate.provider || '').toLowerCase() !== 'mock')
      setRates(validRates)
      setSelectedQuoteId(validRates[0]?.quoteId || '')
      setQuoteState(validRates.length ? 'ready' : 'empty')
      if (!validRates.length) setQuoteError('Tidak ada layanan kurir yang tersedia untuk alamat ini.')
    }).catch(failure => {
      if (controller.signal.aborted) return
      setQuoteState(failure.status === 503 ? 'unavailable' : 'error')
      setQuoteError(failure.message || 'Ongkir gagal dihitung. Coba lagi.')
    })
    return () => controller.abort()
  }, [session?.accessToken, selectedId, addresses, itemsSignature, hasLegacyItems, quoteRevision])

  async function recoverPendingOrder(attempt = pendingAttempt) {
    if (!attempt || !session?.accessToken || recovering) return
    setRecovering(true)
    setError('')
    try {
      const order = await recoverVerifiedCheckoutOrder(session.accessToken, attempt.key)
      if (!order) {
        clearPhysicalCheckoutAttempt()
        setPendingAttempt(null)
        setError('Tidak ada pesanan yang dibuat dari percobaan sebelumnya. Silakan lanjutkan checkout.')
        return
      }
      storePaymentContext(order, attempt.methodCode)
      clearPhysicalCheckoutAttempt()
      setPendingAttempt(null)
      if (attempt.source === 'buyNow') clearPhysicalBuyNow()
      else removePurchasedPhysicalCartItems(order.items)
      window.location.assign('/payment?flow=physical')
    } catch (failure) {
      if (failure.status === 404) {
        clearPhysicalCheckoutAttempt()
        setPendingAttempt(null)
        setError('Tidak ada pesanan sebelumnya. Kamu bisa mencoba checkout lagi.')
      } else {
        setError('Pemulihan pesanan belum berhasil. Coba pulihkan lagi sebelum membuat pesanan baru.')
      }
    } finally {
      setRecovering(false)
    }
  }

  useEffect(() => {
    if (pendingAttempt && session?.accessToken) void recoverPendingOrder(pendingAttempt)
  }, [session?.accessToken])

  async function submitCheckout() {
    setError('')
    if (!session?.accessToken || !selected) { setError('Masuk dan pilih alamat pengiriman terlebih dahulu.'); return }
    if (!items.length || hasLegacyItems || items.some(item => !item.variantId)) {
      setError('Ada item yang belum memiliki SKU aktif. Perbarui keranjang dari katalog merchandise.')
      return
    }
    if (!selectedRate || !Number.isFinite(Date.parse(selectedRate.expiresAt)) ||
        Date.parse(selectedRate.expiresAt) <= Date.now()) {
      setError('Tarif ongkir sudah kedaluwarsa. Menghitung ulang ongkir…')
      setQuoteRevision(value => value + 1)
      return
    }
    if (!selectedPaymentCode || paymentState !== 'ready') {
      setError('Belum ada metode pembayaran yang tersedia.')
      return
    }
    if (pendingAttempt) {
      setError('Ada percobaan checkout sebelumnya yang perlu dipulihkan terlebih dahulu.')
      return
    }
    if (selected.fullAddress.length > 250) {
      setError('Alamat terlalu panjang untuk pengiriman. Edit alamat dan ringkas detail jalan.')
      return
    }

    const fingerprint = [selectedId, selectedQuoteId, selectedPaymentCode, itemsSignature].join('|')
    if (idempotencyRef.current.fingerprint !== fingerprint) {
      const key = window.crypto?.randomUUID?.()
      if (!key) {
        setError('Browser tidak mendukung pembuatan kunci checkout yang aman. Gunakan browser terbaru.')
        return
      }
      idempotencyRef.current = { fingerprint, key }
    }

    setSubmitting(true)
    try {
      const attempt = preservePhysicalCheckoutAttempt(idempotencyRef.current.key, selectedPaymentCode, undefined, buyNow ? 'buyNow' : 'cart')
      setPendingAttempt(attempt)
      const order = await createVerifiedCheckoutOrder({
        customerName: session.customer?.name || selected.recipientName,
        customerEmail: session.customer?.email || undefined,
        customerPhone: session.customer?.phone || selected.recipientPhone,
        items: items.map(item => ({
          productVariantId: item.variantId,
          quantity: item.qty,
          expectedUnitPrice: Number(item.price),
        })),
        shippingQuoteId: selectedRate.quoteId,
      }, session.accessToken, attempt.key)

      storePaymentContext(order, selectedPaymentCode)
      clearPhysicalCheckoutAttempt()
      setPendingAttempt(null)
      if (buyNow) clearPhysicalBuyNow()
      else removePurchasedPhysicalCartItems(order.items)
      try {
        const payment = await startOrderPayment(order, selectedPaymentCode)
        const redirect = isMidtransMethod(selectedPaymentCode) && midtransPaymentLink(payment?.paymentUrl)
        if (redirect) { window.location.assign(redirect); return }
      } catch {
        // The payment page performs a read-only status lookup and exposes retry.
      }
      window.location.assign('/payment?flow=physical')
    } catch (failure) {
      if ([400, 409, 422].includes(failure.status)) {
        clearPhysicalCheckoutAttempt()
        setPendingAttempt(null)
        idempotencyRef.current = { fingerprint: '', key: '' }
      }
      setError(failure.message || 'Pesanan gagal dibuat. Keranjang tetap tersimpan.')
      setSubmitting(false)
    }
  }

  return <div className="physical-shell">
    <Navbar variant="account" homepageMobileMenu />
    <main className="physical-checkout">
      <header><h1>{copy.merchandiseCheckout}</h1><p>Pilih alamat, layanan kurir, dan metode pembayaran untuk menyelesaikan pesanan merchandise.</p></header>
      {!items.length ? <section className="physical-flow-unavailable" role="status">
        <strong>Keranjang merchandise kosong</strong>
        <p>Tambahkan produk dari katalog sebelum melanjutkan checkout.</p>
        <a className="physical-btn" href="/merchandise">Lihat merchandise</a>
      </section> : <div className="physical-checkout-layout">
        <section className="physical-checkout-form">
          <div className="physical-shipping-addresses" aria-labelledby="shipping-address-title">
            <div className="physical-shipping-addresses__heading">
              <h2 id="shipping-address-title"><MapPin size={21}/> Alamat pengiriman</h2>
              <a href="/account/addresses/add">+ Tambah alamat</a>
            </div>
            {!session ? <div><p>Masuk untuk memilih alamat pengiriman.</p><button type="button" className="physical-btn physical-btn--primary" onClick={() => setAuthMode('login')}>{copy.logInToCheckOut}</button></div>
              : error && !addresses ? <p role="alert">{error}</p>
              : addresses === null ? <p role="status">Memuat alamat tersimpan…</p>
              : addresses.length === 0 ? <div className="physical-shipping-addresses__empty">
                <img src="/assets/account/address-empty.svg" alt=""/>
                <p>Belum ada alamat. Tambahkan alamat sebelum checkout merchandise.</p>
                <a className="physical-btn physical-btn--outline" href="/account/addresses/add">Tambah alamat</a>
              </div>
              : <div className="physical-shipping-addresses__choices">
                {addresses.map(address => <label className="physical-shipping-addresses__choice" key={address.id} data-selected={address.id === selectedId}>
                  <input type="radio" name="shipping-address" value={address.id} checked={address.id === selectedId}
                    onChange={() => setSelectedId(address.id)} />
                  <span><strong>{address.label} {address.isDefault && <small>(Utama)</small>}</strong>
                    <b>{address.recipientName} · {address.recipientPhone}</b>
                    <span>{[address.fullAddress, address.subdistrict, address.district, address.city, address.province, address.postalCode].filter(Boolean).join(', ')}</span>
                  </span>
                  {address.id === selectedId && <Check size={18} color="#18653f" aria-hidden="true"/>}
                </label>)}
              </div>}
          </div>

          <div className="physical-section-heading physical-section-heading--shipping"><h2>Kurir & layanan pengiriman</h2></div>
          {quoteState === 'loading' && <p className="physical-checkout-state physical-checkout-state--loading" role="status">Menghitung ongkir berdasarkan berat dan alamat…</p>}
          {quoteState === 'unavailable' && <p className="physical-checkout-state physical-checkout-state--warning" role="alert">{quoteError || 'Integrasi ongkir belum dikonfigurasi. Admin perlu memasang API key dan origin ID.'}</p>}
          {quoteState === 'error' && <p className="physical-checkout-state physical-checkout-state--error" role="alert">{quoteError}</p>}
          {quoteState === 'empty' && <p className="physical-checkout-state physical-checkout-state--warning" role="status">{quoteError}</p>}
          {quoteState === 'invalid-cart' && <p className="physical-checkout-state physical-checkout-state--warning" role="alert">Hapus item lama yang belum terhubung ke SKU, lalu tambahkan ulang dari katalog.</p>}
          {['error', 'unavailable', 'empty'].includes(quoteState) && selected && <button type="button" className="physical-btn physical-btn--outline" onClick={() => setQuoteRevision(value => value + 1)}>Hitung ulang ongkir</button>}
          {rates.length > 0 && <div className="physical-shipping-services">
            {rates.map(rate => <button key={rate.quoteId} type="button"
              className={selectedQuoteId === rate.quoteId ? 'is-active' : ''}
              aria-pressed={selectedQuoteId === rate.quoteId}
              onClick={() => setSelectedQuoteId(rate.quoteId)}>
              <strong>{rate.serviceName}</strong>
              <span>{String(rate.provider).toUpperCase()} · {rate.etaMinDays == null ? 'Estimasi belum tersedia' : 'Estimasi ' + rate.etaMinDays + (rate.etaMaxDays && rate.etaMaxDays !== rate.etaMinDays ? '–' + rate.etaMaxDays : '') + ' hari'}</span>
              <b>{rupiah(rate.amount)}</b>
            </button>)}
          </div>}

          <div className="physical-section-heading physical-section-heading--payment"><h2>Metode pembayaran</h2></div>
          {paymentState === 'loading' && <p role="status">Memuat metode pembayaran…</p>}
          {paymentState === 'error' && <p role="alert">Metode pembayaran gagal dimuat. Muat ulang halaman.</p>}
          {paymentState === 'unavailable' && <p className="physical-checkout-state physical-checkout-state--warning" role="alert">Belum ada metode pembayaran aktif. Admin perlu mengaktifkan Midtrans di DEV.</p>}
          {isSandbox && <p className="physical-checkout-state physical-checkout-state--warning" role="status">Mode sandbox: gunakan instrumen uji Midtrans, bukan dana sungguhan.</p>}
          {paymentOptions.length > 0 && <div className="physical-shipping-services physical-shipping-services--payment">
            {paymentOptions.map(method => <button key={method.code} type="button"
              className={selectedPaymentCode === method.code ? 'is-active' : ''}
              aria-pressed={selectedPaymentCode === method.code}
              onClick={() => setSelectedPaymentCode(method.code)}>
              <strong>{method.name}</strong><span>{method.group || method.code}</span><b>Aktif</b>
            </button>)}
          </div>}
          {pendingAttempt && <div className="physical-checkout-state physical-checkout-state--warning" role="status">
            <p>Ada percobaan checkout sebelumnya. Pulihkan statusnya sebelum membuat pesanan baru.</p>
            <LoadingButton loading={recovering} type="button" className="physical-btn physical-btn--outline" disabled={recovering} onClick={() => recoverPendingOrder()}>
              {'Pulihkan pesanan sebelumnya'}
            </LoadingButton>
          </div>}
          {error && <p className="physical-form-error" role="alert">{error}</p>}
        </section>

        <aside className="physical-checkout-summary">
          <h2>Ringkasan pesanan</h2>
          <div className="physical-checkout-summary__items">
            {items.map(item => <div className="physical-checkout-product" key={item.variantId || item.legacyKey}>
              <img src={item.image || jerseyCard} alt="" />
              <div><strong>{item.name}</strong><span>{item.size} · {item.qty} item</span><b>{rupiah(item.price * item.qty)}</b></div>
            </div>)}
          </div>
          <dl className="physical-checkout-prices">
            <div><dt>Subtotal ({itemCount} item)</dt><dd>{rupiah(subtotal)}</dd></div>
            <div><dt>Ongkir</dt><dd>{selectedRate ? rupiah(selectedRate.amount) : 'Pilih layanan kurir'}</dd></div>
          </dl>
          <hr />
          <div className="physical-checkout-total"><strong>Total</strong><b>{rupiah(subtotal + (selectedRate?.amount || 0))}</b></div>
          <LoadingButton loading={submitting} type="button" className="physical-btn physical-btn--primary" disabled={
            submitting || recovering || Boolean(pendingAttempt) || !selected || !selectedRate || !selectedPaymentCode ||
            paymentState !== 'ready' || hasLegacyItems || !items.length
          } onClick={submitCheckout}>
            {'Buat pesanan & bayar'}
          </LoadingButton>
          <p className="physical-xendit-note">Stok, harga, total, dan quote ongkir divalidasi ulang oleh server saat pesanan dibuat.</p>
        </aside>
      </div>}
    </main>
    {authMode && <AuthModal mode={authMode} onModeChange={setAuthMode} onClose={() => setAuthMode(null)}
      onAuthenticated={response => { setCustomerSession(response); setSession(readCustomerSession()); setAuthMode(null) }} />}
  </div>
}

export function PhysicalPaymentPage() {
  return <PaymentPage />
}

export function PhysicalOrderTrackingPage() {
  const copy = useStorefrontCopy()
  return <div className="physical-shell">
    <Navbar variant="account" homepageMobileMenu />
    <main className="physical-checkout">
      <header><h1>{copy.trackMerchandise}</h1><p>Status pengiriman, layanan kurir, dan nomor resi tersedia pada detail pesanan.</p></header>
      <section className="physical-flow-unavailable">
        <strong>Tracking pesanan merchandise</strong>
        <p>Setelah pembayaran berhasil, admin akan memperbarui status pengiriman dan nomor resi. Kamu bisa melihat pembaruannya di riwayat pesanan.</p>
        <a className="physical-btn" href="/account/orders">Lihat riwayat pesanan</a>
      </section>
    </main>
  </div>
}
