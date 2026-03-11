import { Controller, Get, Post, Param, Body, HttpCode, HttpStatus, Delete } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { SeatsService } from './seats.service';
import { HoldSeatDto, ConfirmSeatDto } from './dto/seat.dto';
import { Seat } from './seat.entity';

@ApiTags('seats')
@Controller('seats')
export class SeatsController {
  constructor(private readonly seatsService: SeatsService) {}

  @Get('flight/:flightId/available')
  @ApiOperation({ summary: 'Get available seats for a flight' })
  @ApiResponse({ status: 200, description: 'Returns available seats' })
  @ApiResponse({ status: 404, description: 'Flight not found' })
  async getAvailableSeats(@Param('flightId') flightId: string): Promise<Seat[]> {
    return this.seatsService.getAvailableSeats(flightId);
  }

  @Get('flight/:flightId/map')
  @ApiOperation({ summary: 'Get complete seat map for a flight' })
  @ApiResponse({ status: 200, description: 'Returns seat map with all statuses' })
  @ApiResponse({ status: 404, description: 'Flight not found' })
  async getSeatMap(@Param('flightId') flightId: string): Promise<Seat[]> {
    return this.seatsService.getSeatMap(flightId);
  }

  @Post(':seatId/hold')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Hold a seat for 2 minutes' })
  @ApiResponse({ status: 200, description: 'Seat held successfully' })
  @ApiResponse({ status: 404, description: 'Seat not found' })
  @ApiResponse({ status: 409, description: 'Seat is not available' })
  async holdSeat(@Param('seatId') seatId: string, @Body() holdSeatDto: HoldSeatDto): Promise<Seat> {
    return this.seatsService.holdSeat(seatId, holdSeatDto.passengerId);
  }

  @Post(':seatId/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirm seat assignment (permanent)' })
  @ApiResponse({ status: 200, description: 'Seat confirmed successfully' })
  @ApiResponse({ status: 400, description: 'Invalid seat state or passenger' })
  @ApiResponse({ status: 404, description: 'Seat not found' })
  async confirmSeat(
    @Param('seatId') seatId: string,
    @Body() confirmSeatDto: ConfirmSeatDto,
  ): Promise<Seat> {
    return this.seatsService.confirmSeat(seatId, confirmSeatDto.passengerId);
  }

  @Delete(':seatId/release')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Release a held seat' })
  @ApiResponse({ status: 200, description: 'Seat released successfully' })
  @ApiResponse({ status: 400, description: 'Invalid seat state or passenger' })
  @ApiResponse({ status: 404, description: 'Seat not found' })
  async releaseSeat(
    @Param('seatId') seatId: string,
    @Body() body: { passengerId: string },
  ): Promise<Seat> {
    return this.seatsService.releaseSeat(seatId, body.passengerId);
  }
}
