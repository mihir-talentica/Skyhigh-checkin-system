import { Module } from '@nestjs/common';
import { SeatCleanupWorker } from './seat-cleanup.worker';
import { SeatsModule } from '../seats/seats.module';

@Module({
  imports: [SeatsModule],
  providers: [SeatCleanupWorker],
})
export class WorkersModule {}
