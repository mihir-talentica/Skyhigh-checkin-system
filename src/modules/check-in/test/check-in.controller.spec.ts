import { Test, TestingModule } from '@nestjs/testing';
import { CheckInController } from '../check-in.controller';
import { CheckInService } from '../check-in.service';
import { v4 as uuidv4 } from 'uuid';
import { CheckInStatus } from '../../../common/enums';

describe('CheckInController', () => {
  let controller: CheckInController;
  let service: CheckInService;

  const mockFlightId = uuidv4();
  const mockPassengerId = uuidv4();
  const mockCheckInId = uuidv4();

  const mockCheckIn = {
    id: mockCheckInId,
    passengerId: mockPassengerId,
    passengerName: 'John Doe',
    passengerEmail: 'john@example.com',
    flightId: mockFlightId,
    seatId: null,
    status: CheckInStatus.IN_PROGRESS,
    checkedInAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    flight: null,
    seat: null,
    baggages: [],
  };

  const mockCheckInService = {
    startCheckIn: jest.fn(),
    addSeatToCheckIn: jest.fn(),
    completeCheckIn: jest.fn(),
    findOne: jest.fn(),
    addBaggage: jest.fn(),
    completePayment: jest.fn(),
    findByPassengerAndFlight: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CheckInController],
      providers: [
        {
          provide: CheckInService,
          useValue: mockCheckInService,
        },
      ],
    }).compile();

    controller = module.get<CheckInController>(CheckInController);
    service = module.get<CheckInService>(CheckInService);
    jest.clearAllMocks();
  });

  describe('startCheckIn', () => {
    it('should start check-in successfully', async () => {
      mockCheckInService.startCheckIn.mockResolvedValue(mockCheckIn);

      const result = await controller.startCheckIn({
        passengerId: mockPassengerId,
        passengerName: 'John Doe',
        passengerEmail: 'john@example.com',
        flightId: mockFlightId,
      });

      expect(result).toEqual(mockCheckIn);
      expect(service.startCheckIn).toHaveBeenCalled();
    });
  });

  describe('addSeat', () => {
    it('should add seat to check-in', async () => {
      const mockSeatId = uuidv4();
      const updatedCheckIn = { ...mockCheckIn, seatId: mockSeatId };
      mockCheckInService.addSeatToCheckIn.mockResolvedValue(updatedCheckIn);

      const result = await controller.addSeat(mockCheckInId, mockSeatId);

      expect(result).toEqual(updatedCheckIn);
      expect(service.addSeatToCheckIn).toHaveBeenCalledWith(mockCheckInId, mockSeatId);
    });
  });

  describe('completeCheckIn', () => {
    it('should complete check-in successfully', async () => {
      const completedCheckIn = {
        ...mockCheckIn,
        status: CheckInStatus.COMPLETED,
        checkedInAt: new Date(),
      };
      mockCheckInService.completeCheckIn.mockResolvedValue(completedCheckIn);

      const result = await controller.completeCheckIn(mockCheckInId);

      expect(result).toEqual(completedCheckIn);
      expect(service.completeCheckIn).toHaveBeenCalledWith(mockCheckInId);
    });
  });

  describe('findOne', () => {
    it('should return check-in by ID', async () => {
      mockCheckInService.findOne.mockResolvedValue(mockCheckIn);

      const result = await controller.findOne(mockCheckInId);

      expect(result).toEqual(mockCheckIn);
      expect(service.findOne).toHaveBeenCalledWith(mockCheckInId);
    });
  });

  describe('addBaggage', () => {
    it('should add baggage to check-in', async () => {
      const updatedCheckIn = { ...mockCheckIn, status: CheckInStatus.WAITING_FOR_PAYMENT };
      mockCheckInService.addBaggage.mockResolvedValue(updatedCheckIn);

      const result = await controller.addBaggage(mockCheckInId, { weight: 30 });

      expect(result).toEqual(updatedCheckIn);
      expect(service.addBaggage).toHaveBeenCalledWith(mockCheckInId, { weight: 30 });
    });
  });

  describe('completePayment', () => {
    it('should complete payment for check-in', async () => {
      const updatedCheckIn = { ...mockCheckIn, status: CheckInStatus.IN_PROGRESS };
      mockCheckInService.completePayment.mockResolvedValue(updatedCheckIn);

      const result = await controller.completePayment(mockCheckInId, {
        transactionId: 'TXN-123',
      });

      expect(result).toEqual(updatedCheckIn);
      expect(service.completePayment).toHaveBeenCalledWith(mockCheckInId, 'TXN-123');
    });
  });

  describe('findByPassengerAndFlight', () => {
    it('should return check-in by passenger and flight', async () => {
      mockCheckInService.findByPassengerAndFlight.mockResolvedValue(mockCheckIn);

      const result = await controller.findByPassengerAndFlight(mockPassengerId, mockFlightId);

      expect(result).toEqual(mockCheckIn);
      expect(service.findByPassengerAndFlight).toHaveBeenCalledWith(mockPassengerId, mockFlightId);
    });
  });
});
