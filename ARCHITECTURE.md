# Architecture Document
## SkyHigh Core – Digital Check-In System

---

## 1. System Overview

SkyHigh Core is a high-performance, transactional backend service built to handle concurrent check-in operations at scale. The system prioritizes **data consistency**, **conflict prevention**, and **high availability**.

### Key Characteristics
- **Architecture Style**: Layered Monolith with clear module boundaries
- **Deployment**: Containerized (Docker)
- **Database**: PostgreSQL with ACID guarantees
- **Concurrency**: Pessimistic + Optimistic locking
- **Scalability**: Horizontal (stateless services)

---

## 2. High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      CLIENT LAYER                            │
│  (Web Apps, Mobile Apps, Airport Kiosks, Partner Systems)   │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTPS / REST
                         │
┌────────────────────────▼────────────────────────────────────┐
│                  API GATEWAY / LOAD BALANCER                 │
│            (Future: NGINX, AWS ALB, Kong Gateway)            │
└────────────────────────┬────────────────────────────────────┘
                         │
        ┌────────────────┼────────────────┐
        │                │                │
┌───────▼───────┐ ┌──────▼──────┐ ┌──────▼──────┐
│   App Node 1  │ │ App Node 2  │ │ App Node 3  │  ← Horizontal Scaling
│  (NestJS)     │ │  (NestJS)   │ │  (NestJS)   │
│  Port: 3000   │ │  Port: 3000 │ │  Port: 3000 │
└───────┬───────┘ └──────┬──────┘ └──────┬──────┘
        │                │                │
        └────────────────┼────────────────┘
                         │
        ┌────────────────┼────────────────┐
        │                │                │
┌───────▼───────┐ ┌──────▼──────┐ ┌──────▼──────┐
│   PostgreSQL  │ │    Redis    │ │  Monitoring │
│   Primary     │ │   (Future)  │ │  (Future)   │
│   + Replicas  │ │   Caching   │ │  Prometheus │
└───────────────┘ └─────────────┘ └─────────────┘
```

---

## 3. Application Architecture

### 3.1 Layered Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    PRESENTATION LAYER                    │
│  (Controllers - REST Endpoints, Request/Response DTOs)  │
└────────────────────────┬────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────┐
│                   APPLICATION LAYER                      │
│  (Services - Business Logic, Orchestration, Validation) │
└────────────────────────┬────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────┐
│                   PERSISTENCE LAYER                      │
│  (Repositories - TypeORM, Database Access, Entities)    │
└────────────────────────┬────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────┐
│                     DATABASE LAYER                       │
│         (PostgreSQL - ACID Transactions, Indexes)       │
└─────────────────────────────────────────────────────────┘
```

### 3.2 Module Architecture

```
┌──────────────────────────────────────────────────────────┐
│                      APP MODULE                          │
│  (Root - Orchestrates all feature modules)              │
└────┬────────────────┬────────────────┬─────────────┬────┘
     │                │                │             │
┌────▼─────┐   ┌──────▼──────┐   ┌────▼────┐   ┌───▼────┐
│ Flights  │   │   Seats     │   │ Check-In│   │Baggage │
│  Module  │   │   Module    │   │  Module │   │ Module │
└────┬─────┘   └──────┬──────┘   └────┬────┘   └───┬────┘
     │                │                │             │
     │  ┌─────────────┴────────────────┴─────────────┘
     │  │
┌────▼──▼─────┐
│   Workers   │
│   Module    │
│ (Background)│
└─────────────┘
```

**Dependencies**:
- CheckIn Module → Seats Module + Baggage Module
- Workers Module → Seats Module
- Flights Module → Seats Module (for seat generation)

**Design Principle**: Modules are loosely coupled through well-defined interfaces (services).

---

## 4. Component Diagram

### 4.1 Check-In Flow Components

