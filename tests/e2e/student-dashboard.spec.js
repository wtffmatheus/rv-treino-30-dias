// Frontend contract checks with fixture API responses. Live D1/player validation
// is recorded separately; these tests do not claim remote service coverage.
const {test,expect}=require('@playwright/test')
async function fixture(page,{failure=false,revoked=false,catalog=false}={}){
 await page.route('**/api/**',route=>{
  const path=new URL(route.request().url()).pathname
  const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)})
  if(path==='/api/config')return json({ok:true,configured:true,qaOnly:true,platformMode:true,platformAdmin:catalog,salesEnabled:false})
  if(path==='/api/account')return json({ok:true,account:{id:'fixture',name:'Aluno <script>teste</script>',email:'fixture@example.test',status:'active',entitlements:revoked?[]:['rv30'],testAccount:true},isAdmin:false})
  if(path==='/api/student/courses'&&catalog){
   const stats={status:'active',completedLessons:0,totalLessons:3,availableLessons:3,percent:0,expiresAt:'2027-11-07T15:00:00Z'}
   return json({ok:true,courses:[
    {...stats,id:'rv30',title:'RV Treino 30 Dias',href:'/curso/rv30'},
    {...stats,id:'mobilidade',title:'Mobilidade',href:'/curso/mobilidade',coverUrl:'/assets/brand/rosangela.webp'},
    {...stats,id:'forca',title:'Treino de Força',href:'/curso/forca'}
   ]})
  }
  if(path==='/api/student/dashboard')return failure?json({ok:false,message:'Não foi possível carregar seu histórico.'},503):json({ok:true,course:{title:'Curso <img src=x>',totalDays:30},enrollment:{status:revoked?'revoked':'active',source:'owner_validation',startsAt:'2026-11-07T15:00:00Z',expiresAt:'2027-11-07T15:00:00Z'},progress:{completedDays:2,percent:7},activity:{validatedSeconds:75,lastLessonDay:15,lastActivityAt:'2026-11-07T16:00:00Z'},resume:revoked?null:{day:15,positionSeconds:45},history:[{day:15,completed:false,lastOpenedAt:'2026-11-07T16:00:00Z'}],upcoming:[16,17,18],messages:[{kind:'pending',text:'O dia 30 aguarda o arquivo.'},{kind:'privacy',text:'A página em segundo plano não soma tempo de atividade.'}]})
  return json({ok:false},404)
 })
}
test('Contrato do dashboard: dados do servidor, retomada, privacidade e texto sem HTML executável',async({page})=>{
 await fixture(page);await page.goto('/meus-cursos')
 await expect(page.getByRole('heading',{name:'Curso <img src=x>'})).toBeVisible()
 await expect(page.getByText('1 min 15 s',{exact:true})).toBeVisible()
 await expect(page.getByText('2 de 30 aulas concluídas · 7%',{exact:true})).toBeVisible()
 await expect(page.getByRole('link',{name:'Continuar de onde parei'})).toHaveAttribute('href','/curso/rv30?day=15')
 await expect(page.locator('.student-program-heading img')).toHaveCount(1)
 await page.getByText('Como registramos sua atividade',{exact:true}).click()
 await expect(page.getByText('A página em segundo plano não soma tempo de atividade.')).toBeVisible()
 for(const width of [320,375,390,430,768,1024,1440,1920]){
  await page.setViewportSize({width,height:900})
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
 }
})
test('Contrato do dashboard: acesso revogado não oferece continuar aula',async({page})=>{
 await fixture(page,{revoked:true});await page.goto('/meus-cursos')
 await expect(page.getByText('Acesso revogado',{exact:true})).toBeVisible()
 await expect(page.getByRole('link',{name:'Continuar de onde parei'})).toHaveCount(0)
})
test('Contrato do dashboard: falha de API mostra erro acessível, sem indicadores inventados',async({page})=>{
 await fixture(page,{failure:true});await page.goto('/meus-cursos')
 await expect(page.getByRole('alert')).toHaveText('Não foi possível carregar seu histórico.')
 await expect(page.locator('.student-activity-summary')).toHaveCount(0)
 await expect(page.locator('[data-course-list]')).toHaveAttribute('aria-busy','false')
})
test('Cabeçalho mobile comporta ações extras de teste e fonte alternativa sem cortar controles',async({page})=>{
 await page.goto('/curso/rv30?demo=1')
 await expect(page.locator('[data-reset-demo]')).toBeVisible()
 await page.locator('body').evaluate(el=>el.style.fontFamily='Arial, sans-serif')
 for(const width of [320,375,390,430]){
  await page.setViewportSize({width,height:844})
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1)
  for(const control of await page.locator('.course-header-actions .button').all()){
   const rect=await control.boundingBox();expect(rect.x+rect.width).toBeLessThanOrEqual(width+1)
  }
 }
})

test('Catálogo associa a marca apenas ao programa correspondente',async({page})=>{
 await fixture(page,{catalog:true})
 await page.goto('/meus-cursos')
 const catalog=page.locator('[data-my-courses]')
 const rv30=catalog.locator('[data-course-id="rv30"] img.course-card-logo')
 const cover=catalog.locator('[data-course-id="mobilidade"] img')
 await expect(rv30).toBeVisible()
 const logoPath=await page.evaluate(()=>window.RV_COURSE_CONFIG.courses.find(course=>course.id==='rv30').brand.logoSquare)
 await expect(rv30).toHaveAttribute('src',logoPath)
 await expect(cover).toHaveAttribute('src','/assets/brand/rosangela.webp')
 await expect(cover).not.toHaveClass('course-card-logo')
 await expect(catalog.locator('[data-course-id="forca"] .course-card-initial')).toHaveText('Td')
 await expect(page.locator('.course-header img')).toHaveAttribute('src','/public/logo-rv.png')
 const captures=new Map([[390,844],[768,1024],[1366,768],[1440,900],[1920,1080]])
 for(const width of [320,375,390,430,768,1024,1366,1440,1920]){
  await page.setViewportSize({width,height:captures.get(width)||844})
  await expect(rv30).toHaveCSS('object-fit','contain')
  await expect(rv30).toHaveCSS('filter','none')
  await expect.poll(()=>rv30.evaluate(el=>el.naturalWidth)).toBeGreaterThan(0)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
  const bounds=await rv30.boundingBox()
  const status=await catalog.locator('[data-course-id="rv30"] .course-card-badge').boundingBox()
  expect(bounds.y).toBeGreaterThanOrEqual(status.y+status.height)
  if(process.env.RV_BRANDING_SCREENSHOTS==='1'&&captures.has(width)){
   await page.screenshot({path:`output/qa-previews/branding/catalogo-${width}.png`,fullPage:true})
  }
 }
})
