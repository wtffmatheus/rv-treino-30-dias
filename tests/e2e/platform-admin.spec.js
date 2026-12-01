// UI contracts with fixture APIs; connected D1/R2 journeys are verified separately.
const{test,expect}=require('@playwright/test')
async function setup(page,{support=false,emailDelivery=true,reauthenticate=false}={}){
 const calls=[],document={title:'Dia 01',description:'Descrição',objective:'Objetivo',instructions:'Orientações',materials:[],warnings:[],durationLabel:'',order:1,mediaId:null,coverId:null,editorialReviewed:false}
 let fresh=!reauthenticate
 await page.route('**/api/**',route=>{
  const request=route.request(),url=new URL(request.url()),path=url.pathname,method=request.method();calls.push({path,method,body:method==='POST'||method==='PUT'?request.postDataJSON():null})
  const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)})
  if(path==='/api/config')return json({ok:true,configured:true,qaOnly:true,platformMode:true,platformIdentity:true,platformAdmin:true,salesEnabled:false})
  if(path==='/api/account')return json({ok:true,isAdmin:!support,account:{id:'admin',email:'admin@example.test',name:'Conta de fixture',roles:support?['student']:['admin'],entitlements:[],testAccount:true}})
  if(path==='/api/admin/metrics')return json({ok:true,totals:{students:2,blocked:0,activeEnrollments:1,expiredEnrollments:0,newStudents:2,activeStudents:1,lessonsStarted:3,lessonsCompleted:1,averageProgress:2,completionRate:0,averageActivitySeconds:21,pendingSupport:0},activity:[],lessons:[],orders:[],definitions:{activity:'Atividade de fixture',period:'Período de fixture',notCompleted:'Sem conclusão'}})
  if(reauthenticate&&path==='/api/auth/login'&&method==='POST'){
   fresh=request.postDataJSON().password==='RuntimeFixturePassword123'
   return fresh?json({ok:true,isAdmin:true,user:{id:'admin'}}):json({ok:false,code:'LOGIN_FAILED',message:'E-mail ou senha inválidos.'},401)
  }
  if(path==='/api/admin/students'&&method==='POST'){
   if(reauthenticate)return fresh?json({ok:true,id:'pending',message:'Aluno criado. Convite enviado.'},201):json({ok:false,code:'REAUTH_REQUIRED',message:'Entre novamente no painel para confirmar esta alteração.'},403)
   return json({ok:false,message:'Já existe uma conta com esse e-mail.'},409)
  }
  if(path==='/api/admin/students')return json({ok:true,students:[{id:'pending',name:'Aluna de validação',status:'active',completed:0},{id:'active',name:'Aluno ativo',status:'active',verified_at:1,completed:0},{id:'blocked',name:'Aluno bloqueado',status:'blocked',completed:0}],total:3,page:1})
  if(path==='/api/admin/students/pending')return json({ok:true,user:{id:'pending',name:'Aluna de validação',email:'pending@example.test',status:'active'},emailDelivery,profile:{phone:''},roles:['student'],courses:[],enrollments:[],progress:[],activity:{seconds:0},notes:[],history:[],events:[]})
  if(path==='/api/admin/identity-tokens'&&method==='POST')return json({ok:true,delivery:'email',message:'Convite enviado por e-mail.'})
  if(path==='/api/admin/orders')return json({ok:true,orders:[],message:'Gateway não homologado.'})
  if(path==='/api/admin/content')return json({ok:true,course:{revision:1,draft:{title:'RV 30',description:'',priceCents:49900,accessDurationDays:365}},lessons:[{day:1,revision:1,draft:document,published:null}]})
  if(path==='/api/admin/media')return json({ok:true,media:[]})
  if(path==='/api/admin/courses')return json({ok:true,courses:[{id:'rv30',title:'RV Treino 30 Dias',state:'published',published_lessons:29,lessons:30,enrollments:1,revision:1},{id:'mobilidade',title:'Mobilidade',state:'published',published_lessons:3,lessons:3,enrollments:0,revision:1}]})
  if(path.endsWith('/versions'))return json({ok:true,versions:[]})
  if(path==='/api/admin/content/lesson/1'&&method==='PUT')return json({ok:false,message:'Outra alteração foi salva. Recarregue antes de editar novamente.'},409)
  if(path==='/api/support')return json({ok:true,threads:[{id:'thread',subject:'Dúvida segura',status:'answered',updated_at:1,unread:1}]})
  if(path==='/api/support/thread'&&method==='GET')return json({ok:true,thread:{subject:'Dúvida segura'},messages:[{sender_role:'admin',body:'<img src=x onerror=alert(1)>',at:1}]})
  if(path==='/api/support/thread')return json({ok:true})
  return json({ok:false,message:'Não localizado'},404)
 })
 return calls
}
test('Verificação do aluno: validação manual e exclusão confirmada ficam no perfil',async({page})=>{
 await setup(page)
 let paid=false
 const deleted=[]
 await page.route('**/api/admin/students/*',async route=>{
  const r=route.request()
  if(!['/api/admin/students/pending','/api/admin/students/active'].includes(new URL(r.url()).pathname))return route.fallback()
  const id=new URL(r.url()).pathname.split('/').at(-1)
  const email=id+'@example.test',name=id==='pending'?'Aluna de validação':'Aluno ativo'
  const isPaid=id==='active'&&paid
  const reply=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)})
  if(r.method()==='PATCH'){
   expect(r.postDataJSON()).toEqual({action:'verify_payment',confirmed:true})
   paid=true
   return reply({ok:true})
  }
  if(r.method()==='DELETE'){
   const confirmation=r.postDataJSON().email
   if(confirmation!==email)return reply({ok:false,message:'Digite o e-mail do aluno para confirmar a exclusão.'},400)
   deleted.push(id)
   return reply({ok:true})
  }
  return reply({ok:true,user:{id,email,name,status:'active'},review:{verifiedAt:isPaid?Date.now():null,canValidatePaid:!isPaid,canDeleteTest:!isPaid},roles:['student'],courses:[],enrollments:[],progress:[],activity:{seconds:0},profile:{phone:''},notes:[],history:[],events:[]})
 })
 await page.goto('/admin?view=students&id=active')
 const review=page.locator('[data-student-review]')
 await expect(page.locator('.admin-view > :last-child')).toHaveAttribute('data-student-review','')
 await review.getByRole('button',{name:'Validar como aluno pago'}).click()
 const verify=page.getByRole('dialog',{name:'Validar como aluno pago'})
 await expect(verify.getByText(/conferiu o pagamento de Aluno ativo/)).toBeVisible()
 await verify.getByRole('button',{name:'Confirmar validação'}).click()
 await expect(review.getByText('Pagamento validado pela equipe')).toBeVisible()
 await expect(review.getByRole('button',{name:'Apagar aluno teste'})).toHaveCount(0)
 await page.goto('/admin?view=students&id=pending')
 await review.getByRole('button',{name:'Apagar aluno teste'}).click()
 const erase=page.getByRole('dialog',{name:'Apagar aluno teste'})
 await expect(erase.getByRole('button',{name:'Fechar'})).toBeFocused()
 await erase.getByRole('button',{name:'Fechar'}).click()
 expect(deleted).toEqual([])
 await review.getByRole('button',{name:'Apagar aluno teste'}).click()
 const email=erase.getByLabel('E-mail da conta de teste')
 await email.fill('errado@example.test')
 await erase.getByRole('button',{name:'Apagar definitivamente'}).click()
 await expect(erase.getByRole('status')).toHaveText('Digite o e-mail do aluno para confirmar a exclusão.')
 expect(deleted).toEqual([])
 await email.fill('pending@example.test')
 await erase.getByRole('button',{name:'Apagar definitivamente'}).click()
 await expect(page.getByText('Aluno de teste apagado.',{exact:true})).toBeVisible()
 await expect(page).toHaveURL(/view=students$/)
 expect(deleted).toEqual(['pending'])
})

