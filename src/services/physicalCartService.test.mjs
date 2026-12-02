import test from 'node:test'
import assert from 'node:assert/strict'
import {
  addPhysicalCartItem, savePhysicalBuyNow, readPhysicalBuyNow, clearPhysicalBuyNow,
  clearPhysicalCart,
  getPhysicalCartItemCount,
  getPhysicalCartSubtotal,
  readPhysicalCart,
  removePhysicalCartItem,
  removePurchasedPhysicalCartItems,
  updatePhysicalCartQuantity,
} from './physicalCartService.js'

function storage(seed = {}) {
  const values = new Map(Object.entries(seed))
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  }
}

const jersey = (variantId, extra = {}) => ({
  variantId, productId: 'product-1', slug: 'zetruv-jersey',
  name: 'Zetruv Jersey', size: 'M', qty: 1, price: 249000,
  image: '/jersey.webp', stockQuantity: 5, ...extra,
})

test('same SKU merges quantity and different variants remain separate', () => {
  const store = storage()
  addPhysicalCartItem(jersey('variant-m'), store)
  addPhysicalCartItem(jersey('variant-m', { qty: 2 }), store)
  addPhysicalCartItem(jersey('variant-l', { size: 'L' }), store)
  const items = readPhysicalCart(store)
  assert.equal(items.length, 2)
  assert.equal(items.find(x => x.variantId === 'variant-m').qty, 3)
  assert.equal(items.find(x => x.variantId === 'variant-l').qty, 1)
  assert.equal(getPhysicalCartItemCount(items), 4)
  assert.equal(getPhysicalCartSubtotal(items), 996000)
})

test('quantity is clamped to current stock and can be removed', () => {
  const store = storage()
  addPhysicalCartItem(jersey('variant-m', { qty: 4 }), store)
  updatePhysicalCartQuantity('variant-m', 99, store)
  assert.equal(readPhysicalCart(store)[0].qty, 5)
  removePhysicalCartItem('variant-m', store)
  assert.deepEqual(readPhysicalCart(store), [])
})

test('legacy single-item cart is preserved but marked for re-selection', () => {
  const store = storage({
    'zetruv-physical-cart-v1': JSON.stringify({
      slug: 'old-static-jersey', name: 'Old Jersey', size: 'M',
      qty: 1, price: 100000, image: '/old.webp',
    }),
  })
  const items = readPhysicalCart(store)
  assert.equal(items.length, 1)
  assert.equal(items[0].needsReadd, true)
  assert.equal(items[0].variantId, null)
  assert.equal(store.getItem('zetruv-physical-cart-v1'), null)
})

test('clearing cart removes all items', () => {
  const store = storage()
  addPhysicalCartItem(jersey('variant-m'), store)
  clearPhysicalCart(store)
  assert.deepEqual(readPhysicalCart(store), [])
})


test('initial add is capped by available stock', () => {
  const store = storage()
  addPhysicalCartItem(jersey('variant-m', { qty: 9, stockQuantity: 2 }), store)
  assert.equal(readPhysicalCart(store)[0].qty, 2)
})

test('confirmed order removes purchased quantities without dropping later additions', () => {
  const store = storage()
  addPhysicalCartItem(jersey('variant-m', { qty: 4 }), store)
  addPhysicalCartItem(jersey('variant-l', { size: 'L' }), store)
  removePurchasedPhysicalCartItems([{ productVariantId: 'variant-m', quantity: 2 }], store)
  assert.deepEqual(readPhysicalCart(store).map(x => [x.variantId, x.qty]), [['variant-m', 2], ['variant-l', 1]])
})

test('Buy Now draft is isolated from the existing cart including the same SKU', () => {
  const store = storage()
  addPhysicalCartItem(jersey('variant-m', { qty: 3 }), store)
  addPhysicalCartItem(jersey('variant-l'), store)
  savePhysicalBuyNow(jersey('variant-m'), store)
  assert.deepEqual(readPhysicalBuyNow(store).map(x => [x.variantId, x.qty]), [['variant-m', 1]])
  clearPhysicalBuyNow(store)
  assert.deepEqual(readPhysicalBuyNow(store), [])
  assert.deepEqual(readPhysicalCart(store).map(x => [x.variantId, x.qty]), [['variant-m', 3], ['variant-l', 1]])
  assert.throws(() => savePhysicalBuyNow(jersey('variant-m', { stockQuantity: 0 }), store))
})
