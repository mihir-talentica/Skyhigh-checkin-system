import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
  VersionColumn,
  OneToOne,
} from 'typeorm';
import { Flight } from '../flights/flight.entity';
import { SeatStatus } from '../../common/enums';
import { CheckIn } from '../check-in/check-in.entity';

@Entity('seats')
@Index(['flightId', 'seatNumber'], { unique: true })
@Index(['status', 'heldUntil'])
export class Seat {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'flight_id', type: 'uuid' })
  @Index()
  flightId: string;

  @ManyToOne(() => Flight, (flight) => flight.seats, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'flight_id' })
  flight: Flight;

  @Column({ name: 'seat_number', length: 10 })
  seatNumber: string;

  @Column({ length: 20 })
  row: string;

  @Column({ length: 20 })
  column: string;

  @Column({ length: 20, default: 'ECONOMY' })
  class: string;

  @Column({
    type: 'enum',
    enum: SeatStatus,
    default: SeatStatus.AVAILABLE,
  })
  @Index()
  status: SeatStatus;

  @Column({ name: 'held_by_passenger_id', type: 'uuid', nullable: true })
  @Index()
  heldByPassengerId: string | null;

  @Column({ name: 'held_until', type: 'timestamp', nullable: true })
  @Index()
  heldUntil: Date | null;

  @Column({ name: 'confirmed_by_passenger_id', type: 'uuid', nullable: true })
  confirmedByPassengerId: string | null;

  @Column({ name: 'confirmed_at', type: 'timestamp', nullable: true })
  confirmedAt: Date | null;

  @OneToOne(() => CheckIn, (checkIn) => checkIn.seat)
  checkIn: CheckIn;

  // Optimistic locking to prevent race conditions
  @VersionColumn()
  version: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
