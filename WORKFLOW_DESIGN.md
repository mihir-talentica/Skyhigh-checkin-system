# Workflow Design

This document explains the implementation details of key workflows in the SkyHigh Core system, including flow diagrams and database schema.

---

## 1. Database Schema

### Entity Relationship Diagram

```
┌─────────────────┐
│    FLIGHTS      │
├─────────────────┤
│ id (PK)         │
│ flight_number   │◄─────┐
│ departure_date  │      │
│ origin          │      │
│ destination     │      │
│ departure_time  │      │
│ check_in_opens  │      │
│ check_in_closes │      │
│ total_seats     │      │
└─────────────────┘      │
         ▲               │
         │               │
         │ 1:N           │ N:1
         │               │
┌─────────────────┐      │       ┌──────────────────┐
│     SEATS       │      │       │   CHECK_INS      │
├─────────────────┤      │       ├──────────────────┤
│ id (PK)         │      │       │ id (PK)          │
│ flight_id (FK)  ├──────┘       │ passenger_id     │
│ seat_number     │              │ passenger_name   │
│ row             │          ┌───┤ passenger_email  │
│ column          │          │   │ flight_id (FK)   │
│ class           │          │   │ seat_id (FK)     │
│ status          │◄─────────┘   │ status           │
│ held_by_pass_id │          1:1 │ checked_in_at    │
│ held_until      │              └──────────────────┘
│ confirmed_by    │                       │
│ confirmed_at    │                       │ 1:N
│ version         │                       │
└─────────────────┘                       ▼
                                 ┌──────────────────┐
                                 │    BAGGAGES      │
                                 ├──────────────────┤
                                 │ id (PK)          │
                                 │ check_in_id (FK) │
                                 │ weight           │
                                 │ requires_payment │
                                 │ payment_amount   │
                                 └──────────────────┘
                                          │
                                          │ 1:1
                                          ▼
                                 ┌──────────────────┐
                                 │    PAYMENTS      │
                                 ├──────────────────┤
                                 │ id (PK)          │
                                 │ baggage_id (FK)  │
                                 │ amount           │
                                 │ status           │
                                 │ transaction_id   │
                                 │ paid_at          │
                                 └──────────────────┘
```

### Key Indexes

```sql
-- Performance indexes for seat queries
CREATE INDEX idx_seats_flight_status ON seats(flight_id, status);
CREATE INDEX idx_seats_held_until ON seats(held_until) WHERE status = 'HELD';
CREATE INDEX idx_seats_passenger ON seats(held_by_passenger_id);

-- Check-in lookup indexes
CREATE INDEX idx_check_ins_passenger_flight ON check_ins(passenger_id, flight_id);
CREATE INDEX idx_check_ins_status ON check_ins(status);

-- Flight lookup
CREATE INDEX idx_flights_number_date ON flights(flight_number, departure_date);
```

---

## 2. Seat Lifecycle State Machine

```
┌──────────────┐
│  AVAILABLE   │ ◄──────────────────┐
└──────┬───────┘                    │
       │                            │
       │ holdSeat()                 │
       │ - Lock row                 │
       │ - Check status             │
       │ - Set held_until           │ releaseExpiredHolds()
       │   = now + 120s             │ - Background worker (10s)
       │                            │ - held_until < now
       ▼                            │
┌──────────────┐                    │
│     HELD     │ ────────────────────┘
└──────┬───────┘                    ▲
       │                            │
       │ confirmSeat()              │
       │ - Verify holder            │ releaseSeat()
       │ - Check expiration         │ - Manual release
       │ - Permanent status         │ - Same passenger only
       │                            │
       ▼                            │
┌──────────────┐                    │
│  CONFIRMED   │                    │
└──────────────┘                    │
  (Permanent - Cannot change)       │
```

### Business Rules:

1. **AVAILABLE → HELD**
   - Only AVAILABLE seats can be held
   - Held by one passenger exclusively
   - Hold duration: exactly 120 seconds
   - Pessimistic lock prevents concurrent holds

2. **HELD → AVAILABLE**
   - Automatic: Background worker releases expired holds
   - Manual: Passenger releases before expiration
   - Only the holder can manually release

3. **HELD → CONFIRMED**
   - Only the holder can confirm
   - Must confirm before held_until expires
   - Once confirmed, state is permanent
   - Cannot be released or changed

---

## 3. Check-In Workflow

### Flow Diagram

