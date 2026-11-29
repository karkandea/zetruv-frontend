import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN}: {})})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},timezoneId:'America/Los_Angeles'});page.setDefaultTimeout(10000)
 const errors=[];let writes=0,failLoad=true,expire=true
 page.on('pageerror',e=>errors.push(e.message))
 const session={accessToken:'synthetic',expiresAt:'2099-01-01',email:'qa@example.test'}
 await page.addInitScript(s=>localStorage.setItem('zetruv.admin.session',JSON.stringify(s)),session)
 const category={id:'cat',name:'Top Up Games',kind:'TopUpGame',isActive:true}
 const game={id:'game',name:'Mobile Legends',isActive:true}
 const product={id:'prod',categoryId:'cat',gameId:'game',kind:'TopUpGame',name:'Mobile Legends',slug:'mobile-legends',isActive:true,activeVariantCount:3}
 await page.route('**/api/v1/**',async route=>{
   const req=route.request(),path=new URL(req.url()).pathname,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, content-type','Access-Control-Allow-Methods':'GET, POST, PUT, DELETE, OPTIONS'}
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers})
   if(path.endsWith('/auth/login'))return route.fulfill({json:{...session,accessToken:'renewed'},headers})
   if(req.method()!=='GET'){writes++;if(expire){expire=false;return route.fulfill({status:401,json:{message:'Unauthorized'},headers})}return route.fulfill({status:req.method()==='POST'?201:204,...(req.method()==='POST'?{json:{id:'new'}}:{}),headers})}
   if(path.endsWith('/categories')&&failLoad){failLoad=false;return route.fulfill({status:503,json:{message:'internal failure'},headers})}
   let body=[];if(path.endsWith('/capabilities'))body={enabled:true};else if(path.endsWith('/categories'))body=[category];else if(path.endsWith('/games'))body=[game];else if(path.endsWith('/products'))body=[product];else if(path.endsWith('/products/prod'))body={...product,variants:[],images:[],inputFields:[]}
   await route.fulfill({json:body,headers})
 })
 await page.goto((process.env.QA_BASE || 'http://127.0.0.1:49179')+'/#/catalog')
 await page.getByText('Gagal memuat data',{exact:true}).waitFor();await page.getByRole('button',{name:'Coba lagi',exact:true}).click()
 await page.getByRole('button',{name:'Kelola',exact:true}).waitFor()
 console.log('PASS load failure and explicit retry')
 await page.getByRole('tab',{name:'Kategori',exact:true}).click()
 await page.getByRole('button',{name:/Tambah Kategori/}).click()
 const name=page.getByRole('textbox',{name:/Nama Kategori/});await name.fill('Draft QA kategori')
 await page.evaluate(()=>location.hash='/dashboard')
 const dialog=page.locator('.admin-confirm-dialog[open]');await dialog.waitFor()
 await dialog.getByRole('button',{name:'Batal',exact:true}).click()
 assert.equal(await name.inputValue(),'Draft QA kategori');assert.ok(page.url().endsWith('#/catalog'))
 await page.evaluate(()=>location.hash='/dashboard');await dialog.waitFor()
 await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal(await name.inputValue(),'Draft QA kategori')
 console.log('PASS navigation cancel and Escape preserves draft')
 await page.locator('.admin-modal').getByRole('button',{name:'Tambah Kategori',exact:true}).click()
 const reauth=page.getByRole('dialog',{name:'Masuk kembali'});await reauth.waitFor()
 assert.equal(writes,1)
 await reauth.getByRole('textbox',{name:'Email'}).fill('qa@example.test');await reauth.locator('input[type=password]').fill('synthetic-pass')
 await reauth.getByRole('button',{name:'Sign in to Admin'}).click();await reauth.waitFor({state:'detached'})
 assert.equal(await name.inputValue(),'Draft QA kategori');assert.equal(writes,1)
 await page.locator('.admin-modal').getByRole('button',{name:'Tambah Kategori',exact:true}).click();await page.locator('.admin-modal').waitFor({state:'detached'});assert.equal(writes,2)
 console.log('PASS session recovery preserves draft without automatic mutation retry')
 await page.getByRole('tab',{name:'Kategori',exact:true}).click()
 await page.getByLabel('Opsi Top Up Games').click();await page.getByRole('button',{name:'Nonaktifkan',exact:true}).click();await dialog.waitFor()
 await dialog.getByText(/Produk terkait: 1/).waitFor()
 await dialog.getByRole('button',{name:'Batal',exact:true}).click();assert.equal(writes,2)
 await page.getByLabel('Opsi Top Up Games').click();await page.getByRole('button',{name:'Nonaktifkan',exact:true}).click()
 await dialog.getByRole('button',{name:'Nonaktifkan',exact:true}).click();await page.getByText('Data berhasil dinonaktifkan.').waitFor();assert.equal(writes,3)
 console.log('PASS impact count and confirmation only triggers approved mutation')
 await page.getByRole('button',{name:/Tambah Kategori/}).click();await name.fill('Discard me');await page.evaluate(()=>location.hash='/dashboard')
 await dialog.getByRole('button',{name:'Buang perubahan'}).click();await page.waitForURL('**/#/dashboard');await page.locator('.admin-modal').waitFor({state:'detached'})
 assert.deepEqual(errors,[]);console.log('PASS confirmed navigation')
}finally{await browser.close()}
