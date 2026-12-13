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
  /** Program studi mahasiswa, dibaca dari data peserta; null bila belum diisi. */
  prodi: { id: string; nama: string } | null;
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
  }[];
  /** Lingkup semester & program studi peserta; kosong pada jawaban lama (sebelum pembaruan). */
  lingkup?: LingkupNilai;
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
 * Nilai & catatan satu peserta. `semua` membuka seluruh mata kuliah jenjang — dipakai
 * bila petugas ingin mengisi nilai di luar semester/prodi peserta tersebut.
 */
export const ambilNilaiSiswa = (santriId: string, opsi?: { semua?: boolean }) =>
  mintaUnit<MuatanNilai>(
    `/api/unit/sekolah/nilai/${encodeURIComponent(santriId)}${opsi?.semua ? "?semua=1" : ""}`,
  );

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

export const hapusNilaiUnit = (id: string, semua?: boolean) =>
  mintaUnit<MuatanNilai>(`/api/unit/sekolah/nilai/${encodeURIComponent(id)}`, {
    method: "DELETE",
    /* Sertakan penanda lingkup supaya jawabannya memakai daftar mata kuliah yang sama. */
    body: JSON.stringify({ semua: semua === true }),
  });

/** Terbitkan seluruh nilai yang masih berupa rancangan, lalu beri tahu HP wali. */
export const terbitkanNilaiUnit = (santriId: string, semua?: boolean) =>
  mintaUnit<MuatanNilai>("/api/unit/sekolah/nilai/terbit", {
    method: "POST",
    body: JSON.stringify({ santriId, semua: semua === true }),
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
  mintaUnit<MuatanNilai>(`/api/unit/sekolah/tahfidz/${encodeURIComponent(id)}`, { method: "DELETE" });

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
  /** "MKU" (mata kuliah umum, tampil di semua prodi), "MKP" (milik satu prodi), atau "" bila kodenya biasa. */
  jenis: string;
  /** Semester tempat mata kuliah ditawarkan (1–8); 0 bila jenjang ini tidak memakai semester. */
  semester: number;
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
  semester?: number;
}) =>
  mintaUnit<JawabanMapel>("/api/unit/sekolah/mapel", { method: "POST", body: JSON.stringify(isian) });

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
  isian: { nama: string; kode?: string; kelompok?: string; aktif?: boolean; jurusanId?: string; semester?: number },
) =>
  mintaUnit<JawabanMapel>(`/api/unit/sekolah/mapel/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(isian),
  });

export const hapusMapelUnit = (id: string) =>
  mintaUnit<JawabanMapel>(`/api/unit/sekolah/mapel/${encodeURIComponent(id)}`, { method: "DELETE" });
