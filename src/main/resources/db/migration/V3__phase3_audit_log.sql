-- Phase 3: audit log for money moves (who / when / amount / balance after).
-- One row per account affected by a move: a deposit or withdrawal writes one
-- row, a transfer writes two (TRANSFER_OUT on the sender, TRANSFER_IN on the
-- receiver). Written inside the same transaction as the move itself, so the
-- audit can never disagree with the ledger.
CREATE TABLE IF NOT EXISTS audit_logs (
    id VARCHAR(255) NOT NULL,
    user_id VARCHAR(255) NOT NULL,
    account_id VARCHAR(255) NOT NULL,
    type VARCHAR(20) NOT NULL,
    amount NUMERIC(19, 2) NOT NULL,
    balance_after NUMERIC(19, 2) NOT NULL,
    description VARCHAR(255),
    to_account_id VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT audit_logs_pkey PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS audit_logs_account_created_idx ON audit_logs (account_id, created_at);
