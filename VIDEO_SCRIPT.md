# Video Script: SkyHigh Airlines Check-In System

**Duration: 8-10 minutes**

---

## SECTION 1: Introduction & Problem Statement (1 min)

**[Screen: Show project title slide]**

> "Hello! Today I'm presenting the SkyHigh Airlines Check-In System - a production-ready backend application that handles online check-in, seat assignment, and baggage management with real-time concurrency control."

**[Screen: Show PRD.md - Problem Statement section]**

> "The challenge we're solving is quite complex: Airlines need to manage thousands of concurrent passengers checking in for flights, selecting seats, and adding baggage - all without any conflicts, double bookings, or race conditions."

> "The key requirements are:
>
> - Zero seat overlaps - two passengers can never book the same seat
> - Sub-second response times even under high load
> - Automatic cleanup of expired seat holds
> - Proper baggage fee calculation and payment processing
> - Complete audit trail of all operations"

---

## SECTION 2: Architecture Overview (1.5 min)

**[Screen: Show ARCHITECTURE.md - System Architecture diagram]**

> "Let me walk you through the architecture. We built this using NestJS - a progressive Node.js framework - with PostgreSQL as our database."

**[Highlight each layer as you speak]**

> "The system follows a clean layered architecture:
>
> **Presentation Layer**: RESTful APIs with Swagger documentation
> **Business Logic Layer**: Service classes with domain logic
> **Data Access Layer**: TypeORM repositories with PostgreSQL
> **Background Workers**: Cron jobs for automated cleanup"

**[Screen: Show ARCHITECTURE.md - Component Diagram]**

> "We have five core modules:
>
> 1. **Flights Module** - Manages flight information and check-in windows
> 2. **Seats Module** - Handles seat inventory with lifecycle management
> 3. **Check-In Module** - Orchestrates the entire check-in workflow
> 4. **Baggage Module** - Processes baggage and payment calculations
> 5. **Workers Module** - Background jobs that clean up expired seat holds every 10 seconds"

**[Screen: Show database schema diagram from WORKFLOW_DESIGN.md]**

> "The database schema is carefully designed with proper foreign keys, unique constraints, and indexes. Notice the seat status field - it transitions through AVAILABLE → HELD → CONFIRMED states, and we use optimistic locking with a version field to prevent concurrent modification conflicts."

---

## SECTION 3: Design Journey & AI Collaboration (2 min)

**[Screen: Show CHAT_HISTORY.md]**

> "Now let me share the design journey. I worked with an AI coding assistant throughout this project, and it was instrumental in making key architectural decisions."

**[Scroll through chat history phases]**

> "We went through 14 distinct phases of development:

> **Phase 1-3: Initial Setup**
>
> - Started with basic API structure
> - The AI helped me choose NestJS over Express for better scalability
> - Set up TypeORM with proper entity relationships

> **Phase 4-6: Concurrency Challenge**
>
> - This was critical: How do we prevent double-booking?
> - We discussed pessimistic vs optimistic locking
> - AI suggested a hybrid approach: pessimistic locks for seat holds, optimistic locking as a safety net
> - Implemented 2-minute hold expiry with background cleanup

> **Phase 7-9: Production Hardening**
>
> - Added comprehensive UUID validation
> - Implemented database-level constraints
> - The AI caught several edge cases in baggage payment flow
> - Fixed payment amount calculation bug

> **Phase 10-14: Testing & Deployment**
>
> - Increased test coverage from 55% to 98.32%
> - Fixed database permissions issues
> - Added comprehensive error handling
> - Deployed with Docker"

**[Screen: Show specific decision points from CHAT_HISTORY.md]**

> "Here's a great example of AI-assisted decision making: When designing seat holds, I initially wanted a simple timeout. The AI suggested adding a background worker instead, pointing out that:
>
> - Database triggers would couple business logic to the database
> - Application-level cleanup gives us better observability
> - Cron jobs are easier to test and monitor
>
> This turned out to be the right choice for production readiness."

---

## SECTION 4: Key Technical Decisions & Trade-offs (1.5 min)

**[Screen: Show code examples]**

> "Let me highlight three critical technical decisions:

> **Decision 1: Pessimistic Locking for Seat Holds**

**[Show seats.service.ts - holdSeat method]**

> "When a passenger holds a seat, we use PostgreSQL's SELECT FOR UPDATE. This locks the row immediately, preventing any other transaction from modifying it. Yes, it reduces throughput slightly, but it guarantees zero conflicts - which is non-negotiable for seat assignments."

> **Decision 2: Stateless Check-In Workflow**

**[Show check-in flow diagram]**

