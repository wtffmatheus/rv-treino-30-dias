import {authenticate,fail,rateLimit} from './auth.mjs'
import {readPlatformBody} from './admin-common.mjs'
import {paymentWelcomeEmail,sendEmail,emailProvider} from './email.mjs'
import {checkoutUrl,createPreference,linkedPayment,numericId,orderId,readPayment,signedPaymentId} from './mercado-pago.mjs'

const DURATION=365*86400000
const CHECKOUT_LIFETIME=3600000
const ORDER_FIELDS=`select o.*,c.seller_id,c.buyer_id,c.preference_id,c.expires_at,c.welcome_sent_at,
 exists(select 1 from platform_payment_access a join enrollments e on e.user_id=a.user_id and e.course_id='rv30'
  where a.order_id=o.id and e.source='payment' and e.revoked=0 and e.starts_at<=? and e.expires_at>?) as access_granted
 from platform_orders o join platform_payment_checkouts c on c.order_id=o.id where o.provider=?`

export const isTestBuyer=(session,settings)=>settings.test&&session.user.kind==='validation'&&session.user.email===settings.email&&session.roles.includes('student')
export const isCommercialBuyer=(session,settings)=>paymentAccountKinds(settings).includes(session.user.kind)&&session.roles.includes('student')&&!session.isAdmin
const buyerBinding=(settings,user)=>settings.test?settings.buyer:user
const paymentAccountKinds=settings=>settings.test?['validation','validation']:['commercial',settings.keepValidationAccounts?'validation':'commercial']
const findOrder=(db,id,userId,now,settings)=>db.prepare(ORDER_FIELDS+' and o.id=? and o.user_id=?').bind(now,now,settings.provider,id,userId).first()
const expose=(order,now)=>({id:order.id,courseId:'rv30',status:{paid:'approved',disputed:'chargeback',cancelled:'canceled'}[order.status]||order.status,
 amountCents:order.amount_cents,currency:order.currency,test:order.provider==='mercado_pago_test',reconciliationAvailable:true,accessGranted:!!order.access_granted,welcomeSent:!!order.welcome_sent_at,
 checkoutUrl:order.status==='pending'&&order.preference_id&&now<order.expires_at?'/api/orders/'+order.id+'/checkout':null})

async function reserveCheckout(db,user,key,settings,now){
 const id=crypto.randomUUID()
 const pending=`from platform_payment_checkouts c join platform_orders o on o.id=c.order_id
   where c.user_id=? and o.provider=? and (c.idempotency_key=? or (o.status='pending' and c.expires_at>? and o.amount_cents=?))`
 const batch=await db.batch([
  db.prepare(`insert into platform_orders(id,user_id,provider,provider_reference,status,amount_cents,currency,created_at,updated_at)
    select ?,?,?,?,'pending',?,'BRL',?,? where not exists(select 1 `+pending+')').bind(id,user,settings.provider,id,settings.amountCents,now,now,user,settings.provider,key,now,settings.amountCents),
  db.prepare(`insert into platform_payment_checkouts(order_id,user_id,idempotency_key,seller_id,buyer_id,expires_at)
    select id,?,?,?,?,? from platform_orders where id=?`).bind(user,key,settings.seller,buyerBinding(settings,user),Math.min(now+CHECKOUT_LIFETIME,settings.offer?.expiresAt??Infinity),id),
  db.prepare(`select o.id,o.status,o.amount_cents,c.preference_id,c.expires_at,c.seller_id,c.buyer_id `+pending+' order by (c.idempotency_key=?) desc,o.created_at desc limit 1').bind(user,settings.provider,key,now,settings.amountCents,key)
 ])
 return batch[2].results[0]
}