```
START CHECK-IN
     │
     ▼
┌─────────────────────────┐
│ POST /check-in/start    │
│ - passenger_id          │
│ - flight_id             │
│ - passenger details     │
└────────┬────────────────┘
         │
         ▼
┌─────────────────────────┐
│ Create check_in record  │
│ status: IN_PROGRESS     │
└────────┬────────────────┘
         │
         ▼
┌─────────────────────────┐
│ GET /seats/flight/...   │
│ Browse seat map         │
└────────┬────────────────┘
         │
         ▼
┌─────────────────────────┐
│ PATCH /check-in/../seat │
│ Select & hold seat      │
│ - Lock seat row         │
│ - Set held_until        │
└────────┬────────────────┘
         │
         ▼
┌─────────────────────────┐
│ POST /check-in/../baggage │
│ Add baggage weight      │
└────────┬────────────────┘
         │
         ├─────► weight ≤ 25kg ────┐
         │                         │
         ▼ weight > 25kg           ▼
┌─────────────────────────┐   ┌──────────────┐
│ Calculate fee           │   │ No payment   │
│ Create payment record   │   │ required     │
│ status = WAITING_FOR_   │   └──────┬───────┘
│         PAYMENT         │          │
└────────┬────────────────┘          │
         │                           │
         ▼                           │
┌─────────────────────────┐          │
│ POST /check-in/../payment │         │
│ - transaction_id        │          │
│ Update payment status   │          │
│ Resume check-in         │          │
└────────┬────────────────┘          │
         │                           │
         └───────────┬───────────────┘
                     ▼
         ┌─────────────────────────┐
         │ POST /check-in/../complete │
         │ - Confirm seat (permanent) │
         │ - Set status = COMPLETED  │
         │ - Record checked_in_at    │
         └────────┬────────────────┘
                  │
                  ▼
            CHECK-IN COMPLETE
```

### Step-by-Step Process:

#### Step 1: Start Check-In
```http
POST /check-in/start
{
  "passengerId": "uuid",
  "passengerName": "John Doe",
  "passengerEmail": "john@example.com",
  "flightId": "uuid"
}
```

**Database Operations**:
1. Check for existing check-in (passenger + flight)
2. Create new check_in record
3. Set status = IN_PROGRESS

**Validations**:
- ✅ Unique check-in per passenger-flight
- ✅ Valid UUID formats

---

#### Step 2: Browse Seat Map
```http
GET /seats/flight/{flightId}/map
```

**Response** (optimized for performance):
```json
[
  {
    "id": "uuid",
    "seatNumber": "1A",
    "row": "1",
    "column": "A",
    "class": "BUSINESS",
    "status": "AVAILABLE"
  },
  {
    "id": "uuid",
    "seatNumber": "1B",
    "row": "1",
    "column": "B",
    "class": "BUSINESS",
    "status": "HELD",
    "heldUntil": "2026-02-02T10:12:00Z"
  }
]
```

**Performance Optimization**:
- Index on (flight_id, status)
- Select only necessary columns
- No JOIN operations
- Cached at CDN level (future)

---

#### Step 3: Select Seat (Hold)
```http
PATCH /check-in/{checkInId}/seat/{seatId}
```

**Transaction Flow**:
```sql
BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE;

-- Step 1: Lock the seat row
SELECT * FROM seats 
WHERE id = :seatId 
FOR UPDATE;

-- Step 2: Verify status
IF status != 'AVAILABLE' THEN
  ROLLBACK;
  THROW ConflictException;
END IF;

-- Step 3: Hold the seat
UPDATE seats 
SET status = 'HELD',
    held_by_passenger_id = :passengerId,
    held_until = NOW() + INTERVAL '120 seconds'
WHERE id = :seatId;

-- Step 4: Update check-in
UPDATE check_ins 
SET seat_id = :seatId 
WHERE id = :checkInId;

COMMIT;
```

**Conflict Prevention**:
- SERIALIZABLE isolation = strictest level
- FOR UPDATE = pessimistic row lock
- Version column = optimistic lock (backup)
- Result: Only ONE passenger can hold a seat

---

#### Step 4: Add Baggage
```http
POST /check-in/{checkInId}/baggage
{
  "weight": 30
}
```

**Logic**:
```typescript
const MAX_WEIGHT = 25; // kg
const EXCESS_FEE_PER_KG = 15; // USD

if (weight > MAX_WEIGHT) {
  const excessWeight = weight - MAX_WEIGHT;
  const paymentAmount = excessWeight * EXCESS_FEE_PER_KG;
  
  // Create baggage with payment requirement
  baggage.requiresPayment = true;
  baggage.paymentAmount = paymentAmount;
  
  // Create pending payment
  payment.status = 'PENDING';
  payment.amount = paymentAmount;
  
  // Pause check-in
  checkIn.status = 'WAITING_FOR_PAYMENT';
}
```

