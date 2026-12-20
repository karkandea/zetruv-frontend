import LoadingButton from '../components/LoadingButton.js'
import { Bone, LoadingRegion, SkeletonItems, SkeletonLines } from '../components/Skeleton'
import { useEffect, useId, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, Download, Eye, FileText, Package, RefreshCw, Star } from 'lucide-react'
import { apiRequest, downloadInvoicePdf, previewInvoicePdf } from '../api/httpClient'
import AuthModal from '../components/AuthModal'
import { useNavbarLanguage } from '../hooks/useNavbarLanguage'
import { useStorefrontCopy } from '../hooks/useStorefrontCopy'
import { activateCustomerCart, restoreCustomerSession, setCustomerSession } from '../services/customerCartSync'
import { formatCopy } from '../services/storefrontCopy'
import { AccountShell, PageHeader, useCustomerSession } from './AccountPages'
import { dateTime, money, OrderDetailsSkeleton, OrderStatusDetails, orderStatusLabel, paymentStatusLabel } from './SharedOrderStatusPage'
import '../styles/customer-orders.css'

const pageSize = 20
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i

function requestOrder(path, accessToken, signal) {
  return apiRequest(path, {
    cache: 'no-store',
    signal,
    headers: { Authorization: `Bearer ${accessToken}` },
  })
}

function OrdersSkeleton({ orderId, label }) {
  if (orderId) return <OrderDetailsSkeleton label={label} />
  return <LoadingRegion label={label}>
    <div className="customer-orders-list">
      <SkeletonItems className="customer-order-card">
        <div className="customer-order-card__header"><Bone width="42%" /></div>
        <div className="customer-order-card__item"><Bone variant="thumb" /><SkeletonLines /></div>
        <div className="customer-order-card__statuses"><Bone width="50%" /></div>
        <div className="customer-order-card__footer"><Bone width="33%" /></div>
      </SkeletonItems>
    </div>
  </LoadingRegion>
}

function OrderMessage({ title, description, children }) {
  return <section className="account-orders-empty" aria-live="polite">
    <img src="/assets/account/orders-empty.svg" alt="" width="132" height="129" />
    <h2>{title}</h2>
    {description && <p>{description}</p>}
    {children}
  </section>
}

export function RequireOrderSession({ children }) {
  const copy = useStorefrontCopy()
  const session = useCustomerSession()
  const [restoring, setRestoring] = useState(true)
  const [authMode, setAuthMode] = useState('login')

  useEffect(() => {
    let current = true
    const onRestored = () => { if (current) setRestoring(false) }
    restoreCustomerSession().then(onRestored, onRestored)
    return () => { current = false }
  }, [])

  function signIn(response) {
    setCustomerSession(response)
    activateCustomerCart().catch(() => {})
  }

  if (session?.accessToken) return children

  return <AccountShell active="orders">
    <PageHeader title={copy.myOrders} />
    {restoring ? <OrdersSkeleton label={copy.loadingOrders} /> : <>
      <OrderMessage title={copy.logInToViewOrders} description={copy.accountOrdersIntro}>
        <button type="button" className="account-btn account-btn--primary" aria-haspopup="dialog" onClick={() => setAuthMode('login')}>{copy.login}</button>
      </OrderMessage>
      {authMode && <AuthModal mode={authMode} onModeChange={setAuthMode} onClose={() => setAuthMode(null)} onAuthenticated={signIn} />}
    </>}
  </AccountShell>
}

export default function CustomerOrdersPage({ orderId }) {
  const copy = useStorefrontCopy()
  const accessToken = useCustomerSession()?.accessToken
  const [authMode, setAuthMode] = useState(null)
  const queryGroup = new URLSearchParams(window.location.search).get('group')
  const group = ['active', 'completed', 'history'].includes(queryGroup) ? queryGroup : 'active'
  const listUrl = window.location.pathname === '/account/orders' || orderId ? '/account/orders' : '/order-status'
  const login = <button type="button" className="account-btn account-btn--primary" aria-haspopup="dialog" onClick={() => setAuthMode('login')}>{copy.login}</button>

  return <AccountShell active="orders">
    {orderId && <a className="customer-orders-back" href={group === 'active' ? '/account/orders' : '/account/orders?group=' + group}><ArrowLeft size={16} aria-hidden="true" /> {copy.myOrders}</a>}
    <PageHeader title={orderId ? copy.customerOrderDetailTitle : copy.myOrders} />
    {accessToken && <CustomerOrdersContent key={accessToken} token={accessToken} orderId={orderId} group={group} listUrl={listUrl} login={login} />}
    {authMode && <AuthModal mode={authMode} onModeChange={setAuthMode} onClose={() => setAuthMode(null)} onAuthenticated={response => {
      setCustomerSession(response)
      activateCustomerCart().catch(() => {})
    }} />}
  </AccountShell>
}

