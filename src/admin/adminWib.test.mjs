import test from 'node:test'
import assert from 'node:assert/strict'
import { toLocalInput, bannerPayload } from './bannerUtils.js'
import { toLocalDatetime, toVoucherPayload } from './discountVoucherForm.js'
test('banner and vouchers use WIB irrespective of device timezone',()=>{
 const iso='2026-11-29T03:30:00.000Z'
 assert.equal(toLocalInput(iso),'2026-11-29T10:30')
 assert.equal(toLocalDatetime(iso),'2026-11-29T10:30')
 const time={startsAt:'2026-11-29T10:30',endsAt:'2026-11-29T11:30'}
 assert.equal(bannerPayload({title:'A',subtitle:'B',imageUrl:'x',scheduled:true,...time},1).startsAt,iso)
 assert.equal(toVoucherPayload({...time,code:'QA10',type:'Fixed',value:1}).startsAt,iso)
})
