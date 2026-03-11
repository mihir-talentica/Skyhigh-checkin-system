import { Test, TestingModule } from '@nestjs/testing';
import { SeatsController } from '../seats.controller';
import { SeatsService } from '../seats.service';
import { v4 as uuidv4 } from 'uuid';
import { SeatStatus } from '../../../common/enums';

describe('SeatsController', () => {
  let controller: SeatsController;
  let service: SeatsService;

  const mockFlightId = uuidv4();
  const mockPassengerId = uuidv4();
  const mockSeatId = uuidv4();

  const mockSeat = {
    id: mockSeatId,
    flightId: mockFlightId,
    seatNumber: '12A',
    row: '12',
    column: 'A',
    class: 'Economy',
    status: SeatStatus.AVAILABLE,
    heldByPassengerId: null,
    heldUntil: null,
    confirmedByPassengerId: null,
    confirmedAt: null,
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    flight: null,
  };

  const mockSeatsService = {
    getSeatMap: jest.fn(),
    holdSeat: jest.fn(),
    confirmSeat: jest.fn(),
    releaseSeat: jest.fn(),
    getAvailableSeats: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SeatsController],
      providers: [
        {
          provide: SeatsService,
          useValue: mockSeatsService,
        },
      ],
    }).compile();

    controller = module.get<SeatsController>(SeatsController);
    service = module.get<SeatsService>(SeatsService);
    jest.clearAllMocks();
  });

  describe('getSeatMap', () => {
    it('should return seat map for a flight', async () => {
      const seats = [mockSeat];
      mockSeatsService.getSeatMap.mockResolvedValue(seats);

      const result = await controller.getSeatMap(mockFlightId);

      expect(result).toEqual(seats);
      expect(service.getSeatMap).toHaveBeenCalledWith(mockFlightId);
    });
  });

  describe('getAvailableSeats', () => {
    it('should return available seats for a flight', async () => {
      const availableSeats = [mockSeat];
      mockSeatsService.getAvailableSeats.mockResolvedValue(availableSeats);

      const result = await controller.getAvailableSeats(mockFlightId);

      expect(result).toEqual(availableSeats);
      expect(service.getAvailableSeats).toHaveBeenCalledWith(mockFlightId);
    });
  });

  describe('holdSeat', () => {
    it('should hold a seat successfully', async () => {
      const heldSeat = { ...mockSeat, status: SeatStatus.HELD };
      mockSeatsService.holdSeat.mockResolvedValue(heldSeat);

      const result = await controller.holdSeat(mockSeatId, {
        passengerId: mockPassengerId,
      });

      expect(result).toEqual(heldSeat);
      expect(service.holdSeat).toHaveBeenCalledWith(mockSeatId, mockPassengerId);
    });
  });

  describe('confirmSeat', () => {
    it('should confirm a seat successfully', async () => {
      const confirmedSeat = { ...mockSeat, status: SeatStatus.CONFIRMED };
      mockSeatsService.confirmSeat.mockResolvedValue(confirmedSeat);

      const result = await controller.confirmSeat(mockSeatId, {
        passengerId: mockPassengerId,
      });

      expect(result).toEqual(confirmedSeat);
      expect(service.confirmSeat).toHaveBeenCalledWith(mockSeatId, mockPassengerId);
    });
  });

  describe('releaseSeat', () => {
    it('should release a held seat', async () => {
      const releasedSeat = { ...mockSeat, status: SeatStatus.AVAILABLE };
      mockSeatsService.releaseSeat.mockResolvedValue(releasedSeat);

      const result = await controller.releaseSeat(mockSeatId, {
        passengerId: mockPassengerId,
      });

      expect(result).toEqual(releasedSeat);
      expect(service.releaseSeat).toHaveBeenCalledWith(mockSeatId, mockPassengerId);
    });
  });
});
