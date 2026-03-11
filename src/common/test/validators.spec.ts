import { BadRequestException } from '@nestjs/common';
import { validateUUID, validateUUIDs } from '../validators';
import { v4 as uuidv4 } from 'uuid';

describe('Validators', () => {
  describe('validateUUID', () => {
    it('should not throw for valid UUID', () => {
      const validUUID = uuidv4();
      expect(() => validateUUID(validUUID, 'testId')).not.toThrow();
    });

    it('should throw BadRequestException for invalid UUID', () => {
      expect(() => validateUUID('invalid-uuid', 'testId')).toThrow(BadRequestException);
      expect(() => validateUUID('invalid-uuid', 'testId')).toThrow(
        'Invalid testId: must be a valid UUID',
      );
    });

    it('should throw BadRequestException for empty string', () => {
      expect(() => validateUUID('', 'testId')).toThrow(BadRequestException);
    });

    it('should throw BadRequestException for null value', () => {
      expect(() => validateUUID(null as any, 'testId')).toThrow(BadRequestException);
    });

    it('should use default field name when not provided', () => {
      expect(() => validateUUID('invalid')).toThrow('Invalid ID: must be a valid UUID');
    });
  });

  describe('validateUUIDs', () => {
    it('should not throw for all valid UUIDs', () => {
      const ids = {
        userId: uuidv4(),
        flightId: uuidv4(),
        seatId: uuidv4(),
      };
      expect(() => validateUUIDs(ids)).not.toThrow();
    });

    it('should throw BadRequestException for any invalid UUID', () => {
      const ids = {
        userId: uuidv4(),
        flightId: 'invalid-uuid',
        seatId: uuidv4(),
      };
      expect(() => validateUUIDs(ids)).toThrow(BadRequestException);
      expect(() => validateUUIDs(ids)).toThrow('Invalid flightId: must be a valid UUID');
    });

    it('should throw on first invalid UUID found', () => {
      const ids = {
        userId: 'invalid-1',
        flightId: 'invalid-2',
      };
      expect(() => validateUUIDs(ids)).toThrow(BadRequestException);
    });

    it('should handle empty object', () => {
      expect(() => validateUUIDs({})).not.toThrow();
    });
  });
});
