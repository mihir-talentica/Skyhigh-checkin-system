# SkyHigh Core – Digital Check-In System

A high-performance, scalable backend service for airline digital check-in operations built with NestJS and PostgreSQL.

## 🎯 Overview

SkyHigh Core manages the complete check-in experience for airlines, handling:

- ✅ Conflict-free seat assignment with automatic hold expiration
- 💼 Baggage validation with integrated payment processing
- 🚀 High-performance seat map access for concurrent users
- ⚡ Real-time seat availability updates

## 🏗️ Architecture Highlights

- **Framework**: NestJS (TypeScript)
- **Database**: PostgreSQL with ACID transactions
- **Concurrency Control**: SERIALIZABLE isolation + pessimistic locking
- **Background Workers**: Automated seat hold cleanup (10s interval)
- **API Documentation**: Swagger/OpenAPI
- **Containerization**: Docker & Docker Compose

## 📋 Prerequisites

- Node.js 18+
- Docker & Docker Compose
- PostgreSQL 15+ (if running locally)
- npm or yarn

## 🚀 Quick Start with Docker

The easiest way to run the entire application:

```bash
# Clone the repository
git clone <repository-url>
cd "Assignment 3"

# Start all services (PostgreSQL + App)
docker-compose up -d

# Check logs
docker-compose logs -f app

# Stop services
docker-compose down
```

The application will be available at:

- **API**: http://localhost:3000
- **Swagger Documentation**: http://localhost:3000/api/docs

## 🛠️ Local Development Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Set Up Database

#### Option A: Using Docker for PostgreSQL only

```bash
docker run --name skyhigh-postgres \
  -e POSTGRES_USER=skyhigh \
  -e POSTGRES_PASSWORD=skyhigh123 \
  -e POSTGRES_DB=skyhigh \
  -p 5432:5432 \
  -d postgres:15-alpine
```

#### Option B: Using Local PostgreSQL

1. Install PostgreSQL 15+
2. Create database:

```sql
CREATE DATABASE skyhigh_checkin;
CREATE USER skyhigh WITH PASSWORD 'skyhigh123';
GRANT ALL PRIVILEGES ON DATABASE skyhigh_checkin TO skyhigh;
```

### 3. Configure Environment

```bash
# Copy environment template
cp .env.example .env

# Edit .env with your configuration
# Default values work with Docker PostgreSQL setup
```

### 4. Run Database Migrations

TypeORM will automatically run migrations on startup when `synchronize: true` (development mode).

### 5. Start the Application

```bash
# Development mode with hot reload
npm run start:dev

# Production mode
npm run build
npm run start:prod
```

## 📊 Running the Background Worker

The seat cleanup worker runs automatically when you start the application. It checks for expired seat holds every 10 seconds and releases them.

No separate process is needed - it's integrated into the main application.

## 🧪 Running Tests

```bash
# Run all tests
npm test

# Run tests with coverage report
npm run test:cov

# Run tests in watch mode
npm run test:watch
```

Coverage report will be generated in the `coverage/` directory.

## 📚 API Documentation

Once the application is running, visit:

**Swagger UI**: http://localhost:3000/api/docs

### Key Endpoints

#### Flights

- `POST /flights` - Create a new flight with seats
- `GET /flights` - List all flights
- `GET /flights/:id` - Get flight details

#### Seats

- `GET /seats/flight/:flightId/available` - Get available seats
- `GET /seats/flight/:flightId/map` - Get complete seat map
- `POST /seats/:seatId/hold` - Hold a seat (2 minutes)
- `POST /seats/:seatId/confirm` - Confirm seat assignment
- `DELETE /seats/:seatId/release` - Release held seat

#### Check-In

- `POST /check-in/start` - Start check-in process
- `PATCH /check-in/:checkInId/seat/:seatId` - Add seat selection
- `POST /check-in/:checkInId/baggage` - Add baggage
- `POST /check-in/:checkInId/payment` - Complete baggage payment
- `POST /check-in/:checkInId/complete` - Complete check-in
- `GET /check-in/:checkInId` - Get check-in details

