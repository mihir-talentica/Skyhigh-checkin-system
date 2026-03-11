# Project Structure

## Overview

This document explains the organization and purpose of each folder and key module in the SkyHigh Airlines Check-In System.

## Root Directory Structure

```
skyhigh-checkin/
├── src/                          # Source code
├── coverage/                     # Test coverage reports
├── docker-compose.yml            # Docker orchestration
├── Dockerfile                    # Application containerization
├── package.json                  # Node.js dependencies
├── tsconfig.json                 # TypeScript configuration
├── nest-cli.json                 # NestJS CLI configuration
├── setup.sh                      # Database setup script
└── Documentation files (.md)
```

## Source Code Structure (`src/`)

### Core Application Files

```
src/
├── main.ts                       # Application entry point
│   └── Purpose: Bootstrap NestJS app, configure Swagger, set port 3000
│
├── app.module.ts                 # Root application module
│   └── Purpose: Import all feature modules, configure TypeORM, Schedule
```

### Common Utilities (`src/common/`)

```
src/common/
├── enums.ts                      # Application-wide enumerations
│   ├── SeatStatus (AVAILABLE, HELD, CONFIRMED)
│   ├── CheckInStatus (IN_PROGRESS, WAITING_FOR_PAYMENT, COMPLETED)
│   └── PaymentStatus (PENDING, COMPLETED, FAILED)
│
└── validators.ts                 # Validation utilities
    └── validateUUID() - Ensures valid UUID format for IDs
```

### Configuration (`src/config/`)

```
src/config/
└── typeorm.config.ts             # Database connection configuration
    ├── PostgreSQL connection settings
    ├── Entity auto-loading
    ├── Synchronize: true (development)
    └── Migrations: disabled (using synchronize)
```

### Database Migrations (`src/migrations/`)

```
src/migrations/
└── 1738531200000-AddSeatConstraints.ts
    └── Purpose: Add database-level constraints for seat state transitions
    └── Note: Currently disabled; synchronize handles table creation
```

### Modules (`src/modules/`)

#### 1. Flights Module (`src/modules/flights/`)

**Purpose**: Manage flight information and check-in windows

```
flights/
├── flight.entity.ts              # Database entity definition
│   ├── Fields: id, flightNumber, departureDate, origin, destination
│   ├── Relationships: One-to-Many with Seats, CheckIns
│   └── Check-in window: 24h before to 1h before departure
│
├── flights.controller.ts         # REST API endpoints
│   ├── POST   /flights                    - Create new flight
│   ├── GET    /flights                    - List all flights
│   └── GET    /flights/:id                - Get flight details
│
├── flights.service.ts            # Business logic
│   ├── create() - Create flight with auto-generated seats
│   ├── findAll() - List flights ordered by departure
│   ├── findOne() - Find by ID with UUID validation
│   ├── findByFlightNumber() - Find by flight number + date
│   └── generateSeats() - Auto-create seat inventory (6 seats/row)
│
├── flights.module.ts             # Module definition
│
├── dto/
│   └── create-flight.dto.ts      # Data transfer object for flight creation
│
└── test/
    ├── flights.controller.spec.ts - Controller unit tests (4 tests)
    └── flights.service.spec.ts    - Service unit tests (9 tests)
```

#### 2. Seats Module (`src/modules/seats/`)

**Purpose**: Manage seat inventory and lifecycle (AVAILABLE → HELD → CONFIRMED)

```
seats/
├── seat.entity.ts                # Database entity definition
│   ├── Fields: id, flightId, seatNumber, row, column, class
│   ├── Status tracking: status, heldByPassengerId, heldUntil
│   ├── Version: Optimistic locking counter
│   └── Constraints: Unique (flightId, seatNumber)
│
├── seats.controller.ts           # REST API endpoints
│   ├── GET    /seats/available/:flightId  - Get available seats
│   ├── GET    /seats/map/:flightId        - Get full seat map
│   ├── POST   /seats/:seatId/hold         - Hold seat (2-min expiry)
│   ├── POST   /seats/:seatId/confirm      - Confirm seat booking
│   └── POST   /seats/:seatId/release      - Release held seat
│
├── seats.service.ts              # Business logic with concurrency control
│   ├── holdSeat() - Pessimistic lock + 2-min hold with expiry
│   ├── confirmSeat() - Permanent booking, verify held by passenger
│   ├── releaseSeat() - Release hold, make available
│   ├── releaseExpiredHolds() - Background cleanup (cron job)
│   └── getSeatMap() - Retrieve seat availability
│
├── seats.module.ts               # Module definition
│
├── dto/
│   └── seat.dto.ts               # Data transfer objects
│
└── test/
    ├── seats.controller.spec.ts  - Controller unit tests (4 tests)
    └── seats.service.spec.ts     - Service unit tests (21 tests)
```

