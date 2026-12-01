// Registro eletrônico de aceite dos documentos jurídicos (Termos, Reembolso,
// Termo de Saúde) e do aviso de privacidade, separado da autorização de marketing.
// Não está ligado ao worker.mjs: a integração com o checkout é do responsável
// pelos pagamentos (docs/legal/INTEGRACAO_CHECKOUT.md).
import registry from '../../assets/js/legal-documents.js'
import {fail} from './auth.mjs'

const KIND = {contrato:'aceite', saude:'ciencia', aviso:'aviso'}
const CONTEXTS = ['checkout','reacceptance']
// Grupos que precisam de manifestação própria antes de contratar.
export const REQUIRED_GROUPS = Object.freeze(['contrato','saude','aviso'])

const draftAllowed = (env) => env?.LEGAL_ALLOW_DRAFT === 'true'

/** Documentos e textos que a interface deve exibir antes do pagamento. */
export function acceptanceRequirements() {
 return REQUIRED_GROUPS.map(group => ({
  group, kind: KIND[group], statement: registry.statements[group], required: true,
  documents: registry.group(group).map(({id,title,path,version,sha256,status}) => ({id,title,path,version,sha256,status}))
 })).concat([{group:'marketing', kind:'marketing', statement: registry.statements.marketing, required:false, documents:[]}])
}

/**
 * Valida a manifestação enviada pelo navegador. Formato esperado:
 * {groups:{contrato:true,saude:true,aviso:true}, documents:[{id,version,sha256}], marketingOptIn:false, shownAt?:ISO}
 * Nada é presumido: cada grupo obrigatório precisa vir com `true` explícito.
 */
export function validateLegalAcceptance(input, {allowDraft=false}={}) {
 if (!input || typeof input !== 'object' || !input.groups || typeof input.groups !== 'object' || !Array.isArray(input.documents))
  fail(400,'LEGAL_ACCEPTANCE_REQUIRED','Leia e aceite os documentos antes de continuar.')
 for (const group of REQUIRED_GROUPS) if (input.groups[group] !== true)
  fail(400,'LEGAL_ACCEPTANCE_REQUIRED','Marque as confirmações obrigatórias para continuar.')
 if (input.marketingOptIn !== undefined && typeof input.marketingOptIn !== 'boolean')
  fail(400,'LEGAL_ACCEPTANCE_INVALID','Preferência de comunicação inválida.')
 if (input.documents.length > 20) fail(400,'LEGAL_ACCEPTANCE_INVALID','Lista de documentos inválida.')
 const sent = new Map()
 for (const doc of input.documents) {
  if (!doc || typeof doc.id !== 'string' || typeof doc.version !== 'string' || typeof doc.sha256 !== 'string')
   fail(400,'LEGAL_ACCEPTANCE_INVALID','Lista de documentos inválida.')
  sent.set(doc.id, doc)
 }
 const records = []
 for (const group of REQUIRED_GROUPS) for (const doc of registry.group(group)) {
  const shown = sent.get(doc.id)
  if (!shown) fail(400,'LEGAL_ACCEPTANCE_REQUIRED','Leia e aceite os documentos antes de continuar.')
  // A página aberta pela pessoa precisa ser a versão atual: senão ela aceitou outro texto.
  if (shown.version !== doc.version || shown.sha256 !== doc.sha256)
   fail(409,'LEGAL_VERSION_OUTDATED','Os documentos foram atualizados. Recarregue a página e leia a versão atual.')
  if (doc.status !== 'vigente' && !allowDraft)
   fail(503,'LEGAL_DOCUMENTS_DRAFT','Os documentos jurídicos ainda estão em revisão. As inscrições não estão abertas.')
  records.push({documentId:doc.id, version:doc.version, sha256:doc.sha256, title:doc.title, status:doc.status, kind:KIND[group], statement:registry.statements[group]})
 }
 const shownAt = typeof input.shownAt === 'string' && input.shownAt.length <= 40 && Number.isFinite(Date.parse(input.shownAt)) ? input.shownAt : null
 return {records, marketingOptIn: input.marketingOptIn === true, shownAt}
}

