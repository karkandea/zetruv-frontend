import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const base='https://api-dev.zetruv.com/api/v1/catalog/products'
const site=process.env.QA_SITE||'http://127.0.0.1:4184'
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],executablePath:process.env.CHROME_EXECUTABLE})
try{for(const width of [320,390,820,1440]){
 const page=await browser.newPage({viewport:{width,height:900}})
 for(const [slug,kind] of [['mobile-legends','Joki'],['grow-a-garden','GameItem']]){
  const data=await (await fetch(base+'?game='+slug+'&kind='+kind+'&pageSize=24')).json()
  let mode='actual'
  await page.route('**/api/v1/catalog/products?*',r=>{
   const params=new URL(r.request().url()).searchParams
   assert.equal(params.get('game'),slug);assert.equal(params.get('kind'),kind)
   if(mode==='error')return r.fulfill({status:503,json:{message:'unavailable'}})
   return r.fulfill({json:mode==='empty'?{...data,items:[],totalItems:0,totalPages:0}:data})
  })
  const url=site+'/game/'+slug+'?kind='+kind
  await page.goto(url)
  const cards=page.locator('a.discovery-list__product')
  await cards.first().waitFor()
  assert.equal(await cards.count(),data.items.length)
  assert.deepEqual(await cards.evaluateAll(es=>es.map(e=>e.getAttribute('href'))),data.items.map(x=>'/product/'+(kind==='Joki'?'joki':'item')+'/'+x.slug))
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))
  const metrics=await page.locator('.discovery-list__heading h1').evaluate(e=>({width:e.clientWidth,height:e.clientHeight,font:parseFloat(getComputedStyle(e).fontSize),display:getComputedStyle(e).display}))
  assert.ok(metrics.width>0 && metrics.height>0 && metrics.display!=='none')
  assert.equal(await page.locator('.discovery-list__count').innerText().then(t=>parseInt(t)),data.totalItems)
  assert.equal(await page.locator('.discovery-list__price > strong').count(),data.items.filter(i=>i.isAvailable!==false&&i.minPrice!=null).length)
  if(width===390||width===1440){await cards.locator('img').evaluateAll(async imgs=>{for(const i of imgs)i.loading='eager';await Promise.all(imgs.map(i=>i.decode().catch(()=>{})))});await page.screenshot({path:'/tmp/zetruv-listing-'+kind+'-'+width+'.jpg',type:'jpeg',quality:65})}
  mode='error';await page.reload();await page.locator('.discovery-list__empty[role=alert]').waitFor()
  mode='empty';await page.locator('.discovery-list__empty button').click();await page.locator('.discovery-list__empty[role=status]').waitFor()
  assert.equal(await cards.count(),0)
  await page.unroute('**/api/v1/catalog/products?*')
 }
 console.log('PASS',width,'actual catalog, exact links, price/stock, error/retry/empty, no overflow')
 await page.close()
}}finally{await browser.close()}
