/**
 * Sambungan portal wali santri ke server.
 *
 * Wali masuk memakai PIN yang dibuat Admin Sekolah pada tabel siswa. Setelah masuk,
 * token sesi disimpan di peramban dan dipakai pada setiap permintaan lewat header
 * x-sesi-wali. Semua data yang tampil di portal berasal dari basis data sekolah.
 */

import type { Istilah } from "./istilah";
import { siapkanKiriman } from "./kompresGambar";

const KUNCI = "persis-cibatu-wali-sesi-v1";

export type SantriWali = {
  id: string;
  nama: string;
  nis: string;
  /** Apakah jenjang unit ini punya jurusan/program studi. */
  adaJurusan: boolean;
  /** Foto profil yang diunggah wali sendiri (alamat gambar, kosong bila belum ada). */
  foto: string;
  /** Nomor induk nasional, bila diisi petugas. */
  nisn: string;
  kelas: string;
  status: string;
  /** Jurusan (program) yang dipilih: slug dan namanya untuk ditampilkan. */
  program: string;
  programNama: string;
  asalSekolah: string;
  alamat: string;
  tempatLahir: string;
  tanggalLahir: string;
  email: string;
  tahunMasuk: number | null;
  sebutan: string;
  waliNama: string;
  waliTelepon: string;
  sekolah: string;
  /** Logo sekolah/kampus (PNG) dari menu Sekolah; kosong bila belum diunggah. */
  logo: string;
  /** Alamat sekolah/kampus untuk kop kartu hasil studi. */
  unitAlamat?: string;
  /** Nomor telepon / WhatsApp sekolah/kampus untuk kop. */
  unitKontak?: string;
  /** Surel sekolah/kampus untuk kop. */
  unitEmail?: string;
  jenjang: string;
};

export type TagihanWali = {
  id: string;
  label: string;
  jenis: string;
  jumlah: number;
  status: string;
  keterangan: string;
  jatuhTempo: string | null;
  periode: string | null;
  lewatTempo: boolean;
  bulanan: boolean;
};

export type PembayaranWali = {
  id: string;
  label: string;
  jumlah: number;
  metode: string;
  status: string;
  catatan: string;
  buktiUrl: string;
  tagihanId: string;
  dibayarPada: string | null;
  diverifikasiPada: string | null;
};

export type MetodeWali = {
  id: string;
  nama: string;
  keterangan: string;
  bank: string;
  nomor: string;
  atasNama: string;
  /** Langkah pembayaran dari bendahara; bila kosong portal memakai instruksi bawaannya. */
  langkah: string[];
  /** Gambar kanal pembayaran (kode QRIS) dari bendahara. */
  gambar: string;
};

/** Satu baris nilai rapor yang sudah diterbitkan petugas. */
export type NilaiWali = {
  id: string;
  /** Id mata kuliah, dipakai mencocokkan nilai dengan daftar mata kuliah per semester. */
  mapelId: string;
  mapel: string;
  /** Semester mata kuliah menurut menu Mata Kuliah (0 bila belum diisi petugas). */
  mapelSemester: number;
  nilai: number;
  predikat: string;
  semester: string;
  terbitPada: string | null;
};

/** Satu mata kuliah pada kurikulum program studi mahasiswa (menu Mata Kuliah). */
export type MapelWali = {
  id: string;
  nama: string;
  /** Semester mata kuliah, 0 bila belum diisi petugas. */
  semester: number;
  /** Bobot SKS mata kuliah, 0 bila belum diisi petugas. */
  sks?: number;
};

/** Lingkup kuliah mahasiswa: dipakai kartu semester 1–8 di halaman nilai portal. */
export type KuliahWali = {
  /** true bila jenjangnya kampus (punya semester & program studi). */
  kampus: boolean;
  /** Semester mahasiswa saat ini, dibaca dari kelasnya di menu Kelas. */
  semester: number | null;
  /** Nama program studi mahasiswa. */
  prodi: string;
};

