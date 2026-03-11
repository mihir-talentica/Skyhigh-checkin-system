import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { typeOrmConfig } from './config/typeorm.config';
import { FlightsModule } from './modules/flights/flights.module';
import { SeatsModule } from './modules/seats/seats.module';
import { CheckInModule } from './modules/check-in/check-in.module';
import { BaggageModule } from './modules/baggage/baggage.module';
import { WorkersModule } from './modules/workers/workers.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TypeOrmModule.forRoot(typeOrmConfig),
    ScheduleModule.forRoot(),
    FlightsModule,
    SeatsModule,
    CheckInModule,
    BaggageModule,
    WorkersModule,
  ],
})
export class AppModule {}
