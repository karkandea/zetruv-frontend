import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
const site='http://127.0.0.1:4178'
const game={id:'qa-game',name:'QA Game',slug:'qa-game',publisher:'QA Publisher',imageUrl:null}
const services=[{kind:'TopUpGame',productCount:1,productSlug:'qa-topup'},{kind:'TopUpLogin',productCount:1,productSlug:'qa-login'},{kind:'GameItem',productCount:2,productSlug:null}]
const product={id:'qa-topup',name:'QA Game',slug:'qa-topup',kind:'TopUpGame',fulfillmentMethod:'AUTO_ID',requiresGameAccountValidation:true,game,category:{name:'Top Up Games'},isAvailable:true,variants:[{id:'qa-variant',name:'100 QA Coins',price:10000,effectivePrice:10000,isAvailable:true}],images:[],inputFields:[{key:'userid',label:'User ID',scope:'AccountValidation',type:'Text',isRequired:true}],availableCategories:services}
try{
 for(const width of [390,820,1440]){
  const ctx=await browser.newContext({viewport:{width,height:900}})
  await ctx.addInitScript(()=>localStorage.setItem('zetruv-navbar-language','id'))
  let requested=null
  await ctx.route('**/api/v1/homepage',r=>r.fulfill({json:{heroes:[],serviceCategories:[],popularGames:[],joki:[],gameAccounts:[],merchandise:[],latestArticles:[],topUpGames:[{game,service:services[0]}],itemGames:[{game,service:services[2]}],topUpLoginGames:[{game,service:services[1]}]}}))
  await ctx.route('**/api/v1/catalog/products/qa-topup',r=>r.fulfill({json:product}))
  await ctx.route('**/api/v1/catalog/products?*',r=>{requested=new URL(r.request().url()).searchParams;return r.fulfill({json:{items:[{id:'qa-item1',name:'QA Item One',slug:'qa-item-one',kind:'GameItem',gameName:game.name,gameSlug:game.slug,minPrice:15000,isAvailable:true},{id:'qa-item2',name:'QA Item Two',slug:'qa-item-two',kind:'GameItem',gameName:game.name,gameSlug:game.slug,minPrice:20000,isAvailable:true}],totalPages:1,totalItems:2}})})
  await ctx.route('**/api/v1/catalog/products/*/reviews?*',r=>r.fulfill({json:{items:[],totalItems:0}}))
  const page=await ctx.newPage()
  await page.goto(site)
  const top=page.locator('.discovery-section--TopUpGame'),item=page.locator('.discovery-section--GameItem'),login=page.locator('.discovery-section--TopUpLogin')
  await top.locator('a.discovery-game-tile').first().waitFor()
  assert.equal(await top.locator('.discovery-game-tile').count(),1)
  assert.equal(await item.locator('.discovery-game-tile').getAttribute('href'),'/game/qa-game?kind=GameItem')
  assert.equal(await login.locator('.discovery-game-tile').getAttribute('href'),'/product/qa-login/login')
  const ib=await item.boundingBox(),lb=await login.boundingBox()
  assert.ok(width>600 ? Math.abs(ib.y-lb.y)<2 && lb.x>ib.x : lb.y>ib.y)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))
  await top.locator('.discovery-game-tile').click()
  await page.locator('.game-service-tabs').waitFor()
  assert.equal(await page.locator('.game-service-tabs [aria-current=page]').innerText(),'Top Up Games')
  assert.equal(await page.locator('.game-service-tabs a').count(),2)
  assert.equal(await page.locator('.game-service-tabs a').filter({hasText:'Top Up Login'}).getAttribute('href'),'/product/qa-login/login')
  await page.locator('.game-service-tabs a').filter({hasText:'Item Games'}).click()
  await page.locator('.discovery-list__product').nth(1).waitFor()
  assert.equal(requested.get('game'),'qa-game')
  assert.equal(requested.get('kind'),'GameItem')
  assert.equal(await page.locator('.discovery-list__product').count(),2)
  assert.equal(await page.locator('.discovery-list__product').first().getAttribute('href'),'/product/item/qa-item-one')
  console.log('PASS',width,'homepage grouping, responsive pair, cross-category chips and exact game/kind list')
  await ctx.close()
 }
}finally{await browser.close()}
