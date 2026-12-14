import { mintaUnit } from "./unitSpmb";

/**
 * Nilai rapor dan catatan tahfidz satu siswa/mahasiswa untuk halaman Admin Sekolah.
 *
 * Semua isian disimpan sebagai rancangan lebih dulu. Setelah ditekan Terbitkan, barisnya
 * tampil di portal wali dan notifikasi push dikirim ke HP wali yang terikat pada siswa itu.
 */

export type NilaiUnit = {
  id: string;
  mapelId: string;
  mapel: string;
  /** Semester mata kuliah menurut menu Mata Kuliah (0 bila belum diisi). */
  mapelSemester?: number;
  semester: string;
  nilai: number;
  predikat: string;
  terbit: boolean;
  terbitPada: string | null;
  diperbarui: string | null;
};

export type SetoranUnit = {
  id: string;
  tanggal: string | null;
  juz: number | null;
  /** Surat Al-Qur'an dan rentang ayat yang disetor. */
  surah: number | null;
  ayatMulai: number | null;
  ayatSelesai: number | null;
  /** Jumlah ayat yang disetor pada rentang itu. */
  jumlahAyat: number | null;
  materi: string;
  jenis: string;
  penilai: string;
  nilai: string;
  catatan: string;
  terbit: boolean;
  terbitPada: string | null;
};

/**
 * Lingkup mata kuliah seorang mahasiswa.
 *
 * Mata kuliah dikelompokkan menurut semester dan program studi pada menu Mata Kuliah.
 * Semester & program studi mahasiswa dibaca dari kelas dan programnya pada menu Kelas,
 * sehingga menu Nilai hanya memuat mata kuliah yang sesuai keduanya.
 */
export type LingkupNilai = {
  /** true bila jenjangnya perguruan tinggi — satu-satunya jenjang yang memakai semester & prodi. */
  kampus: boolean;
  /** Petugas sengaja membuka seluruh mata kuliah, bukan hanya lingkup peserta ini. */
  semua: boolean;
  /** Kelas/semester peserta apa adanya, mis. "1" atau "PAI 3A". */
  kelas: string;
  /** Semester mahasiswa yang dibaca dari kelasnya (menu Kelas); null bila belum terbaca. */
  semester: number | null;
  /** Kartu semester yang sedang dibuka pada halaman mahasiswa (null bila semua). */
  semesterDilihat?: number | null;
  /** Program studi mahasiswa, dibaca dari data peserta; null bila belum diisi. */
  prodi: { id: string; nama: string } | null;
};

/** Rekap satu kartu semester pada halaman mahasiswa. */
export type RekapSemester = {
  semester: number;
  /** Berapa mata kuliah semester itu pada program studi mahasiswa ini. */
  mapel: number;
  /** Berapa nilai yang sudah tersimpan pada semester itu. */
  nilai: number;
  /** Berapa di antaranya sudah terbit ke portal wali. */
  terbit: number;
};

/** Satu mahasiswa pada daftar menu Nilai kampus (program studi → semester → mahasiswa). */
export type MahasiswaLingkup = {
  id: string;
  nama: string;
  /** Kelas/semester mahasiswa apa adanya, mis. "1" atau "PAI 3A". */
  kelas: string;
  /** Semester yang terbaca dari kelasnya; null bila belum terbaca. */
  semester: number | null;
  /** Program studi mahasiswa; kosong bila belum diisi pada data mahasiswa. */
  prodiId: string;
  /** Berapa nilai yang sudah tersimpan (dan yang sudah terbit). */
  jumlahNilai: number;
  jumlahTerbit: number;
};

export type JawabanLingkupNilai = {
  ok: boolean;
  /** true bila jenjangnya kampus, sehingga alur prodi → semester dipakai. */
  kampus: boolean;
  /** Program studi pada jenjang unit ini. */
  prodi: { id: string; nama: string }[];
  /** Seluruh mahasiswa aktif di unit ini, sudah membawa semester & prodi masing-masing. */
  siswa: MahasiswaLingkup[];
};

