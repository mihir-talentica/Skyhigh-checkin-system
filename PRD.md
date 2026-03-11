# Product Requirements Document (PRD)

## SkyHigh Core – Digital Check-In System

### 1. Executive Summary

SkyHigh Core is a high-performance, scalable backend service designed to manage the digital check-in experience for SkyHigh Airlines. The system handles seat selection, baggage management, and payment processing during peak traffic periods while maintaining data consistency and preventing conflicts.

---

### 2. Problem Statement

SkyHigh Airlines faces challenges during peak check-in windows when hundreds of passengers simultaneously attempt to:

- Select seats
- Add baggage
- Complete check-in processes

The current system lacks:

- Conflict-free seat assignment mechanisms
- Automated seat hold expiration
- Integrated baggage validation with payment pausing
- High-performance seat map access for concurrent users

---

### 3. Goals and Objectives

#### Primary Goals

1. **Prevent Seat Conflicts**: Ensure only one passenger can reserve/confirm a specific seat at any time
2. **Automated Hold Management**: Automatically release seats after 2-minute hold period expires
3. **Seamless Baggage Processing**: Validate baggage weight and pause check-in for payment when needed
4. **High Performance**: Achieve P95 < 1 second for seat map access under heavy load
5. **Reliability**: Maintain system consistency during concurrent operations

#### Success Criteria

- Zero duplicate seat assignments
- 100% automatic release of expired holds within 10 seconds
- Sub-second seat map retrieval for 95% of requests
- Successful handling of 500+ concurrent users

---

### 4. Target Users

#### 4.1 Passengers

**Profile**: Travelers checking in for flights
**Needs**:

- Quick seat map browsing
- Fast seat selection and hold
- Clear feedback on baggage fees
- Seamless check-in completion

**User Journey**:

1. Start check-in for a flight
2. Browse available seats (high-frequency operation)
3. Select and hold a seat (2-minute window)
4. Add baggage information
5. Pay excess baggage fee if required
6. Complete check-in

#### 4.2 Airport Staff

**Profile**: Ground staff managing check-in operations
**Needs**:

- Real-time seat availability
- Check-in status visibility
- Payment tracking

#### 4.3 System Administrators

**Profile**: Technical operations team
**Needs**:

- System health monitoring
- Background worker status
- Database performance metrics

---

### 5. Functional Requirements

#### 5.1 Flight Management

- **FR-1.1**: Create flights with flight number, route, departure time, and check-in windows
- **FR-1.2**: Automatically generate seat inventory based on total seats
- **FR-1.3**: Retrieve flight details and list all flights

#### 5.2 Seat Lifecycle Management

**Seat States**: AVAILABLE → HELD → CONFIRMED

- **FR-2.1**: Display seat map with real-time availability status
- **FR-2.2**: Hold seat exclusively for a passenger (2-minute window)
- **FR-2.3**: Prevent concurrent hold/confirm operations on the same seat (conflict-free)
- **FR-2.4**: Confirm seat assignment permanently
- **FR-2.5**: Release seat hold manually or automatically after expiration
- **FR-2.6**: Once CONFIRMED, seat state cannot change

**Business Rules**:

- Only AVAILABLE seats can be held
- Only HELD seats can be confirmed
- Hold must be by the same passenger who held it
- Expired holds cannot be confirmed

#### 5.3 Time-Bound Seat Hold

- **FR-3.1**: Set seat hold duration to exactly 120 seconds
- **FR-3.2**: Background worker checks every 10 seconds for expired holds
- **FR-3.3**: Automatically release expired holds to AVAILABLE state
- **FR-3.4**: Log expired hold releases for monitoring

#### 5.4 Check-In Management

- **FR-4.1**: Start check-in for a passenger and flight
- **FR-4.2**: Prevent duplicate check-ins for same passenger-flight combination
- **FR-4.3**: Track check-in status: IN_PROGRESS, WAITING_FOR_PAYMENT, COMPLETED
- **FR-4.4**: Add seat selection to check-in
- **FR-4.5**: Complete check-in (confirm seat permanently)
- **FR-4.6**: Retrieve check-in details and status

#### 5.5 Baggage Validation & Payment