```
┌────────────────────────────────────────────────────────────┐
│                    CheckInController                       │
│  - POST /check-in/start                                   │
│  - PATCH /check-in/:id/seat/:seatId                       │
│  - POST /check-in/:id/baggage                             │
│  - POST /check-in/:id/payment                             │
│  - POST /check-in/:id/complete                            │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌────────────────────────────────────────────────────────────┐
│                    CheckInService                          │
│  - startCheckIn()                                         │
│  - addSeatToCheckIn() ─────► SeatsService.holdSeat()     │
│  - addBaggage() ───────────► BaggageService.addBaggage()  │
│  - completePayment() ───────► BaggageService.process()    │
│  - completeCheckIn() ───────► SeatsService.confirmSeat()  │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌────────────────────────────────────────────────────────────┐
│              TypeORM Repository Layer                      │
│  - CheckInRepository                                      │
│  - Transaction Management                                 │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌────────────────────────────────────────────────────────────┐
│                    PostgreSQL Database                     │
│  - check_ins table                                        │
│  - ACID Transactions                                      │
└────────────────────────────────────────────────────────────┘
```

### 4.2 Seat Management Components

```
┌────────────────────────────────────────────────────────────┐
│                     SeatsController                        │
│  - GET /seats/flight/:id/available                        │
│  - GET /seats/flight/:id/map                              │
│  - POST /seats/:id/hold                                   │
│  - POST /seats/:id/confirm                                │
│  - DELETE /seats/:id/release                              │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌────────────────────────────────────────────────────────────┐
│                      SeatsService                          │
│                                                            │
│  getAvailableSeats()          ┌─────────────────┐        │
│  ├─ Query with status index   │  Performance    │        │
│  └─ Return minimal columns    │  Optimized      │        │
│                                └─────────────────┘        │
│  holdSeat()                    ┌─────────────────┐        │
│  ├─ BEGIN SERIALIZABLE         │  Conflict       │        │
│  ├─ SELECT FOR UPDATE (lock)  │  Prevention     │        │
│  ├─ Verify AVAILABLE           │  Critical       │        │
│  ├─ UPDATE to HELD             │                 │        │
│  └─ COMMIT                     └─────────────────┘        │
│                                                            │
│  confirmSeat()                                             │
│  ├─ BEGIN SERIALIZABLE                                     │
│  ├─ Verify HELD by passenger                               │
│  ├─ Check expiration                                       │
│  ├─ UPDATE to CONFIRMED (permanent)                        │
│  └─ COMMIT                                                 │
│                                                            │
│  releaseExpiredHolds()         ┌─────────────────┐        │
│  ├─ WHERE status='HELD'        │  Background     │        │
│  ├─ AND held_until < NOW()     │  Worker         │        │
│  └─ UPDATE to AVAILABLE        │  Cleanup        │        │
│                                └─────────────────┘        │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌────────────────────────────────────────────────────────────┐
│                  DataSource (TypeORM)                      │
│  - createQueryRunner()                                     │
│  - Transaction Management                                  │
│  - Connection Pooling                                      │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
┌────────────────────────────────────────────────────────────┐
│                    PostgreSQL Database                     │
│  - seats table                                            │
│  - Indexes: (flight_id, status), held_until              │
│  - Optimistic Lock: version column                        │
│  - Pessimistic Lock: SELECT FOR UPDATE                    │
└────────────────────────────────────────────────────────────┘
```

---

## 5. Data Flow Architecture

### 5.1 Seat Hold Request Flow

