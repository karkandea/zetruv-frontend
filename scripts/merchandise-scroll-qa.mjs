import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const site='http://127.0.0.1:4178'
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})})
try{
  for(const width of [390,820,1180,1440]){
    const ctx=await browser.newContext({viewport:{width,height:900},hasTouch:width<1440,isMobile:width<1440})
    let count=9
    await ctx.route('**/api/v1/homepage',r=>r.fulfill({json:{heroes:[],serviceCategories:[],popularGames:[],joki:[],gameAccounts:[],latestArticles:[],merchandise:Array.from({length:count},(_,i)=>({id:'qa-'+i,slug:'qa-'+i,name:'QA merchandise '+i,kind:'Merchandise',minPrice:10000,isAvailable:true}))}}))
    const page=await ctx.newPage()
    await page.goto(site)
    const row=page.locator('.merchandise__viewport')
    await row.locator('.merch-card').nth(8).waitFor({state:'attached'})
    await row.scrollIntoViewIfNeeded()
    const metrics=()=>row.evaluate(el=>{const b=el.getBoundingClientRect(),last=el.lastElementChild.getBoundingClientRect();return {left:el.scrollLeft,max:el.scrollWidth-el.clientWidth,rightGap:b.right-last.right,overscroll:getComputedStyle(el).overscrollBehaviorX,outerScroll:el.parentElement.scrollWidth-el.parentElement.clientWidth}})
    assert.equal((await metrics()).overscroll,'none')
    assert.ok((await metrics()).max>0)
    // Native touchscreen gestures, including repeated swipe after last card.
    if(width<1440){
      const cdp=await ctx.newCDPSession(page)
      const box=await row.boundingBox()
      const y=Math.round(box.y+Math.min(60,box.height/2))
      const start=Math.round(box.x+box.width*.85),end=Math.round(box.x+box.width*.15)
      async function swipe(){
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start,y}]})
        for(let n=1;n<=10;n++){
          await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:Math.round(start+(end-start)*n/10),y}]})
          await page.waitForTimeout(12)
        }
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
        await page.waitForTimeout(350)
      }
      for(let i=0;i<12;i++)await swipe()
      await page.waitForTimeout(500)
      let m=await metrics()
      assert.ok(Math.abs(m.left-m.max)<=2,JSON.stringify(m))
      assert.ok(Math.abs(m.rightGap)<=2,JSON.stringify(m))
      await swipe();await swipe()
      m=await metrics()
      assert.ok(Math.abs(m.left-m.max)<=2 && Math.abs(m.rightGap)<=2,JSON.stringify(m))
    }else{
      const next=page.locator('.merchandise__arrow--right'),prev=page.locator('.merchandise__arrow--left')
      assert.equal(await prev.isDisabled(),true)
      for(let i=0;i<12 && await next.isEnabled();i++){await next.click();await page.waitForTimeout(400)}
      assert.equal(await next.isDisabled(),true)
      const m=await metrics()
      assert.ok(Math.abs(m.left-m.max)<=2 && Math.abs(m.rightGap)<=2,JSON.stringify(m))
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))
    count=1;await page.reload();await row.locator('.merch-card').first().waitFor()
    assert.equal((await metrics()).max,0)
    assert.equal(await page.locator('.merchandise__arrow').count(),0)
    console.log('PASS',width,'bounded slider, no trailing gap, one-card no overflow')
    await ctx.close()
  }
}finally{await browser.close()}
