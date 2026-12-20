import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readRememberedEmail, updateRememberedEmail } from './rememberedEmail.js'

function fakeStorage() {
  const items = new Map()
  return { items, getItem: key => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value), removeItem: key => items.delete(key) }
}

test('email preference is opt-in and stores only the email', () => {
  const storage = fakeStorage()
  assert.equal(readRememberedEmail(storage), '')
  updateRememberedEmail('user@example.com', false, storage)
  assert.equal(storage.items.size, 0)
  updateRememberedEmail(' user@example.com ', true, storage)
  assert.deepEqual([...storage.items.values()], ['user@example.com'])
  assert.equal(readRememberedEmail(storage), 'user@example.com')
})

test('replaces remembered email or clears it on opt-out', () => {
  const storage = fakeStorage()
  updateRememberedEmail('first@example.com', true, storage)
  updateRememberedEmail('second@example.com', true, storage)
  assert.equal(readRememberedEmail(storage), 'second@example.com')
  updateRememberedEmail('', false, storage)
  assert.equal(readRememberedEmail(storage), '')
  assert.equal(storage.items.size, 0)
})

test('does not save invalid email or break when storage is unavailable', () => {
  const storage = fakeStorage()
  updateRememberedEmail('not-an-email', true, storage)
  assert.equal(storage.items.size, 0)
  const blocked = { getItem() { throw Error('blocked') }, setItem() { throw Error('blocked') }, removeItem() { throw Error('blocked') } }
  assert.equal(readRememberedEmail(blocked), '')
  assert.doesNotThrow(() => updateRememberedEmail('user@example.com', true, blocked))
  assert.doesNotThrow(() => updateRememberedEmail('', false, blocked))
})
