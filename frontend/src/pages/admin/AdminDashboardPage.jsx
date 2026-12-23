import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Box, Grid, Fade, Alert } from '@mui/material';
import { useOutletContext } from 'react-router-dom';
import useUserStore from '../../stores/userStore';
import useCategoryStore from '../../stores/categoryStore';
import { getAdminDashboardStats } from '../../services/api';
import AdminDashboardStats from '../../components/admin/AdminDashboardStats';
import StatusChart from '../../components/dashboard/StatusChart';
import AdminSectionHeader from './AdminSectionHeader';
import { STATUS_CONFIG } from '../../utils/statusConfig';

const AdminDashboardPage = () => {
  const { onMobileMenuClick } = useOutletContext() ?? {};
  const { loading: userLoading, error: userError, getAllUsers } = useUserStore();
  const { getCategories } = useCategoryStore();

  const [dashboardStats, setDashboardStats] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setDashboardLoading(true);
      const [stats] = await Promise.all([
        getAdminDashboardStats(),
        getAllUsers(true),
        getCategories(),
      ]);
      setDashboardStats(stats);
    } catch (e) {
      console.error('Failed to load dashboard data:', e);
    } finally {
      setDashboardLoading(false);
    }
  }, [getAllUsers, getCategories]);

  useEffect(() => { refresh(); }, [refresh]);

  // Jumlah per status dari agregat server (semua laporan dalam scope admin),
  // bukan dari halaman pertama daftar laporan yang hanya berisi 10 item.
  // Label & warna status terpusat di utils/statusConfig.
  const chartData = useMemo(() => {
    const counts = dashboardStats?.reports ?? {};
    return [
      { name: STATUS_CONFIG.PENDING.label, value: counts.pending ?? 0, color: STATUS_CONFIG.PENDING.color },
      { name: STATUS_CONFIG.IN_REVIEW.label, value: counts.inReview ?? 0, color: STATUS_CONFIG.IN_REVIEW.color },
      { name: STATUS_CONFIG.IN_PROGRESS.label, value: counts.inProgress ?? 0, color: STATUS_CONFIG.IN_PROGRESS.color },
      { name: STATUS_CONFIG.RESOLVED.label, value: counts.resolved ?? 0, color: STATUS_CONFIG.RESOLVED.color },
      { name: STATUS_CONFIG.REJECTED.label, value: counts.rejected ?? 0, color: STATUS_CONFIG.REJECTED.color },
      { name: STATUS_CONFIG.CANCELED.label, value: counts.canceled ?? 0, color: STATUS_CONFIG.CANCELED.color },
    ].filter((it) => it.value > 0);
  }, [dashboardStats]);

  return (
    <Fade in timeout={300}>
      <Box>
        <AdminSectionHeader
          title="Dasbor"
          subtitle="Ringkasan sistem dan statistik keseluruhan"
          onMobileMenuClick={onMobileMenuClick}
          onRefresh={refresh}
        />
        <AdminDashboardStats
          dashboardStats={dashboardStats}
          loading={dashboardLoading || userLoading}
        />
        <Grid container spacing={3} sx={{ mt: 2 }}>
          <Grid size={{ xs: 12 }} sx={{ '@media (min-width: 1920px)': { minHeight: 500 } }}>
            <StatusChart data={chartData} />
          </Grid>
        </Grid>
        {userError && (
          <Alert severity="error" sx={{ mt: 3, borderRadius: 2 }}>
            {userError}
          </Alert>
        )}
      </Box>
    </Fade>
  );
};

export default AdminDashboardPage;