```
┌─────────┐
│ Client  │
└────┬────┘
     │ 1. POST /seats/{seatId}/hold
     │    { passengerId: "..." }
     ▼
┌─────────────────────┐
│  SeatsController    │
│  - Validate DTO     │
│  - Extract params   │
└────┬────────────────┘
     │ 2. holdSeat(seatId, passengerId)
     ▼
┌──────────────────────────────────────┐
│         SeatsService                 │
│  ┌────────────────────────────────┐  │
│  │ Transaction Begins             │  │
│  │ Isolation: SERIALIZABLE        │  │
│  └────────────────────────────────┘  │
└────┬─────────────────────────────────┘
     │ 3. queryRunner.manager.findOne(Seat, { lock: FOR_UPDATE })
     ▼
┌──────────────────────────────────────┐
│         PostgreSQL                   │
│  ┌────────────────────────────────┐  │
│  │ SELECT * FROM seats            │  │
│  │ WHERE id = $1                  │  │
│  │ FOR UPDATE;                    │  │
│  │                                │  │
│  │ → ROW LOCK ACQUIRED ✓          │  │
│  └────────────────────────────────┘  │
└────┬─────────────────────────────────┘
     │ 4. Seat object returned
     ▼
┌──────────────────────────────────────┐
│         SeatsService                 │
│  ┌────────────────────────────────┐  │
│  │ if (seat.status !== AVAILABLE) │  │
│  │   → throw ConflictException    │  │
│  │                                │  │
│  │ seat.status = HELD             │  │
│  │ seat.heldByPassengerId = ...   │  │
│  │ seat.heldUntil = now + 120s    │  │
│  └────────────────────────────────┘  │
└────┬─────────────────────────────────┘
     │ 5. queryRunner.manager.save(seat)
     ▼
┌──────────────────────────────────────┐
│         PostgreSQL                   │
│  ┌────────────────────────────────┐  │
│  │ UPDATE seats                   │  │
│  │ SET status = 'HELD',           │  │
│  │     held_by_passenger_id = $1, │  │
│  │     held_until = $2,           │  │
│  │     version = version + 1      │  │
│  │ WHERE id = $3                  │  │
│  │   AND version = $4;            │  │
│  │                                │  │
│  │ COMMIT;                        │  │
│  │ → LOCK RELEASED ✓              │  │
│  └────────────────────────────────┘  │
└────┬─────────────────────────────────┘
     │ 6. Updated seat returned
     ▼
┌─────────────────────┐
│  SeatsController    │
│  - Return 200 OK    │
│  - Seat JSON        │
└────┬────────────────┘
     │ 7. Response
     ▼
┌─────────┐
│ Client  │
│ Success │
└─────────┘
```

### 5.2 Concurrent Seat Hold Scenario

```
Time: T0
┌──────────────┐              ┌──────────────┐
│ Passenger A  │              │ Passenger B  │
└──────┬───────┘              └──────┬───────┘
       │                             │
       │ POST /seats/1A/hold         │ POST /seats/1A/hold
       ▼                             ▼
┌─────────────────────────────────────────────────┐
│              Application Server                 │
│  Thread 1: holdSeat()    Thread 2: holdSeat()  │
└───────┬──────────────────────────┬──────────────┘
        │                          │
        │ BEGIN SERIALIZABLE       │ BEGIN SERIALIZABLE
        │                          │
        ▼                          ▼
┌──────────────────────────────────────────────────┐
│                  PostgreSQL                      │
│  ┌────────────────────────────────────────────┐ │
│  │  T1: SELECT ... FOR UPDATE (seat 1A)      │ │
│  │      → LOCK ACQUIRED by T1 ✓              │ │
│  │                                            │ │
│  │  T2: SELECT ... FOR UPDATE (seat 1A)      │ │
│  │      → WAITING FOR LOCK... ⏳             │ │
│  └────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────┘
        │
        │ T1: status check (AVAILABLE) ✓
        │ T1: UPDATE to HELD
        │ T1: COMMIT → LOCK RELEASED
        │
        │                          │
        │                          │ T2: LOCK ACQUIRED (now)
        │                          │ T2: status check (HELD) ✗
        │                          │ T2: ROLLBACK
        │                          │ T2: throw ConflictException
        ▼                          ▼
┌──────────────┐              ┌──────────────┐
│ Passenger A  │              │ Passenger B  │
│   SUCCESS    │              │   409 Error  │
│ Seat held ✓  │              │ Seat taken ✗ │
└──────────────┘              └──────────────┘
```

---

## 6. Database Architecture

### 6.1 Connection Strategy

