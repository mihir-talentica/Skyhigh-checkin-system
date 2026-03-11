// Quick test to verify UUID validation
const { validateUUID } = require('./dist/common/validators');

console.log('Testing UUID validation...\n');

// Test 1: Valid UUID
try {
  validateUUID('550e8400-e29b-41d4-a716-446655440000', 'testId');
  console.log('✓ Valid UUID passed');
} catch (e) {
  console.log('✗ Valid UUID failed:', e.message);
}

// Test 2: Invalid UUID (like "1B")
try {
  validateUUID('1B', 'seatId');
  console.log('✗ Invalid UUID "1B" should have thrown error');
} catch (e) {
  console.log('✓ Invalid UUID "1B" correctly rejected:', e.message);
}

// Test 3: Empty string
try {
  validateUUID('', 'checkInId');
  console.log('✗ Empty string should have thrown error');
} catch (e) {
  console.log('✓ Empty string correctly rejected:', e.message);
}

// Test 4: Not a UUID format
try {
  validateUUID('checkin-123', 'checkInId');
  console.log('✗ Non-UUID format should have thrown error');
} catch (e) {
  console.log('✓ Non-UUID format correctly rejected:', e.message);
}

console.log('\nAll validation tests completed!');
