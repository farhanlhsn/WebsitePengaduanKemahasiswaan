const prisma = require('../utils/prisma');
const SoftDeleteHelper = require('../utils/softDelete');
const { isSuperAdmin } = require('../utils/rbac');
const adminGovernanceServices = require('./adminGovernanceServices');
const { getLogger } = require('../utils/logger');

const log = getLogger('admin-dashboard:service');

class AdminDashboardServices {
  async resolveScope(user) {
    if (isSuperAdmin(user)) {
      return { type: 'GLOBAL', categoryIds: null, categoryFilter: {} };
    }
    const categoryIds = await adminGovernanceServices.getAccessibleCategoryIds(user);
    return {
      type: 'CATEGORY',
      categoryIds: categoryIds || [],
      categoryFilter: categoryIds?.length ? { categoryId: { in: categoryIds } } : { categoryId: -1 },
    };
  }

  /**
   * Get comprehensive dashboard statistics for admin
   */
  async getDashboardStats(user) {
    try {
      const scope = await this.resolveScope(user);

      const [
        usersStats,
        reportsStats,
        categoriesStats,
        recentReports,
        recentUsers,
        recentAuditLogs,
        reportsTrend
      ] = await Promise.all([
        this.getUsersStats(user, scope),
        this.getReportsStats(scope),
        this.getCategoriesStats(scope),
        this.getRecentReports(5, scope),
        isSuperAdmin(user) ? this.getRecentUsers(5) : Promise.resolve([]),
        isSuperAdmin(user) ? this.getRecentAuditLogs(10) : Promise.resolve([]),
        this.getReportsTrend(7, scope)
      ]);

      const stats = {
        users: usersStats,
        reports: reportsStats,
        categories: categoriesStats,
        recent: {
          reports: recentReports,
          users: recentUsers,
          auditLogs: recentAuditLogs
        },
        trends: {
          reports: reportsTrend
        },
        scope: {
          type: scope.type,
          categoryIds: scope.type === 'GLOBAL' ? [] : scope.categoryIds,
        },
        timestamp: new Date().toISOString()
      };

      log.info('getDashboardStats success', { scope: scope.type });
      return stats;
    } catch (error) {
      log.error('getDashboardStats failed', { error: error.message });
      throw new Error(`Failed to get dashboard stats: ${error.message}`);
    }
  }

