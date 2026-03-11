import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { SeatsService } from '../seats.service';
import { Seat } from '../seat.entity';
import { Flight } from '../../flights/flight.entity';
import { SeatStatus } from '../../../common/enums';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

describe('SeatsService', () => {
  let service: SeatsService;

  const mockQueryRunner = {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
    manager: {
      findOne: jest.fn(),
      save: jest.fn(),
    },
  };

  const mockDataSource = {
    createQueryRunner: jest.fn(() => mockQueryRunner),
    getRepository: jest.fn(() => ({
      createQueryBuilder: jest.fn().mockReturnValue({
        update: jest.fn().mockReturnThis(),
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({ affected: 0 }),
      }),
    })),
  };

  const mockSeatsRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const mockFlightsRepository = {
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SeatsService,
        {
          provide: getRepositoryToken(Seat),
          useValue: mockSeatsRepository,
        },
        {
          provide: getRepositoryToken(Flight),
          useValue: mockFlightsRepository,
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
      ],
    }).compile();

    service = module.get<SeatsService>(SeatsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getAvailableSeats', () => {
    it('should return available seats for a flight', async () => {
      const flightId = uuidv4();
      const mockFlight = { id: flightId, flightNumber: 'SK101' } as Flight;
      const mockSeats = [
        { id: uuidv4(), seatNumber: '1A', status: SeatStatus.AVAILABLE },
        { id: uuidv4(), seatNumber: '1B', status: SeatStatus.AVAILABLE },
      ] as Seat[];

      mockFlightsRepository.findOne.mockResolvedValue(mockFlight);
      mockSeatsRepository.find.mockResolvedValue(mockSeats);

      const result = await service.getAvailableSeats(flightId);

      expect(result).toEqual(mockSeats);
      expect(mockFlightsRepository.findOne).toHaveBeenCalledWith({ where: { id: flightId } });
      expect(mockSeatsRepository.find).toHaveBeenCalledWith({
        where: { flightId, status: SeatStatus.AVAILABLE },
        select: ['id', 'seatNumber', 'row', 'column', 'class', 'status'],
        order: { row: 'ASC', column: 'ASC' },
      });
    });

    it('should throw NotFoundException if flight does not exist', async () => {
      const flightId = uuidv4();
      mockFlightsRepository.findOne.mockResolvedValue(null);

      await expect(service.getAvailableSeats(flightId)).rejects.toThrow(NotFoundException);
    });
  });

  describe('holdSeat', () => {
    it('should successfully hold an available seat', async () => {
      const seatId = uuidv4();
      const passengerId = uuidv4();
      const mockSeat = {
        id: seatId,
        seatNumber: '1A',
        status: SeatStatus.AVAILABLE,
      } as Seat;

      mockQueryRunner.manager.findOne.mockResolvedValue(mockSeat);
      mockQueryRunner.manager.save.mockResolvedValue({
        ...mockSeat,
        status: SeatStatus.HELD,
        heldByPassengerId: passengerId,
      });

      const result = await service.holdSeat(seatId, passengerId);

      expect(result.status).toBe(SeatStatus.HELD);
      expect(result.heldByPassengerId).toBe(passengerId);
      expect(mockQueryRunner.connect).toHaveBeenCalled();
      expect(mockQueryRunner.startTransaction).toHaveBeenCalledWith('SERIALIZABLE');
      expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
      expect(mockQueryRunner.release).toHaveBeenCalled();
    });

    it('should throw NotFoundException if seat does not exist', async () => {
      const seatId = uuidv4();
      const passengerId = uuidv4();

      mockQueryRunner.manager.findOne.mockResolvedValue(null);

      await expect(service.holdSeat(seatId, passengerId)).rejects.toThrow(NotFoundException);
      expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
    });

    it('should throw ConflictException if seat is not available', async () => {
      const seatId = uuidv4();
      const passengerId = uuidv4();
      const mockSeat = {
        id: seatId,
        seatNumber: '1A',
        status: SeatStatus.HELD,
      } as Seat;

      mockQueryRunner.manager.findOne.mockResolvedValue(mockSeat);

      await expect(service.holdSeat(seatId, passengerId)).rejects.toThrow(ConflictException);
      expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
    });
  });

  describe('confirmSeat', () => {
    it('should successfully confirm a held seat', async () => {
      const seatId = uuidv4();
      const passengerId = uuidv4();
      const futureDate = new Date(Date.now() + 120000); // 2 minutes in future
      const mockSeat = {
        id: seatId,
        seatNumber: '1A',
        status: SeatStatus.HELD,
        heldByPassengerId: passengerId,
        heldUntil: futureDate,
      } as Seat;

      mockQueryRunner.manager.findOne.mockResolvedValue(mockSeat);
      mockQueryRunner.manager.save.mockResolvedValue({
        ...mockSeat,
        status: SeatStatus.CONFIRMED,
        confirmedByPassengerId: passengerId,
        confirmedAt: new Date(),
      });

      const result = await service.confirmSeat(seatId, passengerId);

      expect(result.status).toBe(SeatStatus.CONFIRMED);
      expect(result.confirmedByPassengerId).toBe(passengerId);
      expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
    });
  });

  describe('releaseExpiredHolds', () => {
    it('should release expired seat holds', async () => {
      const mockSelectQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([
          { id: uuidv4(), heldByPassengerId: uuidv4() },
          { id: uuidv4(), heldByPassengerId: uuidv4() },
        ]),
      };

      const mockUpdateQueryBuilder = {
        update: jest.fn().mockReturnThis(),
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({ affected: 2 }),
      };

      // First call returns select query builder, subsequent calls return update query builder
      mockSeatsRepository.createQueryBuilder
        .mockReturnValueOnce(mockSelectQueryBuilder)
        .mockReturnValue(mockUpdateQueryBuilder);

      const result = await service.releaseExpiredHolds();

      expect(result).toBe(2);
      expect(mockSelectQueryBuilder.select).toHaveBeenCalled();
      expect(mockSelectQueryBuilder.getMany).toHaveBeenCalled();
      expect(mockUpdateQueryBuilder.update).toHaveBeenCalled();
      expect(mockUpdateQueryBuilder.execute).toHaveBeenCalled();
    });

    it('should return 0 when no expired holds exist', async () => {
      const mockSelectQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      };

      const mockUpdateQueryBuilder = {
        update: jest.fn().mockReturnThis(),
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({ affected: 0 }),
      };

      mockSeatsRepository.createQueryBuilder
        .mockReturnValueOnce(mockSelectQueryBuilder)
        .mockReturnValue(mockUpdateQueryBuilder);

      const result = await service.releaseExpiredHolds();

      expect(result).toBe(0);
    });
  });

  describe('confirmSeat - Additional Cases', () => {
    it('should throw BadRequestException if seat hold has expired', async () => {
      const seatId = uuidv4();
      const passengerId = uuidv4();
      const pastDate = new Date(Date.now() - 120000); // 2 minutes in past
      const mockSeat = {
        id: seatId,
        seatNumber: '1A',
        status: SeatStatus.HELD,
        heldByPassengerId: passengerId,
        heldUntil: pastDate,
      } as Seat;

      mockQueryRunner.manager.findOne.mockResolvedValue(mockSeat);

      await expect(service.confirmSeat(seatId, passengerId)).rejects.toThrow();
      expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
    });

    it('should throw BadRequestException if different passenger tries to confirm', async () => {
      const seatId = uuidv4();
      const passengerId1 = uuidv4();
      const passengerId2 = uuidv4();
      const futureDate = new Date(Date.now() + 120000);
      const mockSeat = {
        id: seatId,
        seatNumber: '1A',
        status: SeatStatus.HELD,
        heldByPassengerId: passengerId1,
        heldUntil: futureDate,
      } as Seat;

      mockQueryRunner.manager.findOne.mockResolvedValue(mockSeat);

      await expect(service.confirmSeat(seatId, passengerId2)).rejects.toThrow();
      expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
    });

    it('should throw BadRequestException if seat is not held', async () => {
      const seatId = uuidv4();
      const passengerId = uuidv4();
      const mockSeat = {
        id: seatId,
        seatNumber: '1A',
        status: SeatStatus.AVAILABLE,
      } as Seat;

      mockQueryRunner.manager.findOne.mockResolvedValue(mockSeat);

      await expect(service.confirmSeat(seatId, passengerId)).rejects.toThrow();
      expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
    });
  });

  describe('UUID Validation', () => {
    it('should throw BadRequestException for invalid seat ID in holdSeat', async () => {
      await expect(service.holdSeat('invalid-uuid', uuidv4())).rejects.toThrow();
    });

    it('should throw BadRequestException for invalid passenger ID in holdSeat', async () => {
      await expect(service.holdSeat(uuidv4(), 'invalid-uuid')).rejects.toThrow();
    });

    it('should throw BadRequestException for invalid flight ID in getAvailableSeats', async () => {
      await expect(service.getAvailableSeats('invalid-uuid')).rejects.toThrow();
    });
  });

  describe('releaseSeat', () => {
    it('should successfully release a held seat', async () => {
      const seatId = uuidv4();
      const passengerId = uuidv4();
      const mockSeat = {
        id: seatId,
        seatNumber: '1A',
        status: SeatStatus.HELD,
        heldByPassengerId: passengerId,
      } as Seat;

      mockQueryRunner.manager.findOne.mockResolvedValue(mockSeat);
      mockQueryRunner.manager.save.mockResolvedValue({
        ...mockSeat,
        status: SeatStatus.AVAILABLE,
        heldByPassengerId: null,
        heldUntil: null,
      });

      const result = await service.releaseSeat(seatId, passengerId);

      expect(result.status).toBe(SeatStatus.AVAILABLE);
      expect(result.heldByPassengerId).toBeNull();
      expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
    });

    it('should throw NotFoundException if seat does not exist', async () => {
      const seatId = uuidv4();
      const passengerId = uuidv4();
      mockQueryRunner.manager.findOne.mockResolvedValue(null);

      await expect(service.releaseSeat(seatId, passengerId)).rejects.toThrow(NotFoundException);
      expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
    });

    it('should throw BadRequestException if seat is not held', async () => {
      const seatId = uuidv4();
      const passengerId = uuidv4();
      const mockSeat = {
        id: seatId,
        seatNumber: '1A',
        status: SeatStatus.AVAILABLE,
      } as Seat;

      mockQueryRunner.manager.findOne.mockResolvedValue(mockSeat);

      await expect(service.releaseSeat(seatId, passengerId)).rejects.toThrow();
      expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
    });
  });
  describe('getSeatMap', () => {
    it('should return seat map for a flight', async () => {
      const flightId = uuidv4();
      const mockFlight = { id: flightId, flightNumber: 'FL123' };
      const mockSeats = [
        {
          id: uuidv4(),
          seatNumber: '1A',
          row: 1,
          column: 'A',
          class: 'ECONOMY',
          status: SeatStatus.AVAILABLE,
        },
        {
          id: uuidv4(),
          seatNumber: '1B',
          row: 1,
          column: 'B',
          class: 'ECONOMY',
          status: SeatStatus.HELD,
          heldUntil: new Date(),
        },
      ];

      mockFlightsRepository.findOne.mockResolvedValue(mockFlight);
      mockSeatsRepository.find.mockResolvedValue(mockSeats);

      const result = await service.getSeatMap(flightId);

      expect(result).toEqual(mockSeats);
      expect(result).toHaveLength(2);
      expect(mockSeatsRepository.find).toHaveBeenCalledWith({
        where: { flightId },
        select: ['id', 'seatNumber', 'row', 'column', 'class', 'status', 'heldUntil'],
        order: { row: 'ASC', column: 'ASC' },
      });
    });

    it('should throw NotFoundException when flight not found', async () => {
      const flightId = uuidv4();
      mockFlightsRepository.findOne.mockResolvedValue(null);

      await expect(service.getSeatMap(flightId)).rejects.toThrow(NotFoundException);
    });
  });
});
