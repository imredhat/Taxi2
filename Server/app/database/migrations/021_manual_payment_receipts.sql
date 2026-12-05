CREATE TABLE IF NOT EXISTS manual_payment_receipts (
    payment_id uuid PRIMARY KEY REFERENCES payment_gateway_transactions(id),
    operator_id uuid NOT NULL REFERENCES users(id),
    tracking_code varchar(100) NOT NULL UNIQUE,
    paid_at timestamptz NOT NULL,
    receipt_mime text NOT NULL CHECK (receipt_mime IN ('image/jpeg','image/png')),
    receipt bytea NOT NULL CHECK (octet_length(receipt) BETWEEN 1 AND 2097152)
);
