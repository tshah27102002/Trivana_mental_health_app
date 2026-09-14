#!/bin/bash

# Trivana Development Startup Script
echo "🚀 Starting Trivana Development Environment..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to check if a command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check dependencies
echo -e "${BLUE}Checking dependencies...${NC}"

if ! command_exists node; then
    echo -e "${RED}❌ Node.js is not installed${NC}"
    exit 1
fi

if ! command_exists npm; then
    echo -e "${RED}❌ npm is not installed${NC}"
    exit 1
fi

if ! command_exists mongod && ! pgrep -x "mongod" > /dev/null; then
    echo -e "${YELLOW}⚠️  MongoDB not running. Please start MongoDB manually${NC}"
fi

echo -e "${GREEN}✅ Dependencies check complete${NC}"

# Check if .env file exists in backend
if [ ! -f "backend/.env" ]; then
    echo -e "${YELLOW}⚠️  No .env file found in backend directory${NC}"
    echo -e "${BLUE}Creating .env from .env.example...${NC}"
    cp backend/.env.example backend/.env
    echo -e "${YELLOW}Please edit backend/.env with your actual configuration${NC}"
fi

# Install backend dependencies if needed
if [ ! -d "backend/node_modules" ]; then
    echo -e "${BLUE}Installing backend dependencies...${NC}"
    cd backend && npm install && cd ..
fi

# Install frontend dependencies if needed
if [ ! -d "node_modules" ]; then
    echo -e "${BLUE}Installing frontend dependencies...${NC}"
    npm install
fi

# Create logs directory if it doesn't exist
mkdir -p backend/logs

echo -e "${GREEN}✅ Setup complete${NC}"
echo ""
echo -e "${BLUE}Starting services...${NC}"

# Start backend in background
echo -e "${BLUE}🔧 Starting backend server...${NC}"
cd backend
npm start &
BACKEND_PID=$!
cd ..

# Wait a moment for backend to start
sleep 3

# Check if backend started successfully
if kill -0 $BACKEND_PID 2>/dev/null; then
    echo -e "${GREEN}✅ Backend server started (PID: $BACKEND_PID)${NC}"
else
    echo -e "${RED}❌ Backend server failed to start${NC}"
    exit 1
fi

echo ""
echo -e "${GREEN}🎉 Development environment is ready!${NC}"
echo ""
echo -e "${BLUE}Services running:${NC}"
echo -e "📊 Backend API: ${GREEN}http://localhost:5000${NC}"
echo -e "📱 React Native Metro: ${GREEN}Starting...${NC}"
echo ""
echo -e "${YELLOW}To start the React Native app:${NC}"
echo -e "1. Run: ${GREEN}npm start${NC}"
echo -e "2. Press 'a' for Android or 'i' for iOS"
echo ""
echo -e "${YELLOW}To stop all services:${NC}"
echo -e "Press Ctrl+C or run: ${GREEN}kill $BACKEND_PID${NC}"

# Start React Native Metro bundler
echo -e "${BLUE}🔧 Starting React Native Metro bundler...${NC}"
npm start

# Cleanup function
cleanup() {
    echo ""
    echo -e "${BLUE}🛑 Stopping services...${NC}"
    kill $BACKEND_PID 2>/dev/null
    echo -e "${GREEN}✅ All services stopped${NC}"
    exit 0
}

# Trap SIGINT (Ctrl+C) and run cleanup
trap cleanup SIGINT

# Wait for user to press Ctrl+C
wait