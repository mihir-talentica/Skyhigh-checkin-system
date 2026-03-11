import { BadRequestException } from '@nestjs/common';
import { validate as uuidValidate } from 'uuid';

/**
 * Validates if a string is a valid UUID format
 * @param id The string to validate
 * @param fieldName The name of the field for error messages
 * @throws BadRequestException if the ID is not a valid UUID
 */
export function validateUUID(id: string, fieldName: string = 'ID'): void {
  if (!id || !uuidValidate(id)) {
    throw new BadRequestException(`Invalid ${fieldName}: must be a valid UUID`);
  }
}

/**
 * Validates multiple UUIDs at once
 * @param ids Object with field names as keys and IDs as values
 * @throws BadRequestException if any ID is not a valid UUID
 */
export function validateUUIDs(ids: Record<string, string>): void {
  for (const [fieldName, id] of Object.entries(ids)) {
    validateUUID(id, fieldName);
  }
}
