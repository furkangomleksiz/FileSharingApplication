#!/bin/bash

# File Share Development Startup Script

echo "🚀 Starting File Share Development Environment"
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Check prerequisites
echo -e "${BLUE}Checking prerequisites...${NC}"

# Check Java
if ! command -v java &> /dev/null; then
    echo -e "${RED}❌ Java is not installed. Please install Java 21+ and try again.${NC}"
    exit 1
fi

JAVA_VERSION=$(java -version 2>&1 | head -n1 | cut -d'"' -f2 | cut -d'.' -f1)
if [ "$JAVA_VERSION" -lt "21" ]; then
    echo -e "${RED}❌ Java 21+ is required. Current version: $JAVA_VERSION${NC}"
    exit 1
fi
echo -e "${GREEN}✅ Java $JAVA_VERSION found${NC}"

# Check Node.js
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js is not installed. Please install Node.js 18+ and try again.${NC}"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt "18" ]; then
    echo -e "${RED}❌ Node.js 18+ is required. Current version: v$NODE_VERSION${NC}"
    exit 1
fi
echo -e "${GREEN}✅ Node.js v$NODE_VERSION found${NC}"

# Check for pnpm, fall back to npm
if command -v pnpm &> /dev/null; then
    PACKAGE_MANAGER="pnpm"
    echo -e "${GREEN}✅ pnpm found${NC}"
else
    PACKAGE_MANAGER="npm"
    echo -e "${YELLOW}⚠️  pnpm not found, using npm${NC}"
fi

echo ""

# Function to start server
start_server() {
    echo -e "${BLUE}Starting server...${NC}"
    cd server
    
    # Make gradlew executable on Unix systems
    if [[ "$OSTYPE" != "msys" && "$OSTYPE" != "win32" ]]; then
        chmod +x gradlew
    fi
    
    echo -e "${YELLOW}Running Spring Boot application...${NC}"
    if [[ "$OSTYPE" == "msys" || "$OSTYPE" == "win32" ]]; then
        ./gradlew.bat bootRun
    else
        ./gradlew bootRun
    fi
}

# Function to start client
start_client() {
    echo -e "${BLUE}Starting client...${NC}"
    cd client
    
    # Copy environment file if it doesn't exist
    if [ ! -f ".env.local" ]; then
        if [ -f "env.example" ]; then
            cp env.example .env.local
            echo -e "${GREEN}✅ Created .env.local from env.example${NC}"
        else
            echo -e "${YELLOW}⚠️  env.example not found, using default environment${NC}"
        fi
    fi
    
    # Install dependencies if node_modules doesn't exist
    if [ ! -d "node_modules" ]; then
        echo -e "${YELLOW}Installing dependencies...${NC}"
        $PACKAGE_MANAGER install
    fi
    
    echo -e "${YELLOW}Starting Vite dev server...${NC}"
    $PACKAGE_MANAGER run dev
}

# Check if we should start both or just one service
case "${1:-both}" in
    "server"|"backend")
        start_server
        ;;
    "client"|"frontend")
        start_client
        ;;
    "both"|*)
        echo -e "${BLUE}Choose how to start the development environment:${NC}"
        echo "1) Start both server and client in parallel (recommended)"
        echo "2) Start server only"
        echo "3) Start client only"
        echo ""
        read -p "Enter your choice (1-3) [1]: " choice
        choice=${choice:-1}
        
        case $choice in
            1)
                echo -e "${YELLOW}Starting both services in parallel...${NC}"
                echo -e "${BLUE}Server will start on http://localhost:8080${NC}"
                echo -e "${BLUE}Client will start on http://localhost:5173${NC}"
                echo ""
                echo -e "${RED}Press Ctrl+C to stop both services${NC}"
                echo ""
                
                # Start server in background
                (start_server) &
                SERVER_PID=$!
                
                # Wait a moment for server to start
                sleep 3
                
                # Start client in foreground
                start_client
                
                # If client exits, kill server
                kill $SERVER_PID 2>/dev/null
                ;;
            2)
                start_server
                ;;
            3)
                start_client
                ;;
            *)
                echo -e "${RED}Invalid choice. Exiting.${NC}"
                exit 1
                ;;
        esac
        ;;
esac
