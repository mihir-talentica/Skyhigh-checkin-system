import { Test, TestingModule } from '@nestjs/testing';
import { FlightsController } from '../flights.controller';
import { FlightsService } from '../flights.service';
import { CreateFlightDto } from '../dto/create-flight.dto';
import { v4 as uuidv4 } from 'uuid';

describe('FlightsController', () => {
  let controller: FlightsController;
  let service: FlightsService;

  const mockFlightId = uuidv4();
  const mockFlight = {
    id: mockFlightId,
    flightNumber: 'AA101',
    departureDate: '2026-03-01',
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

  const mockFlightsService = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FlightsController],
      providers: [
        {
          provide: FlightsService,
          useValue: mockFlightsService,
        },
      ],
    }).compile();

    controller = module.get<FlightsController>(FlightsController);
    service = module.get<FlightsService>(FlightsService);
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return all flights', async () => {
      const flights = [mockFlight];
      mockFlightsService.findAll.mockResolvedValue(flights);

      const result = await controller.findAll();

      expect(result).toEqual(flights);
      expect(service.findAll).toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should return a flight by ID', async () => {
      mockFlightsService.findOne.mockResolvedValue(mockFlight);

      const result = await controller.findOne(mockFlightId);

      expect(result).toEqual(mockFlight);
      expect(service.findOne).toHaveBeenCalledWith(mockFlightId);
    });
  });

  describe('create', () => {
    it('should create a new flight', async () => {
      const createFlightDto: CreateFlightDto = {
        flightNumber: 'AA101',
        departureDate: '2026-03-01',
        origin: 'New York',
        destination: 'Los Angeles',
        departureTime: '2026-03-01T10:00:00',
        totalSeats: 180,
        checkInOpensAt: '2026-02-28T10:00:00',
        checkInClosesAt: '2026-03-01T09:00:00',
      };

      mockFlightsService.create.mockResolvedValue(mockFlight);

      const result = await controller.create(createFlightDto);

      expect(result).toEqual(mockFlight);
      expect(service.create).toHaveBeenCalledWith(createFlightDto);
    });
  });
});
