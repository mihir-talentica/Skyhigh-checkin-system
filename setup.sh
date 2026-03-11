#!/bin/bash

# SkyHigh Core - Quick Setup Script

echo "🚀 Starting SkyHigh Core Setup..."
echo ""

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

echo "✅ Node.js version: $(node --version)"

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "⚠️  Docker is not installed. You'll need Docker to run the database."
    echo "   Install from: https://docs.docker.com/get-docker/"
    exit 1
fi

echo "✅ Docker version: $(docker --version)"

# Install dependencies
echo ""
echo "${YELLOW}📦 Installing npm dependencies...${NC}"
npm install

if [ $? -ne 0 ]; then
    echo "❌ Failed to install dependencies"
    exit 1
fi

echo "${GREEN}✅ Dependencies installed${NC}"

# Start Docker Compose
echo ""
echo "${YELLOW}🐳 Starting Docker containers (PostgreSQL + App)...${NC}"
docker-compose up -d

if [ $? -ne 0 ]; then
    echo "❌ Failed to start Docker containers"
    exit 1
fi

echo "${GREEN}✅ Docker containers started${NC}"

# Wait for database to be ready
echo ""
echo "${YELLOW}⏳ Waiting for database to be ready...${NC}"
sleep 10

echo ""
echo "${GREEN}✅ Setup complete!${NC}"
echo ""
echo "📚 Access the application at:"
echo "   - API: http://localhost:3000"
echo "   - Swagger Docs: http://localhost:3000/api/docs"
echo ""
echo "📝 Useful commands:"
echo "   - View logs: docker-compose logs -f app"
echo "   - Stop services: docker-compose down"
echo "   - Run tests: npm test"
echo "   - Run tests with coverage: npm run test:cov"
echo ""