function CustomerOrdersContent({ token, orderId, group, listUrl, login }) {
  const copy = useStorefrontCopy()
  const [offset, setOffset] = useState(0)
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState(null)
  const path = orderId ? `/me/orders/${encodeURIComponent(orderId)}` : `/me/orders?group=${group}&offset=${offset}&limit=${pageSize}`
  const current = result?.path === path ? result : null
  const refreshing = !current || current.revision !== revision
  const refresh = () => setRevision(value => value + 1)

  useEffect(() => {
    if (orderId && !uuid.test(orderId)) return
    const controller = new AbortController()
    requestOrder(path, token, controller.signal).then(data => {
      if (!controller.signal.aborted) setResult({ path, revision, data })
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ path, revision, error })
    })
    return () => controller.abort()
  }, [orderId, path, revision, token])

  useEffect(() => {
    if (orderId || group !== 'active') return
    const onVisible = () => { if (document.visibilityState === 'visible') setRevision(v => v + 1) }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pageshow', onVisible)
    const timer = window.setInterval(onVisible, 30000)
    return () => { document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('pageshow', onVisible); window.clearInterval(timer) }
  }, [orderId, group])

  const error = current?.error
  let body
  if ((orderId && !uuid.test(orderId)) || error?.status === 404) {
    body = <OrderMessage title={copy.customerOrderNotFound} description={copy.seeAvailableOrders} />
  } else if (error?.status === 401 || error?.status === 403) {
    body = <OrderMessage title={copy.yourSessionHasEnded}>{login}</OrderMessage>
  } else if (error) {
    body = <OrderMessage title={copy.ordersLoadError} description={copy.retryOrdersDescription}>
      <LoadingButton loading={refreshing} type="button" className="account-btn account-btn--primary" onClick={refresh}>{copy.tryAgain}</LoadingButton>
    </OrderMessage>
  } else if (!current) {
    body = <OrdersSkeleton orderId={orderId} label={copy.loadingOrders} />
  } else if (orderId) {
    body = <OrderStatusDetails order={current.data} onRefresh={refresh} refreshing={refreshing}
      invoiceAction={<CustomerInvoice order={current.data} token={token} onRefresh={refresh} refreshing={refreshing} />}
      itemAction={item => <>
        {current.data.paymentState === 'Paid' && item.kind === 'GameVoucher' && item.fulfillmentStatus === 'Completed' &&
          <VoucherCodes orderId={orderId} itemId={item.id} token={token} />}
        {(item.canReview || item.reviewStatus) && <OrderItemReview key={item.id} item={item} token={token} />}
      </>} />
  } else if (!current.data.items.length) {
    body = <OrderMessage title={offset ? copy.noOrdersOnThisPage : group === 'active' ? copy.noActiveOrders : 'Belum ada pesanan pada kategori ini'}>
      {offset === 0 && group === 'active' && <a className="account-btn account-btn--primary" href="/search">{copy.browseProducts}</a>}
    </OrderMessage>
  } else {
    body = <ul className="customer-orders-list" aria-label={group === 'active' ? copy.activeOrders : group === 'completed' ? 'Pesanan selesai' : 'Riwayat batal atau refund'}>
      {current.data.items.map(order => <li key={order.id}><OrderCard order={order} group={group} /></li>)}
    </ul>
  }

  return <>
    {!orderId && <div className="customer-orders-toolbar">
      <nav aria-label={copy.orderFilters} className="customer-orders-tabs">
        <a href={listUrl} aria-current={group === 'active' ? 'page' : undefined}>Berlangsung</a>
        <a href={`${listUrl}?group=completed`} aria-current={group === 'completed' ? 'page' : undefined}>Selesai</a>
      </nav>
      <LoadingButton loading={refreshing} type="button" className="account-btn account-btn--outline customer-orders-refresh" disabled={refreshing} onClick={refresh}><RefreshCw size={15} aria-hidden="true"/> {copy.refreshOrders}</LoadingButton>
    </div>}
    {body}
    {!orderId && (offset > 0 || current?.data?.hasMore) && <nav className="customer-orders-pagination" aria-label={copy.orderPages}>
      <button type="button" className="account-btn account-btn--outline" disabled={offset === 0} onClick={() => setOffset(value => value - pageSize)}>{copy.previous}</button>
      <span>{copy.page} {offset / pageSize + 1}</span>
      <button type="button" className="account-btn account-btn--outline" disabled={!current?.data?.hasMore} onClick={() => setOffset(value => value + pageSize)}>{copy.next}</button>
    </nav>}
  </>
}

