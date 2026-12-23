import React from 'react';
import { Box, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ChatList from './ChatList';
import ChatInterface from './ChatInterface';

/**
 * Tata letak chat yang mengikuti ukuran layar.
 *
 * - Desktop/tablet lebar (≥ md): `children` dirender apa adanya, sehingga
 *   setiap halaman tetap memakai susunan daftar + percakapan berdampingan.
 * - Ponsel (< md): daftar percakapan dan isi percakapan tidak lagi ditumpuk
 *   dalam satu halaman panjang. Saat percakapan dibuka (`showDetail`), chat
 *   tampil layar penuh dengan header dan kolom ketik selalu terlihat, serta
 *   tombol kembali (`onBack`) ke daftar.
 *
 * @param {object} props
 * @param {boolean} props.showDetail percakapan sedang dibuka
 * @param {() => void} props.onBack kembali ke daftar percakapan
 * @param {(report: object) => void} props.onReportSelect dipanggil saat item daftar dipilih
 * @param {React.ReactNode} [props.mobileHeader] judul halaman di atas daftar (ponsel)
 * @param {React.ReactNode} props.children tata letak desktop
 */
export default function ResponsiveChat({ showDetail, onBack, onReportSelect, mobileHeader, children }) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  if (!isMobile) return children;

  if (showDetail) {
    return (
      <Box
        sx={{
          position: 'fixed',
          inset: 0,
          height: '100dvh',
          zIndex: theme.zIndex.drawer + 1,
          bgcolor: 'background.paper',
        }}
      >
        <ChatInterface onBack={onBack} />
      </Box>
    );
  }

  return (
    <>
      {mobileHeader}
      <ChatList onReportSelect={onReportSelect} />
    </>
  );
}
