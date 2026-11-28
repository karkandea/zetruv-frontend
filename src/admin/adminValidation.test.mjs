import test from 'node:test'
import assert from 'node:assert/strict'
import { fieldError, fieldHint, normalizeAdminError } from './adminValidation.js'
test('required and optional limits match server, including spaces',()=>{
 const rule={required:true,maxLength:120}
 assert.ok(fieldError('   ',rule))
 assert.equal(fieldError('a'.repeat(120),rule),'')
 assert.ok(fieldError('a'.repeat(121),rule))
 assert.ok(fieldError('a'.repeat(120)+' ',rule))
 assert.equal(fieldError('',{maxLength:500}),'')
 assert.match(fieldHint(rule),/120/)
})
test('numeric and selection limits',()=>{
 const rule={required:true,number:true,integer:true,min:1,max:1000}
 for(const x of ['','0','1001','1.5','NaN']) assert.ok(fieldError(x,rule))
 assert.equal(fieldError('1000',rule),'')
 assert.ok(fieldError(',,,',{required:true,options:true}))
 assert.ok(fieldError('a'.repeat(101),{options:true}))
 assert.ok(fieldError(Array.from({length:51},(_,i)=>i).join(','),{options:true}))
 assert.equal(fieldError('A, B',{options:true}),'')
})
test('normalize transport failures and retain actionable business errors',()=>{
 assert.match(normalizeAdminError({status:401}),/Sesi/)
 assert.match(normalizeAdminError({status:403}),/izin/)
 assert.match(normalizeAdminError({status:500,message:'stack trace'}),/Server/)
 assert.match(normalizeAdminError({name:'TypeError',message:'Failed to fetch'}),/Koneksi/)
 assert.match(normalizeAdminError({status:400,details:{errors:{Title:['too long']}}}),/Judul/)
 assert.equal(normalizeAdminError({status:400,message:'SKU sudah digunakan.'}),'SKU sudah digunakan.')
})
