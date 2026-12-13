import type { AdminSummary, AdminSummaryRepository } from './admin.types';

/**
 * Read-only aggregation for the admin dashboard.
 *
 * The counts are independent, so they run in parallel. `now` is injectable so
 * "upcoming" is deterministic in tests rather than racing the clock.
 */
export class AdminService {
  constructor(
    private readonly repository: AdminSummaryRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async summary(): Promise<AdminSummary> {
    const now = this.now();

    const [events, upcoming, seatsAvailable, bookings] = await Promise.all([
      this.repository.countEvents(),
      this.repository.countUpcoming(now),
      this.repository.sumSeats(),
      this.repository.countConfirmedBookings(),
    ]);

    return { events, upcoming, seatsAvailable, bookings };
  }
}
