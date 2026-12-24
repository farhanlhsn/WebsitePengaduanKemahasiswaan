import React from 'react';
import { Typography } from '@mui/material';

/**
 * Menampilkan alamat email yang turun baris di titik yang wajar.
 *
 * Sel tabel umumnya memakai `overflowWrap: 'anywhere'`, sehingga email
 * panjang terpotong di sembarang huruf (mis. "…bunghatta.ac.i" / "d").
 * Komponen ini memotong sebelum "@", sehingga email turun baris menjadi
 * "nama.pengguna" / "@domain". Domain dibungkus inline-block agar tetap utuh
 * selama muat; titik potong di dalamnya (sebelum tiap ".") baru dipakai bila
 * domain sendiri lebih lebar dari kolom, mis. "@student.bunghatta" / ".ac.id".
 * Tanpa pembungkus itu browser memilih titik potong terakhir yang muat dan
 * menyisakan ".id" sendirian di baris kedua.
 * `text-wrap: balance` membuat potongan di dalam domain seimbang
 * (bukan "@student.bunghatta.ac" / ".id").
 *
 * Props selain `email` diteruskan ke Typography (default: mewarisi gaya induk).
 */
export default function EmailText({ email, sx, ...typographyProps }) {
  if (!email) return '-';

  const at = email.lastIndexOf('@');
  if (at <= 0) {
    return (
      <Typography component="span" variant="inherit" {...typographyProps} sx={{ overflowWrap: 'anywhere', ...sx }}>
        {email}
      </Typography>
    );
  }

  return (
    <Typography
      component="span"
      variant="inherit"
      {...typographyProps}
      sx={{ wordBreak: 'normal', overflowWrap: 'break-word', ...sx }}
    >
      {email.slice(0, at)}
      <wbr />
      <span style={{ display: 'inline-block', maxWidth: '100%', textWrap: 'balance' }}>
        {email.slice(at).split(/(?=\.)/).map((part, i) => (
          <React.Fragment key={i}>
            {i > 0 && <wbr />}
            {part}
          </React.Fragment>
        ))}
      </span>
    </Typography>
  );
}
