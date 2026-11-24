-- =============================================================
-- Migration 002: Add city and province fields to rides and ride_requests
-- Version: 2.1
-- Date: 2026-11-18
-- =============================================================
-- Adds pickup_city, pickup_province, dropoff_city, dropoff_province
-- to both rides and ride_requests tables for reporting purposes
-- =============================================================

-- Add city and province columns to rides table
ALTER TABLE rides
    ADD COLUMN IF NOT EXISTS pickup_city VARCHAR(100),
    ADD COLUMN IF NOT EXISTS pickup_province VARCHAR(100),
    ADD COLUMN IF NOT EXISTS dropoff_city VARCHAR(100),
    ADD COLUMN IF NOT EXISTS dropoff_province VARCHAR(100);

-- Add city and province columns to ride_requests table
ALTER TABLE ride_requests
    ADD COLUMN IF NOT EXISTS pickup_city VARCHAR(100),
    ADD COLUMN IF NOT EXISTS pickup_province VARCHAR(100),
    ADD COLUMN IF NOT EXISTS dropoff_city VARCHAR(100),
    ADD COLUMN IF NOT EXISTS dropoff_province VARCHAR(100);

-- Create indexes for city/province queries (reporting)
CREATE INDEX IF NOT EXISTS idx_rides_pickup_city ON rides(pickup_city);
CREATE INDEX IF NOT EXISTS idx_rides_pickup_province ON rides(pickup_province);
CREATE INDEX IF NOT EXISTS idx_rides_dropoff_city ON rides(dropoff_city);
CREATE INDEX IF NOT EXISTS idx_rides_dropoff_province ON rides(dropoff_province);

CREATE INDEX IF NOT EXISTS idx_ride_requests_pickup_city ON ride_requests(pickup_city);
CREATE INDEX IF NOT EXISTS idx_ride_requests_pickup_province ON ride_requests(pickup_province);
CREATE INDEX IF NOT EXISTS idx_ride_requests_dropoff_city ON ride_requests(dropoff_city);
CREATE INDEX IF NOT EXISTS idx_ride_requests_dropoff_province ON ride_requests(dropoff_province);

-- Add comments for documentation
COMMENT ON COLUMN rides.pickup_city IS 'City of pickup location for reporting';
COMMENT ON COLUMN rides.pickup_province IS 'Province of pickup location for reporting';
COMMENT ON COLUMN rides.dropoff_city IS 'City of dropoff location for reporting';
COMMENT ON COLUMN rides.dropoff_province IS 'Province of dropoff location for reporting';

COMMENT ON COLUMN ride_requests.pickup_city IS 'City of pickup location for reporting';
COMMENT ON COLUMN ride_requests.pickup_province IS 'Province of pickup location for reporting';
COMMENT ON COLUMN ride_requests.dropoff_city IS 'City of dropoff location for reporting';
COMMENT ON COLUMN ride_requests.dropoff_province IS 'Province of dropoff location for reporting';