#!/bin/bash

# Build script with environment detection and optimization

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}🔨 RHub Frontend Build${NC}"
echo "================================"

# Check Node version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
  echo -e "${RED}❌ Node.js 18+ required (current: $(node -v))${NC}"
  exit 1
fi
echo -e "${GREEN}✓${NC} Node.js $(node -v)"

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
  echo -e "${YELLOW}📦 Installing dependencies...${NC}"
  npm ci
else
  echo -e "${GREEN}✓${NC} Dependencies already installed"
fi

# Set environment
BUILD_ENV=${BUILD_ENV:-production}
echo -e "${YELLOW}🔧 Building for: $BUILD_ENV${NC}"

# Load environment file if exists
if [ -f ".env.$BUILD_ENV" ]; then
  export $(cat ".env.$BUILD_ENV" | xargs)
  echo -e "${GREEN}✓${NC} Loaded .env.$BUILD_ENV"
fi

# Run linter
echo -e "${YELLOW}🔍 Running linter...${NC}"
npm run lint || { echo -e "${RED}❌ Lint failed${NC}"; exit 1; }

# Run type check
echo -e "${YELLOW}🔍 Type checking...${NC}"
npm run typecheck || { echo -e "${RED}❌ Type check failed${NC}"; exit 1; }

# Run tests (skip for faster builds, use BUILD_SKIP_TESTS=1)
if [ "$BUILD_SKIP_TESTS" != "1" ]; then
  echo -e "${YELLOW}🧪 Running tests...${NC}"
  npm test -- --passWithNoTests || { echo -e "${RED}❌ Tests failed${NC}"; exit 1; }
fi

# Build Next.js
echo -e "${YELLOW}⚙️  Building Next.js...${NC}"
npm run build || { echo -e "${RED}❌ Build failed${NC}"; exit 1; }

# Show output size
echo -e "${YELLOW}📊 Build size analysis:${NC}"
echo "============================================"
if [ -d ".next" ]; then
  du -sh .next/
  echo ""
  echo "Files in .next/static:"
  find .next/static -type f | wc -l
  echo ""
fi

echo -e "${GREEN}✅ Build successful!${NC}"
echo "============================================"
echo "Ready to deploy with:"
echo "  • Vercel: vercel --prod"
echo "  • Docker: docker build -t rhub-frontend:latest ."
echo "  • Local:  npm start"
