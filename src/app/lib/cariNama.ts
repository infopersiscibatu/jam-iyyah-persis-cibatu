/**
 * Pencarian nama pada dropdown absensi kampus.
 *
 * Nama dosen/staf ditulis bebas oleh petugas ("Dr. Ahmad Fauzi, M.Pd."), jadi pencarian
 * dipecah per kata: setiap kata yang diketik harus muncul pada nama, tanpa memedulikan
 * huruf besar/kecil dan tanda baca. Mengetik "fauzi ahmad" tetap menemukan
 * "Dr. Ahmad Fauzi, M.Pd.".
 */

/** Bentuk minimal yang bisa dicari: punya nama. */
export type Bernama = { nama: string };

/** Rapikan menjadi kata-kata kecil tanpa tanda baca. */
export function kataKunci(cari: string): string[] {
  return String(cari ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\u00c0-\u024f]+/g, " ")
    .split(" ")
    .map((k) => k.trim())
    .filter(Boolean);
}

/** Nama yang dirapikan menjadi satu baris kata untuk perbandingan. */
const namaRapi = (nama: string): string =>
  String(nama ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\u00c0-\u024f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Saring daftar nama: semua kata pada pencarian harus ada di nama. */
export function saringNama<T extends Bernama>(daftar: readonly T[], cari: string): T[] {
  const kata = kataKunci(cari);
  if (kata.length === 0) return [...daftar];
  return daftar.filter((o) => {
    const nama = namaRapi(o.nama);
    return kata.every((k) => nama.includes(k));
  });
}
