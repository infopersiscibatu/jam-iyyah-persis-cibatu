import { mintaUnit } from "./unitSpmb";

/**
 * Data kampus untuk halaman Admin Kampus: program studi (jurusan), dosen beserta
 * mata kuliah yang diampu, dan staf beserta jabatannya.
 *
 * Program studi memakai daftar yang sama dengan borang mahasiswa dan halaman jenjang
 * publik, sedangkan dosen dan staf disimpan per unit kampus.
 */

export type JurusanUnit = {
  id: string;
  slug: string;
  nama: string;
  /** Jumlah mahasiswa kampus ini yang tercatat pada program tersebut. */
  jumlah: number;
};

export type MapelPilihan = { id: string; nama: string };

export type DosenUnit = {
  id: string;
  nama: string;
  /** Mata kuliah yang diampu, diambil dari menu Mata Kuliah jenjang kampus ini. */
  mapel: MapelPilihan[];
  /** Sudah menyimpan sidik wajah untuk absensi (#/absensi/kampus). */
  punyaWajah?: boolean;
  wajahDiperbarui?: string | null;
};

export type StafUnit = {
  id: string;
  nama: string;
  jabatan: string;
  /** Sudah menyimpan sidik wajah untuk absensi (#/absensi/kampus). */
  punyaWajah?: boolean;
  wajahDiperbarui?: string | null;
};

type JawabanJurusan = { ok: boolean; jurusan: JurusanUnit[]; pesan?: string };
type JawabanDosen = { ok: boolean; dosen: DosenUnit[]; mapel: MapelPilihan[]; pesan?: string };
type JawabanStaf = { ok: boolean; staf: StafUnit[]; pesan?: string };

const akar = "/api/unit/kampus";

/* ------------------------------ program studi ------------------------------ */

export const daftarJurusanUnit = () => mintaUnit<JawabanJurusan>(`${akar}/jurusan`);

export const tambahJurusanUnit = (isian: { nama: string }) =>
  mintaUnit<JawabanJurusan>(`${akar}/jurusan`, { method: "POST", body: JSON.stringify(isian) });

export const ubahJurusanUnit = (id: string, isian: { nama: string }) =>
  mintaUnit<JawabanJurusan>(`${akar}/jurusan/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(isian),
  });

export const hapusJurusanUnit = (id: string) =>
  mintaUnit<JawabanJurusan>(`${akar}/jurusan/${encodeURIComponent(id)}`, { method: "DELETE" });

/* ---------------------------------- dosen ---------------------------------- */

export const daftarDosenUnit = () => mintaUnit<JawabanDosen>(`${akar}/dosen`);

export const tambahDosenUnit = (isian: { nama: string; mapel: string[] }) =>
  mintaUnit<JawabanDosen>(`${akar}/dosen`, { method: "POST", body: JSON.stringify(isian) });

export const ubahDosenUnit = (id: string, isian: { nama: string; mapel: string[] }) =>
  mintaUnit<JawabanDosen>(`${akar}/dosen/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(isian),
  });

export const hapusDosenUnit = (id: string) =>
  mintaUnit<JawabanDosen>(`${akar}/dosen/${encodeURIComponent(id)}`, { method: "DELETE" });

/* ---------------------------------- staf ----------------------------------- */

export const daftarStafUnit = () => mintaUnit<JawabanStaf>(`${akar}/staf`);

export const tambahStafUnit = (isian: { nama: string; jabatan: string }) =>
  mintaUnit<JawabanStaf>(`${akar}/staf`, { method: "POST", body: JSON.stringify(isian) });

export const ubahStafUnit = (id: string, isian: { nama: string; jabatan: string }) =>
  mintaUnit<JawabanStaf>(`${akar}/staf/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(isian),
  });

export const hapusStafUnit = (id: string) =>
  mintaUnit<JawabanStaf>(`${akar}/staf/${encodeURIComponent(id)}`, { method: "DELETE" });

/* --------------------------------- absensi --------------------------------- */

/** Satu catatan kehadiran pada satu tanggal. */
export type CatatanAbsensi = {
  /** Id catatan kehadiran — dipakai bila catatan perlu dihapus. */
  id: string;
  /** Jam masuk WIB, mis. "07:12". */
  jam: string;
};

/** Satu baris daftar hadir: satu orang, satu bulan. */
export type OrangAbsensi = {
  id: string;
  nama: string;
  /** Sudah menyimpan sidik wajah, jadi bisa tercatat di layar absensi. */
  punyaWajah: boolean;
  /** Nama ini juga terdaftar pada daftar dosen/staf yang lain. */
  ganda?: boolean;
  /** Tanggal (1–31) → catatan kehadiran pada tanggal itu. */
  hari: Record<string, CatatanAbsensi>;
  /** Jumlah hari hadir pada bulan itu. */
  total: number;
};

export type RekapAbsensiUnit = {
  ok: boolean;
  /** Bulan yang ditampilkan (YYYY-MM). */
  bulan: string;
  /** Bulan hari ini menurut server — untuk tombol "Bulan ini". */
  bulanIni: string;
  /** Tanggal hari ini (YYYY-MM-DD) — kolomnya ditandai pada tabel. */
  tanggalIni: string | null;
  /** Jumlah hari pada bulan itu. */
  hari: number;
  dosen: OrangAbsensi[];
  staf: OrangAbsensi[];
  ringkas: {
    dosen: number;
    staf: number;
    berwajah: number;
    hadirDosen: number;
    hadirStaf: number;
    catatan: number;
    /** Jumlah orang yang terdaftar sebagai dosen sekaligus staf. */
    ganda?: number;
  };
};

/** Daftar hadir dosen & staf satu bulan (YYYY-MM). */
export const daftarAbsensiUnit = (bulan: string) =>
  mintaUnit<RekapAbsensiUnit>(`${akar}/absensi?bulan=${encodeURIComponent(bulan)}`);

/** Hapus satu catatan kehadiran (mis. wajah orang lain ikut tercatat). */
export const hapusAbsensiUnit = (id: string) =>
  mintaUnit<{ ok: boolean; pesan?: string }>(`${akar}/absensi/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
