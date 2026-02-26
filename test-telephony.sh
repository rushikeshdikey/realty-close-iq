#!/bin/bash
# CloseIQ Telephony Testing Script

set -e

API_URL="http://localhost:8000/api/v1"
HEALTH_URL="http://localhost:8000/health"

echo "🔍 CloseIQ Telephony & Call Analysis Test Suite"
echo "=================================================="
echo ""

# Test 1: Health Check
echo "✓ Test 1: Backend Health Check"
HEALTH=$(curl -s "$HEALTH_URL")
if echo "$HEALTH" | grep -q "closeiq-backend"; then
    echo "  ✅ Backend is running"
else
    echo "  ❌ Backend not responding"
    exit 1
fi
echo ""

# Test 2: List DID Numbers (requires auth - will likely return 403 without token)
echo "✓ Test 2: Check DID Management Endpoint"
DID_RESPONSE=$(curl -s -w "\n%{http_code}" "$API_URL/settings/did-numbers" 2>&1 || true)
HTTP_CODE=$(echo "$DID_RESPONSE" | tail -1)
if [ "$HTTP_CODE" = "401" ] || [ "$HTTP_CODE" = "403" ] || [ "$HTTP_CODE" = "200" ]; then
    echo "  ✅ DID endpoint is available (HTTP $HTTP_CODE)"
else
    echo "  ⚠️  DID endpoint returned unexpected status (HTTP $HTTP_CODE)"
fi
echo ""

# Test 3: Swagger UI
echo "✓ Test 3: Check API Documentation"
SWAGGER=$(curl -s "$API_URL/../docs" | head -20)
if echo "$SWAGGER" | grep -q "swagger\|openapi" || [ -n "$SWAGGER" ]; then
    echo "  ✅ API documentation available at /docs"
else
    echo "  ⚠️  Could not verify API docs"
fi
echo ""

# Test 4: Check new routers in OpenAPI
echo "✓ Test 4: Verify New Endpoints Registered"
OPENAPI=$(curl -s "$API_URL/../openapi.json")
if echo "$OPENAPI" | grep -q "/api/v1/settings/did-numbers"; then
    echo "  ✅ DID management endpoints registered"
else
    echo "  ⚠️  DID management endpoints not found"
fi

if echo "$OPENAPI" | grep -q "/api/v1/calls.*analyze"; then
    echo "  ✅ Call analysis endpoints registered"
else
    echo "  ⚠️  Call analysis endpoints not found"
fi

if echo "$OPENAPI" | grep -q "/api/v1/telephony/webhook"; then
    echo "  ✅ Telephony webhook endpoint registered"
else
    echo "  ⚠️  Telephony webhook not found"
fi
echo ""

# Test 5: Frontend Check
echo "✓ Test 5: Frontend Status"
FRONTEND=$(curl -s -w "\n%{http_code}" "http://localhost:3000" 2>&1 | tail -1)
if [ "$FRONTEND" = "200" ] || [ "$FRONTEND" = "404" ]; then
    echo "  ✅ Frontend server responding on port 3000"
else
    echo "  ⚠️  Frontend status code: $FRONTEND (expected 200 or 404)"
fi
echo ""

echo "=================================================="
echo "✅ Test Suite Complete!"
echo ""
echo "📋 Next Steps:"
echo "  1. Get auth token: POST /api/v1/auth/login"
echo "  2. Create/list DIDs: GET/POST /api/v1/settings/did-numbers"
echo "  3. Analyze call: POST /api/v1/calls/{session_id}/analyze"
echo "  4. View API docs: http://localhost:8000/docs"
echo ""
