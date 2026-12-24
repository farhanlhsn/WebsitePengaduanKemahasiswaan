import React, { useMemo } from 'react';
import { Box, Paper, Typography, Grid, LinearProgress, Skeleton } from '@mui/material';
import { People, VerifiedUser, HourglassEmpty, AdminPanelSettings, School } from '@mui/icons-material';
import { alpha, useTheme } from '@mui/material/styles';

/**
 * Ringkasan akun untuk halaman Manajemen Pengguna.
 *
 * `users` berasal dari getAllUsers(true), jadi juga memuat akun yang sudah
 * dihapus (soft delete, `deletedAt` terisi). Statistik dihitung dari akun
 * yang masih aktif; jumlah akun terhapus ditampilkan terpisah.
 */
const UserStatistics = ({ users = [], loading = false }) => {
  const theme = useTheme();

  const stats = useMemo(() => {
    const active = users.filter((u) => !u.deletedAt);
    return {
      total: active.length,
      deleted: users.length - active.length,
      verified: active.filter((u) => u.isVerified).length,
      unverified: active.filter((u) => !u.isVerified).length,
      students: active.filter((u) => u.role === 'MAHASISWA').length,
      admins: active.filter((u) => u.role === 'ADMIN' || u.role === 'SUPERADMIN').length,
    };
  }, [users]);

  const pct = (n) => (stats.total > 0 ? (n / stats.total) * 100 : 0);

  const cardSx = (color) => ({
    p: { xs: 2, sm: 2.5 },
    height: '100%',
    borderRadius: 3,
    border: `1px solid ${alpha(color, 0.14)}`,
    background: `linear-gradient(135deg, ${alpha(color, 0.06)}, ${alpha(color, 0.015)})`,
    boxShadow: 'none',
    display: 'flex',
    flexDirection: 'column',
  });

  const IconBadge = ({ color, children }) => (
    <Box
      sx={{
        width: 44,
        height: 44,
        flexShrink: 0,
        borderRadius: 2,
        bgcolor: alpha(color, 0.12),
        color,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {children}
    </Box>
  );

  const StatCard = ({ title, value, icon, color, subtitle }) => (
    <Paper sx={cardSx(color)}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" color="text.secondary" fontWeight={600}>
            {title}
          </Typography>
          <Typography variant="h3" fontWeight={800} sx={{ color, lineHeight: 1.1, mt: 0.5, fontSize: { xs: '2rem', sm: '2.4rem' } }}>
            {value}
          </Typography>
        </Box>
        <IconBadge color={color}>{icon}</IconBadge>
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ mt: 'auto', pt: 1.5 }}>
        {subtitle}
      </Typography>
    </Paper>
  );

  const RoleRow = ({ icon, label, value, color }) => (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.75 }}>
        <Box sx={{ color, display: 'flex' }}>{icon}</Box>
        <Typography variant="body2" fontWeight={600} sx={{ flex: 1 }}>
          {label}
        </Typography>
        <Typography variant="body2" fontWeight={700}>
          {value}
        </Typography>
      </Box>
      <LinearProgress
        variant="determinate"
        value={pct(value)}
        sx={{
          height: 6,
          borderRadius: 3,
          bgcolor: alpha(color, 0.12),
          '& .MuiLinearProgress-bar': { bgcolor: color, borderRadius: 3 },
        }}
      />
    </Box>
  );

  const gridItem = { xs: 12, sm: 6, lg: 3 };

  if (loading && users.length === 0) {
    return (
      <Grid container spacing={{ xs: 2, md: 3 }} sx={{ mb: 3 }}>
        {[...Array(4)].map((_, index) => (
          <Grid size={gridItem} key={index}>
            <Skeleton variant="rounded" height={132} sx={{ borderRadius: 3 }} />
          </Grid>
        ))}
      </Grid>
    );
  }

  const { primary, success, warning, secondary } = theme.palette;

  return (
    <Grid container spacing={{ xs: 2, md: 3 }} sx={{ mb: 3 }}>
      <Grid size={gridItem}>
        <StatCard
          title="Total Pengguna"
          value={stats.total}
          icon={<People />}
          color={primary.main}
          subtitle={stats.deleted > 0 ? `Akun aktif · ${stats.deleted} dihapus` : 'Akun aktif'}
        />
      </Grid>

      <Grid size={gridItem}>
        <StatCard
          title="Terverifikasi"
          value={stats.verified}
          icon={<VerifiedUser />}
          color={success.main}
          subtitle={`${Math.round(pct(stats.verified))}% dari seluruh akun`}
        />
      </Grid>

      <Grid size={gridItem}>
        <StatCard
          title="Belum Terverifikasi"
          value={stats.unverified}
          icon={<HourglassEmpty />}
          color={warning.main}
          subtitle="Menunggu verifikasi KTM"
        />
      </Grid>

      <Grid size={gridItem}>
        <Paper sx={cardSx(secondary.main)}>
          <Typography variant="body2" color="text.secondary" fontWeight={600} sx={{ mb: 1.5 }}>
            Distribusi Peran
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <RoleRow icon={<School fontSize="small" />} label="Mahasiswa" value={stats.students} color={primary.main} />
            <RoleRow icon={<AdminPanelSettings fontSize="small" />} label="Admin" value={stats.admins} color={secondary.main} />
          </Box>
        </Paper>
      </Grid>
    </Grid>
  );
};

export default UserStatistics;
