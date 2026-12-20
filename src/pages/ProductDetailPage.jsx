import LoadingButton from '../components/LoadingButton.js'
import { Bone, ProductSkeleton } from '../components/Skeleton'
import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CheckCircle2, ShoppingCart, UserRound } from 'lucide-react'
import Navbar from '../components/Navbar'
import AuthModal from '../components/AuthModal'
import { saveDirectLoginCheckout, readDirectLoginCheckout } from '../services/directLoginCheckout'
import { validateCheckoutField } from '../services/digitalCheckoutRules'
import ProductReviews from '../components/ProductReviews'
import { TopUpCurrencyIcon, TopUpProductHero, TopUpSelectionPanel, topUpGameArt } from '../components/TopUpProductPresentation'
import ProductOrderDock from '../components/ProductOrderDock'
import { addCartItem, awaitCartPersistence } from '../services/cartService'
import { getCartSyncStatus, readCustomerSession, restoreCustomerSession, setCustomerSession, activateCustomerCart, CUSTOMER_EVENT } from '../services/customerCartSync'
import { getDigitalPricing } from '../services/digitalCartPricing'
import { getCatalogProduct } from '../services/catalogService'
import { selectLinkedVariant } from '../services/flashSaleFlow'
import '../styles/product-detail.css'
import '../styles/product-detail-improvements.css'
import '../styles/product-detail-sidebar.css'

const rupiah = (value = 0) => `Rp${new Intl.NumberFormat('id-ID').format(value)}`

