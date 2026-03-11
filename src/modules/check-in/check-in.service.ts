import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CheckIn } from './check-in.entity';
import { SeatsService } from '../seats/seats.service';
import { BaggageService } from '../baggage/baggage.service';
import { StartCheckInDto, AddBaggageDto } from './dto/check-in.dto';
import { CheckInStatus, PaymentStatus } from '../../common/enums';
import { validateUUID } from '../../common/validators';

@Injectable()
export class CheckInService {
  constructor(
    @InjectRepository(CheckIn)
    private checkInRepository: Repository<CheckIn>,
    private seatsService: SeatsService,
    private baggageService: BaggageService,
  ) {}

  async startCheckIn(startCheckInDto: StartCheckInDto): Promise<CheckIn> {
    // Check if passenger already has a check-in for this flight
    const existing = await this.checkInRepository.findOne({
      where: {
        passengerId: startCheckInDto.passengerId,
        flightId: startCheckInDto.flightId,
      },
    });

    if (existing) {
      throw new ConflictException('Passenger already has a check-in for this flight');
    }

    const checkIn = this.checkInRepository.create({
      ...startCheckInDto,
      status: CheckInStatus.IN_PROGRESS,
    });

    return this.checkInRepository.save(checkIn);
  }

  async addSeatToCheckIn(checkInId: string, seatId: string): Promise<CheckIn> {
    validateUUID(checkInId, 'checkInId');
    validateUUID(seatId, 'seatId');
    const checkIn = await this.checkInRepository.findOne({
      where: { id: checkInId },
      relations: ['seat'],
    });

    if (!checkIn) {
      throw new NotFoundException(`Check-in with ID ${checkInId} not found`);
    }

    if (checkIn.status !== CheckInStatus.IN_PROGRESS) {
      throw new BadRequestException('Check-in is not in progress');
    }

    // Hold the seat for this passenger
    await this.seatsService.holdSeat(seatId, checkIn.passengerId);

    checkIn.seatId = seatId;
    await this.checkInRepository.save(checkIn);

    // Return the check-in with all relations populated
    return this.findOne(checkInId);
  }

  async addBaggage(checkInId: string, addBaggageDto: AddBaggageDto): Promise<CheckIn> {
    validateUUID(checkInId, 'checkInId');
    const checkIn = await this.checkInRepository.findOne({
      where: { id: checkInId },
      relations: ['baggages', 'baggages.payment'],
    });

    if (!checkIn) {
      throw new NotFoundException(`Check-in with ID ${checkInId} not found`);
    }

    if (checkIn.status === CheckInStatus.COMPLETED) {
      throw new BadRequestException('Check-in already completed');
    }

    // Remove old baggage if exists (only one baggage allowed per check-in)
    if (checkIn.baggages && checkIn.baggages.length > 0) {
      for (const oldBaggage of checkIn.baggages) {
        await this.baggageService.deleteBaggage(oldBaggage.id);
      }
    }

    // Create baggage and handle payment if needed
    const baggage = await this.baggageService.addBaggage(checkInId, addBaggageDto.weight);

    // If payment is required, pause check-in
    if (baggage.requiresPayment) {
      checkIn.status = CheckInStatus.WAITING_FOR_PAYMENT;
      // Save only the checkIn status, not the loaded baggages relation
      await this.checkInRepository.update(checkInId, { status: CheckInStatus.WAITING_FOR_PAYMENT });
    }

    return this.findOne(checkInId);
  }

  async completePayment(checkInId: string, transactionId: string): Promise<CheckIn> {
    validateUUID(checkInId, 'checkInId');
    const checkIn = await this.checkInRepository.findOne({
      where: { id: checkInId },
      relations: ['baggages', 'baggages.payment'],
    });

    if (!checkIn) {
      throw new NotFoundException(`Check-in with ID ${checkInId} not found`);
    }

    if (checkIn.status !== CheckInStatus.WAITING_FOR_PAYMENT) {
      throw new BadRequestException('Check-in is not waiting for payment');
    }

    // Find pending payment
    const baggage = checkIn.baggages.find(
      (b) => b.requiresPayment && b.payment?.status === PaymentStatus.PENDING,
    );
    if (!baggage) {
      throw new BadRequestException('No pending payment found');
    }

    // Process payment
    await this.baggageService.processPayment(baggage.id, transactionId);

    // Resume check-in
    checkIn.status = CheckInStatus.IN_PROGRESS;
    await this.checkInRepository.save(checkIn);

    // Reload with updated relations to get latest payment details
    const updatedCheckIn = await this.checkInRepository.findOne({
      where: { id: checkInId },
      relations: ['seat', 'baggages', 'baggages.payment'],
    });

    return updatedCheckIn!;
  }

  async completeCheckIn(checkInId: string): Promise<CheckIn> {
    validateUUID(checkInId, 'checkInId');
    const checkIn = await this.checkInRepository.findOne({
      where: { id: checkInId },
      relations: ['seat', 'baggages', 'baggages.payment'],
    });

    if (!checkIn) {
      throw new NotFoundException(`Check-in with ID ${checkInId} not found`);
    }

    if (checkIn.status === CheckInStatus.COMPLETED) {
      throw new BadRequestException('Check-in already completed');
    }

    if (checkIn.status === CheckInStatus.WAITING_FOR_PAYMENT) {
      throw new BadRequestException('Please complete payment before finishing check-in');
    }

    if (!checkIn.seatId) {
      throw new BadRequestException('Please select a seat before completing check-in');
    }

    // Confirm the seat assignment (permanent)
    await this.seatsService.confirmSeat(checkIn.seatId, checkIn.passengerId);

    checkIn.status = CheckInStatus.COMPLETED;
    checkIn.checkedInAt = new Date();
    await this.checkInRepository.save(checkIn);

    // Reload with updated relations to get latest seat and payment details
    const updatedCheckIn = await this.checkInRepository.findOne({
      where: { id: checkInId },
      relations: ['seat', 'baggages', 'baggages.payment'],
    });

    return updatedCheckIn!;
  }

  async findOne(id: string): Promise<CheckIn> {
    validateUUID(id, 'checkInId');
    const checkIn = await this.checkInRepository.findOne({
      where: { id },
      relations: ['flight', 'seat', 'baggages', 'baggages.payment'],
    });

    if (!checkIn) {
      throw new NotFoundException(`Check-in with ID ${id} not found`);
    }

    return checkIn;
  }

  async findByPassengerAndFlight(passengerId: string, flightId: string): Promise<CheckIn> {
    validateUUID(passengerId, 'passengerId');
    validateUUID(flightId, 'flightId');
    const checkIn = await this.checkInRepository.findOne({
      where: { passengerId, flightId },
      relations: ['flight', 'seat', 'baggages', 'baggages.payment'],
    });

    if (!checkIn) {
      throw new NotFoundException('Check-in not found for this passenger and flight');
    }

    return checkIn;
  }
}
