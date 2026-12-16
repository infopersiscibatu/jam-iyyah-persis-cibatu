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
 * Nama orang disimpan dalam huruf besar.
 *
 * Setiap kolom di bawah ini dirapikan sekali (data lama), lalu dijaga oleh trigger
 * sebelum simpan: apa pun yang diketik petugas — "ahmad fauzi" sekalipun — tersimpan
 * sebagai "AHMAD FAUZI". Dengan begitu daftar di panel, portal wali, dan semua berkas
 * PDF/Excel yang diekspor memakai huruf besar tanpa perlu diubah satu per satu.
 *
 * Nama lembaga, jenjang, jurusan, mata pelajaran, kategori tagihan, dan nama layanan
 * sengaja tidak ikut: yang diminta hanya nama orang.
 */
const KOLOM_NAMA_ORANG = {
  santri: ["nama", "wali_nama"],
  alumni: ["nama"],
  spmb_pendaftar: ["nama", "nama_wali"],
  pengurus: ["nama"],
  unit_dosen: ["nama"],
  unit_staf: ["nama"],
  absensi_kampus: ["nama"],
  unit_pendidikan: ["pimpinan"],
  admin_unit_sekolah: ["admin_sekolah", "admin_spmb", "admin_tu"],
  pengguna: ["nama"],
};

/** Cari kolom yang benar-benar ada, supaya tabel lain tidak ikut gagal. */
async function kolomAda(tanya, tabel) {
  const { rows } = await tanya(
    `select column_name from information_schema.columns
      where table_schema = 'public' and table_name = $1`,
    [tabel],
  );
  return rows.map((r) => r.column_name);
}

/**
 * Rapikan nama yang sudah tersimpan, lalu pasang trigger penjaga.
 * Dijalankan sekali saja (ditandai di tabel pengaturan); trigger tetap tinggal di
 * database sesudahnya.
 */
async function siapkanNamaHurufBesar(tanya) {
  if (await bacaTanda(tanya, "nama_huruf_besar")) return;
  let gagal = 0;

  for (const [tabel, kolom] of Object.entries(KOLOM_NAMA_ORANG)) {
    try {
      const ada = await kolomAda(tanya, tabel);
      const dipakai = kolom.filter((k) => ada.includes(k));
      if (dipakai.length === 0) continue;

      for (const k of dipakai) {
        await tanya(
          `update public.${tabel} set ${k} = upper(btrim(${k}))
            where ${k} is not null and ${k} <> upper(btrim(${k}))`,
        );
      }

      const isi = dipakai.map((k) => `    new.${k} := upper(btrim(new.${k}));`).join("\n");
      await tanya(
        `create or replace function public.kapital_nama_${tabel}() returns trigger
           language plpgsql as $fungsi$
         begin
${isi}
           return new;
         end;
         $fungsi$`,
      );
      await tanya(`drop trigger if exists kapital_nama_${tabel} on public.${tabel}`);
      await tanya(
        `create trigger kapital_nama_${tabel} before insert or update on public.${tabel}
           for each row execute function public.kapital_nama_${tabel}()`,
      );
    } catch (e) {
      gagal += 1;
      console.error(`Nama huruf besar pada ${tabel} belum siap:`, e.message);
    }
  }

  /* Nama petugas ZIS disimpan di dalam pengaturan (bukan kolom tabel). */
  try {
    await tanya(
      `update public.pengaturan
          set nilai = jsonb_set(nilai, '{nama}', to_jsonb(upper(btrim(nilai->>'nama'))))
        where kunci = 'admin_zis'
          and coalesce(nilai->>'nama', '') <> ''`,
    );
  } catch (e) {
    gagal += 1;
    console.error("Nama petugas ZIS belum siap:", e.message);
  }

  if (gagal === 0) await tandai(tanya, "nama_huruf_besar", { versi: 1 });
}

