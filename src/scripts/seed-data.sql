-- ============================================
-- SAMPLE FLIGHTS
-- ============================================

-- Flight 1: New York to Los Angeles
INSERT INTO flights (
  id,
  flight_number,
  departure_date,
  origin,
  destination,
  departure_time,
  check_in_opens_at,
  check_in_closes_at,
  total_seats,
  created_at,
  updated_at
) VALUES (
  gen_random_uuid(),
  'SK101',
  '2026-02-15',
  'New York (JFK)',
  'Los Angeles (LAX)',
  '2026-02-15 10:00:00',
  '2026-02-14 10:00:00',
  '2026-02-15 09:00:00',
  150,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
) ON CONFLICT (flight_number, departure_date) DO NOTHING;

-- Flight 2: Los Angeles to San Francisco
INSERT INTO flights (
  id,
  flight_number,
  departure_date,
  origin,
  destination,
  departure_time,
  check_in_opens_at,
  check_in_closes_at,
  total_seats,
  created_at,
  updated_at
) VALUES (
  gen_random_uuid(),
  'SK202',
  '2026-02-16',
  'Los Angeles (LAX)',
  'San Francisco (SFO)',
  '2026-02-16 14:30:00',
  '2026-02-15 14:30:00',
  '2026-02-16 13:30:00',
  100,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
) ON CONFLICT (flight_number, departure_date) DO NOTHING;

-- Flight 3: Chicago to Miami
INSERT INTO flights (
  id,
  flight_number,
  departure_date,
  origin,
  destination,
  departure_time,
  check_in_opens_at,
  check_in_closes_at,
  total_seats,
  created_at,
  updated_at
) VALUES (
  gen_random_uuid(),
  'SK303',
  '2026-02-17',
  'Chicago (ORD)',
  'Miami (MIA)',
  '2026-02-17 08:15:00',
  '2026-02-16 08:15:00',
  '2026-02-17 07:15:00',
  180,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
) ON CONFLICT (flight_number, departure_date) DO NOTHING;

-- ============================================
-- GENERATE SEATS FOR EACH FLIGHT
-- ============================================

-- Function to generate seats for a flight
DO $$
DECLARE
  flight_record RECORD;
  seat_count INTEGER;
  row_num INTEGER;
  col_char CHAR(1);
  seat_num VARCHAR(10);
  seat_class VARCHAR(20);
BEGIN
  -- Loop through all flights
  FOR flight_record IN SELECT id, flight_number, total_seats FROM flights WHERE flight_number IN ('SK101', 'SK202', 'SK303')
  LOOP
    -- Check if seats already exist for this flight
    SELECT COUNT(*) INTO seat_count FROM seats WHERE flight_id = flight_record.id;
    
    IF seat_count = 0 THEN
      -- Generate seats
      FOR i IN 1..flight_record.total_seats
      LOOP
        row_num := CEIL(i::DECIMAL / 6);
        col_char := CASE (i - 1) % 6
          WHEN 0 THEN 'A'
          WHEN 1 THEN 'B'
          WHEN 2 THEN 'C'
          WHEN 3 THEN 'D'
          WHEN 4 THEN 'E'
          WHEN 5 THEN 'F'
        END;
        
        seat_num := row_num || col_char;
        seat_class := CASE WHEN row_num <= 3 THEN 'BUSINESS' ELSE 'ECONOMY' END;
        
        INSERT INTO seats (
          id,
          flight_id,
          seat_number,
          row,
          "column",
          class,
          status,
          version,
          created_at,
          updated_at
        ) VALUES (
          gen_random_uuid(),
          flight_record.id,
          seat_num,
          row_num::VARCHAR,
          col_char,
          seat_class,
          'AVAILABLE',
          1,
          CURRENT_TIMESTAMP,
          CURRENT_TIMESTAMP
        );
      END LOOP;
      
      RAISE NOTICE 'Generated % seats for flight %', flight_record.total_seats, flight_record.flight_number;
    ELSE
      RAISE NOTICE 'Seats already exist for flight %, skipping', flight_record.flight_number;
    END IF;
  END LOOP;
END $$;

-- ============================================
-- VERIFICATION
-- ============================================

-- Display summary
DO $$
DECLARE
  flight_count INTEGER;
  seat_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO flight_count FROM flights;
  SELECT COUNT(*) INTO seat_count FROM seats;
  
  RAISE NOTICE '';
  RAISE NOTICE '===========================================';
  RAISE NOTICE 'Database Seeding Complete!';
  RAISE NOTICE '===========================================';
  RAISE NOTICE 'Total Flights: %', flight_count;
  RAISE NOTICE 'Total Seats: %', seat_count;
  RAISE NOTICE '';
END $$;
