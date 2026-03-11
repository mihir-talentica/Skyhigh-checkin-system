import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
  OneToOne,
  OneToMany,
} from 'typeorm';
import { Flight } from '../flights/flight.entity';
import { Seat } from '../seats/seat.entity';
import { Baggage } from '../baggage/baggage.entity';
import { CheckInStatus } from '../../common/enums';

@Entity('check_ins')
@Index(['passengerId', 'flightId'], { unique: true })
export class CheckIn {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'passenger_id', type: 'uuid' })
  @Index()
  passengerId: string;

  @Column({ name: 'passenger_name', length: 255 })
  passengerName: string;

  @Column({ name: 'passenger_email', length: 255 })
  passengerEmail: string;

  @Column({ name: 'flight_id', type: 'uuid' })
  @Index()
  flightId: string;

  @ManyToOne(() => Flight, (flight) => flight.checkIns, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'flight_id' })
  flight: Flight;

  @Column({ name: 'seat_id', type: 'uuid', nullable: true })
  seatId: string;

  @OneToOne(() => Seat, (seat) => seat.checkIn, { nullable: true })
  @JoinColumn({ name: 'seat_id' })
  seat: Seat;

  @Column({
    type: 'enum',
    enum: CheckInStatus,
    default: CheckInStatus.IN_PROGRESS,
  })
  @Index()
  status: CheckInStatus;

  @Column({ name: 'checked_in_at', type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  checkedInAt: Date;

  @OneToMany(() => Baggage, (baggage) => baggage.checkIn)
  baggages: Baggage[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
