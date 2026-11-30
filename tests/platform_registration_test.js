'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {Miniflare,convertV4MiniflareOptions}=require('miniflare')
const origin='https://commercial.example.test',password='Only-for-the-registered-owner-2026'
const files=['backend/qa/schema.sql','backend/platform/identity-schema.sql','backend/platform/registration-schema.sql']

;(async()=>{
 const {createPlatformHandler}=await import('../backend/platform/worker.mjs')
 const mf=new Miniflare(convertV4MiniflareOptions({name:'registration-fixture',modules:true,script:'export default {fetch(){return new Response("fixture")}}',compatibilityDate:'2026-10-26',d1Databases:['QA_DB']}))
 try{
  const db=await mf.getD1Database('QA_DB')
  for(const file of files)for(const statement of fs.readFileSync(file,'utf8').replace(/--[^\n]*/g,'').split(';').filter(x=>x.trim()))await db.prepare(statement).run()
  const outbox=[]
  let now=Date.UTC(2026,10,29,15)
  const registrationFetch=async(url,options)=>{
   assert.equal(url,'https://api.resend.com/emails')
   outbox.push(JSON.parse(options.body))
   return Response.json({id:'registration-fixture'})
  }
  const env={QA_DB:db,PLATFORM_ENV:'production',AUTH_PASSWORD_PEPPER:'fixture-auth-pepper-only-'.repeat(3),PREVIEW_ORIGINS:origin,
   PUBLIC_REGISTRATION_ENABLED:'true',PUBLIC_REGISTRATION_ORIGIN:origin,EMAIL_DELIVERY_ENABLED:'true',
   EMAIL_FROM:'RV Treino 30 Dias <registration@example.test>',RESEND_API_KEY:'re_fixture_registration_only'}
  const app=createPlatformHandler({now:()=>now,registrationFetch})
  const call=async(path,{method='GET',body,cookie,runtime=env,source=origin}={})=>{
   const pending=[]
   const response=await app.fetch(new Request(origin+'/api'+path,{method,headers:{Origin:source,...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),runtime,{waitUntil:p=>pending.push(p)})
   await Promise.all(pending)
   return{status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')}
  }
  const email='buyer@example.test'
  const request=(address=email,runtime=env,source=origin)=>call('/auth/signup',{method:'POST',body:{name:'Compradora QA',email:address,password:'attacker-chosen'},runtime,source})
  const activate=token=>call('/auth/accept',{method:'POST',body:{purpose:'registration',token,password}})
  assert.equal((await call('/config')).body.registrationEnabled,true)
  assert.equal((await call('/config')).body.salesEnabled,false)
  assert.equal((await request(email,{...env,PUBLIC_REGISTRATION_ENABLED:'false'})).status,503)
  assert.equal((await request(email,{...env,PLATFORM_ENV:'staging'})).status,503)
  assert.equal((await request(email,env,'https://untrusted.example.test')).status,403)
  assert.equal((await request('other@example.test',{...env,REGISTRATION_PREVIEW_EMAIL:email})).status,202)
  assert.equal(outbox.length,0)
  const first=await request()
  assert.equal(first.status,202)
  assert.equal(outbox.length,1)
  assert.deepEqual(outbox[0].to,[email])
  assert.equal((await db.prepare('select count(*) as n from qa_users').first()).n,0)
  const token=outbox[0].text.match(/#token=([a-f0-9]{64})&type=registration/)[1]
  assert.doesNotMatch(JSON.stringify(first.body),new RegExp(token))
  const row=await db.prepare('select * from public_registrations where email=?').bind(email).first()
  assert.notEqual(row.token_hash,token)
  await request()
  assert.equal(outbox.length,1,'uma tentativa imediata mantém o enlace recebido')
  const consumed=await Promise.all([activate(token),activate(token)])
  assert.deepEqual(consumed.map(r=>r.status).sort(),[200,400])
  const old=await call('/auth/login',{method:'POST',body:{email,password:'attacker-chosen'}})
  assert.equal(old.status,401)
  const login=await call('/auth/login',{method:'POST',body:{email,password}})
  assert.equal(login.status,200)
  const account=await call('/account',{cookie:login.cookie.split(';')[0]})
  assert.deepEqual(account.body.account.roles,['student'])
  assert.deepEqual(account.body.account.entitlements,[])
  assert.equal(account.body.account.identityVerification,'email')
  assert.deepEqual((await request()).body,first.body)
  assert.equal(outbox.length,1,'não há mensagem de cadastro para uma conta existente')
  await request('expired@example.test')
  const expired=outbox[1].text.match(/#token=([a-f0-9]{64})&type=registration/)[1]
  now+=31*60000
  assert.equal((await activate(expired)).status,400)
  console.log('Cadastro comercial: origem, confirmação por e-mail de uso único, concorrência e separação de matrícula verificados em D1 local.')
 }finally{await mf.dispose()}
})().catch(error=>{console.error(error);process.exitCode=1})