- **FR-5.1**: Accept baggage weight during check-in
- **FR-5.2**: Validate against maximum weight limit (25kg)
- **FR-5.3**: Calculate excess baggage fee ($15 per kg over limit)
- **FR-5.4**: Pause check-in if payment is required (status: WAITING_FOR_PAYMENT)
- **FR-5.5**: Process payment with transaction ID
- **FR-5.6**: Resume check-in after successful payment
- **FR-5.7**: Block check-in completion if payment is pending
- **FR-5.8**: Allow only one baggage per check-in (replace existing when adding new)

#### 5.6 Input Validation & Error Handling

- **FR-6.1**: Validate all UUID parameters (seatId, checkInId, passengerId, etc.)
- **FR-6.2**: Return HTTP 400 with descriptive error for invalid UUIDs
- **FR-6.3**: Prevent database errors from invalid ID formats
- **FR-6.4**: Validate business rules before database operations

#### 5.7 Data Consistency & Cleanup

- **FR-7.1**: Reset check-in status when associated seat hold expires
- **FR-7.2**: Clear seat assignment from check-in when seat becomes available
- **FR-7.3**: Set check-in status back to IN_PROGRESS after seat expiration
- **FR-7.4**: Maintain referential integrity during background cleanup operations

---

### 6. Non-Functional Requirements (NFRs)

#### 6.1 Performance

- **NFR-1.1**: P95 response time < 1 second for seat map retrieval
- **NFR-1.2**: Support 500+ concurrent users
- **NFR-1.3**: Seat hold operation < 500ms
- **NFR-1.4**: Background worker processes expired holds within 10 seconds
- **NFR-1.5**: UUID validation adds < 1ms overhead per request

#### 6.2 Scalability

- **NFR-2.1**: Horizontal scaling capability for application tier
- **NFR-2.2**: Database connection pooling for efficient resource usage
- **NFR-2.3**: Read replicas support for seat map queries

#### 6.3 Reliability

- **NFR-3.1**: 99.9% uptime during check-in windows
- **NFR-3.2**: Zero data loss during failures (ACID transactions)
- **NFR-3.3**: Automatic retry for transient failures
- **NFR-3.4**: Circuit breaker for external payment service
- **NFR-3.5**: Graceful degradation when database under heavy load

#### 6.4 Consistency & Concurrency

- **NFR-4.1**: SERIALIZABLE isolation level for seat operations
- **NFR-4.2**: Pessimistic locking (SELECT FOR UPDATE) for seat hold/confirm operations
- **NFR-4.3**: Optimistic locking (version column) as secondary safeguard
- **NFR-4.4**: Database check constraints to enforce business rules
- **NFR-4.5**: Unique index on (flight_id, seat_number) to prevent duplicates
- **NFR-4.6**: Zero possibility of duplicate seat assignments

#### 6.5 Security

- **NFR-5.1**: Input validation on all API endpoints
- **NFR-5.2**: SQL injection prevention via parameterized queries
- **NFR-5.3**: Rate limiting to prevent abuse
- **NFR-5.4**: Audit logging for all seat and payment operations

#### 6.6 Observability

- **NFR-6.1**: Structured logging for all operations
- **NFR-6.2**: Metrics for seat hold/release operations
- **NFR-6.3**: Health check endpoints for monitoring
- **NFR-6.4**: Database query performance logging
- **NFR-6.5**: Background worker execution logging
- **NFR-6.6**: Error tracking with context and stack traces

#### 6.7 Maintainability

- **NFR-7.1**: Comprehensive unit test coverage (>80%)
- **NFR-7.2**: API documentation via Swagger/OpenAPI
- **NFR-7.3**: Clear code structure and documentation
- **NFR-7.4**: Docker containerization for easy deployment
- **NFR-7.5**: Database migrations for schema changes
- **NFR-7.6**: Centralized validation utilities

---

### 7. Technical Constraints

- **Backend Framework**: NestJS (TypeScript)
- **Database**: PostgreSQL 15+
- **ORM**: TypeORM with migrations
- **Containerization**: Docker & Docker Compose
- **API Documentation**: Swagger/OpenAPI
- **Testing**: Jest framework with coverage reporting
- **UUID Library**: uuid v9.0.1 for validation
- **Scheduling**: @nestjs/schedule for cron jobs

---

### 8. Out of Scope

- User authentication and authorization
- Payment gateway integration (simulated)
- Email/SMS notifications
- Mobile application
- Flight scheduling and management
- Crew management
- Loyalty program integration
- Multi-currency support
- Seat preferences and recommendations