/**
 * Penyesuaian skema yang aman dijalankan berulang.
 *
 * Dua kolom pada `mata_pelajaran` dipakai untuk menghubungkan mata kuliah dengan
 * mahasiswanya:
 *  - `semester`   : semester tempat mata kuliah ditawarkan (1–8) pada jenjang kampus;
 *  - `jurusan_id` : program studi pemilik mata kuliah (kosong untuk MKU / jenjang
 *                   tanpa program studi);
 *  - `jurusan_ids`: daftar program studi yang memakai sebuah MKU. Kosong berarti
 *                   seluruh program studi (perilaku data lama);
 *  - `sks`        : bobot SKS mata kuliah, dipakai pada daftar mata kuliah dan tabel
 *                   kartu hasil studi (kosong bila belum diisi).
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
     * MKU (mata kuliah umum) tidak lagi otomatis berlaku pada semua program studi:
     * petugas memilih prodi mana saja yang memakai mata kuliah itu. Daftarnya disimpan
     * sebagai larik id prodi; kosong berarti semua prodi, seperti data sebelum pembaruan.
     */
    await tanya("alter table public.mata_pelajaran add column if not exists jurusan_ids jsonb");
    /* Bobot SKS tiap mata kuliah, diisi lewat borang menu Mata Kuliah. */
    await tanya("alter table public.mata_pelajaran add column if not exists sks smallint");
    /*
     * Logo tiap unit pendidikan (sekolah/madrasah/kampus), diunggah dari menu Sekolah pada
     * panel Admin Pusat. Logonya dipakai kepala panel Admin Sekolah, SPMB, dan Tata Usaha
     * unit itu, serta kop setiap berkas yang mereka ekspor.
     */
    await tanya("alter table public.unit_pendidikan add column if not exists logo_url text");
  } catch (e) {
    console.error("Kolom semester/jurusan mata_pelajaran belum siap:", e.message);
  }

  /*
   * PIN portal wali (kolom `pin_wali` pada data mahasiswa/siswa) kini 4–12 angka.
   *
   * Tiga hal dibereskan sekaligus, masing-masing aman dijalankan berulang:
   *  1. kolomnya dilebarkan menjadi text supaya PIN 9–12 angka tidak terpotong;
   *  2. check constraint lama `santri_pin_wali_check` (batas 4–8 angka) dibuang —
   *     inilah yang menolak PIN panjang dengan pesan "violates check constraint";
   *  3. dipasang ulang dengan batas 4–12 angka.
   */
  try {
    await tanya("alter table public.santri alter column pin_wali type text");
  } catch (e) {
    console.error("Kolom pin_wali belum bisa dilebarkan:", e.message);
  }
  try {
    /*
     * Buang semua check constraint pada `santri` yang menyebut pin_wali — namanya bisa
     * berbeda-beda antar database, jadi dicari dari katalog lalu dilepas satu per satu.
     */
    const batas = await tanya(
      `select con.conname as nama
         from pg_constraint con
         join pg_class rel on rel.oid = con.conrelid
         join pg_namespace nsp on nsp.oid = rel.relnamespace
        where nsp.nspname = 'public'
          and rel.relname = 'santri'
          and con.contype = 'c'
          and pg_get_constraintdef(con.oid) ilike '%pin_wali%'`,
    );
    for (const baris of batas.rows ?? []) {
      const nama = String(baris.nama ?? "").replace(/"/g, '""');
      if (!nama) continue;
      await tanya(`alter table public.santri drop constraint if exists "${nama}"`);
    }
    await tanya(
      `alter table public.santri add constraint santri_pin_wali_check
         check (pin_wali is null or pin_wali ~ '^[0-9]{4,12}$')`,
    );
  } catch (e) {
    console.error("Batas PIN portal wali (4–12 angka) belum terpasang:", e.message);
  }
}

async function isiBenih(tanya) {
  // Data contoh dinonaktifkan atas permintaan pemilik: database dibiarkan kosong
  // dan seluruh isi situs diisi sendiri lewat halaman admin.
  return { diisi: false, versi: null };
}

async function siapkanDatabase(tanya) {
  await siapkanSkema(tanya);
  try {
    await siapkanNamaHurufBesar(tanya);
  } catch (e) {
    console.error("Nama huruf besar belum siap:", e.message);
  }
  return isiBenih(tanya);
}

export default { siapkanDatabase, siapkanSkema, isiBenih, bacaTanda, tandai };
