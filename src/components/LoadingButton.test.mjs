import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import LoadingButton from './LoadingButton.js'

const render = (props, ...children) => renderToStaticMarkup(createElement(LoadingButton, props, ...children))

test('idle buttons preserve native attributes and do not show spinner', () => {
  const html = render({ type: 'submit', className: 'auth-submit' }, 'Masuk')
  assert.match(html, /type="submit"/)
  assert.match(html, /class="auth-submit"/)
  assert.match(html, />Masuk<\/button>/)
  assert.doesNotMatch(html, /disabled|aria-busy|zetruv-button__spinner/)
})
test('pending buttons retain their label and are disabled and busy', () => {
  const html = render({ loading: true, type: 'submit', className: 'auth-submit' }, createElement('span', null, 'Masuk'))
  assert.match(html, /disabled=""/)
  assert.match(html, /aria-busy="true"/)
  assert.match(html, /aria-label="Masuk"/)
  assert.match(html, /zetruv-button__loading-content/)
  assert.match(html, /zetruv-button__spinner/)
})
test('non-pending disabled buttons do not appear to load', () => {
  const html = render({ disabled: true }, 'Bayar')
  assert.match(html, /disabled=""/)
  assert.doesNotMatch(html, /aria-busy|zetruv-button__spinner/)
})
test('icon-only pending buttons preserve their explicit accessible name', () => {
  const html = render({ loading: true, 'aria-label': 'Tambah ke keranjang' }, createElement('svg', { 'aria-hidden': true }))
  assert.match(html, /aria-label="Tambah ke keranjang"/)
  assert.match(html, /zetruv-button__spinner/)
})