export type MuatanNilai = {
  ok: boolean;
  semesterBerjalan?: string;
  siswa: { id: string; nama: string; kelas: string; jenjang: string };
  /** Mata pelajaran/mata kuliah pilihan menu Nilai — sudah mengikuti lingkup peserta ini. */
  mapel: {
    id: string;
    nama: string;
    /** Semester mata kuliah (0 bila tidak dipakai), untuk keterangan pilihan. */
    semester?: number;
    /** Program studi pemilik mata kuliah; kosong untuk MKU dan jenjang tanpa prodi. */
    jurusan?: string;
    /** Bobot SKS mata kuliah (0 bila belum diisi). */
    sks?: number;
  }[];
  /** Lingkup semester & program studi peserta; kosong pada jawaban lama (sebelum pembaruan). */
  lingkup?: LingkupNilai;
  /** Rekap kartu semester 1–8: jumlah mata kuliah, nilai tersimpan, dan yang terbit. */
  semester?: RekapSemester[];
  /** Mata kuliah yang belum berisi semester pada menu Mata Kuliah. */
  mapelTanpaSemester?: number;
  nilai: NilaiUnit[];
  /** Tahfidz hanya berisi catatan setoran — tanpa capaian/target. */
  tahfidz: { setoran: SetoranUnit[] };
  ringkas: {
    nilai: { jumlah: number; terbit: number; menunggu: number };
    tahfidz: { setoran: number; menunggu: number };
  };
  /** Keterangan hasil, termasuk berapa HP wali yang menerima notifikasi. */
  pesan?: string;
  jumlah?: number;
  notifikasi?: { perangkat: number; terkirim: number } | null;
};

/**
 * Nilai & catatan satu peserta.
 *
 * `semester` adalah kartu semester 1–8 yang dibuka pada halaman mahasiswa; nilai yang
 * sudah tersimpan pada semester itu ikut terbawa, sehingga riwayat semester sebelumnya
 * tetap bisa dilihat dan dibetulkan. `semua` membuka seluruh mata kuliah jenjang.
 */
export const ambilNilaiSiswa = (
  santriId: string,
  opsi?: { semua?: boolean; semester?: number | null },
) => {
  const kueri = new URLSearchParams();
  if (opsi?.semua) kueri.set("semua", "1");
  if (opsi?.semester) kueri.set("semester", String(opsi.semester));
  const ekor = kueri.toString();
  return mintaUnit<MuatanNilai>(
    `/api/unit/sekolah/nilai/${encodeURIComponent(santriId)}${ekor ? `?${ekor}` : ""}`,
  );
};

/**
 * Daftar mahasiswa beserta semester & program studinya — bahan alur menu Nilai di
 * kampus: program studi → semester → mahasiswa.
 */
export const daftarLingkupNilai = () =>
  mintaUnit<JawabanLingkupNilai>("/api/unit/sekolah/nilai/lingkup");

/* ------------------- alur nilai kampus: prodi → semester → mata kuliah ------------------- */

/** Satu mata kuliah pada daftar alur nilai kampus. */
export type MapelNilaiKampus = {
  id: string;
  nama: string;
  kode: string;
  /** Semester mata kuliah menurut menu Mata Kuliah. */
  semester: number;
  /** Bobot SKS (0 bila belum diisi). */
  sks: number;
  kelompok: string;
  /** Nama program studi pemilik mata kuliah; kosong untuk MKU. */
  jurusan: string;
  /** Berapa nilai yang sudah tersimpan untuk mata kuliah ini. */
  jumlahNilai: number;
  jumlahTerbit: number;
};

export type JawabanMapelNilai = {
  ok: boolean;
  semester: number;
  prodi: string;
  /** Tahun ajaran / semester berjalan, mis. "Ganjil 2026/2027" — dipakai kop berkas. */
  tahunAkademik?: string;
  mapel: MapelNilaiKampus[];
  /** Mata kuliah prodi ini yang belum berisi semester, sehingga tak muncul di daftar. */
  tanpaSemester: number;
};

export const daftarMapelNilai = (isian: { prodi?: string; semester: number }) => {
  const kueri = new URLSearchParams({ semester: String(isian.semester) });
  if (isian.prodi) kueri.set("prodi", isian.prodi);
  return mintaUnit<JawabanMapelNilai>(`/api/unit/sekolah/nilai/mapel?${kueri.toString()}`);
};

/** Satu mahasiswa pada tabel isian nilai sebuah mata kuliah. */
export type MahasiswaNilaiMapel = {
  id: string;
  nama: string;
  nis: string;
  kelas: string;
  /** Nilai yang sudah tersimpan; null berarti belum dinilai. */
  nilai: { nilai: number; predikat: string; terbit: boolean } | null;
};

export type JawabanIsiMapel = {
  ok: boolean;
  semester: number;
  prodi: { id: string; nama: string } | null;
  mapel: MapelNilaiKampus;
  santri: MahasiswaNilaiMapel[];
};

/** Daftar mahasiswa prodi & semester ini beserta nilainya untuk satu mata kuliah. */
export const daftarNilaiMapel = (
  mapelId: string,
  isian: { prodi?: string; semester?: number } = {},
) => {
  const kueri = new URLSearchParams();
  if (isian.prodi) kueri.set("prodi", isian.prodi);
  if (isian.semester) kueri.set("semester", String(isian.semester));
  const ekor = kueri.toString();
  return mintaUnit<JawabanIsiMapel>(
    `/api/unit/sekolah/nilai/mapel/${encodeURIComponent(mapelId)}${ekor ? `?${ekor}` : ""}`,
  );
};

