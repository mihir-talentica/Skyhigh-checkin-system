import { Controller, Get, Post, Body, Param, HttpCode, HttpStatus, Patch } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { CheckInService } from './check-in.service';
import { StartCheckInDto, AddBaggageDto, CompletePaymentDto } from './dto/check-in.dto';
import { CheckIn } from './check-in.entity';

@ApiTags('check-in')
@Controller('check-in')
export class CheckInController {
  constructor(private readonly checkInService: CheckInService) {}

  @Post('start')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Start check-in process for a passenger' })
  @ApiResponse({ status: 201, description: 'Check-in started successfully' })
  @ApiResponse({ status: 409, description: 'Check-in already exists' })
  async startCheckIn(@Body() startCheckInDto: StartCheckInDto): Promise<CheckIn> {
    return this.checkInService.startCheckIn(startCheckInDto);
  }

  @Patch(':checkInId/seat/:seatId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Add seat selection to check-in' })
  @ApiResponse({ status: 200, description: 'Seat added successfully' })
  @ApiResponse({ status: 404, description: 'Check-in not found' })
  @ApiResponse({ status: 409, description: 'Seat not available' })
  async addSeat(
    @Param('checkInId') checkInId: string,
    @Param('seatId') seatId: string,
  ): Promise<CheckIn> {
    return this.checkInService.addSeatToCheckIn(checkInId, seatId);
  }

  @Post(':checkInId/baggage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Add baggage to check-in' })
  @ApiResponse({ status: 200, description: 'Baggage added successfully' })
  @ApiResponse({ status: 400, description: 'Check-in not valid for baggage addition' })
  async addBaggage(
    @Param('checkInId') checkInId: string,
    @Body() addBaggageDto: AddBaggageDto,
  ): Promise<CheckIn> {
    return this.checkInService.addBaggage(checkInId, addBaggageDto);
  }

  @Post(':checkInId/payment')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Complete baggage payment' })
  @ApiResponse({ status: 200, description: 'Payment completed successfully' })
  @ApiResponse({ status: 400, description: 'Check-in not waiting for payment' })
  async completePayment(
    @Param('checkInId') checkInId: string,
    @Body() completePaymentDto: CompletePaymentDto,
  ): Promise<CheckIn> {
    return this.checkInService.completePayment(checkInId, completePaymentDto.transactionId);
  }

  @Post(':checkInId/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Complete check-in process' })
  @ApiResponse({ status: 200, description: 'Check-in completed successfully' })
  @ApiResponse({ status: 400, description: 'Check-in cannot be completed' })
  async completeCheckIn(@Param('checkInId') checkInId: string): Promise<CheckIn> {
    return this.checkInService.completeCheckIn(checkInId);
  }

  @Get(':checkInId')
  @ApiOperation({ summary: 'Get check-in details' })
  @ApiResponse({ status: 200, description: 'Returns check-in details' })
  @ApiResponse({ status: 404, description: 'Check-in not found' })
  async findOne(@Param('checkInId') checkInId: string): Promise<CheckIn> {
    return this.checkInService.findOne(checkInId);
  }

  @Get('passenger/:passengerId/flight/:flightId')
  @ApiOperation({ summary: 'Get check-in by passenger and flight' })
  @ApiResponse({ status: 200, description: 'Returns check-in details' })
  @ApiResponse({ status: 404, description: 'Check-in not found' })
  async findByPassengerAndFlight(
    @Param('passengerId') passengerId: string,
    @Param('flightId') flightId: string,
  ): Promise<CheckIn> {
    return this.checkInService.findByPassengerAndFlight(passengerId, flightId);
  }
}
