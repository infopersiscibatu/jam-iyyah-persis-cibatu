// @ts-nocheck
/**
 * Menghapus seorang peserta didik beserta seluruh jejaknya.
 *
 * Menghapus baris `santri` saja sudah memicu `on delete cascade` pada tabel
 * tagihan, pembayaran, nilai, dan setoran tahfidz. Namun di database yang
 * skemanya sudah berjalan lama, sebagaimana dipakai bersama portal wali dan
 * panel Tata Usaha, tidak semua kaitan itu dapat dipastikan masih memakai
 * cascade. Kalau satu saja tertinggal tanpa cascade, penghapusan peserta didik
 * gagal dan seluruh tagihan serta riwayat pembayarannya tetap tersimpan —
 * angkanya lalu terus muncul di dashboard Tata Usaha seolah datanya belum
 * dihapus.
 *
 * Karena itu setiap jejak dihapus lebih dahulu, berurutan, lalu baris santrinya.
 * Hasilnya dilaporkan supaya petugas tahu berapa tagihan dan pembayaran yang
 * ikut terhapus.
 */

/** Tabel yang menyimpan data milik satu peserta didik (kolom `santri_id`). */
const TABEL_PESERTA = [
  "pembayaran",
  "tagihan",
  "nilai",
  "tahfidz_target",
  "setoran_tahfidz",
  "push_langganan",
  "push_pesan",
  "sesi_wali",
];

export default function bantuanHapusSantri(tanya) {
  const daftar = async (sql, nilai = []) => (await tanya(sql, nilai)).rows || [];

  /**
   * Hapus peserta didik lewat salah satu penanda:
   *  - `santriId`    : satu peserta didik tertentu;
   *  - `pendaftarId` : peserta didik yang lahir dari satu pendaftaran SPMB.
   *
   * Hasil: `{ santri, tagihan, pembayaran, ids }`.
   */
  async function hapus({ santriId = null, pendaftarId = null } = {}) {
    const kosong = { santri: 0, tagihan: 0, pembayaran: 0, ids: [] };
    if (!santriId && !pendaftarId) return kosong;

    const ids = (
      await daftar(
        santriId ? "select id from santri where id = $1" : "select id from santri where pendaftar_id = $1",
        [santriId ?? pendaftarId],
      )
    ).map((r) => r.id);
    if (ids.length === 0) return kosong;

    const jumlah = { tagihan: 0, pembayaran: 0 };
    for (const tabel of TABEL_PESERTA) {
      const hasil = await tanya(`delete from ${tabel} where santri_id = any($1::text[])`, [ids]);
      if (tabel === "tagihan" || tabel === "pembayaran") jumlah[tabel] = hasil.rowCount ?? 0;
    }

    /* Alumnus tetap tersimpan sebagai riwayat sekolah, hanya kaitannya dilepas. */
    await tanya("update alumni set santri_id = null, diperbarui = now() where santri_id = any($1::text[])", [ids]);

    const sisa = await tanya("delete from santri where id = any($1::text[])", [ids]);
    return { santri: sisa.rowCount ?? 0, tagihan: jumlah.tagihan, pembayaran: jumlah.pembayaran, ids };
  }

  return { hapus };
}