```
┌────────────────────────────────────────────────┐
│          NestJS Application (Pods)             │
│  ┌──────────────────────────────────────────┐ │
│  │      TypeORM Connection Pool             │ │
│  │  ┌────┐ ┌────┐ ┌────┐       ┌────┐      │ │
│  │  │Conn│ │Conn│ │Conn│  ...  │Conn│      │ │
│  │  │ 1  │ │ 2  │ │ 3  │       │ 20 │      │ │
│  │  └─┬──┘ └─┬──┘ └─┬──┘       └─┬──┘      │ │
│  └────┼──────┼──────┼─────────────┼─────────┘ │
└───────┼──────┼──────┼─────────────┼───────────┘
        │      │      │             │
        └──────┴──────┴─────────────┘
                      │
        ┌─────────────▼─────────────┐
        │    PostgreSQL Primary     │
        │  (Read/Write Operations)  │
        └─────────────┬─────────────┘
                      │
                      │ Replication
                      │
        ┌─────────────┴─────────────┐
        │                           │
 ┌──────▼──────┐            ┌───────▼──────┐
 │ Read Replica│            │ Read Replica │
 │   (Future)  │            │   (Future)   │
 └─────────────┘            └──────────────┘
```

**Configuration**:
```typescript
{
  type: 'postgres',
  poolSize: 20,               // Max concurrent connections
  replication: {
    master: {
      host: 'primary.db.skyhigh.com',
      port: 5432,
    },
    slaves: [
      { host: 'replica1.db.skyhigh.com', port: 5432 },
      { host: 'replica2.db.skyhigh.com', port: 5432 },
    ],
  },
}
```

### 6.2 Index Strategy

```sql
-- Composite index for seat map queries
CREATE INDEX idx_seats_flight_status 
ON seats(flight_id, status);

-- Partial index for background worker
CREATE INDEX idx_seats_expired_holds 
ON seats(held_until) 
WHERE status = 'HELD';

-- Index for passenger lookups
CREATE INDEX idx_seats_passenger 
ON seats(held_by_passenger_id) 
WHERE held_by_passenger_id IS NOT NULL;

-- Unique constraint for business rule
CREATE UNIQUE INDEX idx_seats_flight_number 
ON seats(flight_id, seat_number);

-- Check-in lookup
CREATE UNIQUE INDEX idx_check_ins_passenger_flight 
ON check_ins(passenger_id, flight_id);
```

**Index Usage**:
- `idx_seats_flight_status`: Used by seat map queries (99% of reads)
- `idx_seats_expired_holds`: Used by background worker every 10s
- Partial indexes save space by only indexing relevant rows

---

## 7. Scalability Architecture

### 7.1 Horizontal Scaling

```
┌─────────────────────────────────────────────────────┐
│              Load Balancer (NGINX)                  │
│  Algorithm: Least Connections / Round Robin        │
└────────┬──────────────┬──────────────┬──────────────┘
         │              │              │
    ┌────▼────┐    ┌────▼────┐    ┌────▼────┐
    │ Node 1  │    │ Node 2  │    │ Node 3  │
    │ CPU 2   │    │ CPU 2   │    │ CPU 2   │
    │ RAM 4GB │    │ RAM 4GB │    │ RAM 4GB │
    └────┬────┘    └────┬────┘    └────┬────┘
         │              │              │
         └──────────────┴──────────────┘
                        │
              ┌─────────▼─────────┐
              │   PostgreSQL      │
              │   (Single Point)  │
              └───────────────────┘
```

**Stateless Design**:
- No session data stored in app servers
- All state persisted in database
- Enables seamless horizontal scaling
- Health checks at `/health` endpoint

**Auto-Scaling Policy** (Future - K8s):
```yaml
minReplicas: 2
maxReplicas: 10
metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
```

### 7.2 Database Scaling

#### Read Scaling (Future)
```
┌─────────────┐
│ Application │
└──────┬──────┘
       │
       ├─ Writes ──────────► Primary DB
       │
       └─ Reads (seat maps) ──► Read Replica 1
                                 Read Replica 2
```

