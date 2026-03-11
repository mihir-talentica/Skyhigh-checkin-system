import { IsString, IsDateString, IsNumber, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateFlightDto {
  @ApiProperty({ example: 'SK101' })
  @IsString()
  flightNumber: string;

  @ApiProperty({ example: '2026-02-15' })
  @IsDateString()
  departureDate: string;

  @ApiProperty({ example: 'New York (JFK)' })
  @IsString()
  origin: string;

  @ApiProperty({ example: 'Los Angeles (LAX)' })
  @IsString()
  destination: string;

  @ApiProperty({ example: '2026-02-15T10:00:00Z' })
  @IsDateString()
  departureTime: string;

  @ApiProperty({ example: '2026-02-14T10:00:00Z' })
  @IsDateString()
  checkInOpensAt: string;

  @ApiProperty({ example: '2026-02-15T09:00:00Z' })
  @IsDateString()
  checkInClosesAt: string;

  @ApiProperty({ example: 150 })
  @IsNumber()
  @IsOptional()
  totalSeats?: number;
}
