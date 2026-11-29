import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
const site=process.env.QA_SITE||'http://127.0.0.1:4178'
try{
 const resp=await fetch('https://api-dev.zetruv.com/api/v1/homepage');assert.ok(resp.ok)
 const home=await resp.json();assert.ok(home.popularGames.length)
 for(const width of [320,390,820,1440]){
  const ctx=await browser.newContext({viewport:{width,height:900},hasTouch:width<600})
  await ctx.addInitScript(()=>localStorage.setItem('zetruv-navbar-language','id'))
  let mode='actual'
  await ctx.route('**/api/v1/homepage',r=>{
   const data=structuredClone(home)
   if(mode==='dense')data.popularGames=Array.from({length:11},(_,i)=>({...home.popularGames[i%home.popularGames.length],id:'qa-'+i,slug:'qa-game-'+i,name:'QA Game '+i}))
   if(mode==='empty')data.popularGames=[]
   data.gameCounts={...data.gameCounts,popularGames:data.popularGames.length}
   return r.fulfill({json:data})
  })
  const page=await ctx.newPage();await page.goto(site)
  const cards=page.locator('a.featured-game')
  await cards.first().waitFor()
  const decline=page.getByRole('button',{name:/Decline All|Tolak Semua/i});if(await decline.isVisible())await decline.click()
  assert.equal(await cards.count(),home.popularGames.length)
  assert.deepEqual(await cards.evaluateAll(es=>es.map(e=>e.getAttribute('href'))),home.popularGames.map(x=>'/game/'+encodeURIComponent(x.slug)))
  assert.equal(await page.locator('.featured-games__all').count(),home.popularGames.length>10?1:0)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))
  const grid=page.locator('.featured-games__grid')
  await grid.scrollIntoViewIfNeeded()
  await grid.locator('img').evaluateAll(async imgs=>{for(const img of imgs)img.loading='eager';await Promise.all(imgs.map(i=>i.decode().catch(()=>{})))})
  assert.ok(await cards.first().locator('.featured-game__publisher').innerText())
  assert.equal(await grid.evaluate(el=>el.scrollWidth>el.clientWidth+1),home.popularGames.length>10)
  if(width===390||width===1440){await grid.evaluate(el=>el.scrollLeft=0);await page.waitForTimeout(300);await page.locator('.featured-games').screenshot({path:'/tmp/zetruv-popular-after-'+width+'.jpg',type:'jpeg',quality:65})}
  mode='dense';await page.reload();await cards.nth(10).waitFor();assert.equal(await cards.count(),11);assert.equal(await page.locator('.featured-games__all').getAttribute('href'),'/search')
  if(width<=600){await grid.evaluate(el=>el.scrollLeft=99999);await page.waitForTimeout(400);assert.ok(await grid.evaluate(el=>Math.abs(el.scrollLeft-(el.scrollWidth-el.clientWidth))<=2))}
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))
  mode='empty';await page.reload();await page.locator('a.discovery-game-tile').first().waitFor();assert.equal(await page.locator('.featured-games').count(),0)
  console.log('PASS',width,'actual game order, publisher, catalog CTA, dense and empty states')
  await ctx.close()
 }
}finally{await browser.close()}