/** Catatan hafalan yang sudah diterbitkan petugas. */
export type SetoranWali = {
  id: string;
  tanggal: string | null;
  juz: number | null;
  surah: number | null;
  ayatMulai: number | null;
  ayatSelesai: number | null;
  /** Jumlah ayat yang disetor pada setoran ini. */
  jumlahAyat: number | null;
  materi: string;
  jenis: string;
  penilai: string;
  nilai: string;
  catatan: string;
};

export type DataWali = {
  ok: boolean;
  /** Penyebutan sesuai jenjang: siswa/sekolah/SPP atau mahasiswa/kampus/UKT. */
  istilah?: Istilah | null;
  santri: SantriWali;
  ringkasan: {
    belum: { jumlah: number; nominal: number };
    menunggu: { jumlah: number; nominal: number };
    lunas: { jumlah: number; nominal: number };
    bulanBelum: number;
  };
  tagihan: TagihanWali[];
  menunggu: PembayaranWali[];
  riwayat: PembayaranWali[];
  metode: MetodeWali[];
  /** Nilai rapor yang sudah diterbitkan; kosong berarti belum ada yang terbit. */
  nilai: NilaiWali[];
  /** Kurikulum program studi mahasiswa untuk kartu semester (kosong di sekolah). */
  mapel?: MapelWali[];
  /** Lingkup kuliah: semester mahasiswa & program studinya. */
  kuliah?: KuliahWali;
  rataNilai: number;
  /** Catatan setoran hafalan yang sudah diterbitkan. */
  tahfidz: {
    setoran: SetoranWali[];
  };
  /** Berapa HP wali ini yang sudah menerima notifikasi. */
  notifikasi: { perangkat: number };
};

/**
 * Alamat lengkap portal wali untuk dibagikan lewat WhatsApp bersama PIN.
 *
 * Diambil dari alamat situs yang sedang dibuka, jadi tautannya tetap benar walaupun
 * kampus atau sekolah memakai domain sendiri — tidak ada alamat yang ditulis mati.
 */
export function tautanPortalWali(): string {
  const asal = typeof window === "undefined" ? "" : window.location.origin;
  return `${asal}/#/wali`;
}

export function tokenWali(): string {
  try {
    return window.localStorage.getItem(KUNCI) ?? "";
  } catch {
    return "";
  }
}

function simpanToken(token: string) {
  try {
    if (token) window.localStorage.setItem(KUNCI, token);
    else window.localStorage.removeItem(KUNCI);
  } catch {
    /* penyimpanan peramban tidak tersedia — sesi tetap jalan selama halaman terbuka */
  }
  /* Sesi berubah (masuk, keluar, atau sesi berakhir di server): beri tahu kepala
     halaman dan bagian lain di tab yang sama SEKETIKA, tanpa menunggu muat ulang. */
  try {
    window.dispatchEvent(new Event("wali-sesi"));
  } catch {
    /* bukan peramban dengan Event — abaikan */
  }
}

/** Galat sesi berakhir — portal akan meminta PIN lagi. */
export class SesiWaliHabis extends Error {}

async function mintaWali<T>(jalur: string, opsi: RequestInit = {}): Promise<T> {
  const token = tokenWali();
  const jawab = await fetch(jalur, {
    ...opsi,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { "x-sesi-wali": token } : {}),
      ...(opsi.headers ?? {}),
    },
  });

  let isi: { pesan?: string } = {};
  try {
    isi = await jawab.json();
  } catch {
    throw new Error("Server tidak merespons dengan benar. Coba lagi sebentar.");
  }

  if (jawab.status === 401 && !jalur.endsWith("/masuk")) {
    simpanToken("");
    throw new SesiWaliHabis(isi.pesan ?? "Sesi sudah berakhir. Silakan masuk lagi dengan PIN.");
  }
  if (!jawab.ok) throw new Error(isi.pesan ?? "Permintaan gagal diproses.");

  return isi as T;
}