function OrderCard({ order, group }) {
  const copy = useStorefrontCopy()
  const language = useNavbarLanguage()
  const item = order.firstItem
  const paid = order.paymentState === 'Paid'
  const complete = String(order.status).toLowerCase() === 'completed' || order.status === 2
  return <article className="customer-order-card">
    <div className="customer-order-card__header">
      <h2>{order.orderNumber}</h2>
      <span>{dateTime(order.createdAt, language)}</span>
    </div>
    <div className="customer-order-card__item">
      {item?.thumbnailUrl ? <img src={item.thumbnailUrl} alt="" loading="lazy" /> : <span className="customer-order-card__image"><Package size={23} aria-hidden="true" /></span>}
      <div>
        <strong>{item?.productName || copy.zetruvProduct}</strong>
        <span>{[item?.variantName, `${order.itemCount} ${order.itemCount === 1 ? copy.singleOrderItem : copy.items}`].filter(Boolean).join(' · ')}</span>
      </div>
    </div>
    <div className="customer-order-card__statuses" aria-label={copy.orderStatus}>
      <div className="customer-order-card__state"><span>{copy.payment2}</span><strong className={paid ? 'is-paid' : ''}>{paid && <CheckCircle2 size={15} aria-hidden="true"/>}{paymentStatusLabel(order, copy)}</strong></div>
      <div className="customer-order-card__state"><span>{copy.orderStatus}</span><strong className={complete ? 'is-paid' : ''}>{orderStatusLabel(order.status, copy)}</strong></div>
      {order.hasFulfillmentIssue && <span className="customer-order-card__issue">{copy.orderFulfillmentProblem}</span>}
    </div>
    <div className="customer-order-card__footer">
      <strong>{money(order.grandTotal, order.currency)}</strong>
      <a className="account-btn account-btn--outline" href={`/account/orders/${order.id}${group === 'active' ? '' : '?group=' + group}`} aria-label={formatCopy(copy.orderDetailLink, { number: order.orderNumber })}>{copy.viewDetails} <ArrowRight size={15} aria-hidden="true" /></a>
    </div>
  </article>
}

const reviewMessages = { Pending: 'reviewPending', Published: 'reviewPublished', Hidden: 'reviewHidden', Duplicate: 'reviewDuplicate' }
const reviewRatings = [1, 2, 3, 4, 5]

function OrderItemReview({ item, token }) {
  const copy = useStorefrontCopy()
  const formId = useId()
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(false)
  const [submitted, setSubmitted] = useState(null)
  const statusMessage = reviewMessages[submitted || item.reviewStatus]

  async function send(event) {
    event.preventDefault()
    if (sending || !rating) return
    setSending(true)
    setError(false)
    try {
      await apiRequest('/me/reviews', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ orderItemId: item.id, rating, comment: comment.trim() || null }),
      })
      setSubmitted('Pending')
    } catch (failure) {
      if (failure.status === 409) setSubmitted('Duplicate')
      else setError(true)
    } finally {
      setSending(false)
    }
  }

  if (statusMessage) return <p className="customer-review__status" role="status">{copy[statusMessage]}</p>
  return <div className="customer-review">
    <button type="button" className="account-btn account-btn--outline" aria-expanded={open} aria-controls={formId}
      disabled={sending} onClick={() => setOpen(value => !value)}>
      <Star size={16} aria-hidden="true" /> {copy.writeProductReview}
    </button>
    <form id={formId} hidden={!open} onSubmit={send} aria-busy={sending}>
      <fieldset disabled={sending}>
        <legend>{copy.reviewRating}</legend>
        <div className="customer-review__rating">
          {reviewRatings.map(value => <label key={value}>
            <input type="radio" name={formId} value={value} checked={rating === value} required
              aria-label={formatCopy(copy.reviewStarsOutOfFive, { rating: value })} onChange={() => setRating(value)} />
            <Star size={24} fill={value <= rating ? 'currentColor' : 'none'} aria-hidden="true" />
          </label>)}
        </div>
      </fieldset>
      <label className="customer-review__comment">{copy.reviewComment}
        <textarea rows={3} maxLength={1000} value={comment} disabled={sending} onChange={event => setComment(event.target.value)} />
      </label>
      {error && <p role="alert">{copy.reviewSendError}</p>}
      <LoadingButton loading={sending} className="account-btn account-btn--primary" disabled={sending || !rating}>
        {copy.reviewSend}
      </LoadingButton>
    </form>
  </div>
}