#### 3. Check-In Module (`src/modules/check-in/`)

**Purpose**: Manage passenger check-in process and workflow state

```
check-in/
├── check-in.entity.ts            # Database entity definition
│   ├── Fields: id, passengerId, passengerName, passengerEmail
│   ├── Status: IN_PROGRESS → WAITING_FOR_PAYMENT → COMPLETED
│   ├── Relationships: Many-to-One with Flight, Seat
│   └── Constraint: Unique (passengerId, flightId)
│
├── check-in.controller.ts        # REST API endpoints
│   ├── POST   /check-in/start               - Initiate check-in
│   ├── PATCH  /check-in/:id/seat/:seatId    - Add seat selection
│   ├── POST   /check-in/:id/baggage         - Add baggage
│   ├── POST   /check-in/:id/payment         - Complete payment
│   ├── POST   /check-in/:id/complete        - Finalize check-in
│   ├── GET    /check-in/:id                 - Get check-in details
│   └── GET    /check-in/:passengerId/:flightId - Find by passenger
│
├── check-in.service.ts           # Business logic
│   ├── startCheckIn() - Create check-in record
│   ├── addSeatToCheckIn() - Link seat to check-in
│   ├── completeCheckIn() - Finalize and timestamp
│   ├── findOne() - Get check-in by ID
│   └── findByPassengerAndFlight() - Find existing check-in
│
├── check-in.module.ts            # Module definition
│
├── dto/
│   └── check-in.dto.ts           # Data transfer objects
│
└── test/
    ├── check-in.controller.spec.ts - Controller tests (4 tests)
    └── check-in.service.spec.ts    - Service tests (21 tests)
```

#### 4. Baggage Module (`src/modules/baggage/`)

**Purpose**: Handle baggage registration and payment processing

```
baggage/
├── baggage.entity.ts             # Baggage database entity
│   ├── Fields: id, checkInId, weight
│   ├── Payment logic: requiresPayment, paymentAmount
│   └── Business rule: >25kg requires payment ($15/kg excess)
│
├── payment.entity.ts             # Payment database entity
│   ├── Fields: id, baggageId, amount, status, transactionId
│   └── Status: PENDING → COMPLETED/FAILED
│
├── baggage.controller.ts         # REST API endpoints
│   ├── POST   /baggage/add                  - Register baggage
│   ├── GET    /baggage/:checkInId           - Get baggage by check-in
│   ├── GET    /baggage/:baggageId           - Get baggage details
│   ├── GET    /baggage/:baggageId/payment   - Get payment status
│   └── POST   /baggage/:baggageId/payment   - Process payment
│
├── baggage.service.ts            # Business logic
│   ├── addBaggage() - Register baggage, calculate fees
│   ├── calculatePayment() - Compute excess baggage charge
│   ├── processPayment() - Record payment transaction
│   ├── findByCheckIn() - Get all baggage for check-in
│   └── getBaggageByCheckInId() - Alias for findByCheckIn
│
├── baggage.module.ts             # Module definition
│
└── test/
    ├── baggage.controller.spec.ts - Controller tests (3 tests)
    └── baggage.service.spec.ts    - Service tests (24 tests)
```

#### 5. Workers Module (`src/modules/workers/`)

**Purpose**: Background job processing for system maintenance

```
workers/
├── seat-cleanup.worker.ts        # Cron job for expired seat holds
│   ├── Schedule: Every 10 seconds
│   ├── Task: Call seatsService.releaseExpiredHolds()
│   └── Purpose: Auto-release seats held >2 minutes
│
├── workers.module.ts             # Module definition
│
└── test/
    └── seat-cleanup.worker.spec.ts - Worker tests (3 tests)
```

### Scripts (`src/scripts/`)

```
scripts/
├── create-tables.sql             # Database schema DDL
│   ├── CREATE TABLE statements for all entities
│   ├── Indexes for performance optimization
│   ├── Foreign key relationships
│   └── Database constraints and comments
│
└── seed-data.sql                 # Sample data for testing
    └── Insert statements for flights, seats, passengers
```

## Test Structure (`src/modules/*/test/`)

### Test Organization

Each module contains comprehensive unit tests:

- **Controller tests**: API endpoint behavior
- **Service tests**: Business logic validation
- **Worker tests**: Background job functionality

### Coverage Summary

- **Total: 98.32% statement coverage** (up from 85.91%)
- **121 test cases** across 10 test suites (43 new tests added)
- **All tests passing**

```
Coverage by Module:
├── Validators: 100% statements, 100% functions
├── Flights:    100% statements, 100% functions
├── Workers:    100% statements, 100% functions
├── Check-in:    99% statements,  100% functions
├── Seats:     97.6% statements,  93% functions
├── Baggage:   97.8% statements,  94% functions
└── Workers:   93% statements, 100% functions
```