async function createOrder(request,env,session,now,settings,fetchImpl){
 const input=await readPlatformBody(request)
 const key=request.headers.get('Idempotency-Key')
 if(input.productId!=='rv30'||!orderId(key))fail(400,'PAYMENT_ORDER_INVALID','Confira o curso e reabra o checkout.')
 const db=env.QA_DB,user=session.user.id
 await rateLimit(env,'payment-order:'+user,12,now)
 if(!settings.test&&(session.hasAccess||(session.enrollment?.revoked&&session.enrollment.source!=='payment')))
  fail(409,'PAYMENT_ACCESS_EXISTS','Confira sua matrícula atual em Meus cursos antes de comprar.')
 if(input.coupon!=null&&input.coupon!==settings.offer?.code)
  fail(409,'COUPON_EXPIRED','Cupom indisponível. Atualize a página e confira o valor antes de continuar.')
 const order=await reserveCheckout(db,user,key,settings,now)
 if(!order||order.expires_at<=now)fail(409,'PAYMENT_ORDER_EXPIRED','O checkout expirou. Reabra a página para tentar novamente.')
 if(order.amount_cents!==settings.amountCents)fail(409,'PRICE_CHANGED','Atualize a página para conferir o novo preço.')
 if(order.seller_id!==settings.seller||order.buyer_id!==buyerBinding(settings,user))fail(409,'PAYMENT_ACCOUNT_CHANGED','Este checkout pertence a outra configuração de pagamento.')
 if(order.status==='pending'&&!order.preference_id){
  const claim=crypto.randomUUID()
  const result=await db.prepare(`update platform_payment_checkouts set creation_claim=?,creation_claim_until=?
    where order_id=? and preference_id is null and coalesce(creation_claim_until,0)<=?`).bind(claim,now+30000,order.id,now).run()
  if(!result.meta.changes)fail(409,'PAYMENT_CHECKOUT_PREPARING','O checkout está sendo preparado. Tente novamente em instantes.')
  try{
   const preference=await createPreference(fetchImpl,settings,order,session.user.email)
   await db.prepare(`update platform_payment_checkouts set preference_id=?,creation_claim=null,creation_claim_until=null
    where order_id=? and creation_claim=?`).bind(preference,order.id,claim).run()
  }catch(error){
   await db.prepare('update platform_payment_checkouts set creation_claim=null,creation_claim_until=null where order_id=? and creation_claim=?')
    .bind(order.id,claim).run()
   throw error
  }
 }
 return expose(await findOrder(db,order.id,user,now,settings),now)
}

async function settleOrder(db,settings,order,event,paymentId,now){
 const mark=crypto.randomUUID()
 const paid=event.status==='paid'
 const access=paid?[
  db.prepare(`insert into platform_payment_access(user_id,order_id)
   select o.user_id,o.id from platform_orders o join qa_users u on u.id=o.user_id
   join identity_metadata m on m.user_id=u.id join user_roles r on r.user_id=u.id and r.role='student'
   where o.id=? and exists(select 1 from platform_payment_checkouts where settlement_id=?)
    and u.status='active' and m.kind in (?,?) and m.verified_at is not null
    and not exists(select 1 from enrollments e where e.user_id=o.user_id and e.course_id='rv30'
     and (e.starts_at>=? or (e.source<>'payment' and (?=1 or e.revoked=1 or e.expires_at>?))))
   on conflict(user_id) do update set order_id=excluded.order_id`).bind(order.id,mark,...paymentAccountKinds(settings),event.approvedAt,Number(settings.test),event.approvedAt),
  db.prepare(`insert into enrollments(user_id,course_id,source,starts_at,expires_at,revoked,updated_at)
   select a.user_id,'rv30','payment',?,?,0,? from platform_payment_access a
   where a.order_id=? and exists(select 1 from platform_payment_checkouts where settlement_id=?)
   on conflict(user_id,course_id) do update set source=excluded.source,starts_at=excluded.starts_at,
    expires_at=excluded.expires_at,revoked=0,updated_at=excluded.updated_at`).bind(event.approvedAt,event.approvedAt+DURATION,now,order.id,mark)
 ]:[
  db.prepare(`update enrollments set revoked=1,updated_at=? where course_id='rv30' and source='payment'
    and user_id in(select user_id from platform_payment_access where order_id=?)
    and exists(select 1 from platform_payment_checkouts where settlement_id=?)`).bind(now,order.id,mark)
 ]
 await db.batch([
  db.prepare(`update platform_payment_checkouts set payment_id=?,settlement_id=?
    where order_id=? and (payment_id is null or payment_id=?)
    and not exists(select 1 from platform_payment_checkouts where payment_id=? and order_id<>?)
    and exists(select 1 from platform_orders o where o.id=order_id and
      ((?=1 and o.status='pending') or (?=0 and o.status in('pending','paid'))))`)
     .bind(paymentId,mark,order.id,paymentId,paymentId,order.id,Number(paid),Number(paid)),
  db.prepare(`update platform_orders set status=?,paid_at=coalesce(paid_at,?),updated_at=?
    where id=? and exists(select 1 from platform_payment_checkouts where settlement_id=?)`)
     .bind(event.status,event.approvedAt??null,now,order.id,mark),
  ...access,
  db.prepare(`insert into identity_events(id,user_id,actor_id,action,at) select ?,?,null,?,?
   where exists(select 1 from platform_payment_checkouts where settlement_id=?)`)
    .bind(mark,order.user_id,'payment_'+event.status,now,mark)
 ])
}

