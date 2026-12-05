CREATE OR REPLACE FUNCTION create_default_user_wallet()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO wallets (user_id, balance, frozen_balance, currency)
    VALUES (NEW.id, 0, 0, 'IRR')
    ON CONFLICT (user_id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS users_default_wallet ON users;
CREATE TRIGGER users_default_wallet
AFTER INSERT ON users
FOR EACH ROW EXECUTE FUNCTION create_default_user_wallet();

INSERT INTO wallets (user_id, balance, frozen_balance, currency)
SELECT id, 0, 0, 'IRR' FROM users
ON CONFLICT (user_id) DO NOTHING;
