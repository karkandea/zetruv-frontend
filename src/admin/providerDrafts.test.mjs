import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeProviderDrafts } from './providerDrafts.js'
const row=(code,sku)=>({providerCode:code,nicknameCheckEnabled:false,mappingActive:true,skus:{x:{providerSku:sku,mappingActive:true}}})
test('save game retains unsaved SKU and other game changes',()=>{
 const baseline={a:row('A','X'),b:row('B','Y')}, old={a:row('A2','X2'),b:row('B2','Y2')}, fresh={a:row('A2','X'),b:row('B','Y')}
 assert.deepEqual(mergeProviderDrafts(fresh,old,baseline,'a'),old)
})
test('save SKU keeps unrelated game fields and takes authoritative server result',()=>{
 const baseline={a:row('A','X')}, old={a:row('A2','X2')}, fresh={a:row('A','X2-normalized')}
 assert.deepEqual(mergeProviderDrafts(fresh,old,baseline,'a','x'),{a:row('A2','X2-normalized')})
})
