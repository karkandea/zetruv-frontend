import test from 'node:test'
import assert from 'node:assert/strict'
import {
  clearPhysicalCheckoutAttempt,
  preservePhysicalCheckoutAttempt,
  readPhysicalCheckoutAttempt,
} from './physicalCheckoutAttempt.js'

function storage() {
  const values = new Map()
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  }
}

const uuid = 'c2c31f04-3e20-4b8f-8e31-58a6bff901e3'

test('checkout attempt persists only opaque idempotency key and method code', () => {
  const store = storage()
  const result = preservePhysicalCheckoutAttempt(uuid, 'MIDTRANS_OTHER_QRIS', store)
  assert.deepEqual(result, { key: uuid, methodCode: 'MIDTRANS_OTHER_QRIS' })
  assert.deepEqual(readPhysicalCheckoutAttempt(store), result)
  const raw = store.getItem('zetruv-physical-checkout-attempt-v1')
  assert.equal(raw.includes('accessToken'), false)
  assert.equal(raw.includes('email'), false)
})

test('a different pending attempt cannot overwrite the current one', () => {
  const store = storage()
  preservePhysicalCheckoutAttempt(uuid, 'MIDTRANS_OTHER_QRIS', store)
  assert.throws(
    () => preservePhysicalCheckoutAttempt('8c3f3c20-c4a4-4a73-9bb2-c0a10f40d203', 'MIDTRANS_GOPAY', store),
    /harus dipulihkan/,
  )
})

test('invalid UUID and method codes are rejected', () => {
  const store = storage()
  assert.throws(() => preservePhysicalCheckoutAttempt('not-a-guid', 'QRIS', store))
  assert.throws(() => preservePhysicalCheckoutAttempt(uuid, 'qris', store))
})

test('clear removes the pending attempt', () => {
  const store = storage()
  preservePhysicalCheckoutAttempt(uuid, 'MIDTRANS_OTHER_QRIS', store)
  clearPhysicalCheckoutAttempt(store)
  assert.equal(readPhysicalCheckoutAttempt(store), null)
})

test('Buy Now recovery remembers the source without changing legacy cart attempts', () => {
  const store = storage()
  const result = preservePhysicalCheckoutAttempt(uuid, 'MIDTRANS_OTHER_QRIS', store, 'buyNow')
  assert.equal(result.source, 'buyNow')
  assert.deepEqual(readPhysicalCheckoutAttempt(store), result)
  assert.throws(() => preservePhysicalCheckoutAttempt(uuid, 'MIDTRANS_OTHER_QRIS', store))
})
