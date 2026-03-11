import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Flight } from './flight.entity';
import { Seat } from '../seats/seat.entity';
import { CreateFlightDto } from './dto/create-flight.dto';
import { SeatStatus } from '../../common/enums';
import { validateUUID } from '../../common/validators';

@Injectable()
export class FlightsService {
  constructor(
    @InjectRepository(Flight)
    private flightsRepository: Repository<Flight>,
    @InjectRepository(Seat)
    private seatsRepository: Repository<Seat>,
    private dataSource: DataSource,
  ) {}

  async create(createFlightDto: CreateFlightDto): Promise<Flight> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Check if flight already exists
      const existing = await this.flightsRepository.findOne({
        where: {
          flightNumber: createFlightDto.flightNumber,
          departureDate: new Date(createFlightDto.departureDate),
        },
      });

      if (existing) {
        throw new BadRequestException('Flight already exists for this date');
      }

      const flight = this.flightsRepository.create({
        ...createFlightDto,
        departureDate: new Date(createFlightDto.departureDate),
        departureTime: new Date(createFlightDto.departureTime),
        checkInOpensAt: new Date(createFlightDto.checkInOpensAt),
        checkInClosesAt: new Date(createFlightDto.checkInClosesAt),
      });

      const savedFlight = await queryRunner.manager.save(flight);

      // Auto-generate seats
      if (createFlightDto.totalSeats && createFlightDto.totalSeats > 0) {
        await this.generateSeats(savedFlight, createFlightDto.totalSeats, queryRunner);
      }

      await queryRunner.commitTransaction();
      return savedFlight;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  private async generateSeats(flight: Flight, totalSeats: number, queryRunner: any) {
    const seats: Seat[] = [];
    const seatsPerRow = 6; // A, B, C, D, E, F
    const columns = ['A', 'B', 'C', 'D', 'E', 'F'];

    for (let i = 1; i <= totalSeats; i++) {
      const row = Math.ceil(i / seatsPerRow);
      const column = columns[(i - 1) % seatsPerRow];
      const seatNumber = `${row}${column}`;

      seats.push(
        this.seatsRepository.create({
          flightId: flight.id,
          seatNumber,
          row: row.toString(),
          column,
          class: row <= 3 ? 'BUSINESS' : 'ECONOMY',
          status: SeatStatus.AVAILABLE,
        }),
      );
    }

    await queryRunner.manager.save(seats);
    flight.totalSeats = totalSeats;
    await queryRunner.manager.save(flight);
  }

  async findAll(): Promise<Flight[]> {
    return this.flightsRepository.find({
      order: { departureDate: 'ASC', departureTime: 'ASC' },
    });
  }

  async findOne(id: string): Promise<Flight> {
    validateUUID(id, 'flightId');
    const flight = await this.flightsRepository.findOne({ where: { id } });
    if (!flight) {
      throw new NotFoundException(`Flight with ID ${id} not found`);
    }
    return flight;
  }

  async findByFlightNumber(flightNumber: string, departureDate: string): Promise<Flight> {
    const flight = await this.flightsRepository.findOne({
      where: {
        flightNumber,
        departureDate: new Date(departureDate),
      },
    });
    if (!flight) {
      throw new NotFoundException(`Flight ${flightNumber} not found for date ${departureDate}`);
    }
    return flight;
  }
}
