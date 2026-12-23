import React from 'react';
import { Chip, Box } from '@mui/material';
import { styled, alpha, keyframes } from '@mui/material/styles';
import {
  CheckCircle, HourglassEmpty, Pending, Error, Cancel, Visibility
} from '@mui/icons-material';
import { STATUS_CONFIG } from '../../utils/statusConfig';

// Ikon tetap lokal di badge; label & warna berasal dari konfigurasi terpusat.
const STATUS_ICONS = {
  PENDING: <Pending />,
  IN_REVIEW: <Visibility />,
  IN_PROGRESS: <HourglassEmpty />,
  RESOLVED: <CheckCircle />,
  ACTIVE: <CheckCircle />,
  DELETED: <Cancel />,
  REJECTED: <Error />,
  CANCELED: <Cancel />,
};

// Keyframes dibuat lewat keyframes() agar namanya unik per warna. Sebelumnya
// '@keyframes pulse' ditulis langsung di objek gaya sehingga menjadi aturan
// global bernama sama untuk semua badge: warna badge yang dirender terakhir
// (mis. hijau "Selesai") dipakai oleh semua badge yang berdenyut.
const pulseFor = (color) => keyframes`
  0% { box-shadow: 0 0 0 0 ${alpha(color, 0.7)}; }
  70% { box-shadow: 0 0 0 10px ${alpha(color, 0)}; }
  100% { box-shadow: 0 0 0 0 ${alpha(color, 0)}; }
`;

const StyledStatusBadge = styled(Chip, {
  shouldForwardProp: (prop) => prop !== 'pulse',
})(({ statuscolor, pulse }) => ({
  borderRadius: 20,
  fontWeight: 600,
  fontSize: '0.875rem',
  height: 32,
  padding: '0 8px',
  border: `2px solid ${statuscolor}`,
  backgroundColor: alpha(statuscolor, 0.1),
  color: statuscolor,
  
  '& .MuiChip-icon': {
    fontSize: '1rem',
    color: statuscolor,
  },
  
  '& .MuiChip-label': {
    padding: '0 8px',
  },

  // size="small" dulu diabaikan (tetap 32px, teks 14px) sehingga badge
  // terpangkas "Menung…" di kolom tabel. Ukuran small kini benar-benar ringkas.
  '&.MuiChip-sizeSmall': {
    height: 24,
    fontSize: '0.75rem',
    padding: '0 2px',
    borderWidth: 1.5,
    '& .MuiChip-icon': { fontSize: '0.875rem', marginLeft: 6, marginRight: -2 },
    '& .MuiChip-label': { padding: '0 8px 0 6px' },
  },
  
  // Denyut hanya untuk status Menunggu. Dulu ditentukan dari warna, padahal
  // Menunggu dan Diproses sama-sama oranye sehingga Diproses ikut berdenyut.
  animation: pulse ? `${pulseFor(statuscolor)} 2s infinite` : 'none',
  '@media (prefers-reduced-motion: reduce)': {
    animation: 'none',
  },
}));

const StatusBadge = ({ status, size = 'medium', showIcon = true, ...props }) => {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.PENDING;
  const icon = STATUS_ICONS[status] || STATUS_ICONS.PENDING;
  
  return (
    <StyledStatusBadge
      label={config.label}
      icon={showIcon ? icon : undefined}
      statuscolor={config.color}
      pulse={status === 'PENDING'}
      size={size}
      {...props}
    />
  );
};

export default StatusBadge;