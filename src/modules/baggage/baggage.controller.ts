import { Controller, Get, Param, Post, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiBody } from '@nestjs/swagger';
import { BaggageService } from './baggage.service';

class AddBaggageDto {
  checkInId: string;
  weight: number;
}

class ProcessPaymentDto {
  transactionId: string;
}

class CreatePaymentDto {
  baggageId: string;
  amount: number;
}

@ApiTags('Baggage')
@Controller('baggage')
export class BaggageController {
  constructor(private readonly baggageService: BaggageService) {}

  @Get('check-in/:checkInId')
  @ApiOperation({
    summary: 'Get baggage for check-in',
    description: 'Retrieves all baggage items associated with a check-in',
  })
  @ApiParam({ name: 'checkInId', description: 'Check-in ID' })
  @ApiResponse({ status: 200, description: 'Baggage items retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Check-in not found' })
  async getBaggageByCheckIn(@Param('checkInId') checkInId: string) {
    return this.baggageService.getBaggageByCheckInId(checkInId);
  }

  @Get(':baggageId')
  @ApiOperation({
    summary: 'Get baggage by ID',
    description: 'Retrieves a specific baggage item with payment details',
  })
  @ApiParam({ name: 'baggageId', description: 'Baggage ID' })
  @ApiResponse({ status: 200, description: 'Baggage retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Baggage not found' })
  async getBaggageById(@Param('baggageId') baggageId: string) {
    return this.baggageService.getBaggageById(baggageId);
  }

  @Get(':baggageId/payment')
  @ApiOperation({
    summary: 'Get payment details for baggage',
    description: 'Retrieves payment information for a baggage item',
  })
  @ApiParam({ name: 'baggageId', description: 'Baggage ID' })
  @ApiResponse({ status: 200, description: 'Payment details retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Baggage or payment not found' })
  async getPaymentByBaggage(@Param('baggageId') baggageId: string) {
    return this.baggageService.getPaymentByBaggageId(baggageId);
  }

  @Post('add')
  @ApiOperation({
    summary: 'Add baggage to check-in',
    description:
      'Creates a new baggage item for a check-in. If weight exceeds 25kg, payment will be required at $15/kg for excess weight.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        checkInId: { type: 'string', example: 'uuid-here' },
        weight: { type: 'number', example: 30, description: 'Weight in kilograms' },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Baggage added successfully' })
  @ApiResponse({ status: 400, description: 'Invalid weight or check-in ID' })
  async addBaggage(@Body() dto: AddBaggageDto) {
    return this.baggageService.addBaggage(dto.checkInId, dto.weight);
  }

  @Post('payment/create')
  @ApiOperation({
    summary: 'Create payment for baggage',
    description:
      'Manually creates a payment record for excess baggage (usually done automatically)',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        baggageId: { type: 'string', example: 'uuid-here' },
        amount: { type: 'number', example: 75, description: 'Payment amount in dollars' },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Payment created successfully' })
  @ApiResponse({ status: 404, description: 'Baggage not found' })
  async createPayment(@Body() dto: CreatePaymentDto) {
    return this.baggageService.createPayment(dto.baggageId, dto.amount);
  }

  @Post(':baggageId/payment/process')
  @ApiOperation({
    summary: 'Process payment for baggage',
    description: 'Completes the payment for excess baggage fees',
  })
  @ApiParam({ name: 'baggageId', description: 'Baggage ID' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        transactionId: { type: 'string', example: 'TXN-2026-001-12345' },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Payment processed successfully' })
  @ApiResponse({ status: 404, description: 'Baggage or payment not found' })
  @ApiResponse({ status: 400, description: 'Payment not required or already completed' })
  async processPayment(@Param('baggageId') baggageId: string, @Body() dto: ProcessPaymentDto) {
    return this.baggageService.processPayment(baggageId, dto.transactionId);
  }
}
