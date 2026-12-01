import {fail} from './auth.mjs'
import {accountKind,adminWrite,findUser,text} from './admin-common.mjs'

const manual = "from audit_events where subject_id=u.id and entity='student' and action='student_payment_verified'"
const hasPaymentHistory = `(exists(select 1 from platform_orders where user_id=u.id)
 or exists(select 1 from enrollments where user_id=u.id and source='payment')
 or exists(select 1 from course_enrollments where user_id=u.id and source='payment'))`
const isStudent = `exists(select 1 from user_roles where user_id=u.id and role='student')
 and not exists(select 1 from user_roles where user_id=u.id and role='admin')`
const studentAccount = 'from qa_users u join identity_metadata m on m.user_id=u.id where u.id=? and m.kind=?'
const ownedSupportAudit = "entity='support' and action in ('support_created','support_reply') and (subject_id=u.id or subject_id in (select id from support_threads where user_id=u.id))"
const hasStaffHistory = `(
 exists(select 1 from audit_events where actor_id=u.id and not (${ownedSupportAudit}))
 or exists(select 1 from admin_notes where actor_id=u.id and user_id<>u.id)
 or exists(select 1 from content_versions where actor_id=u.id)
 or exists(select 1 from media_records where created_by=u.id)
 or exists(select 1 from media_uploads where owner_id=u.id)
 or exists(select 1 from user_roles where assigned_by=u.id and user_id<>u.id)
 or exists(select 1 from course_enrollments where granted_by=u.id and user_id<>u.id)
 or exists(select 1 from identity_tokens where created_by=u.id and user_id<>u.id)
 or exists(select 1 from identity_events where actor_id=u.id and user_id is not u.id)
 or exists(select 1 from support_messages where sender_id=u.id and thread_id not in (select id from support_threads where user_id=u.id))
)`

export async function studentReview(db,user){
 const row=await db.prepare(`select (select max(at) ${manual}) as verifiedAt,
  exists(select 1 from platform_orders where user_id=u.id and status='paid' and provider<>'mercado_pago_test') as providerPaid,
  ${hasPaymentHistory} as paymentHistory, ${isStudent} as student, ${hasStaffHistory} as staffHistory
  ${studentAccount}`).bind(user.id,user.kind).first()
 if(!row)fail(404,'ACCOUNT_NOT_FOUND','Conta não localizada.')
 const canReview=!!row.student
 return {
  verifiedAt:row.verifiedAt,
  providerPaid:!!row.providerPaid,
  paymentHistory:!!row.paymentHistory,
  canValidatePaid:canReview&&!row.verifiedAt&&!row.paymentHistory,
  canDeleteTest:canReview&&user.kind==='validation'&&!row.verifiedAt&&!row.paymentHistory&&!row.staffHistory
 }
}

export async function verifyStudentPayment(env,session,id,input,now){
 await adminWrite(env,session,now)
 const user=await findUser(env,id),db=env.QA_DB
 if(input.confirmed!==true)fail(400,'PAYMENT_REVIEW_CONFIRMATION','Confirme que você conferiu o pagamento do aluno.')
 const result=await db.prepare(`insert into audit_events(id,actor_id,entity,subject_id,action,detail,at)
  select ?,?,'student',u.id,'student_payment_verified','{}',?
  ${studentAccount} and u.id<>? and ${isStudent} and not exists(select 1 ${manual})
  and not ${hasPaymentHistory}`)
  .bind(crypto.randomUUID(),session.user.id,now,id,accountKind(env),session.user.id).run()
 if(!result.meta.changes&&!(await studentReview(db,user)).verifiedAt)
  fail(409,'PAYMENT_REVIEW_UNAVAILABLE','Esta conta já tem histórico de pagamento ou não pode ser validada manualmente.')
 return {ok:true}
}

const studentData = [
 'admin_notes','activity_daily','activity_events','activity_limits','activity_sessions',
 'auth_sessions','course_enrollments','course_progress','enrollment_details','enrollments',
 'identity_events','identity_metadata','identity_tokens','lesson_visits','profiles',
 'qa_grants','qa_progress','qa_sessions','recovery_codes','user_roles'
]

export async function deleteTestStudent(env,session,id,input,now){
 await adminWrite(env,session,now)
 const user=await findUser(env,id),db=env.QA_DB
 const confirmation=text(input.email??'','o e-mail de confirmação',254,true).toLowerCase()
 if(confirmation!==user.email)fail(400,'TEST_STUDENT_CONFIRMATION','Digite o e-mail do aluno para confirmar a exclusão.')
 const claim=crypto.randomUUID()
 // The same transaction checks the live state and binds each deletion to this audit event.
 const approved='exists(select 1 from audit_events where id=?)'
 const statements=[
  db.prepare(`insert into audit_events(id,actor_id,entity,subject_id,action,detail,at)
   select ?,?,'student',u.id,'student_test_deleted','{}',?
   ${studentAccount} and m.kind='validation' and u.id<>? and ${isStudent}
   and not exists(select 1 ${manual}) and not ${hasPaymentHistory} and not ${hasStaffHistory}`)
   .bind(claim,session.user.id,now,id,accountKind(env),session.user.id),
  db.prepare(`delete from audit_events where actor_id=? and entity='support' and action in ('support_created','support_reply')
   and (subject_id=? or subject_id in (select id from support_threads where user_id=?)) and ${approved}`).bind(id,id,id,claim),
  db.prepare(`delete from support_messages where thread_id in (select id from support_threads where user_id=?) and ${approved}`).bind(id,claim),
  db.prepare(`delete from support_threads where user_id=? and ${approved}`).bind(id,claim),
  ...studentData.map(table=>db.prepare(`delete from ${table} where user_id=? and ${approved}`).bind(id,claim)),
  db.prepare(`delete from qa_users where id=? and ${approved}`).bind(id,claim)
 ]
 const changes=await db.batch(statements)
 if(changes.at(-1).meta.changes!==1)
  fail(409,'TEST_STUDENT_PROTECTED','Este cadastro é protegido. Confira se há pagamento, validação manual ou vínculo administrativo.')
 return {ok:true}
}
