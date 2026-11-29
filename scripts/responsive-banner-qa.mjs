import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const api='https://api-dev.zetruv.com/api/v1'
const get=async path=>{const r=await fetch(api+path);assert.ok(r.ok,path);return r.json()}
const home=await get('/homepage')
assert.ok(home.heroes.length>=2)
const cases=[
 ['/product/mobile-legends','mobile-legends','.pdp-hero-image'],
 ['/product/genshin-impact/login','genshin-impact','.pdp-hero-image'],
 ['/product/joki/demo-joki-mlbb-epic-ke-legend','demo-joki-mlbb-epic-ke-legend','.special-product-hero__background'],
 ['/product/item/demo-game-item-grandmaster-sprinkler','demo-game-item-grandmaster-sprinkler','.special-product-hero__background'],
 ['/product/voucher/google-play-gift-code','google-play-gift-code','.special-product-hero__background']
]
const desktop=home.heroes.find(h=>h.title.includes('Championship')).imageUrl
const mobile=home.heroes.find(h=>h.title.includes('Championship')).mobileImageUrl
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
try {
for(const width of [390,1440]){
 const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'})
 const page=await ctx.newPage()
 let missing=false
 await ctx.route('**/api/v1/homepage',r=>r.fulfill({json:{...home,heroes:home.heroes.map(h=>({...h,mobileImageUrl:missing?null:h.mobileImageUrl}))}}))
 const site=process.env.QA_SITE||'http://127.0.0.1:4186'
 async function verify(loc,expected){await loc.waitFor();await loc.evaluate(async img=>{await img.decode()});assert.equal(await loc.evaluate(img=>img.currentSrc),expected)}
 await page.goto(site)
 for(const [i,h] of home.heroes.entries())await verify(page.locator('.homepage-hero-card__art').nth(i),width<=600?h.mobileImageUrl:h.imageUrl)
 if(width<=600){
  missing=true;await page.reload()
  await page.locator('.homepage-hero-card__art').first().waitFor()
  assert.ok(await page.locator('.homepage-hero-card__art').first().evaluate(img=>img.currentSrc.startsWith('data:image/gif')))
 }
 for(const [path,slug,selector] of cases){
  const data=await get('/catalog/products/'+slug)
  await ctx.route('**/api/v1/catalog/products/'+slug,r=>r.fulfill({json:{...data,heroDesktopUrl:desktop,heroMobileUrl:mobile}}))
  await page.goto(site+path);await verify(page.locator(selector).first(),width<=700?mobile:desktop)
 }
 console.log('PASS',width,'homepage currentSrc, missing mobile no desktop fallback, TopUp ID/Login, Joki, Item and Voucher artwork')
 await ctx.close()
}
}finally{await browser.close()}
