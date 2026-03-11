#!/bin/bash

# Docker Compose Testing Script for SkyHigh Core
# This script tests the Docker deployment end-to-end

set -e

echo "======================================"
echo "SkyHigh Core - Docker Deployment Test"
echo "======================================"
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Step 1: Check if Docker is running
echo "Step 1: Checking if Docker daemon is running..."
if ! docker info > /dev/null 2>&1; then
    echo -e "${RED}✗ Docker daemon is not running${NC}"
    echo ""
    echo "Please start Docker Desktop and try again:"
    echo "  - macOS: Open Docker Desktop application"
    echo "  - Linux: sudo systemctl start docker"
    echo "  - Windows: Start Docker Desktop"
    exit 1
fi
echo -e "${GREEN}✓ Docker daemon is running${NC}"
echo ""

# Step 2: Stop any existing containers
echo "Step 2: Stopping any existing containers..."
docker compose down -v 2>/dev/null || true
echo -e "${GREEN}✓ Cleanup complete${NC}"
echo ""

# Step 3: Build and start containers
echo "Step 3: Building and starting containers..."
echo "This may take a few minutes on first run..."
if docker compose up -d --build; then
    echo -e "${GREEN}✓ Containers started successfully${NC}"
else
    echo -e "${RED}✗ Failed to start containers${NC}"
    exit 1
fi
echo ""

# Step 4: Wait for services to be healthy
echo "Step 4: Waiting for services to be healthy..."
echo "Waiting for PostgreSQL..."
timeout=60
elapsed=0
until docker compose exec -T postgres pg_isready -U skyhigh -d skyhigh_checkin > /dev/null 2>&1; do
    if [ $elapsed -ge $timeout ]; then
        echo -e "${RED}✗ PostgreSQL did not become ready in time${NC}"
        docker compose logs postgres
        exit 1
    fi
    echo -n "."
    sleep 2
    elapsed=$((elapsed + 2))
done
echo -e "\n${GREEN}✓ PostgreSQL is ready${NC}"

echo "Waiting for application..."
sleep 5
timeout=60
elapsed=0
until curl -s http://localhost:3000/flights > /dev/null 2>&1; do
    if [ $elapsed -ge $timeout ]; then
        echo -e "${RED}✗ Application did not become ready in time${NC}"
        docker compose logs app
        exit 1
    fi
    echo -n "."
    sleep 2
    elapsed=$((elapsed + 2))
done
echo -e "\n${GREEN}✓ Application is ready${NC}"
echo ""

# Step 5: Check container status
echo "Step 5: Checking container status..."
docker compose ps
echo ""

# Step 6: Run API health checks
echo "Step 6: Running API health checks..."

echo -n "Testing GET /flights... "
if curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/flights | grep -q "200"; then
    echo -e "${GREEN}✓ Pass${NC}"
else
    echo -e "${RED}✗ Fail${NC}"
fi

echo -n "Testing POST /flights... "
RESPONSE=$(curl -s -w "\n%{http_code}" -X POST http://localhost:3000/flights \
  -H "Content-Type: application/json" \
  -d '{
    "flightNumber": "TEST001",
    "origin": "SFO",
    "destination": "LAX",
    "departureTime": "2026-02-10T10:00:00Z",
    "totalSeats": 100
  }')
HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
FLIGHT_ID=$(echo "$RESPONSE" | head -n1 | grep -o '"id":"[^"]*"' | cut -d'"' -f4)

if [ "$HTTP_CODE" = "201" ]; then
    echo -e "${GREEN}✓ Pass (Flight ID: ${FLIGHT_ID:0:8}...)${NC}"
else
    echo -e "${RED}✗ Fail (HTTP $HTTP_CODE)${NC}"
fi

echo -n "Testing GET /flights/:id/seats... "
if [ -n "$FLIGHT_ID" ]; then
    if curl -s -o /dev/null -w "%{http_code}" "http://localhost:3000/flights/${FLIGHT_ID}/seats" | grep -q "200"; then
        echo -e "${GREEN}✓ Pass${NC}"
    else
        echo -e "${RED}✗ Fail${NC}"
    fi
else
    echo -e "${YELLOW}⊘ Skipped (no flight ID)${NC}"
fi

echo ""

# Step 7: Check database connectivity
echo "Step 7: Testing database connectivity..."
docker compose exec -T postgres psql -U skyhigh -d skyhigh_checkin -c "\dt" > /dev/null 2>&1
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Database is accessible${NC}"
    echo ""
    echo "Database tables:"
    docker compose exec -T postgres psql -U skyhigh -d skyhigh_checkin -c "\dt" | grep -E "flights|seats|check_ins|baggages|payments"
else
    echo -e "${RED}✗ Database connection failed${NC}"
fi
echo ""

# Step 8: Show logs
echo "Step 8: Recent application logs:"
echo "======================================"
docker compose logs --tail=10 app
echo ""

# Summary
echo "======================================"
echo "Docker Deployment Test Complete!"
echo "======================================"
echo ""
echo "Services running:"
echo "  - PostgreSQL: localhost:5432"
echo "  - API: http://localhost:3000"
echo ""
echo "Useful commands:"
echo "  docker compose logs -f app       # Follow app logs"
echo "  docker compose logs -f postgres  # Follow database logs"
echo "  docker compose ps                # Check service status"
echo "  docker compose down              # Stop all services"
echo "  docker compose down -v           # Stop and remove volumes"
echo ""
