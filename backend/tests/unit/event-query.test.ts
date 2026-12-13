import { buildEventWhere } from '../../src/modules/events/events.repository';

const NOW = new Date('2026-06-01T00:00:00.000Z');

describe('buildEventWhere', () => {
  it('excludes events that have already started by default', () => {
    expect(buildEventWhere({}, NOW)).toEqual({ eventDate: { gt: NOW } });
  });

  it('searches name or venue, case-insensitively', () => {
    const where = buildEventWhere({ q: 'gala' }, NOW);

    expect(where.OR).toEqual([
      { name: { contains: 'gala', mode: 'insensitive' } },
      { venue: { contains: 'gala', mode: 'insensitive' } },
    ]);
  });

  it('combines category, date range and price range', () => {
    const from = new Date('2026-07-01T00:00:00.000Z');
    const to = new Date('2026-08-01T00:00:00.000Z');

    const where = buildEventWhere(
      { category: 'CONCERT', from, to, minPrice: 20, maxPrice: 80 },
      NOW,
    );

    expect(where).toMatchObject({
      category: 'CONCERT',
      eventDate: { gt: NOW, gte: from, lte: to },
      ticketPrice: { gte: 20, lte: 80 },
    });
  });

  it('supports open-ended ranges', () => {
    const from = new Date('2026-07-01T00:00:00.000Z');

    const where = buildEventWhere({ from, minPrice: 10 }, NOW);

    expect(where.eventDate).toEqual({ gt: NOW, gte: from });
    expect(where.ticketPrice).toEqual({ gte: 10 });
  });
});