export type JawabanSimpanNilaiMapel = {
  ok: boolean;
  tersimpan: number;
  dilewati: { santriId?: string; alasan: string }[];
  pesan?: string;
};

/** Simpan nilai satu mata kuliah untuk beberapa mahasiswa sekaligus. */
export const simpanNilaiMapel = (
  mapelId: string,
  isian: { semester?: string; baris: { santriId: string; nilai: string }[] },
) =>
  mintaUnit<JawabanSimpanNilaiMapel>(
    `/api/unit/sekolah/nilai/mapel/${encodeURIComponent(mapelId)}`,
    { method: "POST", body: JSON.stringify(isian) },
  );

/** Terbitkan seluruh nilai satu mata kuliah, lalu beri tahu HP wali tiap mahasiswanya. */
export const terbitkanNilaiMapel = (mapelId: string) =>
  mintaUnit<{ ok: boolean; jumlah: number; mahasiswa?: number; pesan?: string }>(
    `/api/unit/sekolah/nilai/mapel/${encodeURIComponent(mapelId)}/terbit`,
    { method: "POST", body: JSON.stringify({}) },
  );

/**
 * Predikat dari angka nilai: di bawah 50 E, 50–59 D, 60–69 C, 70–84 B, 85–100 A.
 * Sama persis dengan yang dipakai server saat menyimpan nilai.
 */
export function predikatNilai(nilai: number | string | null | undefined): string {
  const n = Number(String(nilai ?? "").replace(",", "."));
  if (!Number.isFinite(n)) return "";
  if (n >= 85) return "A";
  if (n >= 70) return "B";
  if (n >= 60) return "C";
  if (n >= 50) return "D";
  return "E";
}

/** Satu baris tabel nilai: satu mata kuliah dengan angka & predikatnya. */
export type BarisNilaiMasal = {
  mapelId: string;
  /** Nama mata kuliah, dipakai sebagai cadangan bila idnya tidak dikenal server. */
  nama?: string;
  nilai: string;
  predikat?: string;
};

export type JawabanNilaiMasal = MuatanNilai & {
  /** Berapa baris yang tersimpan. */
  tersimpan?: number;
  /** Baris yang dilewati beserta alasannya. */
  dilewati?: { nama: string; alasan: string }[];
};

/**
 * Simpan seluruh mata kuliah seorang mahasiswa sekaligus dari tabel menu Nilai.
 * Satu permintaan untuk semua baris, supaya pengisian nilai tidak perlu satu per satu.
 */
export const simpanNilaiBanyak = (isian: {
  santriId: string;
  /** Tahun akademik / semester yang dipakai semua baris, mis. "Ganjil 1447 H". */
  semester?: string;
  /** Kartu semester 1–8 yang sedang dibuka, supaya jawabannya kembali ke semester itu. */
  semesterKe?: number | null;
  baris: BarisNilaiMasal[];
  /** Pertahankan seluruh mata kuliah pada jawaban (bukan hanya lingkup peserta). */
  semua?: boolean;
}) =>
  mintaUnit<JawabanNilaiMasal>("/api/unit/sekolah/nilai/banyak", {
    method: "POST",
    body: JSON.stringify(isian),
  });

export const simpanNilaiUnit = (isian: {
  santriId: string;
  /** Mata pelajaran diambil dari daftar menu Mata Pelajaran. */
  mapelId: string;
  nilai: string;
  predikat?: string;
  semester?: string;
  /** Pertahankan seluruh mata kuliah pada jawaban (bukan hanya lingkup peserta). */
  semua?: boolean;
}) =>
  mintaUnit<MuatanNilai>("/api/unit/sekolah/nilai", {
    method: "POST",
    body: JSON.stringify(isian),
  });

export const ubahNilaiUnit = (
  id: string,
  isian: { nilai: string; predikat?: string; semester?: string; semua?: boolean },
) =>
  mintaUnit<MuatanNilai>(`/api/unit/sekolah/nilai/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(isian),
  });

export const hapusNilaiUnit = (id: string, semua?: boolean, semesterKe?: number | null) =>
  mintaUnit<MuatanNilai>(`/api/unit/sekolah/nilai/${encodeURIComponent(id)}`, {
    method: "DELETE",
    /* Sertakan penanda lingkup supaya jawabannya memakai daftar mata kuliah yang sama. */
    body: JSON.stringify({ semua: semua === true, semesterKe: semesterKe ?? null }),
  });

/** Terbitkan seluruh nilai yang masih berupa rancangan, lalu beri tahu HP wali. */
export const terbitkanNilaiUnit = (santriId: string, semua?: boolean, semesterKe?: number | null) =>
  mintaUnit<MuatanNilai>("/api/unit/sekolah/nilai/terbit", {
    method: "POST",
    body: JSON.stringify({ santriId, semua: semua === true, semesterKe: semesterKe ?? null }),
  });

export const tambahSetoranTahfidz = (isian: {
  santriId: string;
  tanggal: string;
  /** Nomor surat 1–114 beserta ayat awal dan ayat akhir yang disetor. */
  surah: number;
  ayatMulai: number;
  ayatSelesai: number;
  /** Tulisan setoran, mis. "Al-Baqarah ayat 1–20". */
  materi: string;
  jenis: string;
  penilai: string;
  nilai: string;
  catatan: string;
}) =>
  mintaUnit<MuatanNilai>("/api/unit/sekolah/tahfidz", {
    method: "POST",
    body: JSON.stringify(isian),
  });

export const hapusSetoranTahfidz = (id: string) =>
  mintaUnit<MuatanNilai>(`/api/unit/sekolah/tahfidz/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });

