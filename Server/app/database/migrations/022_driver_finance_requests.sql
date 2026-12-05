ALTER TABLE driver_profiles ALTER COLUMN bank_account_number TYPE varchar(26);
ALTER TABLE withdrawals ALTER COLUMN shaba_number TYPE varchar(26);
ALTER TABLE withdrawals ALTER COLUMN account_number TYPE varchar(26);
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS transfer_reference varchar(100);
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS wallet_reserved boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS withdrawals_transfer_reference_unique ON withdrawals(transfer_reference) WHERE transfer_reference IS NOT NULL;
CREATE TABLE IF NOT EXISTS driver_bank_changes (
 id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
 driver_id uuid NOT NULL REFERENCES driver_profiles(id),
 shaba varchar(26) NOT NULL,
 card varchar(16) NOT NULL,
 status varchar(12) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
 created_at timestamptz NOT NULL DEFAULT now(),
 reviewed_at timestamptz,
 reviewed_by uuid REFERENCES users(id),
 reason text
);
CREATE UNIQUE INDEX IF NOT EXISTS driver_bank_one_pending ON driver_bank_changes(driver_id) WHERE status='pending';
