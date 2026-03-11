import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  Index,
} from 'typeorm';
import { Seat } from '../seats/seat.entity';
import { CheckIn } from '../check-in/check-in.entity';

@Entity('flights')
@Index(['flightNumber', 'departureDate'], { unique: true })
export class Flight {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'flight_number', length: 10 })
  @Index()
  flightNumber: string;

  @Column({ type: 'date', name: 'departure_date' })
  departureDate: Date;

  @Column({ length: 100 })
  origin: string;

  @Column({ length: 100 })
  destination: string;

  @Column({ type: 'timestamp', name: 'departure_time' })
  departureTime: Date;

  @Column({ type: 'timestamp', name: 'check_in_opens_at' })
  checkInOpensAt: Date;

  @Column({ type: 'timestamp', name: 'check_in_closes_at' })
  checkInClosesAt: Date;

  @Column({ name: 'total_seats', default: 0 })
  totalSeats: number;

  @OneToMany(() => Seat, (seat) => seat.flight)
  seats: Seat[];

  @OneToMany(() => CheckIn, (checkIn) => checkIn.flight)
  checkIns: CheckIn[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