async function deliverWelcome(env,settings,orderId,now,fetchImpl){
 if(emailProvider(env,'payment')!=='resend')return
 const db=env.QA_DB
 const claim=await db.prepare(`update platform_payment_checkouts set welcome_claim_until=?
  where order_id=? and welcome_sent_at is null and coalesce(welcome_claim_until,0)<=?
   and exists(select 1 from platform_orders o join platform_payment_access a on a.order_id=o.id
    join qa_users u on u.id=a.user_id join enrollments e on e.user_id=u.id and e.course_id='rv30'
    where o.id=platform_payment_checkouts.order_id and o.status='paid' and o.paid_at>? and u.status='active' and (? is null or u.email=?)
    and e.source='payment' and e.revoked=0 and e.starts_at<=? and e.expires_at>?)`)
  .bind(now+60000,orderId,now,now-23*3600000,settings.email??null,settings.email??null,now,now).run()
 if(!claim.meta.changes)return
 const profile=await db.prepare(`select u.name,u.email from platform_orders o join qa_users u on u.id=o.user_id
  join platform_payment_access a on a.order_id=o.id join enrollments e on e.user_id=u.id and e.course_id='rv30'
  where o.id=? and o.status='paid' and (? is null or u.email=?) and u.status='active' and e.revoked=0`).bind(orderId,settings.email??null,settings.email??null).first()
 if(!profile)return
 await sendEmail(env,{to:profile.email,...paymentWelcomeEmail(env,{name:profile.name,link:settings.origin+'/meus-cursos'}),idempotencyKey:'rv30-welcome-'+orderId},'payment',fetchImpl)
 await db.prepare('update platform_payment_checkouts set welcome_sent_at=?,welcome_claim_until=null where order_id=?')
  .bind(now,orderId).run()
}

export async function retryPaymentWelcome(env,settings,now,fetchImpl){
 if(emailProvider(env,'payment')!=='resend')return
 const rows=await env.QA_DB.prepare(`select c.order_id from platform_payment_checkouts c
  join platform_orders o on o.id=c.order_id join platform_payment_access a on a.order_id=o.id
  where o.provider=? and o.status='paid' and o.paid_at>? and c.welcome_sent_at is null
  and coalesce(c.welcome_claim_until,0)<=? order by o.paid_at limit 10`)
  .bind(settings.provider,now-23*3600000,now).all()
 await Promise.all(rows.results.map(row=>deliverWelcome(env,settings,row.order_id,now,fetchImpl)
  .catch(()=>console.warn('payment_welcome_pending'))))
}

