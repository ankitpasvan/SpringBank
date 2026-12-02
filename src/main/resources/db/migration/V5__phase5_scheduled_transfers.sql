-- Phase 5: scheduled (recurring) transfers — standing instructions.
-- A schedule repeats a transfer from one account to another; the daily job
-- executes every active schedule whose next run date has arrived. A schedule
-- never bulk-catches-up: after each run (hit or miss) the date advances by
-- one period only.
CREATE TABLE IF NOT EXISTS scheduled_transfers (
    id VARCHAR(255) NOT NULL,
    user_id VARCHAR(255) NOT NULL,
    from_account_id VARCHAR(255) NOT NULL,
    to_account_id VARCHAR(255) NOT NULL,
    amount NUMERIC(19, 2) NOT NULL,
    description VARCHAR(100),
    frequency VARCHAR(20) NOT NULL,
    next_run_date DATE NOT NULL,
    active BOOLEAN NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT scheduled_transfers_pkey PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS scheduled_transfers_user_idx ON scheduled_transfers (user_id);
CREATE INDEX IF NOT EXISTS scheduled_transfers_due_idx ON scheduled_transfers (active, next_run_date);

-- One row per schedule per date that the scheduler attempted, so a date is
-- never executed twice (the unique constraint is the backstop). A FAILED row
-- is the visible record of a bounced run, not a hidden error.
CREATE TABLE IF NOT EXISTS scheduled_transfer_runs (
    id VARCHAR(255) NOT NULL,
    schedule_id VARCHAR(255) NOT NULL,
    run_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL,
    amount NUMERIC(19, 2) NOT NULL,
    transaction_id VARCHAR(255),
    failure_reason VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT scheduled_transfer_runs_pkey PRIMARY KEY (id),
    CONSTRAINT scheduled_transfer_runs_unique UNIQUE (schedule_id, run_date)
);
CREATE INDEX IF NOT EXISTS scheduled_transfer_runs_schedule_idx ON scheduled_transfer_runs (schedule_id);
