import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { BaggageService } from '../baggage.service';
import { Baggage } from '../baggage.entity';
import { Payment } from '../payment.entity';
import { PaymentStatus } from '../../../common/enums';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('BaggageService', () => {
  let service: BaggageService;
  let baggageRepository: Repository<Baggage>;
  let paymentRepository: Repository<Payment>;

  const mockBaggageRepository = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    delete: jest.fn(),
  };

  const mockPaymentRepository = {
    create: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BaggageService,
        {
          provide: getRepositoryToken(Baggage),
          useValue: mockBaggageRepository,
        },
        {
          provide: getRepositoryToken(Payment),
          useValue: mockPaymentRepository,
        },
      ],
    }).compile();

    service = module.get<BaggageService>(BaggageService);
    baggageRepository = module.get<Repository<Baggage>>(getRepositoryToken(Baggage));
    paymentRepository = module.get<Repository<Payment>>(getRepositoryToken(Payment));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('addBaggage', () => {
    it('should add baggage without payment if weight is within limit', async () => {
      const checkInId = uuidv4();
      const weight = 20;

      mockBaggageRepository.create.mockReturnValue({
        checkInId,
        weight,
        requiresPayment: false,
        paymentAmount: 0,
      });
      mockBaggageRepository.save.mockResolvedValue({
        id: 'baggage-456',
        checkInId,
        weight,
        requiresPayment: false,
        paymentAmount: 0,
      });

      const result = await service.addBaggage(checkInId, weight);

      expect(result.requiresPayment).toBe(false);
      expect(result.paymentAmount).toBe(0);
    });

    it('should require payment if weight exceeds limit', async () => {
      const checkInId = uuidv4();
      const weight = 30; // 5kg over limit
      const expectedPayment = 5 * 15; // $75
      const baggageId = uuidv4();

      mockBaggageRepository.create.mockReturnValue({
        checkInId,
        weight,
        requiresPayment: true,
        paymentAmount: expectedPayment,
      });
      mockBaggageRepository.save.mockResolvedValue({
        id: baggageId,
        checkInId,
        weight,
        requiresPayment: true,
        paymentAmount: expectedPayment,
      });
      mockPaymentRepository.create.mockReturnValue({
        baggageId: baggageId,
        amount: expectedPayment,
        status: PaymentStatus.PENDING,
      });
      mockPaymentRepository.save.mockResolvedValue({
        id: uuidv4(),
        baggageId: baggageId,
        amount: expectedPayment,
        status: PaymentStatus.PENDING,
      });

      const result = await service.addBaggage(checkInId, weight);

      expect(result.requiresPayment).toBe(true);
      expect(result.paymentAmount).toBe(expectedPayment);
    });

    it('should throw BadRequestException for invalid weight', async () => {
      const checkInId = uuidv4();
      const weight = -5;

      await expect(service.addBaggage(checkInId, weight)).rejects.toThrow(BadRequestException);
    });
  });

  describe('processPayment', () => {
    it('should successfully process payment', async () => {
      const baggageId = uuidv4();
      const transactionId = 'TXN456';
      const paymentId = uuidv4();
      const mockBaggage = {
        id: baggageId,
        requiresPayment: true,
        payment: {
          id: paymentId,
          status: PaymentStatus.PENDING,
        },
      };

      mockBaggageRepository.findOne.mockResolvedValue(mockBaggage);
      mockPaymentRepository.save.mockResolvedValue({
        ...mockBaggage.payment,
        status: PaymentStatus.COMPLETED,
        transactionId,
        paidAt: new Date(),
      });

      const result = await service.processPayment(baggageId, transactionId);

      expect(result.status).toBe(PaymentStatus.COMPLETED);
      expect(result.transactionId).toBe(transactionId);
    });

    it('should throw BadRequestException if payment already completed', async () => {
      const baggageId = uuidv4();
      const transactionId = 'TXN456';
      const paymentId = uuidv4();
      const mockBaggage = {
        id: baggageId,
        requiresPayment: true,
        payment: {
          id: paymentId,
          status: PaymentStatus.COMPLETED,
        },
      };

      mockBaggageRepository.findOne.mockResolvedValue(mockBaggage);

      await expect(service.processPayment(baggageId, transactionId)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException if baggage not found', async () => {
      const baggageId = uuidv4();
      mockBaggageRepository.findOne.mockResolvedValue(null);

      await expect(service.processPayment(baggageId, 'TXN123')).rejects.toThrow();
    });

    it('should throw BadRequestException if baggage does not require payment', async () => {
      const baggageId = uuidv4();
      const mockBaggage = {
        id: baggageId,
        requiresPayment: false,
      };

      mockBaggageRepository.findOne.mockResolvedValue(mockBaggage);

      await expect(service.processPayment(baggageId, 'TXN123')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('getBaggageByCheckInId', () => {
    it('should return baggage by check-in ID', async () => {
      const checkInId = uuidv4();
      const mockBaggage = [
        {
          id: uuidv4(),
          checkInId,
          weight: 25,
          requiresPayment: false,
        },
      ];

      mockBaggageRepository.find = jest.fn().mockResolvedValue(mockBaggage);

      const result = await service.getBaggageByCheckInId(checkInId);

      expect(result).toEqual(mockBaggage);
      expect(result[0].checkInId).toBe(checkInId);
    });

    it('should throw NotFoundException if baggage not found', async () => {
      const checkInId = uuidv4();
      mockBaggageRepository.find = jest.fn().mockResolvedValue([]);

      await expect(service.getBaggageByCheckInId(checkInId)).rejects.toThrow(NotFoundException);
    });
  });

  describe('UUID Validation', () => {
    it('should throw BadRequestException for invalid checkInId in addBaggage', async () => {
      await expect(service.addBaggage('invalid-uuid', 25)).rejects.toThrow();
    });

    it('should throw BadRequestException for invalid baggageId in processPayment', async () => {
      await expect(service.processPayment('invalid-uuid', 'TXN123')).rejects.toThrow();
    });

    it('should throw BadRequestException for invalid checkInId in getBaggageByCheckInId', async () => {
      await expect(service.getBaggageByCheckInId('invalid-uuid')).rejects.toThrow();
    });
  });

  describe('addBaggage - Edge Cases', () => {
    it('should handle exactly 25kg weight (at limit)', async () => {
      const checkInId = uuidv4();
      const weight = 25;

      mockBaggageRepository.create.mockReturnValue({
        checkInId,
        weight,
        requiresPayment: false,
        paymentAmount: 0,
      });
      mockBaggageRepository.save.mockResolvedValue({
        id: uuidv4(),
        checkInId,
        weight,
        requiresPayment: false,
        paymentAmount: 0,
      });

      const result = await service.addBaggage(checkInId, weight);

      expect(result.requiresPayment).toBe(false);
      expect(result.paymentAmount).toBe(0);
    });

    it('should require payment for 26kg (1kg over)', async () => {
      const checkInId = uuidv4();
      const weight = 26;
      const expectedPayment = 1 * 15; // $15
      const baggageId = uuidv4();

      mockBaggageRepository.create.mockReturnValue({
        checkInId,
        weight,
        requiresPayment: true,
        paymentAmount: expectedPayment,
      });
      mockBaggageRepository.save.mockResolvedValue({
        id: baggageId,
        checkInId,
        weight,
        requiresPayment: true,
        paymentAmount: expectedPayment,
      });
      mockPaymentRepository.create.mockReturnValue({
        baggageId: baggageId,
        amount: expectedPayment,
        status: PaymentStatus.PENDING,
      });
      mockPaymentRepository.save.mockResolvedValue({
        id: uuidv4(),
        baggageId: baggageId,
        amount: expectedPayment,
        status: PaymentStatus.PENDING,
      });

      const result = await service.addBaggage(checkInId, weight);

      expect(result.requiresPayment).toBe(true);
      expect(result.paymentAmount).toBe(expectedPayment);
    });

    it('should throw BadRequestException for zero weight', async () => {
      const checkInId = uuidv4();
      await expect(service.addBaggage(checkInId, 0)).rejects.toThrow(BadRequestException);
    });
  });

  describe('processPayment', () => {
    it('should throw NotFoundException when baggage not found', async () => {
      const baggageId = uuidv4();
      mockBaggageRepository.findOne.mockResolvedValue(null);

      await expect(service.processPayment(baggageId, 'TXN-123')).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when payment record not found', async () => {
      const baggageId = uuidv4();
      mockBaggageRepository.findOne.mockResolvedValue({
        id: baggageId,
        requiresPayment: true,
        payment: null,
      });

      await expect(service.processPayment(baggageId, 'TXN-123')).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when payment already completed', async () => {
      const baggageId = uuidv4();
      mockBaggageRepository.findOne.mockResolvedValue({
        id: baggageId,
        payment: {
          id: uuidv4(),
          status: PaymentStatus.COMPLETED,
        },
      });

      await expect(service.processPayment(baggageId, 'TXN-123')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('getBaggageById', () => {
    it('should return baggage by ID', async () => {
      const baggageId = uuidv4();
      const mockBaggage = {
        id: baggageId,
        weight: 30,
        requiresPayment: true,
      };
      mockBaggageRepository.findOne.mockResolvedValue(mockBaggage);

      const result = await service.getBaggageById(baggageId);

      expect(result).toEqual(mockBaggage);
      expect(mockBaggageRepository.findOne).toHaveBeenCalledWith({
        where: { id: baggageId },
        relations: ['payment'],
      });
    });

    it('should throw NotFoundException when baggage not found', async () => {
      const baggageId = uuidv4();
      mockBaggageRepository.findOne.mockResolvedValue(null);

      await expect(service.getBaggageById(baggageId)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid UUID', async () => {
      await expect(service.getBaggageById('invalid-uuid')).rejects.toThrow(BadRequestException);
    });
  });

  describe('getPaymentByBaggageId', () => {
    it('should return payment for baggage', async () => {
      const baggageId = uuidv4();
      const mockPayment = {
        id: uuidv4(),
        amount: 75,
        status: PaymentStatus.COMPLETED,
      };
      mockBaggageRepository.findOne.mockResolvedValue({
        id: baggageId,
        payment: mockPayment,
      });

      const result = await service.getPaymentByBaggageId(baggageId);

      expect(result).toEqual(mockPayment);
    });

    it('should throw NotFoundException when baggage not found', async () => {
      const baggageId = uuidv4();
      mockBaggageRepository.findOne.mockResolvedValue(null);

      await expect(service.getPaymentByBaggageId(baggageId)).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when payment not found', async () => {
      const baggageId = uuidv4();
      mockBaggageRepository.findOne.mockResolvedValue({
        id: baggageId,
        payment: null,
      });

      await expect(service.getPaymentByBaggageId(baggageId)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid UUID', async () => {
      await expect(service.getPaymentByBaggageId('invalid-uuid')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('deleteBaggage', () => {
    it('should delete baggage and payment', async () => {
      const baggageId = uuidv4();
      const paymentId = uuidv4();
      mockBaggageRepository.findOne.mockResolvedValue({
        id: baggageId,
        payment: { id: paymentId },
      });
      mockPaymentRepository.delete.mockResolvedValue({ affected: 1 });
      mockBaggageRepository.delete.mockResolvedValue({ affected: 1 });

      await service.deleteBaggage(baggageId);

      expect(mockPaymentRepository.delete).toHaveBeenCalledWith(paymentId);
      expect(mockBaggageRepository.delete).toHaveBeenCalledWith(baggageId);
    });

    it('should delete baggage without payment', async () => {
      const baggageId = uuidv4();
      mockBaggageRepository.findOne.mockResolvedValue({
        id: baggageId,
        payment: null,
      });
      mockBaggageRepository.delete.mockResolvedValue({ affected: 1 });

      await service.deleteBaggage(baggageId);

      expect(mockBaggageRepository.delete).toHaveBeenCalledWith(baggageId);
    });

    it('should throw NotFoundException when baggage not found', async () => {
      const baggageId = uuidv4();
      mockBaggageRepository.findOne.mockResolvedValue(null);

      await expect(service.deleteBaggage(baggageId)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid UUID', async () => {
      await expect(service.deleteBaggage('invalid-uuid')).rejects.toThrow(BadRequestException);
    });
  });
});
