import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CheckIn } from './check-in.entity';
import { CheckInService } from './check-in.service';
import { CheckInController } from './check-in.controller';
import { SeatsModule } from '../seats/seats.module';
import { BaggageModule } from '../baggage/baggage.module';

@Module({
  imports: [TypeOrmModule.forFeature([CheckIn]), SeatsModule, BaggageModule],
  controllers: [CheckInController],
  providers: [CheckInService],
  exports: [CheckInService],
})
export class CheckInModule {}
