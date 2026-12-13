/** Aggregate numbers for the admin dashboard. */
export interface AdminSummary {
  /** All events, including past ones. */
  events: number;
  /** Events that have not started yet. */
  upcoming: number;
  /** Seats currently available across every event. */
  seatsAvailable: number;
  /** Confirmed bookings only; cancellations are history, not demand. */
  bookings: number;
}

/** Persistence port for the summary. Implemented by Prisma, faked in unit tests. */
export interface AdminSummaryRepository {
  countEvents(): Promise<number>;
  countUpcoming(now: Date): Promise<number>;
  sumSeats(): Promise<number>;
  countConfirmedBookings(): Promise<number>;
}
