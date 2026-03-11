import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  OneToOne,
} from 'typeorm';
import { CheckIn } from '../check-in/check-in.entity';
import { Payment } from './payment.entity';

@Entity('baggages')
export class Baggage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'check_in_id', type: 'uuid' })
  checkInId: string;

  @ManyToOne(() => CheckIn, (checkIn) => checkIn.baggages, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'check_in_id' })
  checkIn: CheckIn;

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  weight: number;

  @Column({ name: 'requires_payment', default: false })
  requiresPayment: boolean;

  @Column({ name: 'payment_amount', type: 'decimal', precision: 10, scale: 2, default: 0 })
  paymentAmount: number;

  @OneToOne(() => Payment, (payment) => payment.baggage, { nullable: true })
  payment: Payment;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
