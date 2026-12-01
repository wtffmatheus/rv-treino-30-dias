-- Additive legal-evidence schema. Creates tables only; alters and drops nothing.
-- Apply with a prior `wrangler d1 export` backup, before deploying the Worker
-- that imports backend/platform/legal-acceptance.mjs.
-- Versions of each legal document that were ever offered for acceptance.
create table if not exists legal_document_versions(
 document_id text not null,version text not null,title text not null,
 content_sha256 text not null check(length(content_sha256)=64),status text not null check(status in('minuta','vigente')),
 registered_at integer not null,primary key(document_id,version)
);
-- One row per document per manifestation. Rows are never updated or deleted by the app.
-- kind: aceite (contract), ciencia (health acknowledgement), aviso (privacy notice shown).
create table if not exists legal_acceptances(
 id text primary key,user_id text not null references qa_users(id),
 document_id text not null,version text not null,content_sha256 text not null,
 kind text not null check(kind in('aceite','ciencia','aviso')),
 context text not null check(context in('checkout','reacceptance')),order_id text,
 statement text not null,accepted_at integer not null,client_shown_at text,
 ip text,user_agent text,
 foreign key(document_id,version) references legal_document_versions(document_id,version)
);
create index if not exists legal_acceptance_user on legal_acceptances(user_id,document_id,accepted_at);
create unique index if not exists legal_acceptance_once on legal_acceptances(user_id,document_id,version,context,coalesce(order_id,''));
-- Marketing opt-in is separate from the contract and append-only (history of changes).
create table if not exists marketing_consents(
 id text primary key,user_id text not null references qa_users(id),
 granted integer not null check(granted in(0,1)),statement text not null,
 source text not null check(source in('checkout','account','support')),at integer not null
);
create index if not exists marketing_consent_user on marketing_consents(user_id,at);