#### Write Scaling (Advanced - Future)
- **Sharding by Flight ID**: Each shard handles flights A-M, N-Z
- **Partition by Date**: Archive old flights to separate tablespace

---

## 8. Reliability & Fault Tolerance

### 8.1 Transaction Management

```
┌─────────────────────────────────────────────┐
│           Transaction Lifecycle             │
│                                             │
│  BEGIN                                      │
│    ├─ Set isolation level (SERIALIZABLE)   │
│    ├─ Acquire locks                         │
│    ├─ Execute operations                    │
│    │                                         │
│    ├─ Success? ─────► COMMIT                │
│    │                   └─ Release locks     │
│    │                   └─ Write to WAL      │
│    │                                         │
│    └─ Error? ───────► ROLLBACK              │
│                       └─ Undo changes       │
│                       └─ Release locks      │
└─────────────────────────────────────────────┘
```

**ACID Guarantees**:
- **Atomicity**: All-or-nothing (seat hold + check-in update)
- **Consistency**: Constraints enforced (no duplicate seats)
- **Isolation**: SERIALIZABLE prevents concurrent conflicts
- **Durability**: WAL (Write-Ahead Log) ensures persistence

### 8.2 Failure Scenarios

| Failure | Impact | Recovery |
|---------|--------|----------|
| App crash during hold | Seat remains HELD | Worker releases after 2min |
| DB connection lost | Transaction rollback | Client retries |
| Worker crashes | Holds not cleaned | Worker restarts, resumes |
| Primary DB failure | Service outage | Promote replica to primary |

### 8.3 Circuit Breaker Pattern (Future)

```typescript
// For external payment service
@CircuitBreaker({
  failureThreshold: 5,
  timeout: 3000,
  resetTimeout: 60000,
})
async processPayment(amount: number) {
  // Call external payment gateway
}
```

---

## 9. Security Architecture

### 9.1 API Security (Future Implementation)

```
┌─────────┐
│ Client  │
└────┬────┘
     │ 1. Authentication
     ▼
┌──────────────────┐
│   Auth Service   │ ◄─── JWT Token Validation
│  (Auth0, Cognito)│      OAuth 2.0 / OpenID
└────┬─────────────┘
     │ 2. Authorized request
     ▼
┌──────────────────┐
│  Rate Limiter    │ ◄─── 100 req/min per user
└────┬─────────────┘
     │ 3. Valid request
     ▼
┌──────────────────┐
│   API Gateway    │
└────┬─────────────┘
     │ 4. Route to service
     ▼
┌──────────────────┐
│  NestJS Guards   │ ◄─── Role-based access control
│  - PassengerGuard│      Resource ownership check
└────┬─────────────┘
     │ 5. Execute business logic
     ▼
┌──────────────────┐
│    Service       │
└──────────────────┘
```

### 9.2 Data Security

1. **Input Validation**:
   - DTO validation with `class-validator`
   - Whitelist only expected properties
   - Type coercion and sanitization

2. **SQL Injection Prevention**:
   - Parameterized queries via TypeORM
   - No raw SQL concatenation
   - ORM query builder

3. **Rate Limiting** (Future):
   ```typescript
   @Throttle(100, 60) // 100 requests per 60 seconds
   @Controller('seats')
   ```

4. **Audit Logging**:
   - Log all seat hold/confirm operations
   - Track passenger IDs and timestamps
   - Immutable audit trail

---

## 10. Monitoring & Observability

### 10.1 Monitoring Stack (Future)

```
┌────────────────────────────────────────────┐
│          Application Metrics               │
│  - Request count, latency, errors          │
└─────────────┬──────────────────────────────┘
              │ Prometheus /metrics endpoint
              ▼
┌────────────────────────────────────────────┐
│           Prometheus Server                │
│  - Scrapes metrics every 15s               │
│  - Time-series database                    │
└─────────────┬──────────────────────────────┘
              │
              ▼
┌────────────────────────────────────────────┐
│              Grafana                       │
│  - Dashboards, alerts, visualization      │
└────────────────────────────────────────────┘

┌────────────────────────────────────────────┐
│          Application Logs                  │
│  - Structured JSON logs                    │
└─────────────┬──────────────────────────────┘
              │ stdout/stderr
              ▼
┌────────────────────────────────────────────┐
│          Log Aggregation                   │
│  (ELK Stack, CloudWatch, Datadog)         │
└────────────────────────────────────────────┘
```

