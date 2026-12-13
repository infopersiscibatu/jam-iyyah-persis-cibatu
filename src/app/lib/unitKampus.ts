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