export const masukWali = async (pin: string) => {
  const jawab = await mintaWali<{ ok: boolean; token: string; santri: SantriWali }>(
    "/api/wali/masuk",
    {
      method: "POST",
      body: JSON.stringify({ pin }),
    },
  );
  simpanToken(jawab.token);
  return jawab;
};

export const keluarWali = async () => {
  try {
    await mintaWali<{ ok: boolean }>("/api/wali/keluar", { method: "POST", body: "{}" });
  } catch {
    /* bila gagal, sesi lokal tetap dibersihkan */
  }
  simpanToken("");
};

export const ambilTagihanWali = () => mintaWali<DataWali>("/api/wali/tagihan");

/**
 * Unggah foto profil peserta didik dari portal wali. Berkas dikirim sebagai base64
 * (sama seperti bukti transfer) dan alamatnya disimpan pada data siswa/mahasiswa.
 */
export async function unggahFotoWali(kiriman: { nama: string; tipe: string; data: string }) {
  const siap = await siapkanKiriman(kiriman);
  return mintaWali<{ ok: boolean; foto: string; santri: SantriWali }>("/api/wali/foto", {
    method: "POST",
    body: JSON.stringify(siap),
  });
}

/** Baca berkas pilihan pengguna menjadi teks base64 untuk dikirim ke server. */
export function bacaBase64(berkas: File): Promise<string> {
  return new Promise((selesai, gagal) => {
    const pembaca = new FileReader();
    pembaca.onload = () => {
      const isi = String(pembaca.result ?? "");
      selesai(isi.includes(",") ? isi.slice(isi.indexOf(",") + 1) : isi);
    };
    pembaca.onerror = () => gagal(new Error("Foto tidak terbaca. Coba pilih berkas lain."));
    pembaca.readAsDataURL(berkas);
  });
}

/* --------------------------- notifikasi HP wali --------------------------- */

/**
 * Mendaftarkan HP yang sedang login ke layanan notifikasi. Server mengikat HP ini
 * pada akun siswa/mahasiswa dari sesi wali, jadi notifikasi tidak tertukar antar wali.
 */
export const daftarkanNotifikasiWali = (langganan: {
  endpoint: string;
  kunci: string;
  auth: string;
  perangkat?: string;
}) =>
  mintaWali<{ ok: boolean; santriId: string; perangkat: number }>("/api/wali/push/daftar", {
    method: "POST",
    body: JSON.stringify(langganan),
  });

/** Melepas ikatan HP ini dari akun wali yang sedang masuk. */
export const lepasNotifikasiWali = (endpoint: string) =>
  mintaWali<{ ok: boolean }>("/api/wali/push/lepas", {
    method: "POST",
    body: JSON.stringify({ endpoint }),
  });

export const statusNotifikasiWali = (endpoint: string) =>
  mintaWali<{ ok: boolean; terdaftar: boolean; perangkat: number }>(
    `/api/wali/push?endpoint=${encodeURIComponent(endpoint)}`,
  );

export const ujiNotifikasiWali = () =>
  mintaWali<{ ok: boolean; pesan: string }>("/api/wali/push/uji", { method: "POST", body: "{}" });

/** Hapus foto profil sehingga portal kembali memakai inisial nama. */
export async function hapusFotoWali() {
  return mintaWali<{ ok: boolean; foto: string; santri: SantriWali }>("/api/wali/foto", {
    method: "DELETE",
  });
}

export const kirimSetoran = async (isian: {
  tagihanIds: string[];
  metode: string;
  catatan: string;
  bukti?: { nama: string; tipe: string; data: string } | null;
}) => {
  const bukti = isian.bukti ? await siapkanKiriman(isian.bukti) : isian.bukti;
  return mintaWali<{ ok: boolean; jumlah: number; nominal: number; pesan: string }>(
    "/api/wali/bayar",
    {
      method: "POST",
      body: JSON.stringify({ ...isian, bukti }),
    },
  );
};
