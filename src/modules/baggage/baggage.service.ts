import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Baggage } from './baggage.entity';
import { Payment } from './payment.entity';
import { PaymentStatus } from '../../common/enums';
import { validateUUID } from '../../common/validators';

@Injectable()
export class BaggageService {
  private readonly MAX_BAGGAGE_WEIGHT_KG: number;
  private readonly EXCESS_BAGGAGE_FEE_PER_KG = 15; // $15 per kg over limit

  constructor(
    @InjectRepository(Baggage)
    private baggageRepository: Repository<Baggage>,
    @InjectRepository(Payment)
    private paymentRepository: Repository<Payment>,
  ) {
    this.MAX_BAGGAGE_WEIGHT_KG = parseInt(process.env.MAX_BAGGAGE_WEIGHT_KG || '25');
  }

  async addBaggage(checkInId: string, weight: number): Promise<Baggage> {
    validateUUID(checkInId, 'checkInId');
    if (weight <= 0) {
      throw new BadRequestException('Baggage weight must be greater than 0');
    }

    let requiresPayment = false;
    let paymentAmount = 0;

    // Check if weight exceeds limit
    if (weight > this.MAX_BAGGAGE_WEIGHT_KG) {
      requiresPayment = true;
      const excessWeight = weight - this.MAX_BAGGAGE_WEIGHT_KG;
      paymentAmount = excessWeight * this.EXCESS_BAGGAGE_FEE_PER_KG;
    }

    const baggage = this.baggageRepository.create({
      checkInId,
      weight,
      requiresPayment,
      paymentAmount,
    });

    const savedBaggage = await this.baggageRepository.save(baggage);

    // If payment is required, create a payment record
    if (requiresPayment) {
      await this.createPayment(savedBaggage.id, paymentAmount);
    }

    return savedBaggage;
  }

  async createPayment(baggageId: string, amount: number): Promise<Payment> {
    validateUUID(baggageId, 'baggageId');
    const payment = this.paymentRepository.create({
      baggageId,
      amount,
      status: PaymentStatus.PENDING,
    });

    return this.paymentRepository.save(payment);
  }

  async processPayment(baggageId: string, transactionId: string): Promise<Payment> {
    validateUUID(baggageId, 'baggageId');
    const baggage = await this.baggageRepository.findOne({
      where: { id: baggageId },
      relations: ['payment'],
    });

    if (!baggage) {
      throw new NotFoundException(`Baggage with ID ${baggageId} not found`);
    }

    if (!baggage.requiresPayment) {
      throw new BadRequestException('This baggage does not require payment');
    }

    if (!baggage.payment) {
      throw new NotFoundException('Payment record not found');
    }

    if (baggage.payment.status === PaymentStatus.COMPLETED) {
      throw new BadRequestException('Payment already completed');
    }

    // Simulate payment processing (in real system, would integrate with payment gateway)
    baggage.payment.status = PaymentStatus.COMPLETED;
    baggage.payment.transactionId = transactionId;
    baggage.payment.paidAt = new Date();

    return this.paymentRepository.save(baggage.payment);
  }

  async findByCheckIn(checkInId: string): Promise<Baggage[]> {
    validateUUID(checkInId, 'checkInId');
    return this.baggageRepository.find({
      where: { checkInId },
      relations: ['payment'],
    });
  }

  async getBaggageByCheckInId(checkInId: string): Promise<Baggage[]> {
    validateUUID(checkInId, 'checkInId');
    const baggages = await this.baggageRepository.find({
      where: { checkInId },
      relations: ['payment'],
    });

    if (!baggages || baggages.length === 0) {
      throw new NotFoundException(`No baggage found for check-in ID ${checkInId}`);
    }

    return baggages;
  }

  async getBaggageById(baggageId: string): Promise<Baggage> {
    validateUUID(baggageId, 'baggageId');
    const baggage = await this.baggageRepository.findOne({
      where: { id: baggageId },
      relations: ['payment'],
    });

    if (!baggage) {
      throw new NotFoundException(`Baggage with ID ${baggageId} not found`);
    }

    return baggage;
  }

  async getPaymentByBaggageId(baggageId: string): Promise<Payment> {
    validateUUID(baggageId, 'baggageId');
    const baggage = await this.baggageRepository.findOne({
      where: { id: baggageId },
      relations: ['payment'],
    });

    if (!baggage) {
      throw new NotFoundException(`Baggage with ID ${baggageId} not found`);
    }

    if (!baggage.payment) {
      throw new NotFoundException(`No payment found for baggage ID ${baggageId}`);
    }

    return baggage.payment;
  }

  async deleteBaggage(baggageId: string): Promise<void> {
    validateUUID(baggageId, 'baggageId');
    const baggage = await this.baggageRepository.findOne({
      where: { id: baggageId },
      relations: ['payment'],
    });

    if (!baggage) {
      throw new NotFoundException(`Baggage with ID ${baggageId} not found`);
    }

    // Delete associated payment if exists
    if (baggage.payment) {
      await this.paymentRepository.delete(baggage.payment.id);
    }

    // Delete baggage
    await this.baggageRepository.delete(baggageId);
  }
}