## Coverage Reports (`coverage/`)

```
coverage/
├── lcov-report/                  # HTML coverage report
│   └── index.html                # Open in browser for visual report
├── lcov.info                     # LCOV format for CI/CD
├── coverage-final.json           # JSON format
└── clover.xml                    # Clover format
```

## Key Design Patterns

### 1. Module Organization (NestJS Pattern)

- Each feature is a self-contained module
- Clear separation of concerns
- Dependency injection for loose coupling

### 2. Entity-Service-Controller Architecture

- **Entity**: Database schema and ORM mapping
- **Service**: Business logic and data access
- **Controller**: HTTP request handling

### 3. DTO Pattern

- Data Transfer Objects for input validation
- Type safety across API boundaries
- Swagger documentation generation

### 4. Repository Pattern

- TypeORM repositories for database access
- Abstraction over database operations
- Easy to mock in tests

### 5. Optimistic Locking

- Version field in Seat entity
- Prevents double-booking in concurrent scenarios
- Automatic retry logic in services

## Technology Stack

### Backend Framework

- **NestJS 10.x**: Progressive Node.js framework
- **TypeScript 5.x**: Static typing and modern JS features
- **Express**: HTTP server (NestJS default)

### Database

- **PostgreSQL 15+**: Relational database
- **TypeORM 0.3.x**: Object-Relational Mapping
- **Synchronize mode**: Auto-schema generation (development)

### Testing

- **Jest**: Testing framework
- **Supertest**: HTTP assertion library
- **@nestjs/testing**: NestJS test utilities

### Documentation

- **Swagger/OpenAPI**: Auto-generated API docs
- **@nestjs/swagger**: Swagger integration

### Background Jobs

- **@nestjs/schedule**: Cron job scheduling
- **node-cron**: Cron expression support

### Validation

- **class-validator**: DTO validation decorators
- **class-transformer**: Object transformation
- **uuid**: UUID generation and validation

## Running the Application

### Development Mode

```bash
npm run start:dev
```

- Auto-reload on file changes
- Swagger UI: http://localhost:3000/api/docs
- Database synchronization enabled

### Production Mode

```bash
npm run build
npm run start:prod
```

- Optimized build
- Disable synchronize
- Enable migrations

### Testing

```bash
npm test                  # Run all tests
npm test -- --coverage    # Generate coverage report
npm test -- --watch       # Watch mode
```

### Docker

```bash
docker-compose up -d      # Start all services
docker-compose logs -f    # View logs
docker-compose down       # Stop all services
```

## Environment Configuration

All configuration is managed through `.env` file:

```
NODE_ENV=development
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=skyhigh
DB_PASSWORD=skyhigh123
DB_DATABASE=skyhigh_checkin
```

## Security Considerations

### Implemented

- UUID validation on all ID inputs
- TypeORM parameterized queries (SQL injection prevention)
- Input validation using DTOs
- Database constraints enforced
- Optimistic locking for concurrency

### Production Recommendations

- Add authentication/authorization (JWT)
- Implement rate limiting
- Enable CORS with whitelist
- Use environment-based secrets management
- Enable SSL/TLS for database connections

## Performance Optimizations

### Database

- Composite indexes on frequently queried fields
- Partial index on `held_until` for worker queries
- Foreign key indexes for join performance
- Pessimistic locking only where necessary

### Application

- Connection pooling via TypeORM
- Efficient query patterns (avoid N+1)
- Background worker for cleanup (offload main thread)
- Caching opportunities (Redis for future)

## Scalability Considerations

### Horizontal Scaling

- Stateless application design
- Database connection pooling
- Background workers can run on separate instances

### Database Scaling

- Read replicas for query load
- Connection pooling for concurrent requests
- Partitioning strategies for large datasets

### Future Enhancements

- Redis for distributed locking
- Message queue for async operations (RabbitMQ/SQS)
- Microservices architecture for independent scaling
- API gateway for routing and load balancing

## Troubleshooting

### Common Issues

1. **Port 3000 in use**: Change PORT in .env
2. **Database connection failed**: Check PostgreSQL running and credentials
3. **Permission denied**: Ensure database user has proper grants
4. **Tests failing**: Clear dist/ folder and rebuild

### Logs

- Application logs: Console output
- Database queries: Enable TypeORM logging in config
- Background worker: Console logs every 10 seconds

## Conclusion

This project structure follows NestJS best practices with a modular, scalable architecture. Each module is self-contained with clear responsibilities, comprehensive testing, and production-ready features like concurrency control, background workers, and comprehensive API documentation.
