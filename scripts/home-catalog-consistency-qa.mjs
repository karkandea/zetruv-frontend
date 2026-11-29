import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
const site=process.env.QA_SITE||'http://127.0.0.1:4188'
const api='https://api-dev.zetruv.com/api/v1'
const home=await (await fetch(api+'/homepage')).json()
try {
 for(const width of [390,1440]){
 const ctx=await browser.newContext({viewport:{width,height:900}})
 let total=10,fail=false,accountMode='empty'
 await ctx.route('**/api/v1/homepage',route=>{
  if(fail)return route.fulfill({status:503,json:{message:'unavailable'}})
  const data=structuredClone(home)
  data.gameCounts={topUpGames:total,itemGames:total,topUpLoginGames:total,popularGames:total}
  for(const key of ['topUpGames','itemGames','topUpLoginGames']){
   const seed=data[key][0]
   data[key]=Array.from({length:Math.min(total,10)},(_,i)=>({...seed,game:{...seed.game,id:key+i,slug:key+i,name:'QA Game '+i}}))
  }
  data.popularGames=Array.from({length:Math.min(total,10)},(_,i)=>({...home.popularGames[0],id:'qa-pop-'+i,slug:'qa-pop-'+i,name:'QA Popular '+i}))
  data.gameAccounts=[]
  return route.fulfill({json:data})
 })
 let kindRequests=0
 await ctx.route('**/api/v1/catalog/games?*',r=>{
  assert.equal(new URL(r.request().url()).searchParams.get('kind'),'GameAccount');kindRequests++
  return accountMode==='error'?r.fulfill({status:503,json:{message:'unavailable'}}):r.fulfill({json:accountMode==='one'?[{id:'qa-game',name:'QA Account Game',slug:'qa-account-game',publisher:'QA Publisher'}]:[]})
 })
 const page=await ctx.newPage()
 for(const n of [9,10,11]){
  total=n;await page.goto(site)
  await page.locator('a.featured-game').nth(Math.min(n,10)-1).waitFor()
  assert.equal(await page.locator('.discovery-section header a').count(),n>10?3:0)
  assert.equal(await page.locator('.featured-games__all').count(),n>10?1:0)
  const grid=page.locator('.featured-games__grid')
  assert.equal(await grid.evaluate(el=>el.scrollWidth>el.clientWidth+1),n>10)
  if(n>10){await grid.evaluate(el=>el.scrollLeft=99999);await page.waitForTimeout(350);assert.ok(await grid.evaluate(el=>Math.abs(el.scrollLeft-(el.scrollWidth-el.clientWidth))<=2))}
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))
  assert.equal(await page.locator('.homepage-accounts .account-catalog-empty').count(),1)
  assert.equal(await page.locator('.homepage-accounts__header>a').count(),0)
 }
 fail=true;await page.goto(site);await page.locator('.homepage-accounts .account-catalog-empty[role=alert]').waitFor()
 fail=false;await page.locator('.homepage-accounts .account-catalog-empty button').click();await page.locator('.homepage-accounts .account-catalog-empty[role=status]').waitFor()
 await page.goto(site+'/game-accounts');await page.locator('.account-catalog-empty[role=status]').waitFor()
 assert.equal(await page.locator('.account-browse-grid .search-game-card').count(),0)
 accountMode='error';await page.reload();await page.locator('.account-catalog-empty[role=alert]').waitFor()
 accountMode='one';await page.locator('.account-catalog-empty button').click();await page.locator('.account-browse-grid .search-game-card').first().waitFor()
 assert.equal(await page.locator('.account-browse-grid .search-game-card').count(),1);assert.ok(kindRequests>=3)
 console.log('PASS',width,'9/10/11, static/scroll, account empty/error/retry, filtered game API')
 await ctx.close()
 }
}finally{await browser.close()}
