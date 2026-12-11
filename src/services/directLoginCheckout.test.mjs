import test from 'node:test'
import assert from 'node:assert/strict'
import { saveDirectLoginCheckout, readDirectLoginCheckout, clearDirectLoginCheckout } from './directLoginCheckout.js'
const fixture={productId:'c2000000-0000-0000-0000-000000000001',variantId:'d4000000-0000-0000-0000-000000000001',productSlug:'efootball-mobile',productKind:'TopUpLogin',fulfillmentMethod:'MANUAL_LOGIN',unitPrice:18000,regularPrice:20000,quantity:2,maxQuantity:5}
function makeStorage(){const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),m}}
test('only selected package survives reload and credentials are never saved',()=>{const storage=makeStorage();storage.setItem('zetruv-cart-v1','original cart');saveDirectLoginCheckout({...fixture,password:'never-save',loginCredentials:{email:'secret'},accountFields:{password:'secret'}},storage);const item=readDirectLoginCheckout(storage);assert.equal(item.quantity,2);assert.equal(item.variantId,fixture.variantId);assert.equal(storage.getItem('zetruv-cart-v1'),'original cart');assert.ok(!JSON.stringify(item).includes('secret'));assert.ok(!JSON.stringify(item).includes('never-save'));clearDirectLoginCheckout(storage);assert.equal(readDirectLoginCheckout(storage),null);assert.equal(storage.getItem('zetruv-cart-v1'),'original cart')})
test('invalid product or quantities fail closed',()=>{const storage=makeStorage();for(const change of [{quantity:6},{quantity:0},{unitPrice:0},{productKind:'GameAccount'},{variantId:'bad'}])assert.throws(()=>saveDirectLoginCheckout({...fixture,...change},storage));assert.equal(readDirectLoginCheckout(storage),null)})
test('corrupt or expired draft never falls back to cart',()=>{const storage=makeStorage();saveDirectLoginCheckout(fixture,storage);const k=[...storage.m.keys()][0];storage.setItem(k,JSON.stringify({item:fixture,expiresAt:1}));assert.equal(readDirectLoginCheckout(storage),null);storage.setItem(k,'bad-json');assert.equal(readDirectLoginCheckout(storage),null)})
test('UID direct checkout keeps selected item and destination separate from cart',()=>{
 const storage=makeStorage();storage.setItem('zetruv-cart-v1','original cart');
 const uid={...fixture,productKind:'TopUpGame',fulfillmentMethod:'AUTO_ID',quantity:1,accountFields:{userId:'12345',zone:'1234'}};
 saveDirectLoginCheckout(uid,storage);
 const item=readDirectLoginCheckout(storage);
 assert.deepEqual(item.accountFields,{userId:'12345',zone:'1234'});
 assert.equal(item.cartKey,'direct-uid:'+uid.variantId);
 assert.equal(storage.getItem('zetruv-cart-v1'),'original cart');
 assert.throws(()=>saveDirectLoginCheckout({...uid,quantity:2},storage));
 assert.throws(()=>saveDirectLoginCheckout({...uid,accountFields:{}},storage));
})