/** Terbitkan target dan catatan setoran tahfidz, lalu beri tahu HP wali. */
export const terbitkanTahfidzUnit = (santriId: string) =>
  mintaUnit<MuatanNilai>("/api/unit/sekolah/tahfidz/terbit", {
    method: "POST",
    body: JSON.stringify({ santriId }),
  });

/* --------------------------- mata pelajaran/mata kuliah --------------------------- */

/** Satu mata pelajaran terdaftar pada jenjang unit ini. */
export type MapelUnit = {
  id: string;
  nama: string;
  kode: string;
  kelompok: string;
  /** Program studi (jurusan) pemilik mata kuliah; kosong bila jenjang tanpa jurusan. */
  jurusanId: string;
  jurusan: string;
  /** Program studi yang memakai sebuah MKU; kosong berarti semua prodi (data lama). */
  jurusanIds: string[];
  /** "MKU" (mata kuliah umum), "MKP" (milik satu prodi), atau "" bila kodenya biasa. */
  jenis: string;
  /** Semester tempat mata kuliah ditawarkan (1–8); 0 bila jenjang ini tidak memakai semester. */
  semester: number;
  /** Bobot SKS mata kuliah; 0 bila belum diisi. */
  sks: number;
  aktif: boolean;
  /** Berapa nilai yang sudah memakai mata pelajaran ini di unit ini. */
  jumlahNilai: number;
  jumlahTerbit: number;
};

export type ProgramMapel = { id: string; nama: string };

export type JawabanMapel = {
  ok: boolean;
  mapel: MapelUnit[];
  /** Program studi pada jenjang unit ini — wajib dipilih sebelum mata kuliah didata. */
  jurusan?: ProgramMapel[];
  pesan?: string;
};

/** Jawaban tambah sekaligus lewat tabel: berapa tersimpan dan mana yang dilewati. */
export type JawabanMapelBanyak = JawabanMapel & {
  ditambah?: number;
  dilewati?: { nama: string; alasan: string }[];
};

export const daftarMapelUnit = () => mintaUnit<JawabanMapel>("/api/unit/sekolah/mapel");

export const tambahMapelUnit = (isian: {
  nama: string;
  kode?: string;
  kelompok?: string;
  jurusanId?: string;
  /** Prodi pemakai MKU; kosong berarti semua prodi. */
  jurusanIds?: string[];
  semester?: number;
  /** Bobot SKS 1–12. */
  sks?: number;
}) =>
  mintaUnit<JawabanMapel>("/api/unit/sekolah/mapel", {
    method: "POST",
    body: JSON.stringify(isian),
  });

/**
 * Tambah banyak mata pelajaran/mata kuliah sekaligus dari tabel pada satu program studi.
 * Baris yang namanya sudah terdaftar dilewati, bukan menggagalkan seluruh isian.
 */
export const tambahMapelBanyak = (isian: {
  jurusanId?: string;
  semester?: number;
  baris: { nama: string; kode?: string; kelompok?: string; semester?: number }[];
}) =>
  mintaUnit<JawabanMapelBanyak>("/api/unit/sekolah/mapel/banyak", {
    method: "POST",
    body: JSON.stringify(isian),
  });

export const ubahMapelUnit = (
  id: string,
  isian: {
    nama: string;
    kode?: string;
    kelompok?: string;
    aktif?: boolean;
    jurusanId?: string;
    /** Prodi pemakai MKU; kosong berarti semua prodi. */
    jurusanIds?: string[];
    semester?: number;
    /** Bobot SKS 1–12; kosong berarti tidak diubah. */
    sks?: number;
  },
) =>
  mintaUnit<JawabanMapel>(`/api/unit/sekolah/mapel/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(isian),
  });

export const hapusMapelUnit = (id: string) =>
  mintaUnit<JawabanMapel>(`/api/unit/sekolah/mapel/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
