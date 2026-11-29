import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const api='https://api-dev.zetruv.com/api/v1/catalog/products/'
const site=process.env.QA_SITE||'http://127.0.0.1:4185'
const cases=[
 ['joki','demo-joki-mlbb-epic-ke-legend'],
 ['item','demo-game-item-grandmaster-sprinkler'],
 ['voucher','google-play-gift-code']
]
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
try {
for(const width of [320,390,820,1440]){
 const ctx=await browser.newContext({viewport:{width,height:900}})
 const page=await ctx.newPage()
 for(const [kind,slug] of cases){
  const actual=await (await fetch(api+slug)).json()
  let mode='actual'
  await page.route('**/api/v1/catalog/products/'+slug,r=>{
   const p=structuredClone(actual)
   if(mode==='available'){
    p.isAvailable=true
    const v={...p.variants[0],isAvailable:true,stockQuantity:5,iconUrl: p.thumbnailUrl || p.game?.imageUrl}
    p.variants=[v,{...v,id:'qa-second-'+slug,name:'QA second package',price:25000,effectivePrice:25000}]
    p.description='QA product description';p.shortDescription='QA introduction'
   }
   return r.fulfill({json:p})
  })
  const url=site+'/product/'+kind+'/'+slug
  await page.goto(url)
  await page.locator('.special-product-grid button').first().waitFor()
  const polished=kind!=='voucher'
  assert.equal(await page.locator('.special-product-shell--polished').count(),polished?1:0)
  if(polished){
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))
   assert.equal(await page.locator('.special-product-breadcrumb').count(),1)
   assert.ok(await page.locator('.special-product-packages').evaluate(e=>getComputedStyle(e).minHeight==='0px'))
   if(!actual.isAvailable){assert.equal(await page.locator('.special-mobile-cart,.special-product-summary').count(),0);assert.ok(await page.locator('.special-product-grid button').first().isDisabled())}
   mode='available';await page.reload();await page.locator('.special-product-grid button').nth(1).waitFor()
   await page.locator('.special-product-grid button').nth(1).click()
   assert.equal(await page.locator('.special-product-grid button').nth(1).getAttribute('aria-pressed'),'true')
   assert.equal(await page.locator('.special-package-check').count(),1)
   assert.match(await page.locator('.special-summary-total strong').innerText(),/25.000/)
   assert.ok(await page.locator('.special-product-description').isVisible())
   assert.equal(await page.locator('.special-product-summary').evaluate(e=>getComputedStyle(e).position),width>850?'sticky':'static')
   assert.equal(await page.locator('.special-mobile-cart').isVisible(),width<=850)
   if(width<=850)assert.match(await page.locator('.special-mobile-cart__row strong').innerText(),/25.000/)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))
   if(width===390||width===1440){await page.locator('.special-product-shell img').evaluateAll(async imgs=>{for(const i of imgs)i.loading='eager';await Promise.all(imgs.map(i=>i.decode().catch(()=>{}))) });await page.screenshot({path:'/tmp/zetruv-pdp-polish-'+kind+'-'+width+'.jpg',type:'jpeg',quality:60})}
   await page.locator('.special-product-actions .special-secondary').click()
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('zetruv-cart-v1')||'[]').some(x=>x.variantId.startsWith('qa-second-')))
   await page.evaluate(()=>localStorage.removeItem('zetruv-cart-v1'))
  }
  await page.unroute('**/api/v1/catalog/products/'+slug)
 }
 console.log('PASS',width,'Joki/Item actual availability, selection, total, mobile bar, guest cart, Voucher scope')
 await ctx.close()
}
}finally{await browser.close()}