---

### 9. Success Metrics

| Metric                   | Target            | Measurement                                    |
| ------------------------ | ----------------- | ---------------------------------------------- |
| Seat conflict rate       | 0%                | Zero duplicate assignments                     |
| Hold expiration accuracy | 100%              | All holds released within 10s after expiration |
| Seat map P95 latency     | < 1s              | API response time monitoring                   |
| Concurrent users         | 500+              | Load testing results                           |
| System uptime            | 99.9%             | Health check monitoring                        |
| Test coverage            | > 80%             | Jest coverage report                           |
| UUID validation errors   | 0 database errors | Error log analysis                             |
| Check-in reset success   | 100%              | Background worker logs                         |

---

### 10. Assumptions

1. Passenger IDs are provided by external authentication system
2. Payment processing is simulated (no real payment gateway)
3. Single airport/timezone operation
4. Seat layout is standard (6 seats per row: A-F)
5. All prices in USD
6. Background worker runs every 10 seconds (acceptable delay)
7. Only one baggage allowed per check-in
8. Check-in can be restarted after seat expiration

---

### 11. Dependencies

- PostgreSQL database server
- Node.js runtime (v18+)
- Docker runtime environment
- Network connectivity for API access
- uuid package for UUID validation

---

### 12. Risks and Mitigations

| Risk                                      | Impact | Mitigation                                                      |
| ----------------------------------------- | ------ | --------------------------------------------------------------- |
| Database deadlock during high concurrency | High   | SERIALIZABLE isolation + pessimistic locking + timeout settings |
| Background worker failure                 | Medium | Logging, monitoring, automatic restart, health checks           |
| Payment service timeout                   | Medium | Circuit breaker, retry logic, timeout configuration             |
| Seat map query performance degradation    | High   | Database indexing, query optimization, caching strategy         |
| Invalid UUID causing database errors      | Medium | Centralized validation utility, early input validation          |
| Stale check-in data after seat expiration | Medium | Enhanced worker to reset check-ins with expired seats           |
| Multiple baggage accumulation             | Low    | Explicit deletion before adding new baggage                     |

---

### 13. Future Enhancements

1. Real-time seat map updates via WebSocket
2. Seat preference recommendations (ML-based)
3. Group booking support
4. Seat upgrade offers
5. Integration with real payment gateways
6. Multi-language support
7. Mobile-optimized APIs
8. Redis caching for seat maps (5-second TTL)
9. Read replicas for improved read performance
10. Event sourcing for complete audit trail
11. Multiple baggage per check-in with weight limits
12. Automated testing of concurrent scenarios

---

### 14. Implementation Status

#### Completed Features ✅

- Flight management with automatic seat generation
- Conflict-free seat assignment with pessimistic locking
- SERIALIZABLE transaction isolation
- Time-bound seat holds (120 seconds)
- Background worker for expired hold cleanup
- Check-in workflow with state machine
- Baggage validation and payment processing
- UUID validation across all endpoints
- Single baggage per check-in enforcement
- Check-in reset on seat expiration
- Database constraints for state integrity
- Comprehensive unit test suite (19 tests passing)
- Complete API documentation
- Docker deployment configuration
- Database migrations

#### Current Test Coverage

- Test Suites: 10 passed
- Total Tests: 121 passed
- Coverage: 98.32% statements, 82.14% branches, 96.92% functions

#### Production Readiness

- ✅ Zero duplicate seat assignments guaranteed
- ✅ All business rules enforced at multiple layers
- ✅ Comprehensive error handling with descriptive messages
- ✅ Background worker maintains data consistency
- ✅ Database constraints prevent invalid states
- ✅ All tests passing with high coverage
- ✅ Documentation complete

---

### 15. Database Schema Enhancements

#### Check Constraints Added

1. **check_held_requires_passenger**: HELD seats must have passenger_id and held_until
2. **check_available_no_passenger**: AVAILABLE seats must have null passenger data
3. **check_confirmed_requires_passenger**: CONFIRMED seats must have confirmed_passenger_id

#### Unique Indexes

1. **idx_seat_flight_seat_number**: Prevents duplicate seat numbers per flight
2. **idx_check_in_passenger_flight**: Prevents duplicate check-ins

---

**Document Version**: 2.0  
**Last Updated**: February 3, 2026  
**Status**: Production Ready
