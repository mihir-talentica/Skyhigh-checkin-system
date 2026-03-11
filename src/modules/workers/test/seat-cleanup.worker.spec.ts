import { Test, TestingModule } from '@nestjs/testing';
import { SeatCleanupWorker } from '../seat-cleanup.worker';
import { SeatsService } from '../../seats/seats.service';

describe('SeatCleanupWorker', () => {
  let worker: SeatCleanupWorker;
  let seatsService: SeatsService;

  const mockSeatsService = {
    releaseExpiredHolds: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SeatCleanupWorker,
        {
          provide: SeatsService,
          useValue: mockSeatsService,
        },
      ],
    }).compile();

    worker = module.get<SeatCleanupWorker>(SeatCleanupWorker);
    seatsService = module.get<SeatsService>(SeatsService);
    jest.clearAllMocks();
  });

  describe('handleSeatCleanup', () => {
    it('should call releaseExpiredHolds successfully', async () => {
      mockSeatsService.releaseExpiredHolds.mockResolvedValue(undefined);

      await worker.handleSeatCleanup();

      expect(seatsService.releaseExpiredHolds).toHaveBeenCalled();
    });

    it('should log when seats are released', async () => {
      mockSeatsService.releaseExpiredHolds.mockResolvedValue(3);
      const loggerSpy = jest.spyOn((worker as any).logger, 'log');

      await worker.handleSeatCleanup();

      expect(seatsService.releaseExpiredHolds).toHaveBeenCalled();
      expect(loggerSpy).toHaveBeenCalledWith('Released 3 expired seat holds');
    });

    it('should not log when no seats released', async () => {
      mockSeatsService.releaseExpiredHolds.mockResolvedValue(0);
      const loggerSpy = jest.spyOn((worker as any).logger, 'log');

      await worker.handleSeatCleanup();

      expect(seatsService.releaseExpiredHolds).toHaveBeenCalled();
      expect(loggerSpy).not.toHaveBeenCalled();
    });

    it('should handle errors during cleanup', async () => {
      const error = new Error('Database error');
      mockSeatsService.releaseExpiredHolds.mockRejectedValue(error);

      // Should not throw - error is caught and logged
      await expect(worker.handleSeatCleanup()).resolves.toBeUndefined();
      expect(seatsService.releaseExpiredHolds).toHaveBeenCalled();
    });

    it('should continue running even after errors', async () => {
      mockSeatsService.releaseExpiredHolds
        .mockRejectedValueOnce(new Error('First error'))
        .mockResolvedValueOnce(undefined);

      await worker.handleSeatCleanup();
      await worker.handleSeatCleanup();

      expect(seatsService.releaseExpiredHolds).toHaveBeenCalledTimes(2);
    });
  });
});
