/**
 * Absensi kampus (#/absensi/kampus).
 *
 * Halaman itu publik — dipakai layar absensi di kampus, tanpa PIN. Tidak ada kamera
 * atau pengenalan wajah: petugas memilih nama pada dua pilihan (dosen dan staf),
 * menentukan mode kehadiran, lalu menekan Absen. Server mencatat sekali sehari per
 * orang; nama yang terdaftar sebagai dosen sekaligus staf dicatat pada kedua baris.
 */

/** Mode kehadiran: "offline" = hadir di kampus (ceklis), "online" = hadir daring. */
export type ModeAbsensi = "offline" | "online";

export type OrangPilihan = {
  id: string;
  nama: string;
  /** Id baris staf untuk orang yang sama — diisi bila namanya juga ada di daftar staf. */
  kembarStaf?: string | null;
  /** Id baris dosen untuk orang yang sama — diisi bila namanya juga ada di daftar dosen. */
  kembarDosen?: string | null;
};

export type AbsensiHariIni = {
  id: string;
  nama: string;
  jenis: "dosen" | "staf" | string;
  /** Jam masuk WIB, mis. "07:12". */
  jam: string;
  mode: ModeAbsensi;
};

export type RingkasanAbsensi = {
  ok: boolean;
  unit: { id: string; nama: string };
  tanggal: string | null;
  /** Isi dropdown Dosen. */
  dosen: OrangPilihan[];
  /** Isi dropdown Staf. */
  staf: OrangPilihan[];
  terdaftar: { dosen: number; staf: number };
  /** false bila database belum bisa menyimpan mode: kehadiran dicatat sebagai offline. */
  modeTersedia: boolean;
  hariIni: AbsensiHariIni[];
};

/** Satu catatan yang baru masuk atau yang sudah ada sebelumnya. */
export type CatatanAbsen = {
  nama: string;
  jenis: string;
  jam: string;
  mode: ModeAbsensi;
};

export type JawabanAbsen = {
  ok: boolean;
  mode: ModeAbsensi;
  modeTersimpan?: boolean;
  /** Catatan yang baru dibuat pada permintaan ini. */
  tercatat: CatatanAbsen[];
  /** Catatan yang sudah ada lebih dahulu hari ini, jadi tidak digandakan. */
  ulang: CatatanAbsen[];
  jam: string;
  pesan: string;
  hariIni: AbsensiHariIni[];
};

/** Isian layar absensi: pilih dosen, pilih staf (boleh salah satu atau keduanya). */
export type IsianAbsen = {
  dosenId?: string | null;
  stafId?: string | null;
  mode: ModeAbsensi;
};

/** Ambil ringkasan absensi kampus + daftar hadir hari ini + isi kedua pilihan. */
export async function ambilAbsensiKampus(): Promise<RingkasanAbsensi> {
  const jawab = await fetch("/api/absensi/kampus", { headers: { Accept: "application/json" } });
  const isi = (await jawab.json().catch(() => ({}))) as RingkasanAbsensi & { pesan?: string };
  if (!jawab.ok) throw new Error(isi.pesan || "Absensi kampus belum bisa dimuat.");
  return isi;
}

/** Catat kehadiran dari tombol Absen. */
export async function catatAbsensi(isian: IsianAbsen): Promise<JawabanAbsen> {
  const jawab = await fetch("/api/absensi/kampus", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      dosenId: isian.dosenId || null,
      stafId: isian.stafId || null,
      mode: isian.mode,
    }),
  });
  const isi = (await jawab.json().catch(() => ({}))) as JawabanAbsen & { pesan?: string };
  if (!jawab.ok) throw new Error(isi.pesan || "Absensi belum bisa dicatat.");
  return isi;
}
