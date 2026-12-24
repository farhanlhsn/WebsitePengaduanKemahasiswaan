/**
 * Tests for AdminDashboardServices.getAnalytics.
 *
 * Halaman Analitik dulu menghitung grafik dari halaman pertama daftar laporan
 * (limit 10), sehingga total & distribusi status salah begitu laporan > 10,
 * dan titik tren muncul dalam urutan laporan terbaru (sumbu waktu terbalik).
 * getAnalytics menghitung agregat di server untuk SEMUA laporan dalam rentang
 * dan scope admin, dengan tren yang terurut kronologis dan bucket kosong = 0.
 */

jest.mock('../../../src/utils/prisma', () => ({
  report: { groupBy: jest.fn(), findMany: jest.fn() },
}));
jest.mock('../../../src/services/adminGovernanceServices', () => ({
  getAccessibleCategoryIds: jest.fn(),
}));
jest.mock('../../../src/utils/logger', () => ({
  getLogger: () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn() }),
}));

const prisma = require('../../../src/utils/prisma');
const adminGovernanceServices = require('../../../src/services/adminGovernanceServices');
const service = require('../../../src/services/adminDashboardServices');

const SUPERADMIN = { userId: 1, role: 'SUPERADMIN' };
const ADMIN = { userId: 5, role: 'ADMIN' };

const NOW = new Date('2026-11-25T05:00:00.000Z'); // 12:00 WIB

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: NOW });
  prisma.report.groupBy.mockResolvedValue([]);
  prisma.report.findMany.mockResolvedValue([]);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('getAnalytics status counts', () => {
  test('counts every report in scope, not a single page', async () => {
    prisma.report.groupBy.mockResolvedValue([
      { status: 'PENDING', _count: 7 },
      { status: 'IN_PROGRESS', _count: 5 },
      { status: 'RESOLVED', _count: 9 },
      { status: 'REJECTED', _count: 3 },
    ]);

    const { status } = await service.getAnalytics(SUPERADMIN, { range: 'all' });

    expect(status).toEqual({
      total: 24,
      pending: 7,
      inReview: 0,
      inProgress: 5,
      resolved: 9,
      rejected: 3,
      canceled: 0,
    });
    const where = prisma.report.groupBy.mock.calls[0][0].where;
    expect(where).toEqual({ deletedAt: null });
  });

  test('limits non-"all" ranges by createdAt', async () => {
    await service.getAnalytics(SUPERADMIN, { range: '7d' });

    const where = prisma.report.groupBy.mock.calls[0][0].where;
    expect(where.createdAt.gte.toISOString()).toBe('2026-11-18T05:00:00.000Z');
    expect(prisma.report.findMany.mock.calls[0][0].where).toEqual(where);
  });

  test('scopes ADMIN to assigned categories', async () => {
    adminGovernanceServices.getAccessibleCategoryIds.mockResolvedValue([2, 4]);

    await service.getAnalytics(ADMIN, { range: 'all' });

    const where = prisma.report.groupBy.mock.calls[0][0].where;
    expect(where).toEqual({ deletedAt: null, categoryId: { in: [2, 4] } });
  });

  test('rejects an unknown range', async () => {
    await expect(service.getAnalytics(SUPERADMIN, { range: '1y' })).rejects.toThrow(/range/i);
  });
});

describe('getAnalytics trend', () => {
  test('"all" is monthly, chronological, and fills empty months with 0', async () => {
    // findMany is ordered by createdAt asc in the query; the service must
    // still produce sorted buckets regardless of input order.
    prisma.report.findMany.mockResolvedValue([
      { createdAt: new Date('2026-11-20T03:00:00.000Z') },
      { createdAt: new Date('2026-08-02T03:00:00.000Z') },
      { createdAt: new Date('2026-11-01T03:00:00.000Z') },
      { createdAt: new Date('2026-10-15T03:00:00.000Z') },
    ]);

    const { trend, bucket } = await service.getAnalytics(SUPERADMIN, { range: 'all', tzOffset: 420 });

    expect(bucket).toBe('month');
    expect(trend).toEqual([
      { period: '2026-08', count: 1 },
      { period: '2026-09', count: 0 },
      { period: '2026-10', count: 1 },
      { period: '2026-11', count: 2 },
    ]);
  });

  test('"all" with no reports returns an empty trend', async () => {
    const { trend } = await service.getAnalytics(SUPERADMIN, { range: 'all' });
    expect(trend).toEqual([]);
  });

  test('"7d" is daily and covers the whole range', async () => {
    prisma.report.findMany.mockResolvedValue([
      { createdAt: new Date('2026-11-24T10:00:00.000Z') },
      { createdAt: new Date('2026-11-19T01:00:00.000Z') },
    ]);

    const { trend, bucket } = await service.getAnalytics(SUPERADMIN, { range: '7d', tzOffset: 0 });

    expect(bucket).toBe('day');
    expect(trend.map((t) => t.period)).toEqual([
      '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21',
      '2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25',
    ]);
    expect(trend.find((t) => t.period === '2026-11-19').count).toBe(1);
    expect(trend.find((t) => t.period === '2026-11-24').count).toBe(1);
  });

  test('buckets use the client time zone (WIB report after 17:00 UTC is the next day)', async () => {
    prisma.report.findMany.mockResolvedValue([
      { createdAt: new Date('2026-11-23T18:30:00.000Z') }, // 24 Nov 01:30 WIB
    ]);

    const { trend } = await service.getAnalytics(SUPERADMIN, { range: '7d', tzOffset: 420 });

    expect(trend.find((t) => t.period === '2026-11-24').count).toBe(1);
    expect(trend.find((t) => t.period === '2026-11-23').count).toBe(0);
  });

  test('"24h" is hourly', async () => {
    prisma.report.findMany.mockResolvedValue([
      { createdAt: new Date('2026-11-25T04:15:00.000Z') },
    ]);

    const { trend, bucket } = await service.getAnalytics(SUPERADMIN, { range: '24h', tzOffset: 420 });

    expect(bucket).toBe('hour');
    expect(trend[0].period).toBe('2026-11-24T12');
    expect(trend[trend.length - 1].period).toBe('2026-11-25T12');
    expect(trend.find((t) => t.period === '2026-11-25T11').count).toBe(1);
  });
});