**Example**: 30kg baggage
- Excess: 5kg
- Fee: 5 × $15 = $75
- Status → WAITING_FOR_PAYMENT

---

#### Step 5: Complete Payment (if required)
```http
POST /check-in/{checkInId}/payment
{
  "transactionId": "TXN123456789"
}
```

**Database Operations**:
1. Find pending payment for check-in
2. Update payment status = COMPLETED
3. Record transaction_id and paid_at
4. Resume check-in: status = IN_PROGRESS

**Note**: Payment gateway integration is simulated. In production, this would integrate with Stripe, PayPal, etc.

---

#### Step 6: Complete Check-In
```http
POST /check-in/{checkInId}/complete
```

**Pre-conditions**:
- ✅ Check-in status = IN_PROGRESS (not WAITING_FOR_PAYMENT)
- ✅ Seat is selected (seat_id not null)
- ✅ Seat hold is still valid (not expired)

**Transaction Flow**:
```sql
BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE;

-- Step 1: Verify check-in state
SELECT * FROM check_ins WHERE id = :checkInId;

-- Step 2: Confirm seat (permanent)
UPDATE seats 
SET status = 'CONFIRMED',
    confirmed_by_passenger_id = :passengerId,
    confirmed_at = NOW(),
    held_until = NULL
WHERE id = :seatId
  AND held_by_passenger_id = :passengerId
  AND status = 'HELD';

-- Step 3: Complete check-in
UPDATE check_ins 
SET status = 'COMPLETED',
    checked_in_at = NOW()
WHERE id = :checkInId;

COMMIT;
```

**Result**: Seat is permanently assigned, check-in is complete!

---

## 4. Background Worker: Seat Cleanup

### Purpose
Automatically release seats that have been held for more than 2 minutes without confirmation.

### Flow Diagram

```
        ┌──────────────────────────┐
        │  CRON: Every 10 seconds  │
        └────────────┬─────────────┘
                     │
                     ▼
        ┌──────────────────────────┐
        │ Query expired holds:     │
        │ WHERE status = 'HELD'    │
        │   AND held_until < NOW() │
        └────────────┬─────────────┘
                     │
                     ▼
        ┌──────────────────────────┐
        │ Bulk update:             │
        │ SET status = 'AVAILABLE' │
        │     held_by_pass_id=NULL │
        │     held_until = NULL    │
        └────────────┬─────────────┘
                     │
                     ▼
        ┌──────────────────────────┐
        │ Log released count       │
        │ "Released X seats"       │
        └──────────────────────────┘
```

### Implementation

```typescript
@Cron(CronExpression.EVERY_10_SECONDS)
async handleSeatCleanup() {
  const result = await this.seatsRepository
    .createQueryBuilder()
    .update(Seat)
    .set({
      status: SeatStatus.AVAILABLE,
      heldByPassengerId: null,
      heldUntil: null,
    })
    .where('status = :status', { status: SeatStatus.HELD })
    .andWhere('held_until < :now', { now: new Date() })
    .execute();

  if (result.affected > 0) {
    this.logger.log(`Released ${result.affected} expired seat holds`);
  }
}
```

### Why 10 Seconds?

| Interval | Pros | Cons |
|----------|------|------|
| 1s | Immediate cleanup | High DB load |
| 10s | ✅ Good balance | Small delay |
| 60s | Low DB load | Poor UX (long wait) |

**Decision**: 10 seconds provides timely cleanup without excessive database queries.

---

## 5. Concurrency Handling

### Scenario: Two passengers try to hold the same seat simultaneously

```
Time: T0
Passenger A: POST /seats/seat-1/hold  ─┐
Passenger B: POST /seats/seat-1/hold  ─┤
                                        │
Time: T0 + 1ms                         │
Database: Transaction A starts ◄───────┘
          BEGIN SERIALIZABLE
          SELECT * FROM seats 
          WHERE id = 'seat-1' 
          FOR UPDATE;  ◄─── LOCK ACQUIRED

Time: T0 + 2ms
Database: Transaction B starts ◄───────┐
          BEGIN SERIALIZABLE           │
          SELECT * FROM seats           │
          WHERE id = 'seat-1'           │
          FOR UPDATE;  ◄─── WAITS... ──┘

Time: T0 + 50ms
Transaction A:
  - Check: status = AVAILABLE ✓
  - Update: status = HELD
  - Commit
  - LOCK RELEASED

Time: T0 + 51ms
Transaction B:
  - Lock acquired (now)
  - Check: status = HELD ✗
  - ROLLBACK
  - Return 409 Conflict

Result:
Passenger A: ✅ Seat held successfully
Passenger B: ❌ ConflictException "Seat is not available"
```