export default function ProductDetailPage({ slug = 'mobile-legends', initialVariantId = '' }) {
  const copy = useStorefrontCopy()
  const [product, setProduct] = useState(null)
  const [selectedId, setSelectedId] = useState('')
  const [catalogStatus, setCatalogStatus] = useState('loading')
  const [catalogError, setCatalogError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [account, setAccount] = useState({ userId: '', zone: '' })
  const [notice, setNotice] = useState('')
  const [selectionWarning, setSelectionWarning] = useState('')
  const [savingAction,setSavingAction] = useState('')
  const saving = Boolean(savingAction)
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(readCustomerSession()))
  const packageGridRef = useRef(null)
  const [attempted, setAttempted] = useState(false)
  const [expandRequest,setExpandRequest] = useState(0)
  const [authMode,setAuthMode] = useState(null)
  const [purchaseError,setPurchaseError] = useState('')
  const pending = useRef(null)
  const busy = useRef(false)
  useEffect(() => {
    const sync = () => setIsAuthenticated(Boolean(readCustomerSession()))
    window.addEventListener(CUSTOMER_EVENT, sync)
    return () => window.removeEventListener(CUSTOMER_EVENT, sync)
  }, [])

  useEffect(() => {
    let active = true
    setCatalogStatus('loading')
    setCatalogError('')
    setProduct(null)
    setSelectedId('')
    const draft = new URLSearchParams(window.location.search).get('from') === 'checkout' ? readDirectLoginCheckout() : null
    setAccount(draft?.productSlug===slug && draft.productKind==='TopUpGame' ? draft.accountFields : { userId: '', zone: '' })
    setAttempted(false)
    setPurchaseError('')
    pending.current=null
    setNotice('')
    setSelectionWarning('')

    getCatalogProduct(slug).then((data) => {
      if (!active) return
      // A different kind or slug must never populate this PDP.
      if (data.kind === 'TopUpLogin') {
        const query = initialVariantId ? `?variant=${encodeURIComponent(initialVariantId)}` : ''
        window.location.replace(`/product/${encodeURIComponent(data.slug)}/login${query}`)
        return
      }
      if (data.kind !== 'TopUpGame' || data.slug !== slug)
        throw new Error(copy.thisProductDoesNotMatchTheCatalog)
      if (!Array.isArray(data.variants) || data.variants.length === 0)
        throw new Error(copy.noPackagesAreAvailableForThisProduct)
      setProduct(data)
      const selection = selectLinkedVariant(data.variants, initialVariantId)
      setSelectedId(selection.variant?.id || '')
      if (selection.invalidSelection) setSelectionWarning(copy.thisFlashSaleOptionIsNoLonger)
      else if (initialVariantId && !selection.variant?.isOnSale) setSelectionWarning(copy.theFlashSaleForThisPackageHas)
      setCatalogStatus('ready')
    }).catch((error) => {
      if (!active) return
      setCatalogError(copy.weCouldnTLoadTheProductCatalog)
      setCatalogStatus('error')
    })
    return () => { active = false }
  }, [slug, initialVariantId, retryCount])

  useLayoutEffect(() => {
    const grid = packageGridRef.current
    if (!grid || grid.scrollWidth <= grid.clientWidth) return
    const selectedCard = grid.querySelector('[aria-pressed="true"]')
    if (selectedCard) grid.scrollLeft = selectedCard.offsetLeft
  }, [catalogStatus, initialVariantId])

  const selected = useMemo(() => product?.variants?.find((item) => item.id === selectedId) || product?.variants?.[0], [product, selectedId])
  const accountFields = useMemo(() => (product?.inputFields || [])
    .filter((field) => field.scope === 'AccountValidation')
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)), [product])
  const firstField = accountFields[0]
  const secondField = accountFields[1]
  const firstLabel = firstField?.label || product?.accountLabels?.first || copy.userId
  const secondLabel = secondField?.label || product?.accountLabels?.second || 'Zona / Server'
  const showSecond = Boolean(secondField || product?.accountLabels?.needsSecond)
  const secondRequired = secondField ? secondField.isRequired : Boolean(product?.accountLabels?.needsSecond)
  const fieldError = (value, field, label, required) => validateCheckoutField({
    label, required, maxLength:Number(field?.maxLength || 200), type:field?.type || 'Text',
    options:field?.options || [], prohibited:false,
  },value,copy)
  const userError = fieldError(account.userId, firstField, firstLabel, true)
  const zoneError = showSecond ? fieldError(account.zone, secondField, secondLabel, secondRequired) : ''
  const validUserId = !userError
  const validZone = !zoneError
  const verified = validUserId && validZone
  const regularPrice = Number(selected?.price ?? selected?.effectivePrice ?? 0)
  const unitPrice = Number(selected?.effectivePrice ?? selected?.price ?? 0)
  const { subtotal, discount, serviceFee, total } = getDigitalPricing([{ unitPrice, regularPrice, quantity: 1 }])
  const maxQuantity = selected?.stockQuantity === null || selected?.stockQuantity === undefined
    ? 99 : Math.max(1, Math.min(99, Number(selected.stockQuantity)))
  const canPurchase = !saving && Boolean(catalogStatus === 'ready' && selected?.isAvailable !== false && (selected?.stockQuantity == null || Number(selected.stockQuantity) > 0) && Number.isFinite(unitPrice) && unitPrice > 0)
  const gameArt = topUpGameArt(product)
  const ctaHint = selected?.isAvailable === false ? copy.thisPackageIsUnavailableChooseAnotherPackage : ''
  async function completePurchase(item,buyNow) {
    if(buyNow) {
      saveDirectLoginCheckout(item)
      window.location.assign('/checkout?flow=direct-uid')
      return
    }
    if(getCartSyncStatus().state!=='synced') await activateCustomerCart()
    if (!readCustomerSession() || getCartSyncStatus().state !== 'synced') throw Error(copy.weCouldnTSaveYourCart)
    addCartItem(item)
    await awaitCartPersistence()
    if(getCartSyncStatus().state!=='synced') throw Error(copy.weCouldnTSaveYourCart)
    setNotice('added')
  }
  async function add(buyNow) {
    if (!selected || !canPurchase || busy.current) return
    setAttempted(true)
    setPurchaseError('')
    setNotice('')
    if(!verified) { setExpandRequest(n=>n+1); return }
    busy.current=true
    setSavingAction(buyNow?'buy':'cart')
    try {
      const item = {
      accountKey: `${account.userId.trim()}:${account.zone.trim()}`,
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      productKind: product.kind,
      fulfillmentMethod: product.fulfillmentMethod || 'AUTO_ID',
      thumbnailUrl: gameArt,
      gameName: product.game?.name || product.name,
      variantId: selected.id,
      variantName: selected.name, variantIconUrl: selected.iconUrl, rankFrom: selected.rankFrom, rankTo: selected.rankTo, rankFromIconUrl: selected.rankFromIconUrl, rankToIconUrl: selected.rankToIconUrl,
      unitPrice,
      regularPrice,
      quantity: 1,
      maxQuantity,
      accountFields: { userId: account.userId.trim(), zone: account.zone.trim() },
      accountLabel: `${firstLabel}: ${account.userId.trim()}${showSecond && account.zone.trim() ? ` / ${account.zone.trim()}` : ''}`,
      }
      if(!readCustomerSession()) await restoreCustomerSession().catch(()=>{})
      if(!readCustomerSession()) {
        pending.current={item,buyNow}
        setAuthMode('login')
        return
      }
      await completePurchase(item,buyNow)
    } catch {setPurchaseError(copy.yourCartWasnTSavedPleaseTry)}
    finally {busy.current=false;setSavingAction('')}
  }
  function closeAuth(){pending.current=null;setAuthMode(null)}
  async function continuePurchase(response) {
    const action=pending.current
    pending.current=null
    setCustomerSession(response)
    if(!action || busy.current)return
    busy.current=true;setSavingAction(action.buyNow?'buy':'cart')
    try{await completePurchase(action.item,action.buyNow)}
    catch{setPurchaseError(copy.yourCartWasnTSavedPleaseTry)}
    finally{busy.current=false;setSavingAction('')}
  }

  if (catalogStatus !== 'ready' || product?.slug !== slug || !selected) {
    const loading = catalogStatus === 'loading' || Boolean(product && product.slug !== slug)
    return <div className="product-detail-shell"><Navbar variant={isAuthenticated ? 'loginCatalog' : 'default'} homepageMobileMenu />
      {loading ? <main className="product-detail-page">
        <ProductSkeleton label={copy.loadingProductAndPricing} hero="product-hero pdp-figma-hero"
          heroContent="product-detail-container product-hero__content" cover="product-game-cover" heroCopy="product-hero__copy"
          heroBenefits={<div className="product-benefits"><Bone /><Bone /><Bone /></div>}
          container="product-detail-container" layout="product-detail-layout" panel="product-selection-panel"
          grid="sku-grid" card="sku-card" aside="product-order-panel pdp-order-sidebar" />
      </main> : <main className="product-detail-page pdp-data-state">
        <div className="product-detail-container pdp-data-state__content" role="alert">
          <h1>{copy.productCouldnTBeLoaded}</h1>
          <p>{catalogError || copy.thisProductIsCurrentlyUnavailableInThe}</p>
          <div className="pdp-data-state__actions"><button type="button" onClick={() => setRetryCount((count) => count + 1)}>{copy.tryAgain3}</button><a href="/search">{copy.backToCatalog}</a></div>
        </div>
      </main>}
    </div>
  }

  return (
    <div className="product-detail-shell">
      <Navbar variant={isAuthenticated ? 'loginCatalog' : 'default'} homepageMobileMenu onAuthenticated={() => setIsAuthenticated(Boolean(readCustomerSession()))} />
      {authMode && <AuthModal mode={authMode} onModeChange={setAuthMode} onClose={closeAuth} onAuthenticated={continuePurchase} />}
      <main className="product-detail-page">
        <TopUpProductHero product={product} />

        <div className="product-detail-container product-detail-layout">
          <TopUpSelectionPanel product={product} selectedId={selectedId} selectionWarning={selectionWarning} packageGridRef={packageGridRef}
            onSelect={id => { setSelectedId(id); setNotice(''); setSelectionWarning('') }}>
            <ProductReviews product={product} />
          </TopUpSelectionPanel>

          <aside className="product-order-panel pdp-order-sidebar" aria-label={copy.accountInformationAndOrderSummary}>
            <ProductOrderDock
              title={copy.orderSummary}
              expandRequest={expandRequest}
              preview={[
                { label: copy.product, value: selected.name },
                { label: firstLabel, value: account.userId.trim() },
                ...(showSecond ? [{ label: secondLabel, value: account.zone.trim() }] : []),
              ]}
              total={
                <div className="pdp-sidebar-total">
                  <span>{copy.paymentTotal2}</span>
                  <strong>{rupiah(total)}</strong>
                </div>
              }
              action={
                <div className="pdp-sidebar-action">
                  <LoadingButton loading={savingAction === 'cart'} className="pdp-sidebar-add pdp-sidebar-cart" type="button" disabled={!canPurchase} onClick={()=>add(false)}>
                    <ShoppingCart size={18} strokeWidth={1.9} aria-hidden="true" />
                    <span>{copy.addToCart}</span>
                  </LoadingButton>
                  <LoadingButton loading={savingAction === 'buy'} className="pdp-sidebar-add" type="button" disabled={!canPurchase} onClick={()=>add(true)}><span>{copy.buyNow}</span><ArrowRight size={18} aria-hidden="true" /></LoadingButton>
                </div>
              }
              message={(purchaseError || ctaHint) && <p className="pdp-sidebar-cta-hint" role="alert">{purchaseError || ctaHint}</p>}
              feedback={notice === 'added' && (
                <div className="pdp-sidebar-feedback" role="status" aria-live="polite">
                  <div className="pdp-sidebar-feedback__heading">
                    <CheckCircle2 size={19} aria-hidden="true" />
                    <strong>{copy.addedToCart}</strong>
                  </div>
                  <p>{selected.name} {copy.wasAddedToYourCart}</p>
                  <div className="pdp-sidebar-feedback__actions">
                    <a href="/search">{copy.continueShopping}</a>
                    <a href="/cart">{copy.viewCart} <ArrowRight size={15} aria-hidden="true" /></a>
                  </div>
                </div>
              )}
            >
              <div className="pdp-account-block">
                <label htmlFor="pdp-user-id">
                  {firstLabel}
                  <div className="pdp-input">
                    <UserRound size={16} aria-hidden="true" />
                    <input id="pdp-user-id" name="userId" type="text"
                      value={account.userId}
                      placeholder={firstField?.placeholder || firstLabel}
                      maxLength={firstField?.maxLength || 200}
                      inputMode={firstField?.type === 'Number' ? 'numeric' : 'text'}
                      autoComplete="off"
                      required
                      aria-invalid={attempted && !validUserId}
                      aria-describedby={attempted && userError ? "pdp-user-id-error" : undefined}
                      onChange={(event) => { setAccount((prev) => ({ ...prev, userId: event.target.value })); setNotice('') }}
                    />
                  </div>
                  {attempted && userError && <small id="pdp-user-id-error" className="pdp-field-error" role="alert">{userError}</small>}
                </label>
                {showSecond && (
                  <label htmlFor="pdp-zone">
                    {secondLabel}{!secondRequired && <span className="pdp-field-optional"> (opsional)</span>}
                    <input id="pdp-zone" name="zone" type="text"
                      value={account.zone}
                      placeholder={secondField?.placeholder || secondLabel}
                      maxLength={secondField?.maxLength || 200}
                      inputMode={secondField?.type === 'Number' ? 'numeric' : 'text'}
                      autoComplete="off"
                      required={secondRequired}
                      aria-invalid={attempted && !validZone}
                      aria-describedby={attempted && zoneError ? "pdp-zone-error" : undefined}
                      onChange={(event) => { setAccount((prev) => ({ ...prev, zone: event.target.value })); setNotice('') }}
                    />
                    {attempted && zoneError && <small id="pdp-zone-error" className="pdp-field-error" role="alert">{zoneError}</small>}
                  </label>
                )}
                <p className="pdp-account-help">
                  {firstField?.helpText || copy.enterTheDetailsShownInYourGame}
                  {showSecond && secondField?.helpText ? ` ${secondField.helpText}` : ''}
                  {' '}{copy.checkTheDetailsBeforeContinuing}
                </p>
              </div>
              <section className="pdp-sidebar-summary" aria-labelledby="pdp-order-summary-title">
                <h2 id="pdp-order-summary-title">{copy.orderSummary}</h2>
                <div className="pdp-sidebar-item">
                  <span className="pdp-sidebar-item__art" aria-hidden="true">
                    <TopUpCurrencyIcon slug={slug} variant={selected} index={product.variants.findIndex((item) => item.id === selected.id)} />
                  </span>
                  <div className="pdp-sidebar-item__name">
                    <strong>{selected.name}</strong>
                    <small>{product.game?.name || product.name}</small>
                  </div>
                  <strong className="pdp-sidebar-item__price">{rupiah(unitPrice)}</strong>
                </div>

                <div className="pdp-sidebar-pricing">
                  <div><span>{copy.subtotal}</span><strong>{rupiah(subtotal)}</strong></div>
                  <div><span>{copy.serviceFee}</span><strong>{rupiah(serviceFee)}</strong></div>
                  <div><span>{copy.discount}</span><strong className={discount > 0 ? 'pdp-sidebar-discount' : ''}>{discount > 0 ? `−${rupiah(discount)}` : rupiah(0)}</strong></div>
                </div>
              </section>
            </ProductOrderDock>
          </aside>
        </div>
      </main>
    </div>
  )
}
