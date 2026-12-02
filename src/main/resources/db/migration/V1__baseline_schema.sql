-- SpringBank baseline schema (Flyway V1, Phase 0).
-- Mirrors the JPA entities exactly (table/column names, types, lengths, unique
-- constraints and indexes). Hibernate runs with ddl-auto=validate against it.
-- CREATE TABLE / CREATE INDEX IF NOT EXISTS: on an empty database this migration
-- creates everything; on a database whose tables were created by Hibernate
-- "update", Flyway baselines V1 without running it (baseline-on-migrate=true).

CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(255) NOT NULL,
    name VARCHAR(255),
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE,
    CONSTRAINT users_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS accounts (
    id VARCHAR(255) NOT NULL,
    account_number VARCHAR(12) NOT NULL UNIQUE,
    user_id VARCHAR(255) NOT NULL,
    account_type VARCHAR(20) NOT NULL,
    balance NUMERIC(19, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE,
    CONSTRAINT accounts_pkey PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS accounts_user_idx ON accounts (user_id);

CREATE TABLE IF NOT EXISTS transactions (
    id VARCHAR(255) NOT NULL,
    account_id VARCHAR(255) NOT NULL,
    type VARCHAR(20) NOT NULL,
    amount NUMERIC(19, 2) NOT NULL,
    balance_after NUMERIC(19, 2),
    description VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT transactions_pkey PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS account_created_idx ON transactions (account_id, created_at);

CREATE TABLE IF NOT EXISTS beneficiaries (
    id VARCHAR(255) NOT NULL,
    user_id VARCHAR(255) NOT NULL,
    nickname VARCHAR(100) NOT NULL,
    legal_name VARCHAR(100) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    country VARCHAR(100) NOT NULL,
    account_number VARCHAR(34) NOT NULL,
    ifsc VARCHAR(11),
    bank_name VARCHAR(100),
    wise_tag VARCHAR(100),
    verified BOOLEAN NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT beneficiaries_pkey PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS beneficiaries_user_idx ON beneficiaries (user_id);

CREATE TABLE IF NOT EXISTS savings_pots (
    id VARCHAR(255) NOT NULL,
    user_id VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    target_amount NUMERIC(19, 2) NOT NULL,
    balance NUMERIC(19, 2) NOT NULL,
    icon VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE,
    CONSTRAINT savings_pots_pkey PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS savings_pots_user_idx ON savings_pots (user_id);

CREATE TABLE IF NOT EXISTS idempotency_records (
    id VARCHAR(255) NOT NULL,
    user_id VARCHAR(255) NOT NULL,
    idempotency_key VARCHAR(255) NOT NULL,
    status VARCHAR(20) NOT NULL,
    request_fingerprint VARCHAR(255),
    result_transaction_id VARCHAR(255),
    to_account_id VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT idempotency_records_pkey PRIMARY KEY (id),
    CONSTRAINT user_key_idx UNIQUE (user_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idempotency_expires_idx ON idempotency_records (expires_at);
