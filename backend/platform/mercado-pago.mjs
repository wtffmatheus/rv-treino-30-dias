import {fail} from './auth.mjs'
import accessTerms from '../access-terms.js'

const API='https://api.mercadopago.com'
const PAYMENT_PAGE='https://www.mercadopago.com.br/checkout/v1/redirect'
const PAYMENT_TYPES=new Set(['account_money','credit_card'])
export const TEST_AMOUNT_CENTS=50
export const numericId=value=>/^\d{1,18}$/.test(String(value??''))
export const orderId=value=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value??''))
const testSeller=(account,seller)=>String(account.id)===seller&&account.site_id==='MLB'&&Array.isArray(account.tags)&&account.tags.includes('test_user')

export function testPaymentSettings(env){
 if(env.PLATFORM_ENV!=='staging'||env.MP_TEST_CHECKOUT_ENABLED!=='true')return null
 const {MP_TEST_ACCESS_TOKEN:token,MP_TEST_SELLER_ID:seller,MP_TEST_BUYER_ID:buyer,MP_TEST_STUDENT_EMAIL:email,MP_TEST_WEBHOOK_SECRET:secret}=env
 if(!/^(APP_USR|TEST)-[A-Za-z0-9-]{16,}$/.test(token??'')||!numericId(seller)||!numericId(buyer)||seller===buyer||
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email??''))return null
 let site
 try{site=new URL(env.MP_TEST_ORIGIN)}catch{return null}
 if(site.protocol!=='https:'||site.href!==site.origin+'/'||site.username||site.password||
    !String(env.PREVIEW_ORIGINS||'').split(',').includes(site.origin)||
    site.hostname.endsWith('.rvfisiologista.com.br')||site.hostname==='rvfisiologista.com.br')return null
 return{token,seller,buyer,email:email.toLowerCase(),secret:typeof secret==='string'&&secret.length>=24?secret:null,origin:site.origin,test:true,provider:'mercado_pago_test',amountCents:TEST_AMOUNT_CENTS}
}

export function commercialPaymentSettings(env){
 if(env.PLATFORM_ENV!=='production')return null
 const {MP_COMMERCIAL_ACCESS_TOKEN:token,MP_COMMERCIAL_SELLER_ID:seller,MP_COMMERCIAL_WEBHOOK_SECRET:secret,PUBLIC_REGISTRATION_ORIGIN:origin}=env
 if(!/^APP_USR-[A-Za-z0-9-]{16,}$/.test(token??'')||!numericId(seller)||seller===env.MP_TEST_SELLER_ID||
    typeof secret!=='string'||secret.length<24)return null
 let site
 try{site=new URL(origin)}catch{return null}
 if(site.protocol!=='https:'||site.href!==site.origin+'/'||!String(env.PREVIEW_ORIGINS||'').split(',').includes(site.origin))return null
 // Enable only after confirming 3x without interest and later installments
 // with buyer-paid interest in the seller's Checkout Pro settings.
 const interestFreeInstallments=env.MP_COMMERCIAL_INSTALLMENT_PLAN==='3x-no-interest'?3:1
 return{token,seller,secret,origin:site.origin,test:false,provider:'mercado_pago',amountCents:accessTerms.PRICE_CENTS,interestFreeInstallments,keepValidationAccounts:env.KEEP_VALIDATION_ACCOUNTS==='true'}
}

async function requestProvider(fetchImpl,settings,url,options={}){
 const operation=new URL(url).pathname.replace(/\/\d+$/,'/:id')
 let response
 try{response=await fetchImpl(url,{...options,headers:{Authorization:'Bearer '+settings.token,...options.headers},redirect:'manual',signal:AbortSignal.timeout(6500)})}
 catch(error){
  console.warn('mercado_pago_request_failed',operation,error?.name==='TimeoutError'?'timeout':'network')
  fail(502,'PAYMENT_PROVIDER_UNAVAILABLE','O Mercado Pago está indisponível. Tente novamente.')
 }
 if(!response.ok)console.warn('mercado_pago_response_failed',operation,response.status)
 const body=response.ok?await response.json().catch(()=>null):null
 if(!body||typeof body!=='object')fail(502,'PAYMENT_PROVIDER_UNAVAILABLE','O Mercado Pago não confirmou a solicitação. Tente novamente.')
 return body
}

export function checkoutUrl(preferenceId){
 return PAYMENT_PAGE+'?pref_id='+encodeURIComponent(preferenceId)
}

