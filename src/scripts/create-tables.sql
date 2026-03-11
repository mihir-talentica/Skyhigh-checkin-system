-- Active: 1765431159087@@127.0.0.1@5432@skyhigh_checkin
-- Database and user are created by docker-compose environment variables
-- This script runs inside the already-created database

-- Grant schema privileges
GRANT ALL PRIVILEGES ON SCHEMA public TO skyhigh;

-- Set default privileges for future objects
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO skyhigh;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO skyhigh;

-- ============================================
-- FLIGHTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS flights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  flight_number VARCHAR(10) NOT NULL,
  departure_date VARCHAR(10) NOT NULL,
  origin VARCHAR(255) NOT NULL,
  destination VARCHAR(255) NOT NULL,
  departure_time TIMESTAMP NOT NULL,
  check_in_opens_at TIMESTAMP NOT NULL,
  check_in_closes_at TIMESTAMP NOT NULL,
  total_seats INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT unique_flight_number_date UNIQUE (flight_number, departure_date)
);

CREATE INDEX IF NOT EXISTS idx_flights_flight_number ON flights(flight_number);

COMMENT ON TABLE flights IS 'Stores flight information including check-in windows';
COMMENT ON COLUMN flights.check_in_opens_at IS 'Check-in opens 24 hours before departure';
COMMENT ON COLUMN flights.check_in_closes_at IS 'Check-in closes 1 hour before departure';

-- ============================================
-- SEATS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS seats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  flight_id UUID NOT NULL REFERENCES flights(id) ON DELETE CASCADE,
  seat_number VARCHAR(10) NOT NULL,
  row VARCHAR(10) NOT NULL,
  "column" VARCHAR(10) NOT NULL,
  class VARCHAR(20) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE',
  held_by_passenger_id UUID,
  held_until TIMESTAMP,
  confirmed_by_passenger_id UUID,
  confirmed_at TIMESTAMP,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT unique_flight_seat UNIQUE (flight_id, seat_number),
  CONSTRAINT check_status CHECK (status IN ('AVAILABLE', 'HELD', 'CONFIRMED'))
);

-- Performance indexes for seat operations
CREATE INDEX IF NOT EXISTS idx_seats_flight_id ON seats(flight_id);
CREATE INDEX IF NOT EXISTS idx_seats_status ON seats(status);
CREATE INDEX IF NOT EXISTS idx_seats_flight_status ON seats(flight_id, status);
CREATE INDEX IF NOT EXISTS idx_seats_held_until ON seats(held_until) WHERE status = 'HELD';

COMMENT ON TABLE seats IS 'Manages seat inventory with lifecycle states: AVAILABLE → HELD → CONFIRMED';
COMMENT ON COLUMN seats.version IS 'Optimistic locking version for concurrent seat assignment';
COMMENT ON COLUMN seats.held_until IS 'Automatic cleanup after 2 minutes using background worker';
COMMENT ON COLUMN seats.status IS 'Seat lifecycle: AVAILABLE (free), HELD (2-min reservation), CONFIRMED (permanent)';

-- ============================================
-- CHECK-INS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS check_ins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  passenger_id UUID NOT NULL,
  passenger_name VARCHAR(255) NOT NULL,
  passenger_email VARCHAR(255) NOT NULL,
  flight_id UUID NOT NULL REFERENCES flights(id) ON DELETE CASCADE,
  seat_id UUID REFERENCES seats(id) ON DELETE SET NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'IN_PROGRESS',
  checked_in_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT unique_passenger_flight UNIQUE (passenger_id, flight_id),
  CONSTRAINT check_checkin_status CHECK (status IN ('IN_PROGRESS', 'WAITING_FOR_PAYMENT', 'COMPLETED'))
);

CREATE INDEX IF NOT EXISTS idx_check_ins_passenger_id ON check_ins(passenger_id);
CREATE INDEX IF NOT EXISTS idx_check_ins_passenger_flight ON check_ins(passenger_id, flight_id);
CREATE INDEX IF NOT EXISTS idx_check_ins_status ON check_ins(status);

COMMENT ON TABLE check_ins IS 'Tracks passenger check-in progress and status';
COMMENT ON COLUMN check_ins.status IS 'Workflow status: IN_PROGRESS → WAITING_FOR_PAYMENT (if baggage fee) → COMPLETED';

-- ============================================
-- BAGGAGES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS baggages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  check_in_id UUID NOT NULL REFERENCES check_ins(id) ON DELETE CASCADE,
  weight DECIMAL(5,2) NOT NULL,
  requires_payment BOOLEAN NOT NULL DEFAULT false,
  payment_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT check_weight_positive CHECK (weight > 0)
);

CREATE INDEX IF NOT EXISTS idx_baggages_check_in_id ON baggages(check_in_id);

COMMENT ON TABLE baggages IS 'Stores baggage information and payment requirements';
COMMENT ON COLUMN baggages.weight IS 'Weight in kilograms';
COMMENT ON COLUMN baggages.requires_payment IS 'True if weight exceeds 25kg limit';
COMMENT ON COLUMN baggages.payment_amount IS 'Excess fee: $15 per kg over 25kg limit';

-- ============================================
-- PAYMENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  baggage_id UUID NOT NULL REFERENCES baggages(id) ON DELETE CASCADE,
  amount DECIMAL(10,2) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  transaction_id VARCHAR(255),
  paid_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT check_payment_status CHECK (status IN ('PENDING', 'COMPLETED', 'FAILED')),
  CONSTRAINT check_amount_positive CHECK (amount > 0)
);

CREATE INDEX IF NOT EXISTS idx_payments_baggage_id ON payments(baggage_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

COMMENT ON TABLE payments IS 'Manages baggage fee payments';
COMMENT ON COLUMN payments.transaction_id IS 'External payment gateway transaction reference';

-- ============================================
-- PERFORMANCE NOTES
-- ============================================
-- 1. Composite index (flight_id, status) on seats enables fast seat map queries
-- 2. Partial index on held_until optimizes background worker cleanup
-- 3. Unique constraints prevent duplicate check-ins and double-booked seats
-- 4. Foreign key cascades ensure referential integrity
-- 5. Check constraints enforce business rules at database level
ALTER TABLE seats DROP CONSTRAINT IF EXISTS check_held_requires_passenger;

ALTER TABLE seats 
      ADD CONSTRAINT check_held_requires_passenger 
      CHECK (
        (status != 'HELD') OR 
        (status = 'HELD' AND held_by_passenger_id IS NOT NULL AND held_until IS NOT NULL)
      );

ALTER TABLE seats DROP CONSTRAINT IF EXISTS check_available_no_passenger;

ALTER TABLE seats ADD CONSTRAINT check_available_no_passenger
CHECK (
  (status != 'AVAILABLE') OR
  (status = 'AVAILABLE' AND held_by_passenger_id IS NULL AND held_until IS NULL)
);

ALTER TABLE seats DROP CONSTRAINT IF EXISTS check_confirmed_requires_passenger;

ALTER TABLE seats 
      ADD CONSTRAINT check_confirmed_requires_passenger 
      CHECK (
        (status != 'CONFIRMED') OR 
        (status = 'CONFIRMED' AND confirmed_by_passenger_id IS NOT NULL)
      )