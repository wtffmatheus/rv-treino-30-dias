-- Pending registrations are separate from verified accounts.
create table if not exists public_registrations(
 email text primary key,
 token_hash text not null unique,
 name text not null,
 created_at integer not null,
 expires_at integer not null
);
create index if not exists public_registration_expiry on public_registrations(expires_at);
