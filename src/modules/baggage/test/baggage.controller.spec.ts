import { Test, TestingModule } from '@nestjs/testing';
import { BaggageController } from '../baggage.controller';
import { BaggageService } from '../baggage.service';
import { v4 as uuidv4 } from 'uuid';

describe('BaggageController', () => {
  let controller: BaggageController;
  let service: BaggageService;

  const mockCheckInId = uuidv4();
  const mockBaggageId = uuidv4();

  const mockBaggage = {
    id: mockBaggageId,
    checkInId: mockCheckInId,
    weight: 30,
    requiresPayment: true,
    paymentAmount: 75,
    createdAt: new Date(),
    updatedAt: new Date(),
    checkIn: null,
    payments: [],
  };

  const mockPayment = {
    id: uuidv4(),
    baggageId: mockBaggageId,
    amount: 75,
    status: 'COMPLETED',
    transactionId: 'txn_123456',
    paidAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    baggage: null,
  };

  const mockBaggageService = {
    addBaggage: jest.fn(),
    getBaggageByCheckInId: jest.fn(),
    processPayment: jest.fn(),
    getBaggageById: jest.fn(),
    getPaymentByBaggageId: jest.fn(),
    createPayment: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BaggageController],
      providers: [
        {
          provide: BaggageService,
          useValue: mockBaggageService,
        },
      ],
    }).compile();

    controller = module.get<BaggageController>(BaggageController);
    service = module.get<BaggageService>(BaggageService);
    jest.clearAllMocks();
  });

  describe('addBaggage', () => {
    it('should add baggage successfully', async () => {
      mockBaggageService.addBaggage.mockResolvedValue(mockBaggage);

      const result = await controller.addBaggage({
        checkInId: mockCheckInId,
        weight: 30,
      });

      expect(result).toEqual(mockBaggage);
      expect(service.addBaggage).toHaveBeenCalledWith(mockCheckInId, 30);
    });
  });

  describe('getBaggageByCheckIn', () => {
    it('should return baggage for check-in', async () => {
      const baggages = [mockBaggage];
      mockBaggageService.getBaggageByCheckInId.mockResolvedValue(baggages);

      const result = await controller.getBaggageByCheckIn(mockCheckInId);

      expect(result).toEqual(baggages);
      expect(service.getBaggageByCheckInId).toHaveBeenCalledWith(mockCheckInId);
    });
  });

  describe('processPayment', () => {
    it('should process payment successfully', async () => {
      mockBaggageService.processPayment.mockResolvedValue(mockPayment);

      const result = await controller.processPayment(mockBaggageId, {
        transactionId: 'txn_123456',
      });

      expect(result).toEqual(mockPayment);
      expect(service.processPayment).toHaveBeenCalledWith(mockBaggageId, 'txn_123456');
    });
  });

  describe('getBaggageById', () => {
    it('should return baggage by ID', async () => {
      mockBaggageService.getBaggageById.mockResolvedValue(mockBaggage);

      const result = await controller.getBaggageById(mockBaggageId);

      expect(result).toEqual(mockBaggage);
      expect(service.getBaggageById).toHaveBeenCalledWith(mockBaggageId);
    });
  });

  describe('getPaymentByBaggage', () => {
    it('should return payment for baggage', async () => {
      mockBaggageService.getPaymentByBaggageId.mockResolvedValue(mockPayment);

      const result = await controller.getPaymentByBaggage(mockBaggageId);

      expect(result).toEqual(mockPayment);
      expect(service.getPaymentByBaggageId).toHaveBeenCalledWith(mockBaggageId);
    });
  });

  describe('createPayment', () => {
    it('should create payment successfully', async () => {
      mockBaggageService.createPayment.mockResolvedValue(mockPayment);

      const result = await controller.createPayment({
        baggageId: mockBaggageId,
        amount: 75,
      });

      expect(result).toEqual(mockPayment);
      expect(service.createPayment).toHaveBeenCalledWith(mockBaggageId, 75);
    });
  });
});
