import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class HoldSeatDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  passengerId: string;
}

export class ConfirmSeatDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  passengerId: string;
}
