// @ts-nocheck
/**
 * Penyiapan database (versi Lovable Cloud). Skema sudah dipasang lewat migrasi;
 * di sini hanya pengisian data awal (benih) sekali saja, sama seperti aslinya.
 */
import benihModul from "./benih.js";
import dataBenih from "./benih.json";

async function tandai(tanya, kunci, nilai) {
  await tanya(
    `insert into pengaturan (kunci, nilai, kelompok) values ($1, $2::jsonb, 'sistem')
     on conflict (kunci) do update set nilai = excluded.nilai`,
    [kunci, JSON.stringify(nilai)],
  );
}

async function bacaTanda(tanya, kunci) {
  const { rows } = await tanya("select nilai from pengaturan where kunci = $1", [kunci]);
  return rows[0] ? rows[0].nilai : null;
}

/**
 * Penyesuaian skema yang aman dijalankan berulang.
 *
 * Dua kolom pada `mata_pelajaran` dipakai untuk menghubungkan mata kuliah dengan
 * mahasiswanya:
 *  - `semester`   : semester tempat mata kuliah ditawarkan (1–8) pada jenjang kampus;
 *  - `jurusan_id` : program studi pemilik mata kuliah (kosong untuk MKU / jenjang
 *                   tanpa program studi).
 *
 * Semester dan program studi seorang mahasiswa dibaca dari kelas dan programnya pada
 * menu Kelas, lalu menu Nilai hanya memuat mata kuliah yang cocok dengan keduanya.
 * Kolom ditambahkan di sini supaya fitur itu bisa dipakai tanpa menjalankan migrasi
 * manual lebih dahulu.
 */
async function siapkanSkema(tanya) {
  /* Gagal menambah kolom tidak boleh menghentikan layanan; cukup dicatat. */
  try {
    await tanya("alter table public.mata_pelajaran add column if not exists semester smallint");
    await tanya(
      "alter table public.mata_pelajaran add column if not exists jurusan_id text references public.jurusan(id) on delete set null",
    );
    await tanya(
      "create index if not exists mata_pelajaran_semester_idx on public.mata_pelajaran (jenjang_id, semester)",
    );
    await tanya(
      "create index if not exists mata_pelajaran_jurusan_idx on public.mata_pelajaran (jenjang_id, jurusan_id)",
    );
    /*
     * Logo tiap unit pendidikan (sekolah/madrasah/kampus), diunggah dari menu Sekolah pada
     * panel Admin Pusat. Logonya dipakai kepala panel Admin Sekolah, SPMB, dan Tata Usaha
     * unit itu, serta kop setiap berkas yang mereka ekspor.
     */
    await tanya("alter table public.unit_pendidikan add column if not exists logo_url text");
  } catch (e) {
    console.error("Kolom semester/jurusan mata_pelajaran belum siap:", e.message);
  }
}

async function isiBenih(tanya) {
  // Data contoh dinonaktifkan atas permintaan pemilik: database dibiarkan kosong
  // dan seluruh isi situs diisi sendiri lewat halaman admin.
  return { diisi: false, versi: null };
}

async function siapkanDatabase(tanya) {
  await siapkanSkema(tanya);
  return isiBenih(tanya);
}

export default { siapkanDatabase, siapkanSkema, isiBenih, bacaTanda, tandai };