## 🎬 Example Usage Flow

### 1. Create a Flight

```bash
curl -X POST http://localhost:3000/flights \
  -H "Content-Type: application/json" \
  -d '{
    "flightNumber": "SK101",
    "departureDate": "2026-02-15",
    "origin": "New York (JFK)",
    "destination": "Los Angeles (LAX)",
    "departureTime": "2026-02-15T10:00:00Z",
    "checkInOpensAt": "2026-02-14T10:00:00Z",
    "checkInClosesAt": "2026-02-15T09:00:00Z",
    "totalSeats": 150
  }'
```

### 2. Get Available Seats

```bash
curl http://localhost:3000/seats/flight/{flightId}/available
```

### 3. Start Check-In

```bash
curl -X POST http://localhost:3000/check-in/start \
  -H "Content-Type: application/json" \
  -d '{
    "passengerId": "550e8400-e29b-41d4-a716-446655440000",
    "passengerName": "John Doe",
    "passengerEmail": "john@example.com",
    "flightId": "{flightId}"
  }'
```

### 4. Select and Hold Seat

```bash
curl -X PATCH http://localhost:3000/check-in/{checkInId}/seat/{seatId}
```

### 5. Add Baggage

```bash
curl -X POST http://localhost:3000/check-in/{checkInId}/baggage \
  -H "Content-Type: application/json" \
  -d '{"weight": 30}'
```

### 6. Complete Payment (if required)

```bash
curl -X POST http://localhost:3000/check-in/{checkInId}/payment \
  -H "Content-Type: application/json" \
  -d '{"transactionId": "TXN123456"}'
```

### 7. Complete Check-In

```bash
curl -X POST http://localhost:3000/check-in/{checkInId}/complete
```

## 🔧 Configuration

Key environment variables in `.env`:

```env
# Application
NODE_ENV=development
PORT=3000

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=skyhigh
DB_PASSWORD=skyhigh123
DB_DATABASE=skyhigh_checkin

# Business Rules
SEAT_HOLD_DURATION_SECONDS=120
MAX_BAGGAGE_WEIGHT_KG=25

# Worker
SEAT_CLEANUP_INTERVAL_MS=10000
```

## 📁 Project Structure

See [PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md) for detailed information.

## 🏛️ Architecture

See [ARCHITECTURE.md](./ARCHITECTURE.md) for system architecture details.

## 🔄 Workflow Design

See [WORKFLOW_DESIGN.md](./WORKFLOW_DESIGN.md) for detailed workflow diagrams and database schema.

## 🐛 Troubleshooting

### Database Connection Issues

```bash
# Check if PostgreSQL is running
docker ps | grep postgres

# Check database logs
docker logs skyhigh-postgres

# Restart database
docker-compose restart postgres
```

### Port Already in Use

```bash
# Change PORT in .env file
PORT=3001

# Or stop the process using port 3000
lsof -ti:3000 | xargs kill -9
```

### Background Worker Not Running

The worker is integrated into the main application. Check application logs:

```bash
docker-compose logs -f app
# Look for: "Released X expired seat holds"
```

## 📈 Performance Testing

To test with concurrent users:

```bash
# Install Apache Bench
# macOS
brew install ab

# Load test seat map endpoint
ab -n 1000 -c 50 http://localhost:3000/seats/flight/{flightId}/map
```

## 🔒 Security Notes

- This is a development version with `synchronize: true` - **DO NOT use in production**
- Implement proper authentication/authorization before production deployment
- Use environment-specific configuration
- Enable SSL/TLS for database connections
- Implement rate limiting for production

## 📝 License

MIT

## 👥 Contributors

SkyHigh Development Team

## 📧 Support

For issues and questions, please open an issue in the repository.
