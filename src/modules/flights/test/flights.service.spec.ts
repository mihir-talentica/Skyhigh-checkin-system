import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { FlightsService } from '../flights.service';
import { Flight } from '../flight.entity';
import { Seat } from '../../seats/seat.entity';
import { CreateFlightDto } from '../dto/create-flight.dto';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

describe('FlightsService', () => {
  let service: FlightsService;
  let flightRepository: Repository<Flight>;

  const mockFlightId = uuidv4();
  const mockFlight = {
    id: mockFlightId,
    flightNumber: 'AA101',
    departureDate: new Date('2026-03-01'),
    origin: 'New York',
    destination: 'Los Angeles',
    departureTime: new Date('2026-03-01T10:00:00'),
    checkInOpensAt: new Date('2026-02-28T10:00:00'),
    checkInClosesAt: new Date('2026-03-01T09:00:00'),
    totalSeats: 180,
    createdAt: new Date(),
    updatedAt: new Date(),
    seats: [],
    checkIns: [],
  };

  const mockFlightRepository = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };

  const mockSeatRepository = {
    create: jest.fn(),
  };

  const mockQueryRunner = {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
    manager: {
      save: jest.fn(),
    },
  };

  const mockDataSource = {
    createQueryRunner: jest.fn(() => mockQueryRunner),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FlightsService,
        {
          provide: getRepositoryToken(Flight),
          useValue: mockFlightRepository,
        },
        {
          provide: getRepositoryToken(Seat),
          useValue: mockSeatRepository,
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
      ],
    }).compile();

    service = module.get<FlightsService>(FlightsService);
    flightRepository = module.get<Repository<Flight>>(getRepositoryToken(Flight));
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return all flights', async () => {
      const flights = [mockFlight];
      mockFlightRepository.find.mockResolvedValue(flights);

      const result = await service.findAll();

      expect(result).toEqual(flights);
      expect(flightRepository.find).toHaveBeenCalled();
    });

    it('should return empty array when no flights exist', async () => {
      mockFlightRepository.find.mockResolvedValue([]);

      const result = await service.findAll();

      expect(result).toEqual([]);
    });
  });

  describe('findOne', () => {
    it('should find a flight by ID', async () => {
      mockFlightRepository.findOne.mockResolvedValue(mockFlight);

      const result = await service.findOne(mockFlightId);

      expect(result).toEqual(mockFlight);
      expect(flightRepository.findOne).toHaveBeenCalledWith({
        where: { id: mockFlightId },
      });
    });

    it('should throw NotFoundException when flight ID not found', async () => {
      const nonExistentId = uuidv4();
      mockFlightRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne(nonExistentId)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid UUID', async () => {
      await expect(service.findOne('invalid-uuid')).rejects.toThrow(BadRequestException);
    });
  });

  describe('findByFlightNumber', () => {
    it('should find a flight by flight number and departure date', async () => {
      mockFlightRepository.findOne.mockResolvedValue(mockFlight);

      const result = await service.findByFlightNumber('AA101', '2026-03-01');

      expect(result).toEqual(mockFlight);
      expect(flightRepository.findOne).toHaveBeenCalled();
    });

    it('should throw NotFoundException when flight not found', async () => {
      mockFlightRepository.findOne.mockResolvedValue(null);

      await expect(service.findByFlightNumber('XX999', '2026-03-01')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('should create a new flight with seats successfully', async () => {
      const createFlightDto: CreateFlightDto = {
        flightNumber: 'AA101',
        departureDate: '2026-03-01',
        origin: 'New York',
        destination: 'Los Angeles',
        departureTime: '2026-03-01T10:00:00',
        checkInOpensAt: '2026-02-28T10:00:00',
        checkInClosesAt: '2026-03-01T09:00:00',
        totalSeats: 18,
      };

      mockFlightRepository.findOne.mockResolvedValue(null);
      mockFlightRepository.create.mockReturnValue(mockFlight);
      mockQueryRunner.manager.save.mockResolvedValue(mockFlight);
      mockSeatRepository.create.mockImplementation((seat) => seat);

      const result = await service.create(createFlightDto);

      expect(result).toEqual(mockFlight);
      expect(mockQueryRunner.connect).toHaveBeenCalled();
      expect(mockQueryRunner.startTransaction).toHaveBeenCalled();
      expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
      expect(mockQueryRunner.release).toHaveBeenCalled();
    });

    it('should throw BadRequestException if flight already exists', async () => {
      const createFlightDto: CreateFlightDto = {
        flightNumber: 'AA101',
        departureDate: '2026-03-01',
        origin: 'New York',
        destination: 'Los Angeles',
        departureTime: '2026-03-01T10:00:00',
        checkInOpensAt: '2026-02-28T10:00:00',
        checkInClosesAt: '2026-03-01T09:00:00',
        totalSeats: 180,
      };

      mockFlightRepository.findOne.mockResolvedValue(mockFlight);

      await expect(service.create(createFlightDto)).rejects.toThrow(BadRequestException);
      expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
    });

    it('should create flight without seats if totalSeats is 0', async () => {
      const createFlightDto: CreateFlightDto = {
        flightNumber: 'BB202',
        departureDate: '2026-03-15',
        origin: 'Chicago',
        destination: 'Miami',
        departureTime: '2026-03-15T14:00:00',
        checkInOpensAt: '2026-03-14T14:00:00',
        checkInClosesAt: '2026-03-15T13:00:00',
        totalSeats: 0,
      };

      mockFlightRepository.findOne.mockResolvedValue(null);
      mockFlightRepository.create.mockReturnValue(mockFlight);
      mockQueryRunner.manager.save.mockResolvedValue(mockFlight);

      const result = await service.create(createFlightDto);

      expect(result).toEqual(mockFlight);
      expect(mockSeatRepository.create).not.toHaveBeenCalled();
    });
  });
});