/**
 * Prepara as instruções D1 do aceite para entrar no MESMO db.batch da criação do pedido:
 * sem aceite gravado, sem pedido; sem pedido, sem aceite solto.
 * Horário, usuário, IP e navegador vêm do servidor, nunca do corpo da requisição.
 */
export function legalAcceptanceStatements(env, session, input, {request=null, context='checkout', orderId=null, now=Date.now()}={}) {
 if (!CONTEXTS.includes(context)) fail(400,'LEGAL_CONTEXT_INVALID','Contexto de aceite inválido.')
 const userId = session?.user?.id
 if (typeof userId !== 'string' || !userId) fail(401,'AUTH_REQUIRED','Entre em sua conta para continuar.')
 const accepted = validateLegalAcceptance(input, {allowDraft: draftAllowed(env)})
 const db = env.QA_DB
 const metadata = env.LEGAL_CAPTURE_REQUEST_METADATA === 'true' ? request?.headers : null
 const ip = metadata?.get('CF-Connecting-IP')?.slice(0,64) || null
 const userAgent = metadata?.get('User-Agent')?.slice(0,256) || null
 const statements = []
 for (const record of accepted.records) {
  statements.push(db.prepare('insert or ignore into legal_document_versions(document_id,version,title,content_sha256,status,registered_at) values(?,?,?,?,?,?)')
   .bind(record.documentId,record.version,record.title,record.sha256,record.status,now))
  statements.push(db.prepare('insert or ignore into legal_acceptances(id,user_id,document_id,version,content_sha256,kind,context,order_id,statement,accepted_at,client_shown_at,ip,user_agent) values(?,?,?,?,?,?,?,?,?,?,?,?,?)')
   .bind(crypto.randomUUID(),userId,record.documentId,record.version,record.sha256,record.kind,context,orderId,record.statement,now,accepted.shownAt,ip,userAgent))
 }
 // Marketing: grava apenas quando há autorização ou quando ela muda; nunca é pré-marcado.
 if (accepted.marketingOptIn)
  statements.push(db.prepare('insert into marketing_consents(id,user_id,granted,statement,source,at) values(?,?,1,?,?,?)')
   .bind(crypto.randomUUID(),userId,registry.statements.marketing,'checkout',now))
 return {statements, records: accepted.records.map(({documentId,version,kind}) => ({documentId,version,kind})), marketingOptIn: accepted.marketingOptIn}
}

/** Uso isolado (fora do batch do pedido), por exemplo para reaceite após nova versão. */
export async function recordLegalAcceptance(env, session, input, options={}) {
 const prepared = legalAcceptanceStatements(env, session, input, options)
 await env.QA_DB.batch(prepared.statements)
 return {ok:true, records:prepared.records, marketingOptIn:prepared.marketingOptIn}
}

/** Última versão aceita de cada documento, para decidir se é preciso pedir reaceite. */
export async function acceptanceStatus(env, userId) {
 const rows = await env.QA_DB.prepare('select document_id,version,max(accepted_at) as at from legal_acceptances where user_id=? group by document_id,version').bind(userId).all()
 const pending = []
 for (const group of REQUIRED_GROUPS) for (const doc of registry.group(group))
  if (!rows.results.some(row => row.document_id === doc.id && row.version === doc.version)) pending.push({id:doc.id, version:doc.version})
 return {accepted: rows.results.map(row => ({documentId:row.document_id, version:row.version, acceptedAt:new Date(row.at).toISOString()})), pending}
}

/** Revogação ou nova autorização de marketing a partir da conta ou do suporte. */
export async function setMarketingConsent(env, session, granted, {source='account', now=Date.now()}={}) {
 if (typeof granted !== 'boolean') fail(400,'LEGAL_ACCEPTANCE_INVALID','Preferência de comunicação inválida.')
 if (!['account','support'].includes(source)) fail(400,'LEGAL_CONTEXT_INVALID','Origem inválida.')
 await env.QA_DB.prepare('insert into marketing_consents(id,user_id,granted,statement,source,at) values(?,?,?,?,?,?)')
  .bind(crypto.randomUUID(),session.user.id,granted?1:0,granted?registry.statements.marketing:'Retirada da autorização de comunicações de marketing.',source,now).run()
 return {ok:true, granted}
}