test('Administração: indicadores do contrato, período e navegação mobile por teclado',async({page})=>{
 const calls=await setup(page);await page.goto('/admin');await expect(page.locator('.platform-metric')).toHaveCount(9)
 await expect(page.locator('.platform-alerts').getByText('Nenhum alerta no momento.',{exact:true})).toBeVisible()
 await page.getByLabel('Período',{exact:true}).selectOption('7');await expect.poll(()=>calls.filter(x=>x.path==='/api/admin/metrics').length).toBe(2)
 for(const width of [320,390,768,1024,1440,1920]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1)}
 await page.setViewportSize({width:390,height:844});await expect(page.locator('.platform-navigation')).toHaveJSProperty('open',false);await page.locator('.platform-navigation summary').focus();await page.keyboard.press('Enter');await expect(page.locator('.platform-navigation')).toHaveJSProperty('open',true);await page.getByRole('link',{name:'Alunos',exact:true}).click();await expect(page.getByRole('heading',{name:'Alunos',exact:true})).toBeVisible()
})
test('Administração: criação usa o servidor e apresenta conflito sem anunciar sucesso',async({page})=>{
 const calls=await setup(page);await page.goto('/admin?view=students');await page.getByRole('button',{name:'Cadastrar novo aluno',exact:true}).click()
 const dialog=page.locator('[data-student-create]');await dialog.getByLabel('Nome completo',{exact:true}).fill('Conta de fixture');await dialog.getByLabel('E-mail',{exact:true}).fill('fixture@example.test');await dialog.locator('[data-course-option=mobilidade] input[type=checkbox]').check();await dialog.getByLabel('Validade da matrícula em Mobilidade').selectOption('90');await dialog.getByRole('button',{name:'Cadastrar aluno',exact:true}).click();await expect(dialog.getByRole('status').filter({hasText:'Já existe uma conta'})).toBeVisible()
 const posts=calls.filter(x=>x.path==='/api/admin/students'&&x.method==='POST');expect(posts).toHaveLength(1);expect(posts[0].body.courses).toEqual([{id:'mobilidade',days:90}]);expect(posts[0].body.sendInvite).toBe(true);expect(JSON.stringify(posts[0].body)).not.toMatch(/password/i)
})
test('Administração: confirma a sessão mantendo os dados do cadastro',async({page})=>{
 const calls=await setup(page,{reauthenticate:true});await page.goto('/admin?view=students');await page.getByRole('button',{name:'Cadastrar novo aluno',exact:true}).click()
 const registration=page.locator('[data-student-create]'),submit=registration.getByRole('button',{name:'Cadastrar aluno',exact:true})
 await registration.getByLabel('Nome completo').fill('Aluna de validação')
 await registration.getByLabel('E-mail',{exact:true}).fill('pending@example.test')
 await registration.locator('[data-course-option=rv30] input[type=checkbox]').check()
 await registration.getByLabel('Validade da matrícula em RV Treino 30 Dias').selectOption('90')
 await submit.click()
 const challenge=page.locator('[data-student-reauth]'),password=challenge.getByLabel('Senha da conta de administrador')
 await expect(password).toBeFocused();await expect(submit).toBeDisabled()
 if(process.env.RV_REAUTH_QA_CAPTURE){
  for(const [width,height] of [[320,760],[375,812],[390,844],[430,932],[768,1024],[1024,768],[1366,768],[1440,900],[1920,1080]]){
   await page.setViewportSize({width,height});await password.scrollIntoViewIfNeeded()
   expect(await challenge.evaluate(node=>node.scrollWidth<=node.clientWidth+1)).toBeTruthy()
   if([390,768,1366,1440,1920].includes(width))await page.screenshot({path:`output/qa-previews/reauth-cadastro/${width}x${height}.png`})
  }
 }
 await password.fill('SenhaErradaFixture123');await password.press('Enter')
 await expect(challenge.getByRole('status')).toHaveText('E-mail ou senha inválidos.')
 await expect(password).toHaveValue('')
 await password.fill('RuntimeFixturePassword123');await password.press('Enter')
 await expect(challenge).toBeHidden()
 await expect(submit).toBeFocused()
 await expect(registration.getByLabel('Nome completo')).toHaveValue('Aluna de validação')
 await expect(registration.getByLabel('Validade da matrícula em RV Treino 30 Dias')).toHaveValue('90')
 const registrations=()=>calls.filter(x=>x.path==='/api/admin/students'&&x.method==='POST')
 expect(registrations()).toHaveLength(1)
 await submit.click()
 await expect(page.getByRole('heading',{name:'Aluna de validação',exact:true})).toBeVisible()
 expect(registrations().map(x=>x.body)).toEqual(Array(2).fill({name:'Aluna de validação',email:'pending@example.test',phone:'',courses:[{id:'rv30',days:90}],sendInvite:true}))
})
test('Administração: enviar convite fica junto de gerar convite e usa o perfil existente',async({page})=>{
 const calls=await setup(page);await page.goto('/admin?view=students&id=pending')
 const section=page.getByRole('heading',{name:'Acesso seguro',exact:true}).locator('..')
 const actions=section.getByRole('button',{name:'Gerar convite de ativação',exact:true}).locator('..')
 await actions.getByRole('button',{name:'Enviar convite por e-mail',exact:true}).click()
 await expect(section.getByRole('status').filter({hasText:'Convite enviado por e-mail.'})).toBeVisible()
 expect(calls.filter(x=>x.path==='/api/admin/identity-tokens').map(x=>x.body)).toEqual([{userId:'pending',purpose:'invitation',delivery:'email'}])
 expect(calls.filter(x=>x.path==='/api/admin/students'&&x.method==='POST')).toHaveLength(0)
})
test('Administração: aluno pendente recebe o convite diretamente da lista',async({page})=>{
 const calls=await setup(page);await page.setViewportSize({width:390,height:844});await page.goto('/admin?view=students')
 const row=page.getByRole('row').filter({hasText:'Aluna de validação'})
 await expect(row).toBeVisible()
 const captureWidths=[[390,844],[768,1024],[1366,768],[1440,900],[1920,1080]]
 for(const [width,height] of [...captureWidths,[320,760],[375,812],[430,932],[1024,768]]){
  await page.setViewportSize({width,height})
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1)
  await expect(row.getByRole('button',{name:'Enviar convite por e-mail',exact:true})).toBeVisible()
  if(process.env.RV_INVITE_QA_CAPTURE&&captureWidths.some(([size])=>size===width))await page.screenshot({path:`output/qa-previews/convites-lista/${width}x${height}.png`})
 }
 await page.setViewportSize({width:390,height:844})
 await row.getByRole('button',{name:'Enviar convite por e-mail',exact:true}).click()
 await expect(row.getByRole('status')).toHaveText('Convite enviado por e-mail.')
 await expect(page.getByRole('button',{name:'Enviar convite por e-mail',exact:true})).toHaveCount(1)
 expect(calls.filter(x=>x.path==='/api/admin/identity-tokens').map(x=>x.body)).toEqual([{userId:'pending',purpose:'invitation',delivery:'email'}])
 await row.getByRole('link',{name:'Abrir ficha',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Aluna de validação',exact:true})).toBeVisible()
})
test('Administração: envio indisponível mantém o convite privado acessível',async({page})=>{
 await setup(page,{emailDelivery:false});await page.goto('/admin?view=students&id=pending')
 const section=page.getByRole('heading',{name:'Acesso seguro',exact:true}).locator('..')
 await expect(section.getByRole('button',{name:'Enviar convite por e-mail',exact:true})).toBeDisabled()
 await expect(section.getByRole('button',{name:'Gerar convite de ativação',exact:true})).toBeEnabled()
})
test('Administração: página curta mantém o conteúdo junto ao menu no mobile',async({page})=>{
 await setup(page);await page.setViewportSize({width:390,height:844});await page.goto('/admin?view=orders');await expect(page.getByRole('heading',{name:'Pedidos e pagamentos',exact:true})).toBeVisible()
 const gap=await page.evaluate(()=>document.querySelector('main').getBoundingClientRect().top-document.querySelector('.platform-navigation').getBoundingClientRect().bottom)
 expect(Math.abs(gap)).toBeLessThanOrEqual(1)
})
test('Administração: conflito de revisão impede publicação e preserva o rascunho no formulário',async({page})=>{
 const calls=await setup(page);await page.goto('/admin?view=content');await page.getByLabel('Título',{exact:true}).fill('Rascunho local');await page.getByRole('button',{name:'Salvar e publicar aula',exact:true}).click();await expect(page.getByRole('status').filter({hasText:'Outra alteração foi salva'})).toBeVisible();await expect(page.getByLabel('Título',{exact:true})).toHaveValue('Rascunho local')
 const writes=calls.filter(x=>x.path==='/api/admin/content/lesson/1');expect(writes).toHaveLength(1);expect(writes[0].body.action).toBe('save');expect(writes[0].body.revision).toBe(1)
})
test('Suporte: resposta é texto inerte e envio da mensagem usa o atendimento selecionado',async({page})=>{
 const calls=await setup(page,{support:true});await page.goto('/suporte');await page.getByRole('button',{name:/Dúvida segura/}).click();await expect(page.getByText('<img src=x onerror=alert(1)>',{exact:true})).toBeVisible();await expect(page.locator('.platform-messages img')).toHaveCount(0)
 const reply=page.getByRole('heading',{name:'Enviar resposta',exact:true}).locator('..');await reply.getByLabel('Mensagem',{exact:true}).fill('Resposta da conta de fixture');await reply.getByRole('button',{name:'Enviar',exact:true}).click();await expect.poll(()=>calls.filter(x=>x.path==='/api/support/thread'&&x.method==='POST').length).toBe(1)
})
for(const professional of [false,true])test('Acesso '+(professional?'administrativo':'do aluno')+': envio aguarda inicialização e não faz POST nativo',async({page})=>{
 let release;const pending=new Promise(resolve=>{release=resolve}),native=[],logins=[]
 page.on('request',request=>{if(request.method()==='POST'&&!new URL(request.url()).pathname.startsWith('/api/'))native.push(request.url())})
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname
  if(path==='/api/config'){await pending;return route.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,configured:true,platformMode:true,platformIdentity:true,platformAdmin:true})})}
  if(path==='/api/auth/login')logins.push(path)
  return route.fulfill({status:401,contentType:'application/json',body:JSON.stringify({ok:false,message:'Credenciais recusadas na fixture',code:'AUTH_REQUIRED'})})
 })
 await page.goto(professional?'/admin/entrar':'/entrar');const form=page.locator(professional?'[data-admin-login-form]':'[data-login-form]'),submit=form.locator('button[type=submit]')
 await expect(submit).toBeDisabled();await form.evaluate(node=>node.requestSubmit());expect(native).toEqual([]);expect(logins).toEqual([])
 release();await expect(submit).toBeEnabled();await form.locator('[name=email]').fill('fixture@example.test');await form.locator('[name=password]').fill('OnlyFixturePassword123');await submit.click();await expect(page.getByRole('alert').filter({hasText:'Credenciais recusadas na fixture'})).toBeVisible();expect(native).toEqual([]);expect(logins).toHaveLength(1)
})
