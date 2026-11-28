// Synthetic browser checks only: all order lookup/login HTTP responses intercepted.
// No real customer information, payment, or order mutation is used.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const site = 'http://127.0.0.1:4178'
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'], ...(process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : {}) })
const voucherItemId = 'f570c8c1-6c8e-4fb1-8fa4-e2c0345a9aab'
const accessToken = 'synthetic-test-jwt-value-with-more-than-30-characters'
const customer = { name: 'Synthetic Tester', email: 'synthetic@example.test' }
const fakeOrder = {
  orderId: 'f570c8c1-6c8e-4fb1-8fa4-e2c0345a9aaa', orderNumber: 'ZTR-QA-VERIFY-2026',
  status: 1, paymentStatus: 0, hasFulfillmentIssue: false,
  subtotal: 25000, discountAmount: 0, shippingAmount: 0,
  grandTotal: 25000, currency: 'IDR', createdAt: '2026-10-15T13:00:00Z',
  items: [{ productName: 'Synthetic QA Voucher', variantName: '10 Credits',
    productSlug: 'qa-voucher', fulfillmentStatus: 0, lineTotal: 25000, quantity: 1 }],
  orderAccessToken: 'synthetic-sensitive-token-must-not-render',
}

try {
  for (const [device, viewport] of [
    ['desktop', { width: 1440, height: 900 }],
    ['mobile', { width: 390, height: 844 }],
  ]) {
    const ctx = await browser.newContext({ viewport })
    await ctx.addInitScript(() => localStorage.setItem('zetruv-navbar-language', 'id'))
    const page = await ctx.newPage()
    let requests = []
    let account = null
    let completed = false
    let paid = false
    let listFailure = false
    let revealRequests = 0

    await page.route('**/api/v1/auth/session', async route => {
      if (route.request().method() === 'DELETE') {
        account = null
        return route.fulfill({ status: 204 })
      }
      return account ? route.fulfill({ json: account }) : route.fulfill({ status: 401, json: {} })
    })
    await page.route('**/api/v1/me/cart', route => route.fulfill({ json: { items: [], revision: 'empty' } }))
    await page.route('**/api/v1/me/orders?*', route => {
      assert.equal(route.request().headers().authorization, 'Bearer ' + accessToken)
      if (listFailure) return route.fulfill({ status: 503, json: {} })
      const group = new URL(route.request().url()).searchParams.get('group')
      const items = (group === 'completed') === completed ? [{
        id: fakeOrder.orderId, orderNumber: fakeOrder.orderNumber,
        createdAt: fakeOrder.createdAt, grandTotal: fakeOrder.grandTotal, currency: 'IDR',
        status: completed ? 'Completed' : paid ? 'Processing' : 'Pending', paymentState: completed || paid ? 'Paid' : 'Expired',
        firstItem: fakeOrder.items[0], itemCount: 1,
      }] : []
      return route.fulfill({ json: { items, hasMore: false } })
    })
    await page.route(`**/api/v1/me/orders/${fakeOrder.orderId}`, route => {
      assert.equal(route.request().headers().authorization, 'Bearer ' + accessToken)
      const { orderAccessToken, ...detail } = fakeOrder
      return route.fulfill({ json: { ...detail, id: fakeOrder.orderId, status: 'Completed', paymentState: 'Paid', invoice: {number:'INV-ZTR-QA', status:'Ready', issuedAt:'2026-11-28T00:00:00Z', available:true},
        items: [{ ...detail.items[0], id: voucherItemId, kind: 'GameVoucher', fulfillmentStatus: 'Completed' }],
      } })
    })
    await page.route(`**/api/v1/me/orders/${fakeOrder.orderId}/invoice`, route => {
      assert.equal(route.request().headers().authorization, 'Bearer ' + accessToken)
      return route.fulfill({contentType:'application/pdf',body:'%PDF-1.4\n%%EOF\n'})
    })
    await page.route(`**/api/v1/me/orders/${fakeOrder.orderId}/items/${voucherItemId}/voucher-codes`, route => {
      assert.equal(route.request().headers().authorization, 'Bearer ' + accessToken)
      revealRequests++
      return route.fulfill({ json: { codes: ['SYNTHETIC-VOUCHER-QA'] } })
    })

    await page.route('**/api/v1/orders/lookup', async route => {
      const payload = route.request().postDataJSON()
      requests.push(payload)
      if (payload.orderNumber === 'ZTR-QA-LOGIN') {
        return route.fulfill({ json: {
          ...fakeOrder, orderNumber: 'ZTR-QA-LOGIN', paymentState: 'Paid',
          paymentStatus: 'Paid', status: 'Processing', hasFulfillmentIssue: true,
          items: ['Processing', 'Completed', 'Failed'].map((fulfillmentStatus, index) => ({
            id: 'synthetic-login-'+index, kind: 'TopUpLogin',
            productName: 'Synthetic Top Up '+index, variantName: 'QA package',
            fulfillmentStatus, quantity: 1, lineTotal: 25000,
          })),
        } })
      }
      if (payload.orderNumber === 'NO-MATCH') {
        return route.fulfill({ status: 404, contentType: 'application/json',
          body: JSON.stringify({ message: 'Order was not found for the supplied details.' }) })
      }
      if (payload.orderNumber === 'BACKEND-ERROR') {
        return route.fulfill({ status: 503, contentType: 'application/json',
          body: JSON.stringify({ message: 'temporary error' }) })
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fakeOrder) })
    })

    await page.goto(site + '/order-status?view=invoice', { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { name: 'Masuk untuk Melihat Pesanan' }).waitFor()
    assert.equal(await page.locator('#sos-order-number').count(), 0, 'guest lookup is a separate flow')
    assert.equal(await page.getByText('#ZTR-260906-1842').count(), 0, 'demo order must be absent')
    assert.equal(await page.getByText('PAID', { exact: true }).count(), 0, 'payment never pre-populated')
    assert.equal(requests.length, 0, 'no automatic lookup or PII request')
    // The guest lookup remains accessible by URL; the redundant account-page link was removed.
    await page.goto(site + '/order-status?guest=1')
    await page.getByRole('heading', { name: 'Cek Pesanan Tamu' }).waitFor()
    await page.locator('#sos-order-number').fill('NO-MATCH')
    await page.locator('#sos-contact').fill('synthetic@example.test')
    await page.getByRole('button', { name: 'Cek Status Pesanan' }).click()
    await page.getByRole('alert').getByText(/Pesanan tidak ditemukan/).waitFor()
    assert.equal(await page.getByText('Synthetic QA Voucher').count(), 0)

    await page.locator('#sos-order-number').fill('BACKEND-ERROR')
    await page.getByRole('button', { name: 'Cek Status Pesanan' }).click()
    await page.getByRole('alert').getByText(/Belum bisa mengambil status pesanan/).waitFor()
    assert.equal(await page.getByText('Synthetic QA Voucher').count(), 0)

    await page.locator('#sos-order-number').fill('ZTR-QA-VERIFY-2026')
    await page.getByRole('button', { name: 'Cek Status Pesanan' }).click()
    await page.getByRole('heading', { name: 'ZTR-QA-VERIFY-2026' }).waitFor()
    await page.getByText('Synthetic QA Voucher').waitFor()
    assert.equal(await page.getByText('synthetic-sensitive-token-must-not-render').count(), 0)
    assert.equal(requests.length, 3)
    assert.equal(requests[2].customerEmail, 'synthetic@example.test')
    assert.equal(requests[2].customerPhone, null)
    await page.getByRole('button', { name: /Cek Pesanan Lain/ }).click()
    assert.equal(await page.getByText('Synthetic QA Voucher').count(), 0)

    // Paid login top-ups must distinguish operator processing, completed
    // delivery, and support-required status without exposing account secrets.
    await page.locator('#sos-order-number').fill('ZTR-QA-LOGIN')
    await page.locator('#sos-contact').fill('synthetic@example.test')
    await page.getByRole('button', { name: 'Cek Status Pesanan' }).click()
    await page.getByText('Top up sedang diproses oleh Zetruv.', { exact: true }).waitFor()
    await page.getByText('Pesanan uji coba selesai. Tidak ada saldo game yang ditambahkan.', { exact: true }).waitFor()
    await page.getByText(/Top up memerlukan bantuan/).waitFor()
    assert.equal(await page.getByText('synthetic-sensitive-token-must-not-render').count(), 0)
    assert.equal(requests.length, 4)

    // A legacy query alias must not reveal seeded order details either.
    await page.goto(site + '/order-status?flow=account&view=completed')
    await page.getByRole('heading', { name: 'Masuk untuk Melihat Pesanan' }).waitFor()
    assert.equal(await page.getByText('Z3truv!Ancient#2026').count(), 0)

    // Merchandise catalog-backed draft cart: variants and price are provided
    // by a synthetic backend, never pre-seeded in frontend source.
    await page.route('**/api/v1/catalog/products/zetruv-gaming-jersey', async route => route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({
        id: 'bb000000-0000-4000-8000-000000000001', kind: 'Merchandise',
        name: 'Zetruv Gaming Jersey', slug: 'zetruv-gaming-jersey',
        description: 'Synthetic catalog description', isAvailable: true,
        soldQuantity: 0, rating: null, reviewCount: 0,
        images: [], thumbnailUrl: null,
        variants: [
          { id: 'bb000000-0000-4000-8000-000000000002', name: 'S', effectivePrice: 249000, isAvailable: true, stockQuantity: 5 },
          { id: 'bb000000-0000-4000-8000-000000000003', name: 'L', effectivePrice: 269000, isAvailable: true, stockQuantity: 3 },
        ],
      }),
    }))
    await page.goto(site + '/merchandise/zetruv-gaming-jersey')
    await page.getByRole('heading', { name: 'Zetruv Gaming Jersey' }).waitFor()
    await page.locator('.physical-size-options').getByRole('button', { name: /L · Rp269.000/ }).click()
    await page.getByRole('button', { name: 'Simpan Draf Keranjang' }).click()
    await page.getByRole('status').getByText(/disimpan ke keranjang/).waitFor()
    assert.equal(await page.locator('.nav-cart-count').first().innerText(), '1')
    await page.getByRole('button', { name: 'Lihat Keranjang' }).click()
    await page.waitForURL('**/cart?flow=physical')
    await page.getByText('Varian L').waitFor()
    await page.getByRole('button', { name: 'Masuk untuk Checkout' }).waitFor()
    assert.equal(await page.getByText('Checkout Merchandise Belum Aktif').count(), 1)
    const physical = await page.evaluate(() => JSON.parse(sessionStorage.getItem('zetruv-physical-cart-v1') || 'null'))
    assert.equal(physical.size, 'L')
    assert.equal(physical.price, 269000)
    assert.equal(physical.qty, 1)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    assert.ok(overflow <= 2, device + ' horizontal overflow: ' + overflow)

    await page.route('**/api/v1/auth/login', route => {
      account = { accessToken, customer, expiresAt: '2099-01-01T00:00:00Z' }
      return route.fulfill({ json: account })
    })
    await page.getByRole('button', { name: 'Masuk untuk Checkout' }).click()
    const login = page.getByRole('dialog', { name: 'Masuk' })
    await login.locator('input[name="email"]').fill('synthetic@example.test')
    await login.locator('input[name="password"]').fill('synthetic-only-not-a-credential')
    await login.getByRole('button', { name: 'Masuk', exact: true }).click()
    await page.waitForURL('**/checkout?flow=physical')
    await page.getByText('Belum Bisa Diproses').waitFor()
    assert.ok(await page.evaluate(() => Boolean(sessionStorage.getItem('zetruv-physical-cart-v1'))))

    // Authenticated orders restore across loads without falling back to guest tracking.
    await page.goto(site + '/order-status')
    await page.getByRole('heading', { name: fakeOrder.orderNumber }).waitFor()
    // Payment and fulfillment are independently visible.
    assert.equal(await page.locator('.customer-order-card__state').count(), 2)
    await page.getByText('Sesi Pembayaran Kedaluwarsa', { exact: true }).waitFor()
    assert.equal(await page.locator('#sos-order-number').count(), 0)
    const orderOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    assert.ok(orderOverflow <= 2, device + ' order page horizontal overflow: ' + orderOverflow)
    assert.equal(await page.getByRole('button', { name: 'Perbarui', exact: true }).count(), 1)
    assert.equal(await page.locator('.account-sidebar').isVisible(), device === 'desktop')
    if (device === 'desktop') { for (const key of ['account','orders','addresses','favorites']) assert.equal(await page.locator('.account-sidebar [data-nav-key='+key+']').isVisible(), true) }
    paid = true
    await page.getByRole('button', { name: 'Perbarui', exact: true }).click()
    await page.locator('.customer-order-card__state').getByText('Dibayar', { exact: true }).waitFor()
    await page.locator('.customer-order-card__state').getByText('Diproses', { exact: true }).waitFor()
    listFailure = true
    await page.reload()
    await page.getByRole('heading', { name: 'Pesanan Belum Bisa Dimuat' }).waitFor()
    assert.equal(await page.getByRole('heading', { name: fakeOrder.orderNumber }).count(), 0)
    listFailure = false
    await page.getByRole('button', { name: 'Coba Lagi' }).click()
    await page.getByRole('heading', { name: fakeOrder.orderNumber }).waitFor()
    completed = true
    await page.reload()
    await page.getByRole('heading', { name: 'Belum Ada Pesanan Aktif' }).waitFor()
    await page.getByRole('link', { name: 'Selesai', exact: true }).click()
    await page.getByRole('link', { name: 'Lihat detail ' + fakeOrder.orderNumber }).click()
    await page.getByRole('heading', { name: 'Detail Pesanan' }).waitFor()
    await page.getByText('Dibayar', { exact: true }).waitFor()
    // Native PDF viewer is browser-specific; verify preview opens synchronously and navigates to a PDF blob, not an attachment download.
    await page.evaluate(() => {
      window.invoicePreviewProbe = { opened: false, url: null }
      window.savedInvoiceOpen = window.open
      window.open = (target, name) => {
        window.invoicePreviewProbe.opened = target === 'about:blank' && name === '_blank'
        return { opener: window, closed: false, location: { replace: url => { window.invoicePreviewProbe.url = url } }, close() {} }
      }
    })
    await page.getByRole('button',{name:'Lihat Invoice',exact:true}).click()
    await page.waitForFunction(()=>window.invoicePreviewProbe.url?.startsWith('blob:'))
    const preview = await page.evaluate(async()=>{
      const {opened,url}=window.invoicePreviewProbe
      const response=await fetch(url)
      window.open=window.savedInvoiceOpen
      return {opened,type:response.headers.get('content-type'),body:await response.text()}
    })
    assert.equal(preview.opened,true)
    assert.equal(preview.type,'application/pdf')
    assert.ok(preview.body.startsWith('%PDF-'))
    assert.equal(await page.getByRole('button',{name:'Lihat Invoice',exact:true}).isEnabled(),true)
    const [download] = await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Unduh Invoice PDF'}).click()])
    assert.equal(download.suggestedFilename(),'INV-ZTR-QA.pdf')
    assert.equal(await download.failure(),null)
    assert.equal(revealRequests, 0)
    await page.getByRole('button', { name: 'Tampilkan Kode Voucher' }).click()
    await page.getByText('SYNTHETIC-VOUCHER-QA').waitFor()
    assert.equal(revealRequests, 1)
    assert.equal(requests.length, 4, 'account flow must not use guest lookup')
    await page.route(`**/api/v1/me/orders/${fakeOrder.orderId}`, route => route.fulfill({ status: 404, json: {} }))
    await page.getByRole('button', { name: 'Perbarui Status' }).click()
    await page.getByRole('heading', { name: 'Pesanan Tidak Ditemukan' }).waitFor()
    assert.equal(await page.getByText('SYNTHETIC-VOUCHER-QA').count(), 0)
    console.log('PASS:', device, 'guest lookup, authenticated active/completed and detail, invoice preview and download, voucher reveal, retry, unavailable order, merchandise regression')
    await ctx.close()
  }
} finally {
  await browser.close()
}