function VoucherCodes({ orderId, itemId, token }) {
  const copy = useStorefrontCopy()
  const [codes, setCodes] = useState([])
  const [state, setState] = useState('idle')

  async function reveal() {
    setState('loading')
    try {
      const result = await requestOrder(`/me/orders/${orderId}/items/${itemId}/voucher-codes`, token)
      setCodes(result.codes)
      setState('ready')
    } catch {
      setState('error')
    }
  }

  return <div className="customer-order-voucher">
    {state === 'loading' && <LoadingRegion label={copy.loadingVoucherCodes}><Bone width="55%" /></LoadingRegion>}
    {state === 'ready' ? <ul aria-label={copy.voucherCodes}>{codes.map(code => <li key={code}><code>{code}</code></li>)}</ul> :
      <LoadingButton loading={state === 'loading'} type="button" className="account-btn account-btn--outline" disabled={state === 'loading'} onClick={reveal}>
        {copy.revealVoucherCodes}
      </LoadingButton>}
    {state === 'error' && <p role="alert">{copy.voucherCodesLoadError}</p>}
  </div>
}

function CustomerInvoice({ order, token, onRefresh, refreshing }) {
  const copy = useStorefrontCopy()
  const language = useNavbarLanguage()
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null)
  const invoice = order.invoice
  useEffect(() => {
    if (invoice?.status !== 'Pending') return
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') onRefresh() }, 10000)
    return () => window.clearInterval(id)
  }, [invoice?.status, onRefresh])
  if (!invoice && order.paymentState !== 'Paid') return null
  async function download() {
    setBusy('download'); setError(null)
    try { await downloadInvoicePdf('/me/orders/' + order.id + '/invoice', token, invoice.number) }
    catch { setError('download') }
    finally { setBusy(null) }
  }
  async function preview() {
    setBusy('preview'); setError(null)
    try { await previewInvoicePdf('/me/orders/' + order.id + '/invoice', token) }
    catch { setError('preview') }
    finally { setBusy(null) }
  }
  return <section className="customer-invoice">
    <div className="customer-invoice__icon"><FileText size={22} aria-hidden="true"/></div>
    <div className="customer-invoice__copy">
      <h3>{copy.invoice}</h3>
      {invoice && <p>{invoice.number} · {dateTime(invoice.issuedAt, language)}</p>}
      {!invoice ? <p>{copy.invoiceUnavailable}</p> : invoice.status === 'Pending' ? <p role="status">{copy.invoicePreparing}</p> : invoice.status === 'Failed' ? <p role="status">{copy.invoiceUnavailable}</p> : null}
      {error && <p role="alert">{error === 'preview' ? copy.invoicePreviewError : copy.invoiceDownloadError}</p>}
    </div>
    {invoice?.available ? <div className="customer-invoice__actions">
      <LoadingButton loading={busy === 'preview'} type="button" className="account-btn account-btn--outline customer-invoice__action" disabled={!!busy} onClick={preview}><Eye size={16} aria-hidden="true"/>{copy.viewInvoice}</LoadingButton>
      <LoadingButton loading={busy === 'download'} type="button" className="account-btn account-btn--outline customer-invoice__action" disabled={!!busy} onClick={download}><Download size={16} aria-hidden="true"/>{copy.downloadInvoice} PDF</LoadingButton>
    </div> : <LoadingButton loading={refreshing} type="button" className="account-btn account-btn--outline customer-invoice__action" onClick={onRefresh}><RefreshCw size={15} aria-hidden="true"/>{copy.refreshOrders}</LoadingButton>}
  </section>
}
