'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {createHmac,randomUUID}=require('node:crypto')
const {Miniflare,convertV4MiniflareOptions}=require('miniflare')
const schemas=['backend/qa/schema.sql','backend/platform/identity-schema.sql','backend/platform/admin-schema.sql','backend/platform/payment-schema.sql']
const origin='https://fixture-payments.example.workers.dev',seller='123456789',buyer='987654321'
let id='1001',merchantId='2001',preference=seller+'-842edd82-f762-4314-ae46-443351c977bc'
const secret='fixture-signature-key-'.repeat(3),pepper='fixture-password-pepper-'.repeat(3)
const password='Fixture-only-password-2026!'
const start=Date.UTC(2026,10,29,13),duration=365*86400000

;(async()=>{
 const {createPlatformHandler}=await import('../backend/platform/worker.mjs')
 const {hashPassword}=await import('../backend/qa/core.mjs')
 const {linkedPayment}=await import('../backend/platform/mercado-pago.mjs')
 const mf=new Miniflare(convertV4MiniflareOptions({name:'payments-fixture',modules:true,script:'export default {fetch(){return new Response("fixture")}}',compatibilityDate:'2026-10-26',d1Databases:['QA_DB']}))
 try{
  const db=await mf.getD1Database('QA_DB'),outbox=[]
  for(const name of schemas)for(const sql of fs.readFileSync(name,'utf8').replace(/--[^\n]*/g,'').split(';').filter(x=>x.trim()))await db.prepare(sql).run()
  const hash=await hashPassword(password,pepper)
  for(const user of ['student','other','commercial','commercial-other','commercial-natal']){
   await db.prepare('insert into qa_users(id,email,name,password_salt,password_hash,created_at) values(?,?,?,?,?,?)').bind(user,user+'@example.test','Aluno de QA',hash.salt,hash.hash,start).run()
   await db.prepare("insert into identity_metadata values(?,?,?,'owner_provisioned')").bind(user,user.startsWith('commercial')?'commercial':'validation',start).run()
   await db.prepare("insert into user_roles(user_id,role,assigned_at) values(?,'student',?)").bind(user,start).run()
  }
  let now=start,providerReads=0,creates=0,draft,payment,merchant,mailError=true
  const env={QA_DB:db,PLATFORM_ENV:'staging',PREVIEW_ORIGINS:origin,AUTH_PASSWORD_PEPPER:pepper,
   MP_TEST_CHECKOUT_ENABLED:'true',MP_TEST_ORIGIN:origin,MP_TEST_STUDENT_EMAIL:'student@example.test',
   MP_TEST_SELLER_ID:seller,MP_TEST_BUYER_ID:buyer,MP_TEST_ACCESS_TOKEN:'APP_USR-fixture-access-token',
   MP_TEST_WEBHOOK_SECRET:secret,MP_TEST_WELCOME_ENABLED:'true',EMAIL_FROM:'RV Treino 30 Dias <no-reply@example.test>',EMAIL_ASSET_ORIGIN:origin,
   RESEND_API_KEY:'re_fixture_not_a_real_key'}
  const paymentFetch=async (url,options)=>{
   if(url==='https://api.resend.com/emails'){
    if(mailError)return Response.json({},{status:503})
    outbox.push({key:options.headers['Idempotency-Key'],message:JSON.parse(options.body)})
    return Response.json({id:'email-fixture'})
   }
   const commercial=options.headers.Authorization==='Bearer APP_USR-fixture-commercial-token'
   assert.ok(commercial||options.headers.Authorization==='Bearer '+env.MP_TEST_ACCESS_TOKEN)
   assert.equal(options.redirect,'manual','Workers rejeita redirect:error; respostas 3xx devem falhar fechadas.')
   if(url==='https://api.mercadopago.com/users/me')return Response.json({id:seller,site_id:'MLB',tags:commercial?['normal']:['test_user']})
   if(url==='https://api.mercadopago.com/v1/payment_methods')return Response.json([{status:'active',payment_type_id:'credit_card'},{status:'active',payment_type_id:'debit_card'},{status:'active',payment_type_id:'ticket'}])
   if(url==='https://api.mercadopago.com/checkout/preferences'){
    creates++;draft=JSON.parse(options.body)
    return Response.json({id:preference,collector_id:seller,external_reference:draft.external_reference,items:draft.items,init_point:'https://www.mercadopago.com.br/checkout/v1/redirect?pref_id='+preference},{status:201})
   }
   providerReads++
   if(url==='https://api.mercadopago.com/v1/payments/'+id)return Response.json(payment)
   assert.equal(url,'https://api.mercadopago.com/merchant_orders/'+merchantId)
   return Response.json(merchant)
  }
  const app=createPlatformHandler({now:()=>now,paymentFetch,allowCheckoutPreview:true})
  const publicApp=createPlatformHandler({now:()=>now,paymentFetch})
  const call=async(path,{method='GET',cookie,body,headers={},runtime=env,handler=app,requestOrigin=origin}={})=>{
   const deferred=[]
   const response=await handler.fetch(new Request(requestOrigin+'/api'+path,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})}),runtime,{waitUntil:p=>deferred.push(p)})
   await Promise.all(deferred)
   return {status:response.status,headers:response.headers,body:response.headers.get('content-type')?.includes('json')?await response.json():null}
  }
  const login=async(user,runtime=env)=>(await call('/auth/login',{method:'POST',runtime,headers:{Origin:origin},body:{email:user+'@example.test',password}})).headers.get('set-cookie').split(';')[0]
  const student=await login('student'),other=await login('other'),key=randomUUID()
  const create=(cookie=student,runtime=env)=>call('/orders',{runtime,method:'POST',cookie,headers:{Origin:origin,'Idempotency-Key':key},body:{productId:'rv30'}})
  assert.equal((await create(student,{...env,MP_TEST_CHECKOUT_ENABLED:'false'})).status,503)
  assert.equal((await create(other)).status,403)
  const created=await create()
  assert.equal(created.status,201)
  const order=created.body.order
  assert.equal(order.amountCents,50)
  assert.equal(draft.items[0].unit_price,0.5)
  assert.equal(draft.payment_methods.installments,1)
  assert.equal(draft.external_reference,order.id)
  assert.equal(draft.back_urls.success,origin+'/pagamento/sucesso?pedido='+order.id)
  assert.equal((await create()).body.order.id,order.id)
  assert.equal(creates,1)
  assert.equal((await call('/orders/'+order.id,{cookie:other})).status,403)
  const redirect=await call(order.checkoutUrl.slice(4),{cookie:student})
  assert.equal(redirect.status,303)
  assert.match(redirect.headers.get('location'),/^https:\/\/www\.mercadopago\.com\.br\/checkout\//)
  assert.equal((await call('/account',{cookie:student})).body.account.entitlements.length,0)
  payment={id,collector_id:seller,payer:{id:buyer},currency_id:'BRL',transaction_amount:0.5,external_reference:order.id,live_mode:true,
   order:{id:merchantId,type:'mercadopago'},payment_type_id:'credit_card',captured:true,status:'approved',status_detail:'accredited',
   date_approved:new Date(now).toISOString()}
  merchant={id:merchantId,collector:{id:seller},external_reference:order.id,preference_id:preference,payments:[{id}],total_amount:0.5}
  const notify=(valid=true,runtime=env)=>{
   const ts=String(Math.floor(now/1000)),reqId=randomUUID()
   const sig=createHmac('sha256',secret).update('id:'+id+';request-id:'+reqId+';ts:'+ts+';').digest('hex')
   return call('/webhooks/mercadopago?data.id='+id+'&type=payment',{method:'POST',runtime,body:{type:'payment',data:{id}},headers:{'x-request-id':reqId,'x-signature':'ts='+ts+',v1='+(valid?sig:'0'.repeat(64))}})
  }
  assert.equal((await notify(false)).status,401)
  const apiConfig=await call('/config')
  assert.equal(apiConfig.body.salesEnabled,false)
  assert.equal(apiConfig.body.registrationEnabled,false)
  assert.equal(apiConfig.body.testCheckout.amountCents,50)
  const reconcile=(paymentId,cookie=student,source=origin)=>call('/orders/'+order.id+'/reconcile',{method:'POST',cookie,body:{paymentId},headers:{Origin:source}})
  assert.equal((await reconcile(id,student,'https://other.example.test')).status,403)
  assert.equal((await reconcile(id,other)).status,403)
  assert.equal(providerReads,0)
  payment.payer.id='111'
  assert.equal((await notify()).status,200)
  assert.equal((await call('/account',{cookie:student})).body.account.entitlements.length,0)
  payment.payer.id=buyer
  merchant.preference_id='outra-preferencia'
  assert.equal((await reconcile(id)).body.order.status,'pending')
  assert.equal((await call('/account',{cookie:student})).body.account.entitlements.length,0)
  merchant.preference_id=preference
  const persistedOrder={id:order.id,seller_id:seller,buyer_id:buyer,currency:'BRL',amount_cents:50,preference_id:preference,created_at:start}
  const paymentSettings={token:env.MP_TEST_ACCESS_TOKEN,test:true}
  assert.deepEqual(await linkedPayment(paymentFetch,paymentSettings,persistedOrder,payment,id,now),{status:'paid',approvedAt:start})
  payment.payment_type_id='ticket'
  assert.equal(await linkedPayment(paymentFetch,paymentSettings,persistedOrder,payment,id,now),null)
  payment.payment_type_id='account_money'
  assert.equal((await notify()).status,200)
  const paid=await call('/orders/'+order.id,{cookie:student})
  assert.equal(paid.body.order.status,'approved')
  assert.equal(paid.body.order.accessGranted,true)
  assert.equal(outbox.length,0,'falha do e-mail não desfaz a matrícula')
  mailError=false
  now+=61_000
  const scheduled=[]
  await app.scheduled({},env,{waitUntil:task=>scheduled.push(task)})
  await Promise.all([notify(),notify(),...scheduled])
  assert.equal(outbox.length,1)
  assert.equal(outbox[0].key,'rv30-welcome-'+order.id)
  assert.deepEqual(outbox[0].message.to,['student@example.test'])
  assert.match(outbox[0].message.text,/Olá, Aluno/)
  assert.ok(outbox[0].message.text.includes(origin+'/meus-cursos'),'boas-vindas apontam ao mesmo ambiente do pedido')
  const entitlement=await db.prepare("select * from enrollments where user_id='student'").first()
  assert.equal(entitlement.starts_at,start)
  assert.equal(entitlement.expires_at,start+duration)
  assert.equal(entitlement.source,'payment')
  payment.status='refunded'
  await notify()
  assert.equal((await call('/orders/'+order.id,{cookie:student})).body.order.status,'refunded')
  payment.status='approved'
  await notify()
  assert.equal((await call('/account',{cookie:student})).body.account.entitlements.length,0,'aprovação antiga não restaura a compra reembolsada')
  assert.equal(outbox.length,1)
  // Commercial credentials and flags are fictitious. This runs no real charge.
  const commercialEnv={...env,PLATFORM_ENV:'production',PLATFORM_ADMIN_ENABLED:'true',VIDEOS:{},
   PUBLIC_REGISTRATION_ORIGIN:origin,PUBLIC_REGISTRATION_ENABLED:'true',EMAIL_DELIVERY_ENABLED:'true',
   MP_COMMERCIAL_WELCOME_ENABLED:'true',PUBLIC_SALES_ENABLED:'true',MP_TEST_SELLER_ID:undefined,
   MP_COMMERCIAL_ACCESS_TOKEN:'APP_USR-fixture-commercial-token',MP_COMMERCIAL_SELLER_ID:seller,MP_COMMERCIAL_WEBHOOK_SECRET:secret}
  const course=JSON.stringify({title:'RV Treino 30 Dias',priceCents:49900,currency:'BRL',accessDurationDays:365})
  await db.prepare("insert into course_records(id,draft,published,updated_at) values('rv30',?,?,?)").bind(course,course,now).run()
  const content=[]
  for(let day=1;day<=30;day++){
   const media='fixture-video-'+day,lesson=JSON.stringify({order:day,mediaId:media,editorialReviewed:day!==30})
   content.push(db.prepare("insert into media_records(id,object_key,kind,label,state,bytes,format,created_at) values(?,?,'video','Fixture','ready',100,'mp4',?)").bind(media,media+'.mp4',now))
   content.push(db.prepare('insert into lesson_records(day,draft,published,updated_at) values(?,?,?,?)').bind(day,lesson,lesson,now))
  }
  await db.batch(content)
  assert.equal((await call('/config',{runtime:commercialEnv,handler:publicApp})).body.salesEnabled,false)
  const customer=await login('commercial',commercialEnv)
  assert.equal((await call('/account',{runtime:commercialEnv,cookie:student})).status,401)
  const existingAccount=await call('/account',{runtime:{...commercialEnv,KEEP_VALIDATION_ACCOUNTS:'true'},cookie:student})
  assert.equal(existingAccount.status,200,'sessão existente continua válida na ativação comercial')
  assert.equal(existingAccount.body.account.testAccount,false)
  const commercialKey=randomUUID()
  const createCommercial=(runtime=commercialEnv,cookie=customer,handler=publicApp,requestOrigin=origin)=>call('/orders',{runtime,handler,requestOrigin,method:'POST',cookie,headers:{Origin:origin,'Idempotency-Key':commercialKey},body:{productId:'rv30',amountCents:1}})
  assert.equal((await createCommercial()).status,503,'revisão editorial pendente bloqueia nova venda')
  const preview={...commercialEnv,PUBLIC_SALES_ENABLED:'false',MP_COMMERCIAL_PREVIEW_ENABLED:'true',REGISTRATION_PREVIEW_EMAIL:'commercial@example.test'}
  assert.equal((await call('/config',{runtime:preview})).body.salesEnabled,false)
  assert.equal((await call('/config',{runtime:preview})).body.commercialCheckoutPreview,true)
  assert.equal((await call('/config',{runtime:preview,handler:publicApp})).body.commercialCheckoutPreview,undefined)
  assert.equal((await call('/config',{runtime:preview,requestOrigin:'https://treino.rvfisiologista.com.br'})).body.commercialCheckoutPreview,undefined)
  assert.equal((await createCommercial(preview,customer,publicApp)).status,503)
  assert.equal((await createCommercial(preview,customer,app,'https://treino.rvfisiologista.com.br')).status,503)
  const otherBuyer=await login('commercial-other',preview)
  assert.equal((await createCommercial(preview,otherBuyer,app)).status,503)
  assert.equal((await createCommercial(preview,null,app)).status,401)
  assert.equal((await call('/account',{runtime:preview,cookie:customer})).body.account.commercialCheckoutPreviewEligible,true)
  assert.equal((await call('/account',{runtime:preview,cookie:otherBuyer})).body.account.commercialCheckoutPreviewEligible,undefined)
  id='1002';merchantId='2002';preference=seller+'-8ba1cd51-ea20-4cbf-ac66-20d2d0f4f67a'
  const privateOrder=await createCommercial(preview,customer,app)
  assert.equal(privateOrder.status,201)
  assert.equal(privateOrder.body.order.amountCents,49900)
  await db.prepare("update lesson_records set published=json_set(published,'$.editorialReviewed',json('true')) where day=30").run()
  const assignLastMedia=media=>db.prepare("update lesson_records set published=json_set(published,'$.mediaId',?) where day=30").bind(media).run()
  await assignLastMedia('fixture-video-1')
  assert.equal((await createCommercial()).status,503,'vídeo repetido bloqueia nova venda')
  await assignLastMedia('fixture-video-30')
  const paused={...commercialEnv,PUBLIC_SALES_ENABLED:'false'}
  assert.equal((await call('/config',{runtime:paused})).body.salesEnabled,false)
  assert.equal((await createCommercial(paused)).status,503)
  assert.equal((await call('/config',{runtime:commercialEnv,handler:publicApp})).body.salesEnabled,true)
  assert.equal((await call('/config',{runtime:{...preview,PUBLIC_SALES_ENABLED:'true'}})).body.salesEnabled,false,'a prévia não pode abrir vendas públicas')
  assert.equal((await call('/config',{runtime:commercialEnv})).body.testCheckout,undefined)
  const commercialOrder=await createCommercial()
  assert.equal(commercialOrder.status,201)
  const liveId=commercialOrder.body.order.id
  assert.equal(liveId,privateOrder.body.order.id)
  assert.equal(commercialOrder.body.order.amountCents,49900)
  assert.equal(commercialOrder.body.order.test,false)
  assert.equal(draft.items[0].unit_price,499)
  assert.equal(draft.payer.email,'commercial@example.test')
  assert.equal(draft.payment_methods.installments,1)
  assert.deepEqual(draft.payment_methods.excluded_payment_types,[{id:'debit_card'},{id:'ticket'}])
  payment={...payment,id,status:'approved',date_approved:new Date(now).toISOString(),live_mode:false,payer:{id:'1122'},currency_id:'BRL',transaction_amount:499,external_reference:liveId,order:{id:merchantId,type:'mercadopago'}}
  merchant={...merchant,id:merchantId,external_reference:liveId,preference_id:preference,total_amount:499,payments:[{id}]}
  await notify(true,commercialEnv)
  assert.equal((await call('/orders/'+liveId,{runtime:commercialEnv,cookie:customer})).body.order.status,'pending')
  payment.live_mode=true
  assert.equal((await notify(true,paused)).status,200,'pedidos anteriores continuam aceitando confirmação quando novas vendas pausam')
  const liveOrder=(await call('/orders/'+liveId,{runtime:paused,cookie:customer})).body.order
  assert.equal(liveOrder.status,'approved')
  assert.equal(liveOrder.accessGranted,true)
  assert.equal(liveOrder.welcomeSent,true)
  assert.deepEqual(outbox.at(-1).message.to,['commercial@example.test'])
  assert.equal((await call('/orders/'+liveId,{runtime:env,cookie:student})).status,404)
  const plan={...commercialEnv,MP_COMMERCIAL_INSTALLMENT_PLAN:'3x-no-interest'}
  assert.equal((await call('/config',{runtime:commercialEnv,handler:publicApp})).body.installmentPlan,undefined)
  assert.equal((await call('/config',{runtime:{...plan,PUBLIC_SALES_ENABLED:'false'},handler:publicApp})).body.installmentPlan,undefined)
  assert.deepEqual((await call('/config',{runtime:plan,handler:publicApp})).body.installmentPlan,{interestFree:3})
  id='1003';merchantId='2003';preference=seller+'-'+randomUUID()
  const financed=await call('/orders',{runtime:plan,handler:publicApp,method:'POST',cookie:otherBuyer,headers:{Origin:origin,'Idempotency-Key':randomUUID()},body:{productId:'rv30'}})
  assert.equal(financed.status,201)
  assert.equal(draft.items[0].unit_price,499)
  assert.equal(draft.payment_methods.installments,undefined)
  assert.deepEqual(draft.payment_methods.excluded_payment_types,[{id:'debit_card'},{id:'ticket'}])
  const financedId=financed.body.order.id
  payment={...payment,id,external_reference:financedId,installments:6,transaction_details:{total_paid_amount:548.70},order:{id:merchantId,type:'mercadopago'}}
  merchant={...merchant,id:merchantId,external_reference:financedId,preference_id:preference,total_amount:499,payments:[{id}]}
  assert.equal((await notify(true,plan)).status,200)
  assert.equal((await call('/orders/'+financedId,{runtime:plan,cookie:otherBuyer})).body.order.status,'approved')
  const end=Date.parse('2027-01-01T00:00:00-03:00')
  const quote=async()=> (await call('/config',{runtime:plan,handler:publicApp})).body.product
  now=end-60000
  const natal=await login('commercial-natal',plan)
  const buyChristmas=()=>call('/orders',{runtime:plan,handler:publicApp,method:'POST',cookie:natal,headers:{Origin:origin,'Idempotency-Key':randomUUID()},body:{productId:'rv30',coupon:'NATAL10',amountCents:1}})
  preference=seller+'-'+randomUUID()
  assert.equal((await quote()).priceCents,44910)
  const sale=await buyChristmas()
  assert.equal(sale.status,201)
  assert.equal(sale.body.order.amountCents,44910)
  assert.equal(draft.items[0].unit_price,449.1)
  assert.equal(Date.parse(draft.expiration_date_to),end)
  assert.equal((await buyChristmas()).body.order.id,sale.body.order.id)
  now=end
  assert.equal((await quote()).priceCents,49900)
  assert.equal((await buyChristmas()).status,409)
  assert.equal((await call('/orders/'+sale.body.order.id+'/checkout',{runtime:plan,handler:publicApp,cookie:natal})).status,409)
  console.log('Mercado Pago: confirmação, matrícula e e-mail testados em D1 local para compra simulada de R$ 0,50 e checkout comercial simulado de R$ 499,00.')
 }finally{await mf.dispose()}
})().catch(error=>{console.error(error);process.exitCode=1})
