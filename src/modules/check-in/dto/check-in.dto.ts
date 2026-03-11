import { IsUUID, IsString, IsEmail, IsNumber, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class StartCheckInDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  passengerId: string;

  @ApiProperty({ example: 'John Doe' })
  @IsString()
  passengerName: string;

  @ApiProperty({ example: 'john.doe@example.com' })
  @IsEmail()
  passengerEmail: string;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  flightId: string;
}

export class AddBaggageDto {
  @ApiProperty({ example: 20.5 })
  @IsNumber()
  @Min(0)
  weight: number;
}

export class CompletePaymentDto {
  @ApiProperty({ example: 'TXN123456' })
  @IsString()
  transactionId: string;
}
