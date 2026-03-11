import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Flight } from './flight.entity';
import { FlightsService } from './flights.service';
import { FlightsController } from './flights.controller';
import { Seat } from '../seats/seat.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Flight, Seat])],
  controllers: [FlightsController],
  providers: [FlightsService],
  exports: [FlightsService],
})
export class FlightsModule {}