### 10.2 Key Metrics

**Application Metrics**:
```typescript
- http_request_duration_seconds (histogram)
- seat_hold_total (counter)
- seat_confirm_total (counter)
- seat_conflict_total (counter)
- worker_released_seats_total (counter)
- active_seat_holds (gauge)
```

**Database Metrics**:
```sql
- pg_stat_activity: Active connections
- pg_stat_database: Query stats
- pg_locks: Lock waits
- pg_stat_user_tables: Table access patterns
```

---

## 11. Deployment Architecture

### 11.1 Container Orchestration (Kubernetes - Future)

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: skyhigh-core
spec:
  replicas: 3
  selector:
    matchLabels:
      app: skyhigh-core
  template:
    spec:
      containers:
      - name: app
        image: skyhigh-core:1.0.0
        ports:
        - containerPort: 3000
        env:
        - name: DB_HOST
          valueFrom:
            secretKeyRef:
              name: db-credentials
              key: host
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 5
          periodSeconds: 5
        resources:
          requests:
            memory: "512Mi"
            cpu: "500m"
          limits:
            memory: "1Gi"
            cpu: "1000m"
```

### 11.2 CI/CD Pipeline

```
┌─────────────┐
│ Git Push    │
└──────┬──────┘
       │
       ▼
┌─────────────┐
│ Run Tests   │ ◄─── npm run test:cov
└──────┬──────┘
       │ Pass
       ▼
┌─────────────┐
│ Build Image │ ◄─── docker build
└──────┬──────┘
       │
       ▼
┌─────────────┐
│ Push to     │ ◄─── docker push registry
│ Registry    │
└──────┬──────┘
       │
       ▼
┌─────────────┐
│ Deploy to   │ ◄─── kubectl apply
│ K8s Cluster │
└─────────────┘
```

---

## 12. Future Enhancements

### Phase 2: Performance Optimization
1. **Redis Caching**:
   - Cache seat maps (5s TTL)
   - Invalidate on hold/confirm
   - Reduce DB load by 80%

2. **WebSocket for Real-time Updates**:
   - Push seat availability changes
   - Live seat map synchronization

### Phase 3: Advanced Features
1. **Event Sourcing**:
   - Store all seat state changes
   - Replay capability for debugging
   - Audit trail

2. **CQRS Pattern**:
   - Separate read/write models
   - Optimized read replicas for seat maps
   - Event-driven architecture

3. **Microservices**:
   - Split into: Flight Service, Seat Service, Payment Service
   - Independent scaling
   - Polyglot persistence

---

## 13. Architecture Decision Records (ADRs)

### ADR-001: Why PostgreSQL over NoSQL?

**Decision**: Use PostgreSQL for primary database

**Rationale**:
- ✅ ACID transactions critical for seat conflicts
- ✅ Strong consistency > eventual consistency
- ✅ Mature locking mechanisms
- ✅ Complex joins for check-in queries
- ❌ NoSQL: Risk of duplicate seat assignments

### ADR-002: Why Pessimistic + Optimistic Locking?

**Decision**: Use both locking strategies

**Rationale**:
- Pessimistic (FOR UPDATE): Primary defense
- Optimistic (version column): Backup safety net
- Defense in depth approach
- Handles edge cases (connection drops, timeouts)

### ADR-003: Why Monolith over Microservices?

**Decision**: Start with modular monolith

**Rationale**:
- ✅ Simpler deployment and operations
- ✅ Easier to maintain transactions across modules
- ✅ Lower operational overhead
- ✅ Faster development velocity
- 🔄 Can migrate to microservices later if needed

---

This architecture ensures a robust, scalable, and maintainable system that meets all business requirements while allowing for future growth!
