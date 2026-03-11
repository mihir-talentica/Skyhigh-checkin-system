#!/bin/bash

# Test script to demonstrate conflict-free seat assignment
# This will attempt to book the same seat 10 times concurrently

SEAT_ID="f5d6a3fc-823f-4fb2-badd-a0171ecdae7d"
BASE_URL="http://localhost:3000"

echo "======================================"
echo "Conflict-Free Seat Assignment Test"
echo "======================================"
echo ""
echo "Testing concurrent requests for seat: $SEAT_ID"
echo "Launching 10 concurrent hold requests..."
echo ""

# Create temporary directory for results
TEMP_DIR=$(mktemp -d)
SUCCESS_COUNT=0
CONFLICT_COUNT=0

# Launch 10 concurrent requests
for i in {1..10}; do
  PASSENGER_ID=$(uuidgen)
  (
    RESPONSE=$(curl -s -w "\n%{http_code}" -X POST \
      "$BASE_URL/seats/$SEAT_ID/hold" \
      -H "Content-Type: application/json" \
      -d "{\"passengerId\":\"$PASSENGER_ID\"}")
    
    HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
    BODY=$(echo "$RESPONSE" | head -n-1)
    
    echo "$HTTP_CODE|$PASSENGER_ID|$BODY" > "$TEMP_DIR/result_$i.txt"
  ) &
done

# Wait for all requests to complete
wait

echo "Results:"
echo "--------"

# Analyze results
for file in "$TEMP_DIR"/result_*.txt; do
  if [ -f "$file" ]; then
    HTTP_CODE=$(cut -d'|' -f1 < "$file")
    PASSENGER_ID=$(cut -d'|' -f2 < "$file")
    
    if [ "$HTTP_CODE" = "200" ]; then
      SUCCESS_COUNT=$((SUCCESS_COUNT + 1))
      echo "✓ SUCCESS (200) - Passenger: $PASSENGER_ID"
    elif [ "$HTTP_CODE" = "409" ]; then
      CONFLICT_COUNT=$((CONFLICT_COUNT + 1))
      echo "✗ CONFLICT (409) - Passenger: $PASSENGER_ID"
    else
      echo "? UNKNOWN ($HTTP_CODE) - Passenger: $PASSENGER_ID"
    fi
  fi
done

# Cleanup
rm -rf "$TEMP_DIR"

echo ""
echo "======================================"
echo "Summary:"
echo "  Successful bookings: $SUCCESS_COUNT"
echo "  Conflicts detected:  $CONFLICT_COUNT"
echo "  Total requests:      10"
echo ""
if [ "$SUCCESS_COUNT" = "1" ]; then
  echo "✓ PASS: Exactly 1 booking succeeded"
  echo "✓ Conflict-free guarantee maintained!"
else
  echo "✗ FAIL: Expected 1 success, got $SUCCESS_COUNT"
  echo "✗ Race condition detected!"
  exit 1
fi
echo "======================================"
