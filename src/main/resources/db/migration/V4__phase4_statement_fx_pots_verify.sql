-- Phase 4: FX rate history, pot auto-deposits, beneficiary verify timestamp.
-- FX rates history: one row per currency pair per live fetch. Only rates from
-- the live provider are stored - the demo fallback rates are indicative, not
-- market data, and must never appear in the history.
CREATE TABLE IF NOT EXISTS fx_rates (
    id VARCHAR(255) NOT NULL,
    base_currency VARCHAR(3) NOT NULL,
    target_currency VARCHAR(3) NOT NULL,
    rate NUMERIC(19, 6) NOT NULL,
    source VARCHAR(100) NOT NULL,
    fetched_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fx_rates_pkey PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS fx_rates_pair_fetched_idx ON fx_rates (base_currency, target_currency, fetched_at);

-- Savings Pots recurring auto-deposit enrolment.
ALTER TABLE savings_pots ADD COLUMN IF NOT EXISTS auto_deposit_amount NUMERIC(19, 2);
ALTER TABLE savings_pots ADD COLUMN IF NOT EXISTS auto_deposit_account_id VARCHAR(255);

-- One row per pot per month that an auto-deposit ran, so a month is never
-- deposited twice (the unique constraint is the backstop).
CREATE TABLE IF NOT EXISTS pot_auto_deposit_runs (
    id VARCHAR(255) NOT NULL,
    pot_id VARCHAR(255) NOT NULL,
    run_month VARCHAR(7) NOT NULL,
    amount NUMERIC(19, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT pot_auto_deposit_runs_pkey PRIMARY KEY (id),
    CONSTRAINT pot_auto_deposit_runs_unique UNIQUE (pot_id, run_month)
);
CREATE INDEX IF NOT EXISTS pot_auto_deposit_runs_pot_idx ON pot_auto_deposit_runs (pot_id);

-- Beneficiary "verify" is a user confirmation that the details are
-- well-formed (format check only), never a bank verification: record WHEN
-- the user confirmed it.
ALTER TABLE beneficiaries ADD COLUMN IF NOT EXISTS verified_at TIMESTAMP WITH TIME ZONE;
