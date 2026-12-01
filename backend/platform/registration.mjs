import {hashPassword,sha} from '../qa/core.mjs'
import {fail,rateLimit} from './auth.mjs'
import {text} from './admin-common.mjs'
import {emailProvider,registrationEmail,sendEmail} from './email.mjs'

const LIFETIME=30*60000,RESEND_INTERVAL=60000
const GENERIC={ok:true,message:'Confira seu e-mail para confirmar a conta. Se você já tem cadastro, entre com sua senha ou recupere o acesso.'}
const blocked=()=>fail(503,'PUBLIC_AUTH_PENDING','O cadastro público ainda está em preparação.')
const tokenInvalid=()=>fail(400,'TOKEN_INVALID','Link inválido, expirado ou já utilizado.')
const ip=request=>String(request.headers.get('CF-Connecting-IP')||'shared')

export function registrationOrigin(env){
 if(env.PLATFORM_ENV!=='production'||env.PUBLIC_REGISTRATION_ENABLED!=='true'||emailProvider(env)!=='resend')return null
 let url
 try{url=new URL(env.PUBLIC_REGISTRATION_ORIGIN)}catch{return null}
 if(url.protocol!=='https:'||url.href!==url.origin+'/'||!String(env.PREVIEW_ORIGINS||'').split(',').includes(url.origin))return null
 return url.origin
}

export async function requestRegistration(request,env,input,now,ctx,fetchImpl){
 const origin=registrationOrigin(env)
 if(!origin)blocked()
 const name=text(input.name,'o nome completo',100,true).replace(/\s+/g,' ')
 const email=typeof input.email==='string'?input.email.trim().toLowerCase():''
 if(name.length<3)fail(400,'REGISTRATION_NAME','Informe seu nome completo.')
 if(email.length>254||!(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))fail(400,'EMAIL_INVALID','Informe um e-mail válido.')
 await rateLimit(env,'registration-ip:'+ip(request),20,now)
 await rateLimit(env,'registration-email:'+email,5,now)
 if(env.REGISTRATION_PREVIEW_EMAIL&&email!==env.REGISTRATION_PREVIEW_EMAIL)return GENERIC
 const db=env.QA_DB,token=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('')
 const tokenHash=await sha(token)
 const commit=await db.batch([
  db.prepare('delete from public_registrations where expires_at<=?').bind(now),
  db.prepare(`insert into public_registrations(email,token_hash,name,created_at,expires_at)
   select ?,?,?,?,? where not exists(select 1 from qa_users where email=?)
   on conflict(email) do update set token_hash=excluded.token_hash,name=excluded.name,
    created_at=excluded.created_at,expires_at=excluded.expires_at where public_registrations.created_at<=?`)
   .bind(email,tokenHash,name,now,now+LIFETIME,email,now-RESEND_INTERVAL)
 ])
 if(commit[1].meta.changes) {
  const link=origin+'/entrar#token='+token+'&type=registration'
  const delivery=sendEmail(env,{to:email,...registrationEmail(env,{name,link}),idempotencyKey:'rv30-registration-'+tokenHash},undefined,fetchImpl)
   .catch(async()=>{
    console.warn('registration_email_pending')
    await db.prepare('delete from public_registrations where token_hash=?').bind(tokenHash).run()
   })
  if(ctx?.waitUntil)ctx.waitUntil(delivery);else await delivery
 }
 return GENERIC
}

export async function acceptRegistration(request,env,input,now){
 if(!registrationOrigin(env))blocked()
 if(typeof input.token!=='string'||!(/^[a-f0-9]{64}$/.test(input.token)))tokenInvalid()
 await rateLimit(env,'registration-accept-ip:'+ip(request),30,now)
 const hash=await sha(input.token),db=env.QA_DB
 await rateLimit(env,'registration-token:'+hash,6,now)
 const row=await db.prepare('select email,name from public_registrations where token_hash=? and expires_at>?').bind(hash,now).first()
 if(!row)tokenInvalid()
 const password=await hashPassword(input.password,env.AUTH_PASSWORD_PEPPER),id=crypto.randomUUID()
 const result=await db.batch([
  db.prepare(`insert into qa_users(id,email,name,password_salt,password_hash,created_at)
   select ?,email,name,?,?,? from public_registrations where token_hash=? and expires_at>?
   on conflict(email) do nothing`).bind(id,password.salt,password.hash,now,hash,now),
  db.prepare(`insert into identity_metadata(user_id,kind,verified_at,verification_method)
   select id,'commercial',?,'email' from qa_users where id=?`).bind(now,id),
  db.prepare(`insert into user_roles(user_id,role,assigned_at)
   select id,'student',? from qa_users where id=?`).bind(now,id),
  db.prepare(`insert into identity_events(id,user_id,actor_id,action,at)
   select ?,id,id,'registration_accepted',? from qa_users where id=?`).bind(crypto.randomUUID(),now,id),
  db.prepare('delete from public_registrations where token_hash=? and exists(select 1 from qa_users where id=?)').bind(hash,id)
 ])
 if(result[0].meta.changes!==1)tokenInvalid()
 return{ok:true,message:'E-mail confirmado. Entre com a senha que você acabou de criar.'}
}