function queueWelcome(ctx,env,settings,id,now,fetchImpl){
 const task=deliverWelcome(env,settings,id,now,fetchImpl).catch(()=>console.warn('payment_welcome_pending'))
 if(ctx?.waitUntil)ctx.waitUntil(task)
 return ctx?.waitUntil?undefined:task
}

async function reconcile(env,settings,order,payment,paymentId,now,fetchImpl,ctx){
 if(order?.preference_id&&order.seller_id===settings.seller&&order.buyer_id===buyerBinding(settings,order.user_id)){
  const event=await linkedPayment(fetchImpl,settings,order,payment,paymentId,now)
  if(event){await settleOrder(env.QA_DB,settings,order,event,paymentId,now)
   if(event.status==='paid')await queueWelcome(ctx,env,settings,order.id,now,fetchImpl)
  }
 }
}

export async function paymentNotification(request,env,settings,now,fetchImpl,ctx){
 const id=await signedPaymentId(request,settings,now)
 const body=await readPlatformBody(request)
 if(body.type!=='payment'||String(body.data?.id)!==id)return{ok:true}
 const payment=await readPayment(fetchImpl,settings,id)
 if(!orderId(payment.external_reference))return{ok:true}
 const order=await env.QA_DB.prepare(ORDER_FIELDS+' and o.id=?').bind(now,now,settings.provider,payment.external_reference).first()
 await reconcile(env,settings,order,payment,id,now,fetchImpl,ctx)
 return{ok:true}
}

export async function paymentOrderRoute(request,env,settings,now,fetchImpl,ctx,response,canCreateOrder){
 const session=await authenticate(request,env,now)
 const eligible=settings.test?isTestBuyer(session,settings):isCommercialBuyer(session,settings)
 if(!eligible)fail(403,'PAYMENT_ACCOUNT_REQUIRED','Esta conta não pode iniciar o pagamento.')
 const {pathname}=new URL(request.url)
 if(pathname==='/api/orders'&&request.method==='POST'){
  if(!settings.test&&!await canCreateOrder(session))fail(503,'SALES_DISABLED','As inscrições estão em preparação.')
  return response({ok:true,order:await createOrder(request,env,session,now,settings,fetchImpl)},201)
 }
 const match=pathname.match(/^\/api\/orders\/([\w-]+)(?:\/(checkout|reconcile))?$/)
 const order=match&&orderId(match[1])&&await findOrder(env.QA_DB,match[1],session.user.id,now,settings)
 if(!order)fail(404,'PAYMENT_ORDER_NOT_FOUND','Pedido não localizado para esta conta.')
 if(!match[2]&&request.method==='GET')return response({ok:true,order:expose(order,now)})
 if(match[2]==='checkout'&&request.method==='GET'){
  if(order.amount_cents!==settings.amountCents)fail(409,'PRICE_CHANGED','Volte à inscrição e confira o valor atualizado.')
  if(!expose(order,now).checkoutUrl)fail(409,'PAYMENT_CHECKOUT_UNAVAILABLE','Este pedido não tem um checkout aberto.')
  return new Response(null,{status:303,headers:{Location:checkoutUrl(order.preference_id),'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}})
 }
 if(match[2]==='reconcile'&&request.method==='POST'){
  const {paymentId}=await readPlatformBody(request)
  if(typeof paymentId!=='string'||!numericId(paymentId))fail(400,'PAYMENT_ID_INVALID','Informe um identificador válido.')
  await rateLimit(env,'payment-reconcile:'+session.user.id,15,now)
  const payment=await readPayment(fetchImpl,settings,paymentId)
  await reconcile(env,settings,order,payment,paymentId,now,fetchImpl,ctx)
  return response({ok:true,order:expose(await findOrder(env.QA_DB,order.id,session.user.id,now,settings),now)})
 }
 fail(404,'PAYMENT_ORDER_NOT_FOUND','Operação de pagamento indisponível.')
}
