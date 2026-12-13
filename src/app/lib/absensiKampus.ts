import { mintaUnit } from "./unitSpmb";

/**
 * Absensi wajah kampus (#/absensi/kampus).
 *
 * Halaman itu publik — dipakai layar absensi di kampus, tanpa PIN. Peramban menghitung
 * sidik wajah lalu mengirim angkanya; server yang mencocokkan dengan wajah dosen/staf
 * tersimpan dan mencatat kehadiran sekali sehari.
 */

export type AbsensiHariIni = {
  id: string;
  nama: string;
  jenis: "dosen" | "staf" | string;
  /** Jam masuk WIB, mis. "07:12". */
  jam: string;
  skor: number | null;
};

export type RingkasanAbsensi = {
  ok: boolean;
  unit: { id: string; nama: string };
  tanggal: string | null;
  hariIni: AbsensiHariIni[];
  terdaftar: { dosen: number; staf: number; berwajah: number };
};

export type JawabanAbsen = {
  ok: boolean;
  cocok?: boolean;
  sudah?: boolean;
  nama?: string;
  jenis?: string;
  /** Semua peran yang tercatat hari ini, mis. ["dosen", "staf"] bila namanya ada di keduanya. */
  jenisTercatat?: string[];
  jam?: string;
  skor?: number;
  hariIni?: AbsensiHariIni[];
  pesan?: string;
};

/** Ambil ringkasan absensi kampus + daftar hadir hari ini. */
export async function ambilAbsensiKampus(): Promise<RingkasanAbsensi> {
  const jawab = await fetch("/api/absensi/kampus", { headers: { Accept: "application/json" } });
  const isi = (await jawab.json().catch(() => ({}))) as RingkasanAbsensi & { pesan?: string };
  if (!jawab.ok) throw new Error(isi.pesan || "Absensi kampus belum bisa dimuat.");
  return isi;
}

/** Kirim sidik wajah untuk dicocokkan dan dicatat sebagai kehadiran. */
export async function catatAbsensi(sidik: number[]): Promise<JawabanAbsen> {
  const jawab = await fetch("/api/absensi/kampus", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ sidik }),
  });
  const isi = (await jawab.json().catch(() => ({}))) as JawabanAbsen;
  if (!jawab.ok) throw new Error(isi.pesan || "Absensi belum bisa dicatat.");
  return isi;
}

/** Simpan sidik wajah dosen/staf dari panel Admin Kampus. */
export async function simpanWajahUnit(jenis: "dosen" | "staf", id: string, sidik: number[]) {
  return mintaUnit<{ ok: boolean; pesan?: string }>("/api/unit/kampus/wajah", {
    method: "POST",
    body: JSON.stringify({ jenis, id, sidik }),
  });
}

/** Hapus sidik wajah dosen/staf. */
export async function hapusWajahUnit(jenis: "dosen" | "staf", id: string) {
  return mintaUnit<{ ok: boolean; pesan?: string }>(
    `/api/unit/kampus/wajah/${encodeURIComponent(jenis)}/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}
