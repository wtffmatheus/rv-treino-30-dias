-- Additive schema for Checkout Pro in commercial and validation databases.
-- buyer_id binds the provider's test buyer in validation and the verified RV30 user in commerce.
create table if not exists platform_payment_checkouts(
 order_id text primary key references platform_orders(id),
 user_id text not null references qa_users(id),
 idempotency_key text not null,
 seller_id text not null,
 buyer_id text not null,
 preference_id text unique,
 expires_at integer not null,
 creation_claim text,
 creation_claim_until integer,
 payment_id text unique,
 settlement_id text,
 welcome_claim_until integer,
 welcome_sent_at integer,
 unique(user_id,idempotency_key)
);

-- A reversal can revoke only the grant currently owned by that order.
create table if not exists platform_payment_access(
 user_id text primary key references qa_users(id),
 order_id text not null unique references platform_orders(id)
);