  /**
   * Get users statistics
   */
  async getUsersStats(user, scope) {
    try {
      // Audit B5: statistik pengguna global adalah domain SUPERADMIN.
      // ADMIN kategori tidak mengelola direktori user, jadi tidak boleh
      // melihat agregatnya (bocor di luar scope assignment).
      if (!isSuperAdmin(user)) return null;

      const [total, deleted, verified, mahasiswa, admin] = await Promise.all([
        SoftDeleteHelper.count(prisma.user),
        SoftDeleteHelper.count(prisma.user, {}, true),
        SoftDeleteHelper.count(prisma.user, { where: { isVerified: true } }),
        SoftDeleteHelper.count(prisma.user, { where: { role: 'MAHASISWA' } }),
        SoftDeleteHelper.count(prisma.user, { where: { role: 'ADMIN' } })
      ]);

      return {
        total,
        deleted: deleted - total,
        active: total,
        verified,
        unverified: total - verified,
        byRole: {
          mahasiswa,
          admin
        }
      };
    } catch (error) {
      log.error('getUsersStats failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Get reports statistics
   */
  async getReportsStats(scope) {
    try {
      const reportWhere = { deletedAt: null, ...scope.categoryFilter };
      const [total, deleted, byStatus] = await Promise.all([
        SoftDeleteHelper.count(prisma.report, { where: scope.categoryFilter }),
        SoftDeleteHelper.count(prisma.report, { where: scope.categoryFilter }, true),
        prisma.report.groupBy({
          by: ['status'],
          where: reportWhere,
          _count: true
        })
      ]);

      const statusCounts = byStatus.reduce((acc, item) => {
        acc[item.status.toLowerCase()] = item._count;
        return acc;
      }, {});

      return {
        total,
        deleted: deleted - total,
        active: total,
        pending: statusCounts.pending || 0,
        inReview: statusCounts.in_review || 0,
        inProgress: statusCounts.in_progress || 0,
        resolved: statusCounts.resolved || 0,
        rejected: statusCounts.rejected || 0,
        canceled: statusCounts.canceled || 0
      };
    } catch (error) {
      log.error('getReportsStats failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Get categories statistics
   */
  async getCategoriesStats(scope) {
    try {
      const categoryWhere = scope.type === 'GLOBAL'
        ? { deletedAt: null }
        : { deletedAt: null, id: { in: scope.categoryIds } };

      const [total, deleted, withReportCounts] = await Promise.all([
        prisma.category.count({ where: categoryWhere }),
        scope.type === 'GLOBAL'
          ? SoftDeleteHelper.count(prisma.category, {}, true)
          : Promise.resolve(0),
        prisma.category.findMany({
          where: categoryWhere,
          select: {
            id: true,
            name: true,
            _count: {
              select: {
                reports: {
                  where: { deletedAt: null, ...scope.categoryFilter }
                }
              }
            }
          },
          orderBy: {
            reports: {
              _count: 'desc'
            }
          },
          take: 5
        })
      ]);

      const topCategories = withReportCounts.map(cat => ({
        id: cat.id,
        name: cat.name,
        reportCount: cat._count.reports
      }));

      return {
        total,
        deleted: deleted - total,
        active: total,
        topCategories
      };
    } catch (error) {
      log.error('getCategoriesStats failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Get recent reports
   */
  async getRecentReports(limit = 5, scope = { categoryFilter: {} }) {
    try {
      const reports = await SoftDeleteHelper.findMany(
        prisma.report,
        {
          where: scope.categoryFilter,
          select: {
            id: true,
            registrationNumber: true,
            title: true,
            status: true,
            createdAt: true,
            // Required for anonymity masking in the controller.
            isAnonymous: true,
            userId: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true
              }
            },
            category: {
              select: {
                id: true,
                name: true
              }
            }
          },
          orderBy: { createdAt: 'desc' },
          take: limit
        }
      );

      return reports;
    } catch (error) {
      log.error('getRecentReports failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Get recent users
   */
  async getRecentUsers(limit = 5) {
    try {
      const users = await SoftDeleteHelper.findMany(
        prisma.user,
        {
          select: {
            id: true,
            name: true,
            email: true,
            nim: true,
            role: true,
            isVerified: true,
            createdAt: true
          },
          orderBy: { createdAt: 'desc' },
          take: limit
        }
      );

      return users;
    } catch (error) {
      log.error('getRecentUsers failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Get recent audit logs
   */
  async getRecentAuditLogs(limit = 10) {
    try {
      const logs = await prisma.auditLog.findMany({
        take: limit,
        orderBy: { createdAt: 'desc' }
      });

      return logs;
    } catch (error) {
      log.error('getRecentAuditLogs failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Get reports trend (count per day for the last N days)
   */
  async getReportsTrend(days = 7, scope = { categoryFilter: {} }) {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      startDate.setHours(0, 0, 0, 0);

      const reports = await prisma.report.findMany({
        where: {
          createdAt: { gte: startDate },
          deletedAt: null,
          ...scope.categoryFilter,
        },
        select: {
          createdAt: true
        }
      });

      // Group by date
      const trendMap = {};
      for (let i = 0; i < days; i++) {
        const date = new Date(startDate);
        date.setDate(date.getDate() + i);
        const dateKey = date.toISOString().split('T')[0];
        trendMap[dateKey] = 0;
      }

      reports.forEach(report => {
        const dateKey = new Date(report.createdAt).toISOString().split('T')[0];
        if (trendMap[dateKey] !== undefined) {
          trendMap[dateKey]++;
        }
      });

      // Convert to array format
      const trend = Object.entries(trendMap).map(([date, count]) => ({
        date,
        count
      }));

      return trend;
    } catch (error) {
      log.error('getReportsTrend failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Agregat untuk halaman Analitik: distribusi status dan tren jumlah laporan
   * untuk SELURUH laporan dalam rentang waktu & scope admin (bukan hanya satu
   * halaman daftar). Tren selalu terurut kronologis, bucket kosong bernilai 0.
   *
   * @param {object} user
   * @param {object} options
   * @param {'24h'|'7d'|'30d'|'all'} options.range
   * @param {number} options.tzOffset menit yang ditambahkan ke UTC untuk
   *   mendapatkan waktu lokal klien (WIB = 420), agar bucket hari/bulan
   *   mengikuti kalender pengguna.
   */
  async getAnalytics(user, { range = 'all', tzOffset = 0 } = {}) {
    const config = ANALYTICS_RANGES[range];
    if (!config) {
      throw new Error(`Invalid analytics range: ${range}`);
    }

    try {
      const scope = await this.resolveScope(user);
      const since = config.hours === null
        ? null
        : new Date(Date.now() - config.hours * 60 * 60 * 1000);
      const where = {
        deletedAt: null,
        ...scope.categoryFilter,
        ...(since ? { createdAt: { gte: since } } : {}),
      };

      const [grouped, rows] = await Promise.all([
        prisma.report.groupBy({ by: ['status'], where, _count: true }),
        prisma.report.findMany({ where, select: { createdAt: true }, orderBy: { createdAt: 'asc' } }),
      ]);

      const counts = grouped.reduce((acc, item) => {
        acc[item.status] = item._count;
        return acc;
      }, {});
      const status = {
        pending: counts.PENDING || 0,
        inReview: counts.IN_REVIEW || 0,
        inProgress: counts.IN_PROGRESS || 0,
        resolved: counts.RESOLVED || 0,
        rejected: counts.REJECTED || 0,
        canceled: counts.CANCELED || 0,
      };
      status.total = Object.values(status).reduce((sum, n) => sum + n, 0);

      const trend = buildTrend(rows.map((r) => r.createdAt), {
        bucket: config.bucket,
        since,
        tzOffset,
      });

      log.info('getAnalytics success', { scope: scope.type, range });
      return { range, bucket: config.bucket, status, trend };
    } catch (error) {
      log.error('getAnalytics failed', { error: error.message });
      throw error;
    }
  }
}

const ANALYTICS_RANGES = {
  '24h': { hours: 24, bucket: 'hour' },
  '7d': { hours: 24 * 7, bucket: 'day' },
  '30d': { hours: 24 * 30, bucket: 'day' },
  all: { hours: null, bucket: 'month' },
};

// Tanggal digeser ke waktu lokal klien lalu dibaca dengan getter UTC, sehingga
// komponen tahun/bulan/hari/jam = kalender lokal tanpa bergantung TZ server.
const toLocal = (date, tzOffset) => new Date(new Date(date).getTime() + tzOffset * 60 * 1000);

const pad = (n) => String(n).padStart(2, '0');

const bucketKey = (local, bucket) => {
  const ym = `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}`;
  if (bucket === 'month') return ym;
  const ymd = `${ym}-${pad(local.getUTCDate())}`;
  if (bucket === 'day') return ymd;
  return `${ymd}T${pad(local.getUTCHours())}`;
};

const floorToBucket = (local, bucket) => {
  const d = new Date(local);
  if (bucket === 'month') d.setUTCDate(1);
  if (bucket !== 'hour') d.setUTCHours(0);
  d.setUTCMinutes(0, 0, 0);
  return d;
};

const nextBucket = (d, bucket) => {
  if (bucket === 'month') d.setUTCMonth(d.getUTCMonth() + 1);
  else if (bucket === 'day') d.setUTCDate(d.getUTCDate() + 1);
  else d.setUTCHours(d.getUTCHours() + 1);
};

function buildTrend(dates, { bucket, since, tzOffset }) {
  const localDates = dates.map((d) => toLocal(d, tzOffset));
  let start;
  if (since) {
    start = toLocal(since, tzOffset);
  } else if (localDates.length > 0) {
    start = localDates.reduce((min, d) => (d < min ? d : min));
  } else {
    return [];
  }

  const counts = new Map();
  const end = floorToBucket(toLocal(new Date(), tzOffset), bucket);
  for (let cursor = floorToBucket(start, bucket); cursor <= end; nextBucket(cursor, bucket)) {
    counts.set(bucketKey(cursor, bucket), 0);
  }
  localDates.forEach((d) => {
    const key = bucketKey(d, bucket);
    if (counts.has(key)) counts.set(key, counts.get(key) + 1);
  });

  return Array.from(counts, ([period, count]) => ({ period, count }));
}

module.exports = new AdminDashboardServices();


