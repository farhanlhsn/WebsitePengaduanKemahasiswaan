/**
 * Gaya sel kolom checkbox (pilih baris) untuk tabel `size="small"` dengan
 * `tableLayout: 'fixed'`.
 *
 * Jangan pakai `padding="checkbox"` di tabel seperti itu: untuk ukuran small,
 * MUI memberi sel tersebut `width: 24px` + padding `0 12px 0 16px`. Dengan
 * `box-sizing: border-box` (CssBaseline), padding 28px sudah melebihi lebar
 * kolom sehingga ruang isi menjadi 0 dan checkbox tumpah menimpa kolom di
 * sebelahnya. `width` di `sx` juga kalah oleh selector MUI yang lebih
 * spesifik. Karena itu sel memakai `padding="none"` dengan lebar sendiri.
 */
export const CHECKBOX_CELL_WIDTH = 52;

export const checkboxCellSx = {
  width: CHECKBOX_CELL_WIDTH,
  minWidth: CHECKBOX_CELL_WIDTH,
  px: 0,
  textAlign: 'center',
};