export async function createPreference(fetchImpl,settings,order,email){
 const [seller,methods]=await Promise.all([
  requestProvider(fetchImpl,settings,API+'/users/me'),
  settings.test?null:requestProvider(fetchImpl,settings,API+'/v1/payment_methods')
 ])
 const expected=String(seller.id)===settings.seller&&seller.site_id==='MLB'&&Array.isArray(seller.tags)
 if(!expected||testSeller(seller,settings.seller)!==settings.test)
  fail(503,'PAYMENT_SELLER_MISMATCH','A credencial do Mercado Pago não pertence à conta vendedora configurada.')
 const title=settings.test?'RV Treino 30 Dias - inscrição de teste':'RV Treino 30 Dias'
 if(!settings.test&&(!Array.isArray(methods)||!methods.some(method=>method.status==='active'&&PAYMENT_TYPES.has(method.payment_type_id))))
  fail(503,'PAYMENT_METHODS_UNAVAILABLE','O vendedor ainda não tem um meio de pagamento habilitado para este checkout.')
 const excluded=Array.isArray(methods)?[...new Set(methods.map(method=>method.payment_type_id).filter(id=>typeof id==='string'&&!PAYMENT_TYPES.has(id)))]:[]
 const paymentMethods={
  // An active plan uses the provider's maximum and per-card terms.
  ...(settings.test||settings.interestFreeInstallments!==3?{installments:1}:{}),
  ...(!settings.test?{excluded_payment_types:excluded.map(id=>({id}))}:{})
 }
 const callback=settings.origin+'/pagamento/sucesso?pedido='+order.id
 const data=await requestProvider(fetchImpl,settings,API+'/checkout/preferences',{method:'POST',
  headers:{'Content-Type':'application/json','X-Idempotency-Key':order.id},
  body:JSON.stringify({
   items:[{id:'rv30',title,currency_id:'BRL',quantity:1,unit_price:order.amount_cents/100}],
   ...(!settings.test?{payer:{email}}:{}),
   external_reference:order.id,expires:true,expiration_date_to:new Date(order.expires_at).toISOString(),
   back_urls:{success:callback,failure:callback,pending:callback},auto_return:'approved',payment_methods:paymentMethods,
   ...(settings.secret?{notification_url:settings.origin+'/api/webhooks/mercadopago?source_news=webhooks'}:{})
  })})
 const [item]=Array.isArray(data.items)?data.items:[]
 if(typeof data.id!=='string'||!data.id.startsWith(settings.seller+'-')||!/^[0-9a-z-]{12,100}$/i.test(data.id)||
  String(data.collector_id)!==settings.seller||data.external_reference!==order.id||data.items?.length!==1||
  item?.id!=='rv30'||item.currency_id!=='BRL'||item.quantity!==1||item.unit_price!==order.amount_cents/100||
  data.init_point!==checkoutUrl(data.id))fail(502,'PAYMENT_PREFERENCE_INVALID','O Mercado Pago retornou um checkout inesperado.')
 return data.id
}

export async function signedPaymentId(request,settings,now){
 if(!settings.secret)fail(503,'PAYMENT_WEBHOOK_NOT_CONFIGURED','A assinatura do webhook ainda está em configuração.')
 const url=new URL(request.url)
 const values=url.searchParams.getAll('data.id')
 const parts=(request.headers.get('x-signature')||'').split(',').map(part=>part.trim())
 const ts=parts.filter(part=>part.startsWith('ts=')).map(part=>part.slice(3))
 const v1=parts.filter(part=>part.startsWith('v1=')).map(part=>part.slice(3))
 const requestId=request.headers.get('x-request-id')||''
 const timestamp=Number(ts[0])*(ts[0]?.length===13?1:1000)
 if(values.length!==1||!numericId(values[0])||ts.length!==1||!/^\d{10}(?:\d{3})?$/.test(ts[0])||
    Math.abs(now-timestamp)>900000||v1.length!==1||!(/^[a-f0-9]{64}$/i.test(v1[0]))||!(/^[A-Za-z0-9_-]{1,128}$/.test(requestId)))
  fail(401,'PAYMENT_SIGNATURE_INVALID','Assinatura da notificação inválida.')
 const encoder=new TextEncoder()
 const key=await crypto.subtle.importKey('raw',encoder.encode(settings.secret),{name:'HMAC',hash:'SHA-256'},false,['verify'])
 const message=encoder.encode('id:'+values[0]+';request-id:'+requestId+';ts:'+ts[0]+';')
 const signature=Uint8Array.from(v1[0].match(/../g),value=>Number.parseInt(value,16))
 if(!await crypto.subtle.verify('HMAC',key,signature,message))fail(401,'PAYMENT_SIGNATURE_INVALID','Assinatura da notificação inválida.')
 return values[0]
}

export const readPayment=(fetchImpl,settings,id)=>requestProvider(fetchImpl,settings,API+'/v1/payments/'+id)
export async function linkedPayment(fetchImpl,settings,order,payment,id,now){
 if(String(payment.id)!==id||String(payment.collector_id)!==order.seller_id||
    (settings.test?String(payment.payer?.id)!==order.buyer_id:payment.live_mode!==true)||
    payment.external_reference!==order.id||payment.currency_id!==order.currency||payment.transaction_amount!==order.amount_cents/100||
    payment.order?.type!=='mercadopago'||!numericId(payment.order.id)||!PAYMENT_TYPES.has(payment.payment_type_id))return null
 const merchant=await requestProvider(fetchImpl,settings,API+'/merchant_orders/'+payment.order.id)
 if(String(merchant.id)!==String(payment.order.id)||String(merchant.collector?.id)!==order.seller_id||
    (settings.test&&merchant.payer?.id!=null&&String(merchant.payer.id)!==order.buyer_id)||merchant.external_reference!==order.id||
    merchant.preference_id!==order.preference_id||merchant.total_amount!==order.amount_cents/100||
    !Array.isArray(merchant.payments)||!merchant.payments.some(item=>String(item.id)===id))return null

 if(payment.status==='refunded'||payment.transaction_amount_refunded===order.amount_cents/100)return{status:'refunded'}
 if(['charged_back','in_mediation'].includes(payment.status))return{status:'disputed'}
 const approvedAt=Date.parse(payment.date_approved??'')
 if(payment.status==='approved'&&payment.status_detail==='accredited'&&payment.captured===true&&
    Number.isFinite(approvedAt)&&approvedAt>=order.created_at-60000&&approvedAt<=now+60000)return{status:'paid',approvedAt}
 return null
}
