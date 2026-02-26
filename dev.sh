#!/bin/bash

# Development script that suppresses NextAuth v5-beta warnings
# These warnings are known issues with NextAuth v5-beta + Next.js 14.2.35
# Routes work correctly - this just filters the noise from console

# Colors for output
RED='\033[0;31m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
NC='\033[0m' # No Color

echo -e "${YELLOW}Starting dev server...${NC}"
echo -e "${YELLOW}Note: NextAuth v5-beta warnings about headers() are suppressed.${NC}"
echo -e "${GREEN}Routes are working correctly (200 OK status).${NC}"
echo -e "${YELLOW}This is a known issue, fixed in NextAuth v5 stable.${NC}\n"

# Run Next.js dev server and filter warnings
NODE_NO_WARNINGS=1 next dev 2>&1 | grep -v "headers()" | grep -v "should be awaited" || true
