import {createPlatformHandler} from './worker.mjs'

const platform=createPlatformHandler({allowCheckoutPreview:true})

const pages=new Map([
 ['/', '/checkout.html'],
 ['/entrar', '/login.html'],
 ['/checkout/rv30', '/checkout.html'],
 ['/pagamento/sucesso', '/pagamento-confirmado.html'],
 ['/meus-cursos', '/aluno.html'],
 ['/privacidade', '/privacidade.html'],
 ['/termos', '/termos.html'],
 ['/curso/rv30', '/area.html']
])

// Dedicated Worker for the test checkout, with its own D1 and static assets.
export default {
 async fetch(request,env,ctx){
  const url=new URL(request.url)
  if(url.pathname.startsWith('/api/'))return platform.fetch(request,env,ctx)
  if(!['GET','HEAD'].includes(request.method))return new Response('Método não permitido.',{status:405})
  const asset=pages.get(url.pathname)||(/^\/curso\/rv30\/dia\/(?:[1-9]|[12]\d|30)$/.test(url.pathname)?'/area.html':null)
  if(asset)url.pathname=asset
  else if(!/^\/(assets|public)\//.test(url.pathname))return new Response('Página não encontrada.',{status:404})
  const result=await env.ASSETS.fetch(new Request(url,request))
  const headers=new Headers(result.headers)
  headers.set('Referrer-Policy','no-referrer')
  headers.set('X-Robots-Tag','noindex, nofollow')
  headers.set('X-Content-Type-Options','nosniff')
  headers.set('X-Frame-Options','DENY')
  headers.set('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'self'; img-src 'self' data:; style-src 'self'; object-src 'none'")
  return new Response(result.body,{status:result.status,headers})
 },
 async scheduled(controller,env,ctx){return platform.scheduled(controller,env,ctx)}
}
