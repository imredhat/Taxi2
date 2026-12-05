\set ON_ERROR_STOP on
-- Upgrade an existing Taxi2 PostgreSQL database. Run with psql, not a GUI SQL editor.
-- 001_initial_schema.sql is only for an empty database.
SET search_path TO public;

\echo Applying 002_add_city_province_to_rides.sql
BEGIN;
\ir migrations/002_add_city_province_to_rides.sql
COMMIT;

\echo Applying 002_add_driver_form_fields.sql
BEGIN;
\ir migrations/002_add_driver_form_fields.sql
COMMIT;

\echo Applying 003_add_home_phone.sql
BEGIN;
\ir migrations/003_add_home_phone.sql
COMMIT;

\echo Applying 004_passenger_reservations.sql
BEGIN;
\ir migrations/004_passenger_reservations.sql
COMMIT;

\echo Applying 005_passenger_api.sql
BEGIN;
\ir migrations/005_passenger_api.sql
COMMIT;

\echo Applying 006_staff_usernames.sql
BEGIN;
\ir migrations/006_staff_usernames.sql
COMMIT;

\echo Applying 007_fare_quotes.sql
BEGIN;
\ir migrations/007_fare_quotes.sql
COMMIT;

\echo Applying 008_driver_active_vehicle.sql
BEGIN;
\ir migrations/008_driver_active_vehicle.sql
COMMIT;

\echo Applying 009_dispatch_outbox.sql
BEGIN;
\ir migrations/009_dispatch_outbox.sql
COMMIT;

\echo Applying 010_dispatch_route_cache.sql
BEGIN;
\ir migrations/010_dispatch_route_cache.sql
COMMIT;

\echo Applying 011_chat_receipts.sql
BEGIN;
\ir migrations/011_chat_receipts.sql
COMMIT;

\echo Applying 012_vehicle_packages.sql
BEGIN;
\ir migrations/012_vehicle_packages.sql
COMMIT;

\echo Applying 013_city_and_premium_fares.sql
BEGIN;
\ir migrations/013_city_and_premium_fares.sql
COMMIT;

\echo Applying 014_driver_trip_progress.sql
BEGIN;
\ir migrations/014_driver_trip_progress.sql
COMMIT;

\echo Applying 015_reservation_deposits.sql
BEGIN;
\ir migrations/015_reservation_deposits.sql
COMMIT;

\echo Applying 016_full_reservation_payments.sql
BEGIN;
\ir migrations/016_full_reservation_payments.sql
COMMIT;

\echo Applying 017_vehicle_documents.sql
BEGIN;
\ir migrations/017_vehicle_documents.sql
COMMIT;

\echo Applying 018_update_vehicle_catalog.sql
BEGIN;
\ir migrations/018_update_vehicle_catalog.sql
COMMIT;

\echo Applying 019_vehicle_approval.sql
BEGIN;
\ir migrations/019_vehicle_approval.sql
COMMIT;

\echo Applying 020_default_user_wallets.sql
BEGIN;
\ir migrations/020_default_user_wallets.sql
COMMIT;

\echo Applying 021_manual_payment_receipts.sql
BEGIN;
\ir migrations/021_manual_payment_receipts.sql
COMMIT;

\echo Applying 022_driver_finance_requests.sql
BEGIN;
\ir migrations/022_driver_finance_requests.sql
COMMIT;

