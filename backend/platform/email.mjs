// Transactional e-mail. Real providers only: the Cloudflare Email Service
// binding (env.EMAIL) or Resend (env.RESEND_API_KEY secret). There is no
// simulated delivery: without a provider every caller fails closed.
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
export function emailProvider(env,flow){
 // Explicit switch: only turned on after a real delivery was confirmed for the sender domain.
 let enabled=env.EMAIL_DELIVERY_ENABLED
 if(flow==='invitation')enabled=env.EMAIL_INVITATIONS_ENABLED??enabled
 if(flow==='payment')enabled=env.PLATFORM_ENV==='production'?env.MP_COMMERCIAL_WELCOME_ENABLED:env.MP_TEST_WELCOME_ENABLED
 if(enabled!=='true')return null
 if(typeof env.EMAIL_FROM!=='string'||!/<[^<>@\s]+@[^<>@\s]+\.[^<>@\s]+>$|^[^<>@\s]+@[^<>@\s]+\.[^<>@\s]+$/.test(env.EMAIL_FROM.trim()))return null
 if(typeof env.RESEND_API_KEY==='string'&&env.RESEND_API_KEY.length>=20)return'resend'
 if(env.EMAIL&&typeof env.EMAIL.send==='function')return'cloudflare'
 return null
}
export async function sendEmail(env,{to,subject,html,text,idempotencyKey},flow,fetchImpl=fetch){
 const provider=emailProvider(env,flow)
 if(!provider)throw Object.assign(new Error('Envio de e-mail não configurado.'),{code:'EMAIL_NOT_CONFIGURED'})
 if(provider==='cloudflare'){
  const result=await env.EMAIL.send({to,from:env.EMAIL_FROM.trim(),subject,html,text})
  return{provider,messageId:result?.messageId||null}
 }
 const response=await fetchImpl('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json',...(idempotencyKey?{'Idempotency-Key':idempotencyKey}:{})},redirect:'manual',signal:AbortSignal.timeout(8000),body:JSON.stringify({from:env.EMAIL_FROM.trim(),to:[to],subject,html,text})})
 if(!response.ok)throw Object.assign(new Error('O provedor de e-mail recusou o envio.'),{code:'EMAIL_PROVIDER_'+response.status})
 const result=await response.json().catch(()=>({}))
 if(!result.id)throw Object.assign(new Error('O Resend não confirmou o envio.'),{code:'EMAIL_PROVIDER_NO_ID'})
 return{provider,messageId:result.id}
}
const siteOrigin=env=>String(env.EMAIL_ASSET_ORIGIN||'https://treino.rvfisiologista.com.br').replace(/\/$/,'')
function layout(env,{preheader,title,body,rv30=false}){
 const origin=siteOrigin(env)
 const brand=rv30
  ? {path:'/public/rv30/logo-quadrada.webp',width:80,height:80,name:'RV Treino 30 Dias'}
  : {path:'/public/logo-rv.png',width:100,height:49,name:'RV Fisiologia'}
 return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><title>${escape(title)}</title></head>
<body style="margin:0;padding:0;background:#061a22;font-family:Segoe UI,Helvetica,Arial,sans-serif;color:#e6f4f6">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${escape(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#061a22;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#0b2a33;border:1px solid #1d4b55;border-radius:20px;overflow:hidden">
<tr><td style="padding:28px 32px 18px;background:linear-gradient(135deg,#0d3a44,#0b2a33)"><img src="${origin}${brand.path}" width="${brand.width}" height="${brand.height}" alt="${brand.name}" style="display:block;border:0"></td></tr>
<tr><td style="padding:8px 32px 28px">${body}</td></tr>
<tr><td style="padding:20px 32px;border-top:1px solid #1d4b55;font-size:12px;line-height:1.6;color:#8fb3ba">RV Fisiologia — Rosângela Varas, fisiologista.<br>Mensagem automática do acesso à plataforma <a href="${origin}" style="color:#67d7f6">treino.rvfisiologista.com.br</a>. Não responda a este e-mail.</td></tr>
</table></td></tr></table></body></html>`
}
export function recoveryEmail(env,{name,code}){
 const first=escape(String(name||'').trim().split(/\s+/)[0]||'aluno')
 const digits=code.split('').map(d=>`<td style="width:44px;height:56px;background:#061a22;border:1px solid #2c6a76;border-radius:12px;font-size:28px;font-weight:700;color:#ffffff;text-align:center;font-family:Consolas,Menlo,monospace">${d}</td>`).join('<td style="width:8px"></td>')
 const body=`<h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;color:#ffffff">Seu código de recuperação</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.6">Olá, ${first}. Use o código abaixo para definir uma nova senha no RV Treino 30 Dias.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto 20px"><tr>${digits}</tr></table>
<p style="margin:0 0 12px;font-size:15px;line-height:1.6;text-align:center;color:#67d7f6"><strong>O código expira em 10 minutos</strong> e funciona uma única vez.</p>
<p style="margin:0;font-size:14px;line-height:1.6;color:#b7d0d5">Se você não solicitou a recuperação, ignore este e-mail. Sua senha atual continua valendo e ninguém terá acesso à sua conta sem este código.</p>`
 return{subject:`${code} é seu código do RV Treino 30 Dias`,html:layout(env,{preheader:`Código ${code} · expira em 10 minutos`,title:'Código de recuperação',body}),text:`RV Treino 30 Dias\n\nSeu código de recuperação: ${code}\nO código expira em 10 minutos e funciona uma única vez.\n\nSe você não solicitou a recuperação, ignore este e-mail. Sua senha atual continua valendo.\n\n${siteOrigin(env)}`}
}
export function invitationEmail(env,{name,link,courses,hours,rv30=false}){
 const first=String(name||'').trim().split(/\s+/)[0]
 const greeting=first?`Olá, ${first}!`:'Olá!'
 const subject=rv30?'Boas-vindas ao RV Treino 30 Dias':'Boas-vindas à RV Fisiologia'
 const introduction='Que bom ter você com a gente. Aqui você pode acessar as aulas liberadas, treinar no seu ritmo e acompanhar seu progresso com a orientação da fisiologista Rosângela Varas.'
 const nextStep='Crie sua senha para entrar na Área do Aluno.'
 const expiry=`Este link é pessoal, vale por ${hours} horas e pode ser usado uma única vez.`
 const coursesHtml=courses.length?`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;background:#102c39;border-left:3px solid #67d7f6;border-radius:8px"><tr><td style="padding:16px 18px">
<p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#9fe6fa">Cursos liberados para você</p>
<ul style="margin:0;padding-left:18px;font-size:15px;line-height:1.6;color:#f3f8fc">${courses.map(c=>`<li>${escape(c)}</li>`).join('')}</ul>
</td></tr></table>`:''
 const body=`<h1 style="margin:12px 0 16px;font-size:30px;line-height:1.18;color:#ffffff">${subject}</h1>
<p style="margin:0 0 10px;font-size:16px;font-weight:700;color:#f3f8fc">${escape(greeting)}</p>
<p style="margin:0 0 24px;font-size:16px;line-height:1.65;color:#dfebf1">${introduction}</p>
${coursesHtml}
<p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#f3f8fc">${nextStep}</p>
${emailButton(link,'Criar minha senha')}
<p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#b7d0d5">${expiry}</p>
<p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#dfebf1">A gente se vê nos treinos!<br><strong>Equipe RV Fisiologia</strong></p>
<p style="margin:0;font-size:13px;line-height:1.6;color:#b7d0d5">Se você não esperava este convite, pode ignorar este e-mail.</p>`
 const courseList=courses.length?`Cursos liberados para você\n${courses.map(c=>'- '+c).join('\n')}\n\n`:''
 const text=`${subject}\n\n${greeting}\n\n${introduction}\n\n${courseList}${nextStep}\n${link}\n\n${expiry}\n\nA gente se vê nos treinos!\nEquipe RV Fisiologia\n\nSe você não esperava este convite, pode ignorar este e-mail.`
 return{subject,html:layout(env,{preheader:'Crie sua senha para acessar suas aulas e começar no seu ritmo.',title:subject,body,rv30}),text}
}

function emailButton(link,label){
 return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 12px"><tr><td bgcolor="#67d7f6" style="border-radius:8px"><a href="${escape(link)}" style="display:inline-block;padding:14px 26px;font-size:16px;font-weight:700;color:#061a22;text-decoration:none">${escape(label)}</a></td></tr></table>`
}

export function passwordLinkEmail(env,{link,hours}){
 const subject='Redefina sua senha do RV Treino 30 Dias'
 const expiry=`O link vale por ${hours} horas e funciona uma única vez.`
 const body=`<h1 style="margin:0 0 18px;font-size:24px;line-height:1.3;color:#ffffff">Redefina sua senha</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.6">Use o link para criar uma nova senha para sua conta.</p>
${emailButton(link,'Redefinir minha senha')}
<p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#b7d0d5">${expiry}</p>
<p style="margin:0;font-size:14px;line-height:1.6;color:#b7d0d5">Se você não solicitou a recuperação, ignore este e-mail.</p>`
 return{subject,html:layout(env,{preheader:'Escolha uma nova senha para entrar no RV30.',title:subject,body}),text:`${subject}\n\n${link}\n\n${expiry}\n\nSe você não solicitou a recuperação, ignore este e-mail.`}
}

export function paymentWelcomeEmail(env,{name,link}){
 const first=String(name||'').trim().split(/\s+/)[0]
 const greeting=first?'Olá, '+first+'!':'Olá!'
 const subject='Boas-vindas ao RV Treino 30 Dias'
 const intro='Seu pagamento foi confirmado e o RV Treino 30 Dias já está disponível na sua conta.'
 const detail='Abra Meus cursos para acessar as aulas e começar no seu ritmo, com a orientação da fisiologista Rosângela Varas.'
 const body=`<h1 style="margin:12px 0 16px;font-size:30px;color:#ffffff">${subject}</h1>
<p style="font-size:16px;color:#f3f8fc"><strong>${escape(greeting)}</strong></p>
<p style="font-size:16px;line-height:1.65">${intro} ${detail}</p>
${emailButton(link,'Acessar minhas aulas')}
<p style="margin:24px 0 0;font-size:15px;color:#dfebf1">A gente se vê nos treinos!<br><strong>Equipe RV Fisiologia</strong></p>`
 return{subject,html:layout(env,{preheader:'Seu acesso às aulas está liberado.',title:subject,body,rv30:true}),
  text:[subject,greeting,intro,detail,link,'A gente se vê nos treinos!\nEquipe RV Fisiologia'].join('\n\n')}
}

export function registrationEmail(env,{name,link}){
 const first=String(name||'').trim().split(/\s+/)[0]
 const greeting=first?'Olá, '+first+'!':'Olá!'
 const subject='Confirme sua conta no RV Treino 30 Dias'
 const message='Confirme seu e-mail e escolha sua senha para entrar no RV Treino 30 Dias.'
 const expiry='Este link vale por 30 minutos. Se você não solicitou o cadastro, ignore esta mensagem.'
 const body=`<h1 style="margin:12px 0 16px;font-size:26px;color:#fff">${subject}</h1>
<p style="font-size:16px;color:#f3f8fc">${escape(greeting)}</p>
<p style="font-size:16px;line-height:1.6">${message}</p>
${emailButton(link,'Confirmar meu e-mail')}
<p style="font-size:14px;line-height:1.6;color:#b7d0d5">${expiry}</p>`
 return{subject,html:layout(env,{preheader:'Confirme seu endereço para concluir o cadastro.',title:subject,body,rv30:true}),
  text:[subject,greeting,message,link,expiry].join('\n\n')}
}
