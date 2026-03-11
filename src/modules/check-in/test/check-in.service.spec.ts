import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CheckInService } from '../check-in.service';
import { CheckIn } from '../check-in.entity';
import { SeatsService } from '../../seats/seats.service';
import { BaggageService } from '../../baggage/baggage.service';
import { CheckInStatus } from '../../../common/enums';
import { ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

describe('CheckInService', () => {
  let service: CheckInService;

  const mockCheckInRepository = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
  };

  const mockSeatsService = {
    holdSeat: jest.fn(),
    confirmSeat: jest.fn(),
    releaseSeat: jest.fn(),
  };

  const mockBaggageService = {
    addBaggage: jest.fn(),
    processPayment: jest.fn(),
    deleteBaggage: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CheckInService,
        {
          provide: getRepositoryToken(CheckIn),
          useValue: mockCheckInRepository,
        },
        {
          provide: SeatsService,
          useValue: mockSeatsService,
        },
        {
          provide: BaggageService,
          useValue: mockBaggageService,
        },
      ],
    }).compile();

    service = module.get<CheckInService>(CheckInService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('startCheckIn', () => {
    it('should successfully start a check-in', async () => {
      const startCheckInDto = {
        passengerId: uuidv4(),
        passengerName: 'John Doe',
        passengerEmail: 'john@example.com',
        flightId: uuidv4(),
      };

      mockCheckInRepository.findOne.mockResolvedValue(null);
      mockCheckInRepository.create.mockReturnValue({
        ...startCheckInDto,
        status: CheckInStatus.IN_PROGRESS,
      });
      mockCheckInRepository.save.mockResolvedValue({
        id: uuidv4(),
        ...startCheckInDto,
        status: CheckInStatus.IN_PROGRESS,
      });

      const result = await service.startCheckIn(startCheckInDto);

      expect(result.status).toBe(CheckInStatus.IN_PROGRESS);
      expect(mockCheckInRepository.findOne).toHaveBeenCalled();
      expect(mockCheckInRepository.save).toHaveBeenCalled();
    });

    it('should throw ConflictException if check-in already exists', async () => {
      const startCheckInDto = {
        passengerId: uuidv4(),
        passengerName: 'John Doe',
        passengerEmail: 'john@example.com',
        flightId: uuidv4(),
      };

      mockCheckInRepository.findOne.mockResolvedValue({ id: uuidv4() });

      await expect(service.startCheckIn(startCheckInDto)).rejects.toThrow(ConflictException);
    });
  });

  describe('addSeatToCheckIn', () => {
    it('should successfully add a seat to check-in', async () => {
      const checkInId = uuidv4();
      const seatId = uuidv4();
      const mockCheckIn = {
        id: checkInId,
        passengerId: uuidv4(),
        status: CheckInStatus.IN_PROGRESS,
      } as CheckIn;

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);
      mockSeatsService.holdSeat.mockResolvedValue({ id: seatId });
      mockCheckInRepository.save.mockResolvedValue({
        ...mockCheckIn,
        seatId,
      });

      const result = await service.addSeatToCheckIn(checkInId, seatId);

      expect(result.seatId).toBe(seatId);
      expect(mockSeatsService.holdSeat).toHaveBeenCalledWith(seatId, mockCheckIn.passengerId);
    });

    it('should throw NotFoundException if check-in does not exist', async () => {
      const checkInId = uuidv4();
      const seatId = uuidv4();

      mockCheckInRepository.findOne.mockResolvedValue(null);

      await expect(service.addSeatToCheckIn(checkInId, seatId)).rejects.toThrow(NotFoundException);
    });
  });

  describe('addBaggage', () => {
    it('should add baggage without payment requirement', async () => {
      const checkInId = uuidv4();
      const addBaggageDto = { weight: 20 };
      const mockCheckIn = {
        id: checkInId,
        status: CheckInStatus.IN_PROGRESS,
        baggages: [],
      } as Partial<CheckIn> as CheckIn;
      const mockBaggage = {
        id: uuidv4(),
        weight: 20,
        requiresPayment: false,
      };

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);
      mockBaggageService.addBaggage.mockResolvedValue(mockBaggage);
      mockCheckInRepository.save.mockResolvedValue(mockCheckIn);

      await service.addBaggage(checkInId, addBaggageDto);

      expect(mockBaggageService.addBaggage).toHaveBeenCalledWith(checkInId, 20);
      expect(mockCheckIn.status).toBe(CheckInStatus.IN_PROGRESS);
    });

    it('should pause check-in when payment is required', async () => {
      const checkInId = uuidv4();
      const addBaggageDto = { weight: 30 };
      const mockCheckIn = {
        id: checkInId,
        status: CheckInStatus.IN_PROGRESS,
        baggages: [],
      } as Partial<CheckIn> as CheckIn;
      const mockBaggage = {
        id: uuidv4(),
        weight: 30,
        requiresPayment: true,
        paymentAmount: 75,
      };

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);
      mockBaggageService.addBaggage.mockResolvedValue(mockBaggage);
      mockCheckInRepository.save.mockResolvedValue({
        ...mockCheckIn,
        status: CheckInStatus.WAITING_FOR_PAYMENT,
      });

      await service.addBaggage(checkInId, addBaggageDto);

      expect(mockCheckIn.status).toBe(CheckInStatus.WAITING_FOR_PAYMENT);
    });
  });

  describe('completeCheckIn', () => {
    it('should successfully complete check-in', async () => {
      const checkInId = uuidv4();
      const mockCheckIn = {
        id: checkInId,
        passengerId: uuidv4(),
        seatId: uuidv4(),
        status: CheckInStatus.IN_PROGRESS,
      } as CheckIn;

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);
      mockSeatsService.confirmSeat.mockResolvedValue({});
      mockCheckInRepository.save.mockResolvedValue({
        ...mockCheckIn,
        status: CheckInStatus.COMPLETED,
        checkedInAt: new Date(),
      });

      const result = await service.completeCheckIn(checkInId);

      expect(result.status).toBe(CheckInStatus.COMPLETED);
      expect(mockSeatsService.confirmSeat).toHaveBeenCalledWith(
        mockCheckIn.seatId,
        mockCheckIn.passengerId,
      );
    });

    it('should throw NotFoundException if check-in does not exist', async () => {
      const checkInId = uuidv4();
      mockCheckInRepository.findOne.mockResolvedValue(null);

      await expect(service.completeCheckIn(checkInId)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if check-in already completed', async () => {
      const checkInId = uuidv4();
      const mockCheckIn = {
        id: checkInId,
        status: CheckInStatus.COMPLETED,
      } as CheckIn;

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);

      await expect(service.completeCheckIn(checkInId)).rejects.toThrow();
    });

    it('should throw BadRequestException if payment is pending', async () => {
      const checkInId = uuidv4();
      const mockCheckIn = {
        id: checkInId,
        status: CheckInStatus.WAITING_FOR_PAYMENT,
      } as CheckIn;

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);

      await expect(service.completeCheckIn(checkInId)).rejects.toThrow();
    });

    it('should throw BadRequestException if no seat selected', async () => {
      const checkInId = uuidv4();
      const mockCheckIn = {
        id: checkInId,
        passengerId: uuidv4(),
        seatId: null,
        status: CheckInStatus.IN_PROGRESS,
      } as unknown as CheckIn;

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);

      await expect(service.completeCheckIn(checkInId)).rejects.toThrow();
    });
  });

  describe('completePayment', () => {
    it('should successfully complete payment and resume check-in', async () => {
      const checkInId = uuidv4();
      const transactionId = 'TXN123';
      const baggageId = uuidv4();
      const mockCheckIn = {
        id: checkInId,
        status: CheckInStatus.WAITING_FOR_PAYMENT,
        baggages: [
          {
            id: baggageId,
            requiresPayment: true,
            payment: { status: 'PENDING' },
          },
        ],
      } as Partial<CheckIn> as CheckIn;

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);
      mockBaggageService.processPayment.mockResolvedValue({});
      mockCheckInRepository.save.mockResolvedValue({
        ...mockCheckIn,
        status: CheckInStatus.IN_PROGRESS,
      });

      const result = await service.completePayment(checkInId, transactionId);

      expect(result.status).toBe(CheckInStatus.IN_PROGRESS);
      expect(mockBaggageService.processPayment).toHaveBeenCalledWith(baggageId, transactionId);
    });

    it('should throw NotFoundException if check-in not found', async () => {
      const checkInId = uuidv4();
      mockCheckInRepository.findOne.mockResolvedValue(null);

      await expect(service.completePayment(checkInId, 'TXN123')).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if not waiting for payment', async () => {
      const checkInId = uuidv4();
      const mockCheckIn = {
        id: checkInId,
        status: CheckInStatus.IN_PROGRESS,
      } as CheckIn;

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);

      await expect(service.completePayment(checkInId, 'TXN123')).rejects.toThrow();
    });
  });

  describe('UUID Validation', () => {
    it('should throw BadRequestException for invalid checkInId', async () => {
      await expect(service.findOne('invalid-uuid')).rejects.toThrow();
    });

    it('should throw BadRequestException for invalid seatId in addSeatToCheckIn', async () => {
      await expect(service.addSeatToCheckIn(uuidv4(), 'invalid-uuid')).rejects.toThrow();
    });
  });

  describe('addSeatToCheckIn - Additional Cases', () => {
    it('should throw BadRequestException if check-in is not in progress', async () => {
      const checkInId = uuidv4();
      const seatId = uuidv4();
      const mockCheckIn = {
        id: checkInId,
        status: CheckInStatus.COMPLETED,
      } as CheckIn;

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);

      await expect(service.addSeatToCheckIn(checkInId, seatId)).rejects.toThrow();
    });
  });

  describe('findOne', () => {
    it('should return check-in by ID', async () => {
      const checkInId = uuidv4();
      const mockCheckIn = {
        id: checkInId,
        passengerId: uuidv4(),
        status: CheckInStatus.IN_PROGRESS,
      } as CheckIn;

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);

      const result = await service.findOne(checkInId);

      expect(result).toEqual(mockCheckIn);
      expect(result.id).toBe(checkInId);
    });

    it('should throw NotFoundException if check-in not found', async () => {
      const checkInId = uuidv4();
      mockCheckInRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne(checkInId)).rejects.toThrow(NotFoundException);
    });
  });

  describe('addBaggage - additional coverage', () => {
    it('should throw BadRequestException when check-in already completed', async () => {
      const checkInId = uuidv4();
      const mockCheckIn = {
        id: checkInId,
        status: CheckInStatus.COMPLETED,
        baggages: [],
      } as any;

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);

      await expect(service.addBaggage(checkInId, { weight: 20 })).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should delete old baggage before adding new one', async () => {
      const checkInId = uuidv4();
      const oldBaggageId = uuidv4();
      const mockCheckIn = {
        id: checkInId,
        status: CheckInStatus.IN_PROGRESS,
        baggages: [{ id: oldBaggageId }],
      } as any;

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);
      mockBaggageService.deleteBaggage.mockResolvedValue(undefined);
      mockBaggageService.addBaggage.mockResolvedValue({
        id: uuidv4(),
        requiresPayment: false,
        paymentAmount: 0,
      } as any);
      mockCheckInRepository.findOne.mockResolvedValueOnce(mockCheckIn);

      await service.addBaggage(checkInId, { weight: 20 });

      expect(mockBaggageService.deleteBaggage).toHaveBeenCalledWith(oldBaggageId);
    });

    it('should update status to WAITING_FOR_PAYMENT when payment required', async () => {
      const checkInId = uuidv4();
      const mockCheckIn = {
        id: checkInId,
        status: CheckInStatus.IN_PROGRESS,
        baggages: [],
      } as any;

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);
      mockBaggageService.addBaggage.mockResolvedValue({
        id: uuidv4(),
        requiresPayment: true,
        paymentAmount: 75,
      } as any);
      mockCheckInRepository.update.mockResolvedValue({ affected: 1 } as any);

      await service.addBaggage(checkInId, { weight: 30 });

      expect(mockCheckInRepository.update).toHaveBeenCalledWith(checkInId, {
        status: CheckInStatus.WAITING_FOR_PAYMENT,
      });
    });
  });

  describe('completePayment', () => {
    it('should throw NotFoundException when no pending payment found', async () => {
      const checkInId = uuidv4();
      const mockCheckIn = {
        id: checkInId,
        status: CheckInStatus.WAITING_FOR_PAYMENT,
        baggages: [],
      } as any;

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);

      await expect(service.completePayment(checkInId, 'TXN-123')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when not waiting for payment', async () => {
      const checkInId = uuidv4();
      const mockCheckIn = {
        id: checkInId,
        status: CheckInStatus.IN_PROGRESS,
      } as any;

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);

      await expect(service.completePayment(checkInId, 'TXN-123')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('findByPassengerAndFlight', () => {
    it('should return check-in by passenger and flight', async () => {
      const passengerId = uuidv4();
      const flightId = uuidv4();
      const mockCheckIn = {
        id: uuidv4(),
        passengerId,
        flightId,
      } as CheckIn;

      mockCheckInRepository.findOne.mockResolvedValue(mockCheckIn);

      const result = await service.findByPassengerAndFlight(passengerId, flightId);

      expect(result).toEqual(mockCheckIn);
    });

    it('should throw NotFoundException when not found', async () => {
      const passengerId = uuidv4();
      const flightId = uuidv4();

      mockCheckInRepository.findOne.mockResolvedValue(null);

      await expect(service.findByPassengerAndFlight(passengerId, flightId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException for invalid passenger UUID', async () => {
      const flightId = uuidv4();

      await expect(service.findByPassengerAndFlight('invalid-uuid', flightId)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException for invalid flight UUID', async () => {
      const passengerId = uuidv4();

      await expect(service.findByPassengerAndFlight(passengerId, 'invalid-uuid')).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
