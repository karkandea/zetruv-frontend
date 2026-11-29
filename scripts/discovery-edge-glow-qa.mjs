import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const browser = await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
const home = await (await fetch('https://api-dev.zetruv.com/api/v1/homepage')).json()
const site=process.env.QA_SITE || 'http://127.0.0.1:4178'
try {
 for(const width of [390,1440]) {
  for(const reducedMotion of ['no-preference','reduce']) {
   const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion})
   await ctx.route('**/api/v1/homepage',r=>r.fulfill({json:home}))
   const page=await ctx.newPage();await page.goto(site)
   const item=page.locator('.discovery-section--GameItem .discovery-panel')
   const login=page.locator('.discovery-section--TopUpLogin .discovery-panel')
   await item.locator('a').first().waitFor()
   assert.equal(await page.locator('.discovery-section--TopUpGame .discovery-panel').count(),0)
   await item.scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('.discovery-section--GameItem .discovery-panel')?.dataset.glow==='active')
   const css=await item.evaluate(e=>{const s=getComputedStyle(e,'::before');return {name:s.animationName,duration:s.animationDuration,state:s.animationPlayState,pointer:s.pointerEvents,mask:s.maskComposite,bg:getComputedStyle(e).backgroundImage}})
   assert.equal(css.pointer,'none');assert.ok(css.bg.includes('linear-gradient'))
   if(reducedMotion==='reduce')assert.equal(css.name,'none')
   else {
    assert.equal(css.name,'zetruv-edge-sweep');assert.equal(css.duration,'8s');assert.equal(css.state,'running')
    assert.equal(await login.evaluate(e=>getComputedStyle(e,'::before').animationDelay),'-4s')
    const measure=await item.evaluate(e=>{const a=e.getAnimations({subtree:true}).find(a=>a.animationName==='zetruv-edge-sweep');if(!a)return null;a.pause();a.currentTime=1000;const off=Number(getComputedStyle(e,'::before').opacity);a.currentTime=5600;const on=Number(getComputedStyle(e,'::before').opacity);a.play();return {off,on}})
    assert.ok(measure && measure.off===0 && measure.on>.5,JSON.stringify(measure))
   }
   await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight))
   await page.waitForFunction(()=>document.querySelector('.discovery-section--GameItem .discovery-panel')?.dataset.glow==='idle')
   if(reducedMotion!=='reduce')assert.equal(await item.evaluate(e=>getComputedStyle(e,'::before').animationPlayState),'paused')
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))
   console.log('PASS',width,reducedMotion,'scoped surface, timed edge, offscreen pause')
   await ctx.close()
  }
 }
} finally {await browser.close()}