> "The check-in process isn't a single transaction. Instead, it's a state machine:
>
> - IN_PROGRESS: Initial state
> - WAITING_FOR_PAYMENT: If baggage exceeds 25kg
> - COMPLETED: Final state
>
> Each step is idempotent and can be retried. This design choice makes the system resilient to network failures."

> **Decision 3: Background Worker for Cleanup**

**[Show seat-cleanup.worker.ts]**

> "Instead of using database triggers or scheduled jobs, we embedded the cleanup worker in the application. It runs every 10 seconds and releases expired holds. The trade-off: we need the application running continuously, but we gain observability and easier debugging."

**[Screen: Show WORKFLOW_DESIGN.md - Trade-offs section]**

> "Other key trade-offs:
>
> - Used synchronize mode in development for faster iteration, but we have migrations ready for production
> - Chose PostgreSQL over NoSQL because we need ACID transactions - eventual consistency isn't acceptable here
> - Swagger auto-generation adds some overhead but the documentation benefits are huge"

---

## SECTION 5: Live Demo (2.5 min)

**[Screen: Terminal ready, Swagger UI open]**

> "Let's see it in action. I have the application running locally with Docker."

**[Show docker-compose ps]**

```bash
docker-compose ps
# Show postgres and application running
```

**[Open Swagger UI: http://localhost:3000/api/docs]**

> "Here's our Swagger documentation - fully auto-generated from our code decorators."

**Demo Flow:**

**Step 1: Create a Flight**

**[POST /flights]**

```json
{
  "flightNumber": "AA101",
  "departureDate": "2026-02-10",
  "origin": "New York",
  "destination": "Los Angeles",
  "departureTime": "2026-02-10T10:00:00",
  "checkInOpensAt": "2026-02-09T10:00:00",
  "checkInClosesAt": "2026-02-10T09:00:00",
  "totalSeats": 18
}
```

> "Notice it auto-generates 18 seats - 3 rows of Business class and the rest Economy."

**Step 2: View Seat Map**

**[GET /seats/map/{flightId}]**

> "Here's the seat map. All seats are AVAILABLE. See the row, column, class fields."

**Step 3: Start Check-In**

**[POST /check-in/start]**

```json
{
  "passengerId": "generated-uuid",
  "passengerName": "John Doe",
  "passengerEmail": "john@example.com",
  "flightId": "flight-uuid"
}
```

> "Check-in starts in IN_PROGRESS status."

**Step 4: Hold a Seat**

**[POST /seats/{seatId}/hold]**

```json
{
  "passengerId": "same-passenger-uuid"
}
```

> "The seat is now HELD with a 2-minute expiry. Watch what happens if we try to hold the same seat with a different passenger..."

**[Try to hold same seat - show conflict error]**

> "Error! The seat is already held. This is our concurrency control in action."

**Step 5: Add Baggage**

**[POST /baggage/add]**

```json
{
  "checkInId": "checkin-uuid",
  "weight": 30
}
```

> "30kg baggage - that's 5kg over the limit. Notice requiresPayment is true, and paymentAmount is $75 (5kg × $15/kg)."

**Step 6: Process Payment**

**[POST /baggage/{baggageId}/payment/process]**

```json
{
  "transactionId": "TXN-2026-001"
}
```

> "Payment processed successfully."

**Step 7: Complete Check-In**

**[POST /check-in/{id}/complete]**

> "Check-in is now COMPLETED with a timestamp. The seat automatically transitions to CONFIRMED."

**Step 8: Show Background Worker**

**[Show application logs]**

> "Look at the logs - every 10 seconds the background worker runs. If I had let that seat hold expire without confirming, it would automatically release back to AVAILABLE."

---

## SECTION 6: Test Coverage & Quality (1 min)

**[Screen: Show test coverage report]**

```bash
npm test -- --coverage
```

> "Let's talk quality metrics. We have:
>
> - **98.32% statement coverage** - exceptional production-grade coverage
> - **121 test cases** across 10 test suites
> - **All tests passing** - zero failures
>
> Coverage by module:
>
> - Flights: 100% - fully tested
> - Seats: 97.6% - comprehensive concurrency tests
> - Check-in: 99% - workflow state transitions covered
> - Baggage: 97.8% - payment calculations verified
> - Workers: 100% - background job behavior tested
> - Validators: 100% - all utility functions covered"

**[Show specific test file]**

> "Here's an example - our seats service test covers:
>
> - UUID validation edge cases
> - Expired hold scenarios
> - Wrong passenger confirmation attempts
> - Concurrent booking attempts
> - Boundary conditions
>
> We use Jest for unit testing with mocked dependencies, making tests fast and reliable."

---

## SECTION 7: Production Readiness & Deployment (45 sec)

**[Screen: Show docker-compose.yml]**

> "Deployment is straightforward. One command starts everything:

```bash
docker-compose up -d
```

> The docker-compose file includes:
>
> - PostgreSQL 15 with health checks
> - Application container with proper restart policies
> - Volume mounts for data persistence
> - Environment variable configuration"

**[Screen: Show README.md - deployment section]**

> "For production, we'd:
>
> - Disable synchronize, enable migrations
> - Add authentication/authorization
> - Implement rate limiting
> - Use managed PostgreSQL (RDS/Cloud SQL)
> - Add Redis for distributed locking
> - Set up monitoring and alerting
> - Use secrets management (AWS Secrets Manager/Vault)"

---

## SECTION 8: Conclusion & Key Takeaways (30 sec)

**[Screen: Project summary slide]**

> "To summarize:
>
> **What We Built:**
>
> - Production-ready check-in system with zero-conflict seat booking
> - RESTful API with 20+ endpoints
> - Real-time concurrency control
> - Background worker automation
> - 98.32% test coverage
>
> **Technical Highlights:**
>
> - Hybrid locking strategy for performance + safety
> - State machine workflow design
> - Comprehensive error handling
> - Full API documentation
> - Docker-based deployment
>
> **AI Collaboration Benefits:**
>
> - Faster decision-making on architectural choices
> - Caught edge cases early
> - Comprehensive test case generation
> - Production best practices implementation
>
> The entire codebase, documentation, and deployment files are in the GitHub repository. Thank you!"

---

## Additional Talking Points (Use as needed)

### If Asked About Scalability:

> "The current design handles moderate load well. For high-scale production:
>
> - Horizontal scaling: Run multiple app instances behind a load balancer
> - Database: Read replicas for query load, connection pooling
> - Caching: Redis for seat availability lookups
> - Message queue: RabbitMQ for async operations
> - Microservices: Split into seat-service, payment-service, etc."

### If Asked About Security:

> "Current implementation has:
>
> - UUID validation on all inputs
> - Parameterized queries (SQL injection prevention)
> - Database constraints
>
> For production, add:
>
> - JWT authentication
> - Role-based authorization
> - Rate limiting (express-rate-limit)
> - CORS whitelist
> - Input sanitization
> - API key management"

### If Asked About Monitoring:

> "Would add:
>
> - Application Performance Monitoring (New Relic/Datadog)
> - Log aggregation (ELK stack)
> - Metrics (Prometheus + Grafana)
> - Error tracking (Sentry)
> - Database monitoring (pg_stat_statements)
> - Health check endpoints
> - Alerting on critical failures"

### If Asked About Edge Cases Handled:

> "We explicitly handle:
>
> - UUID validation (invalid format)
> - Race conditions (concurrent bookings)
> - Expired hold confirmations
> - Wrong passenger seat access
> - Duplicate check-ins
> - Invalid weight values (0 or negative)
> - Boundary conditions (exactly 25kg baggage)
> - Network timeouts (idempotent operations)
> - Database connection failures (connection pooling + retry)
> - Payment amount mismatches"

---

## Presentation Tips

1. **Pace Yourself**: 8-10 minutes means ~1 minute per section. Use a timer.

2. **Screen Management**:
   - Have all tabs open beforehand
   - Terminal ready with commands pre-typed
   - Swagger UI authenticated and ready
   - Zoom in on text/code (CMD/CTRL + +)

3. **Demo Best Practices**:
   - Test the entire demo flow before recording
   - Have UUIDs copied in a text file for quick paste
   - If live demo fails, have screenshots as backup
   - Show the happy path first, then edge cases

4. **Visual Aids**:
   - Point to specific sections as you discuss them
   - Use cursor to highlight important code
   - Scroll slowly through documentation
   - Pause on diagrams to let viewers absorb

5. **Energy & Clarity**:
   - Speak clearly and at moderate pace
   - Show enthusiasm about the technical solutions
   - Explain "why" not just "what"
   - Connect decisions to business requirements

6. **Time Management**:
   - Practice at least twice before recording
   - Have a clock visible
   - If running long, skip "Additional Talking Points"
   - Conclusion is mandatory - don't rush it

## Recording Setup

**Software:**

- Screen recording: OBS Studio / QuickTime / Loom
- Audio: Clear microphone, quiet environment
- Resolution: 1920x1080 minimum
- Format: MP4 (H.264 codec)

**Before Recording Checklist:**

- [ ] Close unnecessary tabs/applications
- [ ] Turn off notifications
- [ ] Test audio levels
- [ ] Test screen recording
- [ ] Start services (docker-compose up)
- [ ] Open all required tabs
- [ ] Copy UUIDs to clipboard
- [ ] Do a complete dry run

Good luck with your presentation! 🚀
