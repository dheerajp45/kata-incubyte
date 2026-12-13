import { describe, expect, it, vi } from 'vitest';
import { AdminService } from '../../src/modules/admin/admin.service';
import type { AdminSummaryRepository } from '../../src/modules/admin/admin.types';

function fakeRepository(): AdminSummaryRepository & {
  countEvents: ReturnType<typeof vi.fn>;
  countUpcoming: ReturnType<typeof vi.fn>;
  sumSeats: ReturnType<typeof vi.fn>;
  countConfirmedBookings: ReturnType<typeof vi.fn>;
} {
  return {
    countEvents: vi.fn().mockResolvedValue(12),
    countUpcoming: vi.fn().mockResolvedValue(8),
    sumSeats: vi.fn().mockResolvedValue(340),
    countConfirmedBookings: vi.fn().mockResolvedValue(57),
  };
}

describe('AdminService', () => {
  it('combines the four counts into one summary', async () => {
    const repository = fakeRepository();
    const service = new AdminService(repository);

    await expect(service.summary()).resolves.toEqual({
      events: 12,
      upcoming: 8,
      seatsAvailable: 340,
      bookings: 57,
    });
  });

  it('counts upcoming events against a single injected clock', async () => {
    const repository = fakeRepository();
    const now = new Date('2026-12-13T09:00:00.000Z');
    const service = new AdminService(repository, () => now);

    await service.summary();

    expect(repository.countUpcoming).toHaveBeenCalledWith(now);
  });

  it('reports zeroes instead of guessing when the catalogue is empty', async () => {
    const repository = fakeRepository();
    repository.countEvents.mockResolvedValue(0);
    repository.countUpcoming.mockResolvedValue(0);
    repository.sumSeats.mockResolvedValue(0);
    repository.countConfirmedBookings.mockResolvedValue(0);
    const service = new AdminService(repository);

    await expect(service.summary()).resolves.toEqual({
      events: 0,
      upcoming: 0,
      seatsAvailable: 0,
      bookings: 0,
    });
  });
});
