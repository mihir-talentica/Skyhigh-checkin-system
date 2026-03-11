import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { SeatsService } from '../seats/seats.service';

@Injectable()
export class SeatCleanupWorker {
  private readonly logger = new Logger(SeatCleanupWorker.name);

  constructor(private readonly seatsService: SeatsService) {}

  /**
   * Runs every 10 seconds to release expired seat holds
   * This ensures seats are automatically released after 2 minutes
   */
  @Cron(CronExpression.EVERY_10_SECONDS)
  async handleSeatCleanup() {
    try {
      const releasedCount = await this.seatsService.releaseExpiredHolds();
      if (releasedCount > 0) {
        this.logger.log(`Released ${releasedCount} expired seat holds`);
      }
    } catch (error) {
      this.logger.error('Error releasing expired seat holds', error.stack);
    }
  }
}
