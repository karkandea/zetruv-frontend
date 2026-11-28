import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
const site=process.env.QA_SITE||'http://127.0.0.1:4178'
try {
 const response=await fetch('https://api-dev.zetruv.com/api/v1/homepage')
 assert.ok(response.ok)
 const home=await response.json()
 for (const width of [320,390,820,1440]){
  const ctx=await browser.newContext({viewport:{width,height:900}})
  await ctx.addInitScript(()=>localStorage.setItem('zetruv-navbar-language','id'))
  let dense=false
  await ctx.route('**/api/v1/homepage',route=>{
   const payload=structuredClone(home)
   if(dense){
    const first=payload.topUpGames[0]
    payload.topUpGames=Array.from({length:10},(_,i)=>({...first,game:{...first.game,id:'qa-'+i,name:'QA Game '+i,slug:'qa-'+i}}))
   }
   return route.fulfill({json:payload})
  })
  const page=await ctx.newPage()
  await page.goto(site)
  await page.locator('a.discovery-game-tile').first().waitFor()
  const decline=page.getByRole('button',{name:/Decline All|Tolak Semua/i})
  if(await decline.isVisible())await decline.click()
  const discovery=page.locator('.home-game-discovery')
  const metrics=()=>discovery.evaluate(el=>({w:el.clientWidth,h:el.clientHeight,nextGap:el.nextElementSibling?.getBoundingClientRect().top-el.getBoundingClientRect().bottom,grids:[...el.querySelectorAll('.discovery-game-grid')].map(g=>({rows:getComputedStyle(g).gridTemplateRows.split(' ').length,children:g.children.length,scroll:g.scrollWidth-g.clientWidth,rect:g.getBoundingClientRect().toJSON()}))}))
  const sparse=await metrics()
  assert.ok(sparse.nextGap<=40.5,JSON.stringify(sparse))
  if(width<=600)assert.ok(sparse.grids.every(g=>g.rows===1 && g.scroll<=1),JSON.stringify(sparse))
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.equal(await page.locator('.discovery-section--TopUpGame a.discovery-game-tile').count(),home.topUpGames.length)
  const ml=page.locator('.discovery-section--TopUpGame a.discovery-game-tile').filter({hasText:'Mobile Legends'})
  if(await ml.count())await ml.locator('img').evaluate(img=>img.decode())
  if(width===390||width===1440){await discovery.scrollIntoViewIfNeeded();await discovery.locator('img').evaluateAll(async imgs=>{for(const img of imgs)img.loading='eager';await Promise.all(imgs.map(img=>img.decode().catch(()=>{})))});await discovery.screenshot({path:'/tmp/zetruv-discovery-after-'+width+'.jpg',type:'jpeg',quality:65})}
  dense=true;await page.reload()
  const grid=page.locator('.discovery-section--TopUpGame .discovery-game-grid')
  await grid.locator('a').nth(9).waitFor()
  if(width<=600){
   assert.equal(await grid.evaluate(el=>getComputedStyle(el).gridTemplateRows.split(' ').length),2)
   await grid.evaluate(el=>el.scrollLeft=99999)
   await page.waitForTimeout(350)
   assert.ok(await grid.evaluate(el=>Math.abs(el.scrollLeft-(el.scrollWidth-el.clientWidth))<=2))
  }
  console.log('PASS',width,JSON.stringify({sparseHeight:sparse.h,nextGap:sparse.nextGap,rows:sparse.grids.map(g=>g.rows)}))
  await ctx.close()
 }
}finally{await browser.close()}
