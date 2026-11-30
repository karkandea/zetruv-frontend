import assert from 'node:assert/strict'
import {test} from 'node:test'
import {groupGameProducts} from './gameDiscovery.js'
const product=(id,kind,gameSlug,extra={})=>({id,slug:id,kind,gameSlug,gameName:gameSlug, name:id,minPrice:1000,maxPrice:2000,isAvailable:true,...extra})
test('one game card per category: singleton direct and multiple listing',()=>{
 for(const kind of ['Joki','GameItem','TopUpGame','TopUpLogin']){
  const items=[product('one',kind,'solo'),product('two',kind,'many'),product('three',kind,'many'),product('three',kind,'many'),product('other','Merchandise','many')]
  const cards=groupGameProducts(items,kind)
  assert.equal(cards.length,2);assert.equal(cards[0].productCount,1);assert.ok(cards[0].browseHref.includes('/product/'))
  assert.equal(cards[1].productCount,2);assert.equal(cards[1].browseHref,'/game/many?kind='+kind)
 }
})
test('stock status is not publication count; standalone product is retained',()=>{
 const cards=groupGameProducts([product('a','GameItem','g',{isAvailable:false}),product('b','GameItem','g',{minPrice:3000}),product('c','GameItem',null)],'GameItem')
 assert.equal(cards[0].productCount,2);assert.equal(cards[0].minPrice,3000);assert.equal(cards[0].isAvailable,true);assert.equal(cards[1].id,'c')
 assert.equal(groupGameProducts([],'Joki').length,0)
})
