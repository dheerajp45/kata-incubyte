import { prisma } from '../../lib/prisma';
import type { AdminSummaryRepository } from './admin.types';

/** Prisma implementation of the admin summary port. */
export class PrismaAdminRepository implements AdminSummaryRepository {
  countEvents(): Promise<number> {
    return prisma.event.count();
  }

  countUpcoming(now: Date): Promise<number> {
    return prisma.event.count({ where: { eventDate: { gt: now } } });
  }

  async sumSeats(): Promise<number> {
    const aggregate = await prisma.event.aggregate({ _sum: { seatsAvailable: true } });
    return aggregate._sum.seatsAvailable ?? 0;
  }

  countConfirmedBookings(): Promise<number> {
    return prisma.booking.count({ where: { status: 'CONFIRMED' } });
  }
}
