import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Seat } from './seat.entity';
import { Flight } from '../flights/flight.entity';
import { SeatStatus, CheckInStatus } from '../../common/enums';
import { validateUUID } from '../../common/validators';
import { CheckIn } from '../check-in/check-in.entity';

@Injectable()
export class SeatsService {
  private readonly SEAT_HOLD_DURATION_SECONDS: number;

  constructor(
    @InjectRepository(Seat)
    private seatsRepository: Repository<Seat>,
    @InjectRepository(Flight)
    private flightsRepository: Repository<Flight>,
    private dataSource: DataSource,
  ) {
    this.SEAT_HOLD_DURATION_SECONDS = parseInt(process.env.SEAT_HOLD_DURATION_SECONDS || '120');
  }

  /**
   * Get available seats for a flight with caching considerations
   * This is optimized for high read performance
   */
  async getAvailableSeats(flightId: string): Promise<Seat[]> {
    validateUUID(flightId, 'flightId');
    const flight = await this.flightsRepository.findOne({ where: { id: flightId } });
    if (!flight) {
      throw new NotFoundException(`Flight with ID ${flightId} not found`);
    }

    // Get seats with only AVAILABLE status for performance
    const seats = await this.seatsRepository.find({
      where: { flightId, status: SeatStatus.AVAILABLE },
      select: ['id', 'seatNumber', 'row', 'column', 'class', 'status'],
      order: { row: 'ASC', column: 'ASC' },
    });

    return seats;
  }

  /**
   * Get seat map with all seat statuses (excluding sensitive passenger info)
   */
  async getSeatMap(flightId: string): Promise<Seat[]> {
    validateUUID(flightId, 'flightId');
    const flight = await this.flightsRepository.findOne({ where: { id: flightId } });
    if (!flight) {
      throw new NotFoundException(`Flight with ID ${flightId} not found`);
    }

    const seats = await this.seatsRepository.find({
      where: { flightId },
      select: ['id', 'seatNumber', 'row', 'column', 'class', 'status', 'heldUntil'],
      order: { row: 'ASC', column: 'ASC' },
    });

    return seats;
  }

  /**
   * Hold a seat for a passenger with optimistic locking to prevent race conditions
   */
  async holdSeat(seatId: string, passengerId: string): Promise<Seat> {
    validateUUID(seatId, 'seatId');
    validateUUID(passengerId, 'passengerId');
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction('SERIALIZABLE'); // Highest isolation level

    try {
      // Lock the row for update to prevent concurrent modifications
      const seat = await queryRunner.manager.findOne(Seat, {
        where: { id: seatId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!seat) {
        throw new NotFoundException(`Seat with ID ${seatId} not found`);
      }

      // Business rule: Only AVAILABLE seats can be held
      if (seat.status !== SeatStatus.AVAILABLE) {
        throw new ConflictException(
          `Seat ${seat.seatNumber} is not available. Current status: ${seat.status}`,
        );
      }

      // Calculate hold expiration
      const heldUntil = new Date();
      heldUntil.setSeconds(heldUntil.getSeconds() + this.SEAT_HOLD_DURATION_SECONDS);

      // Update seat to HELD status
      seat.status = SeatStatus.HELD;
      seat.heldByPassengerId = passengerId;
      seat.heldUntil = heldUntil;

      const updatedSeat = await queryRunner.manager.save(seat);
      await queryRunner.commitTransaction();

      return updatedSeat;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Confirm a seat assignment (permanent)
   */
  async confirmSeat(seatId: string, passengerId: string): Promise<Seat> {
    validateUUID(seatId, 'seatId');
    validateUUID(passengerId, 'passengerId');
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction('SERIALIZABLE');

    try {
      const seat = await queryRunner.manager.findOne(Seat, {
        where: { id: seatId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!seat) {
        throw new NotFoundException(`Seat with ID ${seatId} not found`);
      }

      // Business rule: Can only confirm if seat is HELD by this passenger
      if (seat.status !== SeatStatus.HELD) {
        throw new BadRequestException(
          `Seat ${seat.seatNumber} is not in HELD status. Current status: ${seat.status}`,
        );
      }

      if (seat.heldByPassengerId !== passengerId) {
        throw new BadRequestException(`Seat ${seat.seatNumber} is held by a different passenger`);
      }

      // Check if hold has expired
      if (seat.heldUntil && new Date() > seat.heldUntil) {
        throw new BadRequestException(`Seat ${seat.seatNumber} hold has expired`);
      }

      // Business rule: Once CONFIRMED, seat cannot change state
      seat.status = SeatStatus.CONFIRMED;
      seat.confirmedByPassengerId = passengerId;
      seat.confirmedAt = new Date();
      seat.heldUntil = null; // Clear hold expiration

      const updatedSeat = await queryRunner.manager.save(seat);
      await queryRunner.commitTransaction();

      return updatedSeat;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Release a held seat (back to AVAILABLE)
   */
  async releaseSeat(seatId: string, passengerId: string): Promise<Seat> {
    validateUUID(seatId, 'seatId');
    validateUUID(passengerId, 'passengerId');
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction('SERIALIZABLE');

    try {
      const seat = await queryRunner.manager.findOne(Seat, {
        where: { id: seatId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!seat) {
        throw new NotFoundException(`Seat with ID ${seatId} not found`);
      }

      if (seat.status !== SeatStatus.HELD) {
        throw new BadRequestException(`Seat ${seat.seatNumber} is not in HELD status`);
      }

      if (seat.heldByPassengerId !== passengerId) {
        throw new BadRequestException(`Seat ${seat.seatNumber} is held by a different passenger`);
      }

      // Release the seat
      seat.status = SeatStatus.AVAILABLE;
      seat.heldByPassengerId = null;
      seat.heldUntil = null;

      const updatedSeat = await queryRunner.manager.save(seat);
      await queryRunner.commitTransaction();

      return updatedSeat;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Automatically release expired seat holds
   * Called by background worker
   * Also resets associated check-ins to IN_PROGRESS state
   */
  async releaseExpiredHolds(): Promise<number> {
    const now = new Date();

    console.log(`Releasing expired seat holds at ${now.toISOString()}`);

    // Find expired held seats with their passenger IDs
    const expiredSeats = await this.seatsRepository
      .createQueryBuilder('seat')
      .select(['seat.id', 'seat.heldByPassengerId'])
      .where('seat.status = :status', { status: SeatStatus.HELD })
      .andWhere('seat.heldUntil < :now', { now })
      .getMany();

    if (expiredSeats.length === 0) {
      return 0;
    }

    // Get the check-in repository
    const checkInRepository = this.dataSource.getRepository(CheckIn);

    // Reset check-ins associated with expired seats
    const seatIds = expiredSeats.map((seat) => seat.id);
    await checkInRepository
      .createQueryBuilder()
      .update(CheckIn)
      .set({
        seatId: () => 'NULL',
        status: CheckInStatus.IN_PROGRESS,
      })
      .where('seatId IN (:...seatIds)', { seatIds })
      .andWhere('status != :completed', { completed: CheckInStatus.COMPLETED })
      .execute();

    // Release the seats
    const result = await this.seatsRepository
      .createQueryBuilder()
      .update(Seat)
      .set({
        status: SeatStatus.AVAILABLE,
        heldByPassengerId: null,
        heldUntil: null,
      })
      .where('status = :status', { status: SeatStatus.HELD })
      .andWhere('heldUntil < :now', { now })
      .execute();

    return result.affected || 0;
  }
}