### Lock Timeout Configuration

```typescript
// PostgreSQL configuration
statement_timeout = 5000  // 5 seconds
lock_timeout = 3000       // 3 seconds
```

If lock wait exceeds timeout, transaction is rolled back automatically.

---

## 6. State History (Audit Trail)

### Future Enhancement: Track all state changes

```sql
CREATE TABLE seat_state_history (
  id UUID PRIMARY KEY,
  seat_id UUID REFERENCES seats(id),
  old_status VARCHAR(20),
  new_status VARCHAR(20),
  passenger_id UUID,
  changed_at TIMESTAMP DEFAULT NOW(),
  changed_by VARCHAR(50)  -- 'USER' or 'WORKER'
);
```

### Use Cases:
1. Audit compliance
2. Analytics (how long seats are held on average)
3. Debugging (trace seat assignment issues)
4. Customer support (check-in history)

---

## 7. Performance Considerations

### Query Optimization

#### Bad Query (Full table scan):
```sql
SELECT * FROM seats WHERE flight_id = '...' AND status = 'AVAILABLE';
-- Scans all columns, full table
```

#### Optimized Query:
```sql
SELECT id, seat_number, row, column, class, status 
FROM seats 
WHERE flight_id = '...' AND status = 'AVAILABLE'
ORDER BY row ASC, column ASC;
-- Uses index (flight_id, status)
-- Only selects needed columns
```

### Connection Pooling

```typescript
// typeorm.config.ts
{
  type: 'postgres',
  extra: {
    max: 20,              // Max connections
    min: 5,               // Min idle connections
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000
  }
}
```

### Caching Strategy (Future)

```
┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│   Client     │──────►│  Redis Cache │──────►│  PostgreSQL  │
└──────────────┘       └──────────────┘       └──────────────┘
                            │
                            │ Cache seat map
                            │ TTL: 5 seconds
                            │ Invalidate on hold/confirm
```

---

## 8. Error Handling

### Error Scenarios & Responses

| Scenario | HTTP Status | Error Message |
|----------|-------------|---------------|
| Seat not found | 404 | "Seat with ID {id} not found" |
| Seat already held | 409 | "Seat {number} is not available" |
| Hold expired | 400 | "Seat {number} hold has expired" |
| Wrong passenger | 400 | "Seat held by different passenger" |
| Payment required | 400 | "Complete payment before check-in" |
| Duplicate check-in | 409 | "Check-in already exists" |

### Retry Logic (Client-side)

```javascript
async function holdSeatWithRetry(seatId, passengerId, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await holdSeat(seatId, passengerId);
    } catch (error) {
      if (error.status === 409) {
        // Seat taken, don't retry
        throw error;
      }
      if (i === maxRetries - 1) throw error;
      await delay(1000 * (i + 1)); // Exponential backoff
    }
  }
}
```

---

## 9. Monitoring & Alerts

### Key Metrics to Track

1. **Seat Operations**
   - Hold success rate
   - Confirm success rate
   - Average time from hold to confirm
   - Expired hold count (per hour)

2. **Check-In Metrics**
   - Average check-in completion time
   - Payment required rate
   - Abandonment rate (started but not completed)

3. **Database Metrics**
   - Query latency (P50, P95, P99)
   - Connection pool usage
   - Lock wait time
   - Transaction rollback rate

4. **Worker Health**
   - Last execution time
   - Seats released per run
   - Execution duration

### Alert Thresholds

```yaml
alerts:
  - name: HighSeatConflictRate
    condition: conflict_rate > 5%
    severity: WARNING
  
  - name: WorkerNotRunning
    condition: last_run > 60 seconds ago
    severity: CRITICAL
  
  - name: SlowSeatMapQuery
    condition: P95_latency > 1 second
    severity: WARNING
  
  - name: DatabaseConnectionPoolExhausted
    condition: active_connections > 18 (of 20)
    severity: CRITICAL
```

---

This workflow design ensures reliable, conflict-free seat assignment with excellent performance under high concurrency!
