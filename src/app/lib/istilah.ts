/**
 * Kosa kata istilah yang dipakai bersama oleh seluruh halaman unit.
 *
 * Penyebutan menyesuaikan jenjang pendidikan unitnya: sekolah dan madrasah memakai
 * istilah sekolah (Siswa, Sekolah, SPP, NIS), sedangkan perguruan tinggi memakai
 * istilah kampus (Mahasiswa, Kampus, UKT, NIM, Program Studi, mata kuliah).
 *
 * Halaman unit mengisi kosa kata ini dari sesi masuknya (server mengirim "istilah"),
 * lalu setiap komponen membacanya lewat useIstilah() agar kalimatnya ikut menyesuaikan.
 */
import { useSyncExternalStore } from "react";
import { istilahMadrasah, istilahSekolah, Kampus, type Istilah } from "../data/pendidikan";

export type { Istilah };

/** Kosa kata bawaan sebelum sesi unit terbaca: istilah sekolah. */
export const ISTILAH_BAWAAN: Istilah = istilahSekolah;

/** Menentukan kosa kata dari jenjang sebuah unit. */
export function istilahDariJenjang(jenjang?: { slug?: string | null; nama?: string | null } | null): Istilah {
  const slug = String(jenjang?.slug ?? "").trim().toLowerCase();
  const nama = String(jenjang?.nama ?? "").trim().toLowerCase();
  if (slug === "pt" || /tinggi|kampus/.test(nama)) return Kampus;
  if (slug === "mdt" || /diniyyah/.test(nama)) return istilahMadrasah;
  return istilahSekolah;
}

let keadaan: Istilah = ISTILAH_BAWAAN;
const pendengar = new Set<() => void>();

/** Kosa kata dasar menurut unit pada data sesi. */
function dasarIstilah(baru?: Istilah | null): Istilah {
  const unit = String(baru?.unit ?? "").trim().toLowerCase();
  const sebutan = String(baru?.sebutan ?? "").trim().toLowerCase();
  if (unit === "kampus" || sebutan === "mahasiswa") return Kampus;
  if (unit === "madrasah") return istilahMadrasah;
  return istilahSekolah;
}

/** Dipanggil halaman unit setelah sesi masuknya terbaca. */
export function setIstilahUnit(baru?: Istilah | null) {
  /* Data sesi bisa saja belum memuat kosa kata terbaru (ruang, profil peserta, tingkat),
     jadi isinya dilengkapi lebih dulu dari kosa kata dasar unit yang sama. */
  keadaan = baru ? { ...dasarIstilah(baru), ...baru } : ISTILAH_BAWAAN;
  for (const dengar of pendengar) dengar();
}

export function ambilIstilah(): Istilah {
  return keadaan;
}

export function useIstilah(): Istilah {
  return useSyncExternalStore(
    (dengar) => {
      pendengar.add(dengar);
      return () => pendengar.delete(dengar);
    },
    () => keadaan,
    () => ISTILAH_BAWAAN,
  );
}
