/**
 * Kop surat untuk berkas PDF (KHS, laporan Tata Usaha, dan laporan lainnya).
 *
 * Bentuknya seperti kop surat resmi: logo di sebelah kiri, lalu blok teks yang di tengah
 * berisi judul berkas, nama sekolah/kampus, tahun akademik, alamat, serta nomor dan surel
 * unit. Di bawahnya diberi garis ganda sebagai pemisah kop dan isi berkas.
 */

import type { jsPDF } from "jspdf";
import type { LogoKop } from "./logoKop";

const WARNA = {
  persis: "#0e4b2b",
  tinta: "#10231a",
  tintaMuda: "#55655d",
  garis: "#e7e4da",
} as const;

export type IsiKop = {
  /** Nama sekolah/kampus — baris terbesar pada kop. */
  unit?: string;
  /** Cadangan bila nama unit kosong. */
  badan?: string;
  /** Alamat lengkap unit. */
  alamat?: string;
  /** Nomor telepon / WhatsApp unit. */
  kontak?: string;
  /** Surel unit. */
  email?: string;
  /** Judul berkas, mis. "Kartu Hasil Studi" atau "Laporan Tagihan". */
  judul: string;
  /** Tahun akademik/ajaran; yang dicetak hanya angkanya, mis. "2026 - 2027". */
  tahunAkademik?: string;
  logo?: LogoKop | null;
};

/**
 * "Ganjil 2026/2027" → "2026 - 2027".
 *
 * Petugas biasa menulis tahun ajaran sebagai "2026/2027"; kop mencetaknya dengan tanda
 * hubung sesuai bentuk baku. Teks yang tidak memuat dua tahun dikembalikan apa adanya.
 */
export function tahunAjaran(teks?: string): string {
  const isi = (teks ?? "").trim();
  if (!isi) return "";
  const pasangan = isi.match(/(\d{4})\s*[/\\–—-]\s*(\d{4})/);
  if (pasangan) return `${pasangan[1]} - ${pasangan[2]}`;
  const satu = isi.match(/\b(\d{4})\b/);
  return satu ? satu[1] : isi;
}

/**
 * Menggambar kop surat dan mengembalikan posisi Y setelah garis kop.
 *
 * Semua ukuran dalam satuan yang sama dengan dokumen (pt untuk PDF A4).
 */
export function gambarKop(
  dok: jsPDF,
  isi: IsiKop,
  { tepi, lebarHalaman }: { tepi: number; lebarHalaman: number },
): number {
  const nama = (isi.unit ?? "").trim() || (isi.badan ?? "").trim();
  const tahun = tahunAjaran(isi.tahunAkademik);
  const kontak = [isi.kontak?.trim(), isi.email?.trim()].filter(Boolean).join(" · ");
  const logo = isi.logo ?? null;

  /* Logo di kiri kop; lebarnya mengikuti bentuk aslinya supaya tidak gepeng. */
  const tinggiLogo = 46;
  const lebarLogo = logo ? Math.min(84, Math.max(18, tinggiLogo * logo.rasio)) : 0;
  const xTeks = tepi + (logo ? lebarLogo + 16 : 0);
  const lebarTeks = Math.max(140, lebarHalaman - tepi - xTeks);
  const tengah = xTeks + lebarTeks / 2;

  /* Seluruh baris disusun lebih dahulu supaya tinggi blok teks bisa dihitung. */
  dok.setFont("helvetica", "bold");
  dok.setFontSize(9);
  const judul = dok.splitTextToSize((isi.judul ?? "").toUpperCase(), lebarTeks) as string[];

  dok.setFont("helvetica", "bold");
  dok.setFontSize(15);
  const namaBaris = nama ? (dok.splitTextToSize(nama, lebarTeks) as string[]) : [];

  dok.setFont("helvetica", "normal");
  dok.setFontSize(8.5);
  const alamat = isi.alamat?.trim()
    ? (dok.splitTextToSize(isi.alamat.trim(), lebarTeks) as string[]).slice(0, 2)
    : [];
  const kontakBaris = kontak
    ? (dok.splitTextToSize(kontak, lebarTeks) as string[]).slice(0, 1)
    : [];

  const JARAK_JUDUL = 11;
  const JARAK_NAMA = 16;
  const JARAK_KECIL = 10.5;
  const barisKecil = (tahun ? 1 : 0) + alamat.length + kontakBaris.length;
  const tinggiTeks =
    judul.length * JARAK_JUDUL + namaBaris.length * JARAK_NAMA + barisKecil * JARAK_KECIL;

  /* Kop dimulai sedikit di bawah tepi atas halaman. */
  const atas = 26;
  const tinggiBlok = Math.max(tinggiLogo, tinggiTeks);
  if (logo) {
    const yLogo = atas + Math.max(0, (tinggiBlok - tinggiLogo) / 2);
    dok.addImage(logo.dataUrl, "PNG", tepi, yLogo, lebarLogo, tinggiLogo, "logoKop", "FAST");
  }

  let y = atas + Math.max(0, (tinggiBlok - tinggiTeks) / 2);

  /* Judul berkas: huruf kecil semua di atas nama unit, dengan warna yang lebih lembut. */
  if (judul.length > 0) {
    dok.setFont("helvetica", "bold");
    dok.setFontSize(9);
    dok.setTextColor(WARNA.tintaMuda);
    dok.text(judul, tengah, y, { align: "center", baseline: "top" });
    y += judul.length * JARAK_JUDUL + 1;
  }

  if (namaBaris.length > 0) {
    dok.setFont("helvetica", "bold");
    dok.setFontSize(15);
    dok.setTextColor(WARNA.persis);
    dok.text(namaBaris, tengah, y, { align: "center", baseline: "top" });
    y += namaBaris.length * JARAK_NAMA;
  }

  dok.setFont("helvetica", "normal");
  if (tahun) {
    dok.setFontSize(9.5);
    dok.setTextColor(WARNA.tinta);
    dok.text(`Tahun Akademik ${tahun}`, tengah, y, { align: "center", baseline: "top" });
    y += JARAK_KECIL;
  }

  if (alamat.length > 0) {
    dok.setFontSize(8.5);
    dok.setTextColor(WARNA.tintaMuda);
    dok.text(alamat, tengah, y, { align: "center", baseline: "top" });
    y += alamat.length * JARAK_KECIL;
  }

  if (kontakBaris.length > 0) {
    dok.setFontSize(8.5);
    dok.setTextColor(WARNA.tintaMuda);
    dok.text(kontakBaris, tengah, y, { align: "center", baseline: "top" });
    y += JARAK_KECIL;
  }

  /* Garis ganda pemisah kop dan isi berkas. */
  const yGaris = Math.max(y + 6, atas + tinggiBlok + 8);
  dok.setDrawColor(WARNA.persis);
  dok.setLineWidth(1.3);
  dok.line(tepi, yGaris, lebarHalaman - tepi, yGaris);
  dok.setDrawColor(WARNA.garis);
  dok.setLineWidth(0.6);
  dok.line(tepi, yGaris + 3, lebarHalaman - tepi, yGaris + 3);
  dok.setLineWidth(0.5);

  return yGaris + 3;
}
