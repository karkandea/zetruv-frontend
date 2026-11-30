import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const site=process.env.QA_SITE||'http://127.0.0.1:4183'
const api='https://api-dev.zetruv.com/api/v1'
const get=async path=>{const r=await fetch(api+path);assert.ok(r.ok,path);return r.json()}
const home=await get('/homepage'),categories=await get('/catalog/categories')
const kinds=['Joki','GameItem','TopUpGame','TopUpLogin']
const catalogs=Object.fromEntries(await Promise.all(kinds.map(async k=>[k,(await get('/catalog/products?kind='+k+'&pageSize=50')).items])))
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],executablePath:process.env.CHROME_EXECUTABLE})
try{
 for(const width of [390,1440]){
  const ctx=await browser.newContext({viewport:{width,height:900}})
  await ctx.route('**/api/v1/homepage',r=>r.fulfill({json:home}))
  await ctx.route('**/api/v1/catalog/categories',r=>r.fulfill({json:categories}))
  let paginated=false,secondPage=false
  await ctx.route('**/api/v1/catalog/products?*',r=>{
   const p=new URL(r.request().url()).searchParams,k=p.get('kind'),game=p.get('game'),q=p.get('q')
   let items=catalogs[k]||Object.values(catalogs).flat()
   if(game)items=items.filter(x=>x.gameSlug===game)
   if(q)items=items.filter(x=>x.name.toLowerCase().includes(q.toLowerCase()))
   if(paginated&&k==='Joki'&&!game&&!q){
    const ml=items.filter(x=>x.gameSlug==='mobile-legends')
    if(p.get('page')==='2'){secondPage=true;return r.fulfill({json:{items:ml.slice(1),totalPages:2,totalItems:ml.length}})}
    return r.fulfill({json:{items:ml.slice(0,1),totalPages:2,totalItems:ml.length}})
   }
   return r.fulfill({json:{items,totalPages:1,totalItems:items.length}})
  })
  const page=await ctx.newPage()
  await page.goto(site)
  const joki=page.locator('.jockey-card[href="/game/mobile-legends?kind=Joki"]')
  await joki.waitFor()
  assert.equal(await joki.count(),1)
  const cookie=page.getByRole('button',{name:/Decline All|Tolak Semua/i});if(await cookie.isVisible())await cookie.click()
  await joki.click()
  await page.locator('.discovery-list__product').first().waitFor()
  assert.equal(await page.locator('.discovery-list__product').count(),3)
  for(const k of kinds){
   await page.goto(site+'/search?kind='+k)
   const cards=page.locator('.search-game-card__link')
   await cards.first().waitFor()
   const groups=new Map()
   for(const p of catalogs[k]){const key=p.gameSlug||p.id;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p)}
   const links=await cards.evaluateAll(es=>es.map(e=>e.getAttribute('href')))
   assert.equal(links.length,groups.size,JSON.stringify({k,links,expected:groups.size}))
   for(const [g,ps] of groups){
    if(ps.length>1)assert.ok(links.includes('/game/'+g+'?kind='+k),JSON.stringify({k,g,links}))
    else assert.ok(links.some(h=>h.includes('/product/')&&h.includes(ps[0].slug)),JSON.stringify({k,g,links}))
   }
  }
  paginated=true;await page.goto(site+'/search?kind=Joki');await page.locator('.search-game-card__link[href="/game/mobile-legends?kind=Joki"]').waitFor();assert.ok(secondPage)
  assert.equal(await page.locator('.search-game-card__link').count(),1)
  paginated=false
  await page.goto(site+'/search?kind=Joki&q=Epic')
  await page.locator('.search-game-card__link[href="/product/joki/demo-joki-mlbb-epic-ke-legend"]').waitFor()
  assert.equal(await page.locator('.search-game-card__link[href^="/game/"]').count(),0)
  console.log('PASS',width,'homepage Joki to listing, all 4 grouped browse categories, full pagination, direct exact search')
  await ctx.close()
 }
}finally{await browser.close()}
