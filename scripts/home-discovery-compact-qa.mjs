import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
const site=process.env.QA_SITE||'http://127.0.0.1:4178'
try{
 const res=await fetch('https://api-dev.zetruv.com/api/v1/homepage');assert.ok(res.ok);const home=await res.json()
 for(const width of [320,390,820,1440]){
 const page=await browser.newPage({viewport:{width,height:900}})
 await page.route("**/api/v1/homepage",route=>route.fulfill({json:home}))
 await page.goto(site)
 await page.locator('a.discovery-game-tile').first().waitFor()
 const metrics=await page.locator('.homepage-content').evaluate(el=>{
 const sections=[...el.children].filter(e=>e.getBoundingClientRect().height>0)
 return {spacing:sections.filter(e=>e.matches('.flash-section,.home-game-discovery,.popular-recent,.jockey-section,.homepage-accounts,.merchandise,.homepage-articles')).map(e=>({name:e.className,margin:parseFloat(getComputedStyle(e).marginTop),actual:e.previousElementSibling?e.getBoundingClientRect().top-e.previousElementSibling.getBoundingClientRect().bottom:null})),
 grids:[...el.querySelectorAll('.discovery-game-grid')].map(g=>{const panel=g.closest(".discovery-panel");const s=getComputedStyle(g),p=panel?getComputedStyle(panel):s,r=[...g.querySelectorAll('a')].map(a=>a.getBoundingClientRect());return {kind:g.closest(".discovery-section").className,bg:p.backgroundImage,border:p.borderTopWidth,padding:s.paddingTop,tracks:s.gridTemplateColumns,gap:parseFloat(s.columnGap),step:r.length>1?r[1].x-r[0].x:0,width:r[0]?.width||0}})}
 })
 assert.ok(metrics.grids.length===3,JSON.stringify(metrics))
 for(const g of metrics.grids){const top=g.kind.includes('--TopUpGame');assert.equal(top?g.bg==='none':g.bg.includes('linear-gradient'),true);assert.equal(g.border,top?'0px':'1px');assert.equal(g.padding,top?'0px':width<=1000?'12px':'16px');assert.ok(g.width<=120);assert.ok(g.step<=136)}
 for(const item of metrics.spacing)assert.equal(item.margin,width<=600?24:32,JSON.stringify(item))
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))
 console.log('PASS',width,JSON.stringify(metrics))
 if(width===390||width===1440){await page.locator('.home-game-discovery').scrollIntoViewIfNeeded();await page.locator('.home-game-discovery').screenshot({path:'/tmp/zetruv-compact-'+width+'.jpg',type:'jpeg',quality:65})}
 await page.close()
 }
}finally{await browser.close()}
