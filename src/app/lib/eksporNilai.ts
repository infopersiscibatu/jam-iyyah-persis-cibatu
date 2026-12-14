/**
 * Kartu Hasil Studi (KHS) satu mahasiswa sebagai berkas PDF.
 *
 * Isinya mengikuti tabel pada menu Nilai: satu bagian per semester, berisi seluruh mata
 * kuliah program studi mahasiswa itu beserta nilai dan predikatnya. Semester yang sudah
 * dilalui tetap tercetak walaupun mahasiswa sudah naik ke semester berikutnya, sehingga
 * berkasnya bisa dipakai sebagai riwayat nilai.
 *
 * Pustaka PDF (jspdf) baru dipanggil saat tombol unduh ditekan, jadi halaman panel tidak
 * ikut memberat.
 */

import type { MuatanNilai } from "./unitNilai";
import { gambarKop } from "./kopSurat";
import { siapkanLogo } from "./logoKop";

export type BarisKhs = {
  nama: string;
  /** Bobot SKS mata kuliah; null bila belum diisi pada menu Mata Kuliah. */
  sks: number | null;
  /** Angka nilai 0–100; null bila mata kuliahnya belum dinilai. */
  nilai: number | null;
  predikat: string;
  /** Nilai sudah diterbitkan ke portal wali. */
  terbit: boolean;
  adaNilai: boolean;
};

export type BagianSemester = {
  /** Angka semester 1–8; 0 berarti mata kuliah yang belum berisi semester. */
  semester: number;
  baris: BarisKhs[];
};

export type OpsiEksporNilai = {
  /** Data mahasiswa pada kotak identitas. */
  siswa: {
    nama: string;
    /** Semester yang sedang ditempuh (dari menu Kelas); kosong berarti jenjang tanpa semester. */
    semester?: number | string | null;
    kelas?: string;
    prodi?: string;
    jenjang?: string;
  };
  /** Bagian per semester, sudah tersusun (lihat susunKhs). */
  semester: BagianSemester[];
  /** Tahun akademik / semester berjalan, mis. "Ganjil 1447 H". */
  tahunAkademik?: string;
  /** Keterangan satu baris di bawah judul, mis. "Semester 3". */
  keterangan?: string;
  /**
   * Nama sekolah/kampus pemilik berkas. Dipakai pada kop dan kaki berkas — bukan nama
   * situs, supaya kopnya menyebut sekolah/kampusnya sendiri.
   */
  unit?: string;
  /** Logo kop: berkas PNG unit (latar transparan) atau logo lembaga bila belum ada. */
  logo?: string;
  /** Alamat sekolah/kampus pada kop. */
  alamat?: string;
  /** Nomor telepon / WhatsApp sekolah/kampus pada kop. */
  kontak?: string;
  /** Surel sekolah/kampus pada kop. */
  email?: string;
  /** Cadangan bila `unit` kosong. */
  badan?: string;
  judul?: string;
};

/* Warna disamakan dengan token tema panel di src/app/index.css. */
const WARNA = {
  persis: "#0e4b2b",
  krem: "#fffdf8",
  tinta: "#10231a",
  tintaMuda: "#55655d",
  abuAbu: "#8b968f",
  garis: "#e7e4da",
  putih: "#ffffff",
} as const;

const namaBulan = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const tanggalIndo = (tanggal = new Date()) =>
  `${tanggal.getDate()} ${namaBulan[tanggal.getMonth()]} ${tanggal.getFullYear()}`;

/** Angka nilai ditulis dengan koma desimal, seperti di layar. */
const angkaNilai = (nilai: number | null) =>
  nilai === null || !Number.isFinite(nilai)
    ? "–"
    : String(Number(nilai.toFixed(2))).replace(".", ",");

const slug = (teks: string) =>
  teks
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "nilai";

/** Mata kuliah sebagaimana dipakai penyusun kartu hasil studi. */
export type MapelKhs = {
  id: string;
  nama: string;
  semester?: number | null;
  jurusan?: string | null;
  /** Bobot SKS dari menu Mata Kuliah. */
  sks?: number | null;
};

/** Satu nilai sebagaimana dipakai penyusun kartu hasil studi. */
export type NilaiKhs = {
  mapelId: string;
  mapel: string;
  mapelSemester?: number | null;
  nilai: number | string;
  predikat?: string | null;
  /** Nilai sudah diterbitkan; pada portal wali seluruh baris memang sudah terbit. */
  terbit?: boolean;
};

/**
 * Menyusun bagian per semester dari daftar mata kuliah dan daftar nilai.
 *
 * Dipakai dua halaman: menu Nilai di Admin Kampus (lewat susunKhs) dan portal wali
 * (lewat susunBagian langsung). Daftar mata kuliah dipersempit ke program studi mahasiswa
 * ditambah MKU (mata kuliah tanpa program studi). `pilihan` berisi semester yang mau
 * dicetak — kosong berarti semua.
 */
export function susunBagian({
  mapel,
  nilai,
  prodi: namaProdi,
  pilihan,
}: {
  mapel: MapelKhs[];
  nilai: NilaiKhs[];
  /** Nama program studi mahasiswa; kosong berarti semua program studi ikut. */
  prodi?: string | null;
  pilihan?: number[] | null;
}): BagianSemester[] {
  const prodi = (namaProdi ?? "").trim().toLowerCase();
  const perMapel = new Map(nilai.map((n) => [n.mapelId, n]));
  const kelompok = new Map<number, BarisKhs[]>();
  const tambah = (semester: number, baris: BarisKhs) => {
    const daftar = kelompok.get(semester) ?? [];
    daftar.push(baris);
    kelompok.set(semester, daftar);
  };
  const diminta = (semester: number) => !pilihan?.length || pilihan.includes(semester);

  for (const m of mapel) {
    const jurusan = (m.jurusan ?? "").trim().toLowerCase();
    /* Mata kuliah program studi lain tidak ikut; MKU (tanpa prodi) selalu ikut. */
    if (prodi && jurusan && jurusan !== prodi) continue;
    const semesterMataKuliah = m.semester ?? 0;
    if (!diminta(semesterMataKuliah)) continue;

    const terisi = perMapel.get(m.id) ?? null;
    tambah(semesterMataKuliah, {
      nama: m.nama,
      sks: m.sks && m.sks > 0 ? m.sks : null,
      nilai: terisi ? Number(terisi.nilai) : null,
      predikat: terisi?.predikat ?? "",
      terbit: terisi?.terbit ?? false,
      adaNilai: Boolean(terisi),
    });
  }

  /* Nilai lama yang mata kuliahnya sudah tidak aktif tetap ikut tercetak. */
  const dikenal = new Set(mapel.map((m) => m.id));
  for (const n of nilai) {
    if (dikenal.has(n.mapelId)) continue;
    const semesterNilai = n.mapelSemester ?? 0;
    if (!diminta(semesterNilai)) continue;
    tambah(semesterNilai, {
      nama: n.mapel,
      sks: null,
      nilai: Number(n.nilai),
      predikat: n.predikat ?? "",
      terbit: n.terbit ?? true,
      adaNilai: true,
    });
  }

  return [...kelompok.entries()]
    .sort((a, b) => (a[0] === 0 ? 1 : b[0] === 0 ? -1 : a[0] - b[0]))
    .map(([semester, baris]) => ({
      semester,
      baris: [...baris].sort((a, b) => a.nama.localeCompare(b.nama, "id")),
    }));
}

/**
 * Menyusun bagian per semester dari jawaban menu Nilai di Admin Kampus.
 *
 * `muatan` diambil dengan `semua: true` supaya seluruh mata kuliah jenjang ikut terbaca.
 */
export function susunKhs(muatan: MuatanNilai, pilihan?: number[] | null): BagianSemester[] {
  return susunBagian({
    mapel: muatan.mapel,
    nilai: muatan.nilai,
    prodi: muatan.lingkup?.prodi?.nama ?? "",
    pilihan,
  });
}

/** Nilai mutu tiap predikat — dasar penghitungan IPK. */
const MUTU: Record<string, number> = {
  A: 4,
  "A-": 3.7,
  "B+": 3.3,
  B: 3,
  "B-": 2.7,
  "C+": 2.3,
  C: 2,
  "C-": 1.7,
  D: 1,
  E: 0,
};

/**
 * Nilai mutu satu baris.
 *
 * Predikat yang tersimpan dipakai lebih dahulu; bila kosong, angkanya diterjemahkan dengan
 * skala menu Nilai: A ≥ 85, B ≥ 70, C ≥ 60, D ≥ 50, E di bawah 50.
 */
const mutuBaris = (baris: BarisKhs): number | null => {
  if (!baris.adaNilai || baris.nilai === null) return null;
  const predikat = (baris.predikat ?? "").trim().toUpperCase();
  if (predikat in MUTU) return MUTU[predikat];
  const n = baris.nilai;
  if (n >= 85) return 4;
  if (n >= 70) return 3;
  if (n >= 60) return 2;
  if (n >= 50) return 1;
  return 0;
};

/**
 * IPK satu tabel semester: jumlah (mutu × SKS) dibagi jumlah SKS yang sudah bernilai.
 *
 * Baris tanpa SKS tidak menambah bobot, tetapi tetap dipakai bila seluruh baris belum
 * berisi SKS — hasilnya lalu rata-rata mutu saja. `null` berarti belum ada nilai.
 */
export function indeksPrestasi(baris: BarisKhs[]): number | null {
  let bobot = 0;
  let sks = 0;
  let jumlahMutu = 0;
  let jumlah = 0;
  for (const b of baris) {
    const mutu = mutuBaris(b);
    if (mutu === null) continue;
    jumlah += 1;
    jumlahMutu += mutu;
    if (b.sks && b.sks > 0) {
      bobot += mutu * b.sks;
      sks += b.sks;
    }
  }
  if (sks > 0) return Math.round((bobot / sks) * 100) / 100;
  if (jumlah > 0) return Math.round((jumlahMutu / jumlah) * 100) / 100;
  return null;
}

/** IPK ditulis dua angka di belakang koma, seperti di layar. */
const angkaIpk = (ipk: number | null) => (ipk === null ? "–" : ipk.toFixed(2).replace(".", ","));

/** Berkas PDF kartu hasil studi satu mahasiswa. */
export async function buatNilaiPdf(opsi: OpsiEksporNilai): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;

  const dok = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4", compress: true });
  const lebar = dok.internal.pageSize.getWidth();
  const tinggi = dok.internal.pageSize.getHeight();
  const tepi = 34;
  const lebarIsi = lebar - tepi * 2;

  const logo = await siapkanLogo(opsi.logo);
  const judul = opsi.judul?.trim() || "Kartu Hasil Studi";
  /* Nama unit dipakai juga pada kaki setiap halaman. */
  const badan = opsi.unit?.trim() || opsi.badan?.trim() || "";

  /*
   * Kop berbentuk kop surat: logo di kiri, blok teks di tengah berisi judul berkas,
   * nama sekolah/kampus, tahun akademik, alamat, serta nomor dan surel unit.
   */
  const yKop = gambarKop(
    dok,
    {
      unit: opsi.unit,
      badan: opsi.badan,
      alamat: opsi.alamat,
      kontak: opsi.kontak,
      email: opsi.email,
      judul,
      tahunAkademik: opsi.tahunAkademik,
      logo,
    },
    { tepi, lebarHalaman: lebar },
  );

  /*
   * Tidak ada tulisan tambahan di bawah kop: tanggal cetak sudah ada di kaki halaman dan
   * semester yang dicetak sudah tertulis sebagai judul tiap tabel.
   */
  const yAwal = yKop + 16;

  /* -------------------------------- identitas -------------------------------- */
  /*
   * Identitas memakai semester, bukan kelas: di kampus semester itulah yang menentukan
   * mata kuliah mana yang tercetak. Jenjang yang tidak memakai semester (sekolah) tetap
   * memakai baris kelas supaya tidak kosong.
   */
  const semesterSiswa = String(opsi.siswa.semester ?? "").trim();
  const identitas: { label: string; isi: string }[] = [
    { label: "Nama", isi: opsi.siswa.nama || "–" },
    semesterSiswa
      ? { label: "Semester", isi: semesterSiswa }
      : { label: "Kelas", isi: opsi.siswa.kelas?.trim() || "–" },
    { label: "Program studi", isi: opsi.siswa.prodi?.trim() || (opsi.siswa.jenjang ?? "–") },
  ];

  /*
   * Label rata kiri pada satu kolom, titik dua tepat setelah label terpanjang, dan
   * isiannya mulai dari kolom yang sama — jadi ketiganya lurus dari atas ke bawah.
   * Tinggi kotak dihitung dari jumlah baris, jadi jarak atas dan bawahnya sama.
   */
  dok.setFont("helvetica", "normal");
  dok.setFontSize(8.5);
  const xLabel = tepi + 16;
  const xTitikDua =
    xLabel + Math.max(...identitas.map((baris) => dok.getTextWidth(baris.label))) + 6;
  const xNilai = xTitikDua + 10;
  const lebarNilai = lebar - tepi - xNilai - 14;
  dok.setFont("helvetica", "bold");
  dok.setFontSize(9.5);
  const barisIdentitas = identitas.map((baris) => ({
    ...baris,
    potongan: dok.splitTextToSize(baris.isi, lebarNilai) as string[],
  }));
  const JARAK_BARIS = 16;
  const PADDING_KOTAK = 9;
  const tinggiIsi = barisIdentitas.reduce(
    (jumlah, b) => jumlah + Math.max(1, b.potongan.length) * JARAK_BARIS,
    0,
  );
  const tinggiKotak = PADDING_KOTAK * 2 + tinggiIsi;

  dok.setFillColor(WARNA.krem);
  dok.setDrawColor(WARNA.garis);
  dok.setLineWidth(0.6);
  dok.roundedRect(tepi, yAwal, lebarIsi, tinggiKotak, 6, 6, "FD");

  let yBaris = yAwal + PADDING_KOTAK;
  for (const baris of barisIdentitas) {
    const tinggi = Math.max(1, baris.potongan.length) * JARAK_BARIS;
    /* Garis tengah tiap baris dipakai sebagai dasar tulisan supaya jaraknya rata. */
    const dasar = yBaris + tinggi / 2 + 3.2;
    dok.setFont("helvetica", "normal");
    dok.setFontSize(8.5);
    dok.setTextColor(WARNA.abuAbu);
    dok.text(baris.label, xLabel, dasar);
    dok.text(":", xTitikDua, dasar);
    dok.setFont("helvetica", "bold");
    dok.setFontSize(9.5);
    dok.setTextColor(WARNA.tinta);
    dok.text(baris.potongan[0] ?? "", xNilai, dasar);
    for (let lain = 1; lain < baris.potongan.length; lain += 1) {
      dok.text(baris.potongan[lain], xNilai, dasar + lain * JARAK_BARIS);
    }
    yBaris += tinggi;
  }

  /* ----------------------------- tabel per semester ----------------------------- */
  let y = yAwal + tinggiKotak + 26;
  /* Tidak ada catatan tanda bintang: nilai yang belum terbit pun tidak diberi tanda. */

  if (opsi.semester.length === 0) {
    dok.setFont("helvetica", "normal");
    dok.setFontSize(9.5);
    dok.setTextColor(WARNA.tintaMuda);
    dok.text("Belum ada mata kuliah yang bisa dicetak pada pilihan ini.", tepi, y);
    y += 18;
  }

  for (const bagian of opsi.semester) {
    const judulBagian =
      bagian.semester === 0 ? "Mata kuliah tanpa semester" : `Semester ${bagian.semester}`;
    dok.setFont("helvetica", "bold");
    dok.setFontSize(10);
    dok.setTextColor(WARNA.persis);
    dok.text(judulBagian, tepi, y);

    /* Rekap jumlah mata kuliah tidak lagi dicetak; yang tampil hanya baris IPK. */
    const ipk = indeksPrestasi(bagian.baris);

    autoTable(dok, {
      startY: y + 6,
      margin: { left: tepi, right: tepi, bottom: 46 },
      theme: "grid",
      head: [["No", "Mata kuliah", "SKS", "Nilai", "Predikat"]],
      body: bagian.baris.map((baris, urutan) => [
        String(urutan + 1),
        baris.nama,
        baris.sks ? String(baris.sks) : "–",
        baris.adaNilai ? angkaNilai(baris.nilai) : "–",
        baris.adaNilai ? baris.predikat || "–" : "–",
      ]),
      styles: {
        font: "helvetica",
        fontSize: 8.5,
        cellPadding: { top: 4.5, right: 6, bottom: 4.5, left: 6 },
        textColor: WARNA.tinta,
        lineColor: WARNA.garis,
        lineWidth: 0.5,
      },
      headStyles: {
        fillColor: WARNA.persis,
        textColor: WARNA.putih,
        fontStyle: "bold",
        fontSize: 7.5,
        halign: "left",
      },
      /* Baris IPK tepat di bawah tabel, seperti kolom penutup pada kartu hasil studi. */
      foot: [
        [
          { content: "IPK", colSpan: 3, styles: { halign: "right" } },
          { content: angkaIpk(ipk), colSpan: 2, styles: { halign: "center" } },
        ],
      ],
      footStyles: {
        fillColor: WARNA.krem,
        textColor: WARNA.persis,
        fontStyle: "bold",
        fontSize: 9,
        lineColor: WARNA.garis,
        lineWidth: 0.5,
      },
      alternateRowStyles: { fillColor: WARNA.krem },
      didParseCell: (data) => {
        /* Kepala kolom angka dan predikat di tengah, sejajar dengan isinya. */
        if (data.section === "head" && data.column.index > 0) data.cell.styles.halign = "center";
      },
      columnStyles: {
        0: { cellWidth: 26, halign: "center", textColor: WARNA.abuAbu },
        1: { cellWidth: "auto" },
        2: { cellWidth: 34, halign: "center", textColor: WARNA.abuAbu },
        3: { cellWidth: 54, halign: "center", fontStyle: "bold" },
        4: { cellWidth: 62, halign: "center" },
      },
      didDrawPage: () => {
        /* Kop hanya di halaman pertama; halaman lanjutan diberi judul kecil. */
        if (dok.getCurrentPageInfo().pageNumber > 1) {
          dok.setFont("helvetica", "bold");
          dok.setFontSize(10);
          dok.setTextColor(WARNA.persis);
          dok.text(`${judul} · ${opsi.siswa.nama}`, tepi, 40);
          dok.setDrawColor(WARNA.garis);
          dok.setLineWidth(0.6);
          dok.line(tepi, 48, lebar - tepi, 48);
        }
      },
    });

    const akhir = (dok as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY;
    y = (akhir ?? y) + 24;
  }

  /* ------------------------------ kaki tiap halaman ------------------------------ */
  const jumlahHalaman = dok.getNumberOfPages();
  for (let halaman = 1; halaman <= jumlahHalaman; halaman += 1) {
    dok.setPage(halaman);
    dok.setFont("helvetica", "normal");
    dok.setFontSize(7);
    dok.setTextColor(WARNA.abuAbu);
    dok.text(badan, tepi, tinggi - 18);
    dok.text(`Halaman ${halaman} dari ${jumlahHalaman}`, lebar / 2, tinggi - 18, {
      align: "center",
    });
    dok.text(tanggalIndo(), lebar - tepi, tinggi - 18, { align: "right" });
  }

  return dok.output("blob");
}

/* ---------------------- daftar nilai satu mata kuliah (kampus) ---------------------- */

/** Satu mahasiswa pada daftar nilai sebuah mata kuliah. */
export type BarisDaftarNilai = {
  nama: string;
  /** Angka nilai 0–100; null berarti belum dinilai. */
  nilai: number | null;
  predikat: string;
};

export type OpsiDaftarNilai = {
  /** Mata kuliah yang nilainya didaftar. */
  mapel: { nama: string; kode?: string; sks?: number; semester?: number; jurusan?: string };
  /** Mahasiswa prodi & semester mata kuliah ini beserta nilainya. */
  santri: BarisDaftarNilai[];
  tahunAkademik?: string;
  unit?: string;
  badan?: string;
  alamat?: string;
  kontak?: string;
  email?: string;
  logo?: string;
  judul?: string;
};

/**
 * Berkas PDF daftar nilai satu mata kuliah — laporan KHS dari sisi mata kuliah.
 *
 * Kopnya sama dengan kartu hasil studi (kop surat), lalu identitas mata kuliah dan tabel
 * mahasiswa beserta nilai dan predikatnya.
 */
export async function buatDaftarNilaiPdf(opsi: OpsiDaftarNilai): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;

  const dok = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4", compress: true });
  const lebar = dok.internal.pageSize.getWidth();
  const tinggi = dok.internal.pageSize.getHeight();
  const tepi = 34;
  const lebarIsi = lebar - tepi * 2;
  const badan = opsi.unit?.trim() || opsi.badan?.trim() || "";
  const judul = opsi.judul?.trim() || "Daftar Nilai";
  const logo = await siapkanLogo(opsi.logo);

  const yKop = gambarKop(
    dok,
    {
      unit: opsi.unit,
      badan: opsi.badan,
      alamat: opsi.alamat,
      kontak: opsi.kontak,
      email: opsi.email,
      judul,
      tahunAkademik: opsi.tahunAkademik,
      logo,
    },
    { tepi, lebarHalaman: lebar },
  );

  /* -------------------------------- identitas -------------------------------- */
  const identitas = [
    { label: "Mata kuliah", isi: opsi.mapel.nama || "–" },
    {
      label: "Program studi",
      isi: opsi.mapel.jurusan?.trim() || (opsi.mapel.kode ?? "") || "–",
    },
    {
      label: "Semester",
      isi: opsi.mapel.semester ? String(opsi.mapel.semester) : "–",
    },
    { label: "SKS", isi: opsi.mapel.sks ? String(opsi.mapel.sks) : "–" },
  ];

  const xLabel = tepi + 16;
  dok.setFont("helvetica", "normal");
  dok.setFontSize(8.5);
  const xTitikDua =
    xLabel + Math.max(...identitas.map((baris) => dok.getTextWidth(baris.label))) + 6;
  const xNilai = xTitikDua + 10;
  const lebarNilai = lebar - tepi - xNilai - 14;

  dok.setFont("helvetica", "bold");
  dok.setFontSize(9.5);
  const barisIdentitas = identitas.map((baris) => ({
    ...baris,
    potongan: dok.splitTextToSize(baris.isi, lebarNilai) as string[],
  }));

  const JARAK_BARIS = 16;
  const PADDING_KOTAK = 9;
  const tinggiIsi = barisIdentitas.reduce(
    (jumlah, b) => jumlah + Math.max(1, b.potongan.length) * JARAK_BARIS,
    0,
  );
  const yAwal = yKop + 16;
  const tinggiKotak = PADDING_KOTAK * 2 + tinggiIsi;

  dok.setFillColor(WARNA.krem);
  dok.setDrawColor(WARNA.garis);
  dok.setLineWidth(0.6);
  dok.roundedRect(tepi, yAwal, lebarIsi, tinggiKotak, 6, 6, "FD");

  let yBaris = yAwal + PADDING_KOTAK;
  for (const baris of barisIdentitas) {
    const tinggi = Math.max(1, baris.potongan.length) * JARAK_BARIS;
    const dasar = yBaris + tinggi / 2 + 3.2;
    dok.setFont("helvetica", "normal");
    dok.setFontSize(8.5);
    dok.setTextColor(WARNA.abuAbu);
    dok.text(baris.label, xLabel, dasar);
    dok.text(":", xTitikDua, dasar);
    dok.setFont("helvetica", "bold");
    dok.setFontSize(9.5);
    dok.setTextColor(WARNA.tinta);
    dok.text(baris.potongan[0] ?? "", xNilai, dasar);
    for (let lain = 1; lain < baris.potongan.length; lain += 1) {
      dok.text(baris.potongan[lain], xNilai, dasar + lain * JARAK_BARIS);
    }
    yBaris += tinggi;
  }

  /* ---------------------------------- tabel ---------------------------------- */
  const y = yAwal + tinggiKotak + 22;
  autoTable(dok, {
    startY: y,
    margin: { left: tepi, right: tepi, bottom: 46 },
    theme: "grid",
    /* Judul kolom kapital di awal dan rata tengah, mis. "Nama Mahasiswa". */
    head: [["No", "Nama Mahasiswa", "Nilai", "Predikat"]],
    body: opsi.santri.map((baris, urutan) => [
      String(urutan + 1),
      baris.nama,
      baris.nilai === null ? "–" : angkaNilai(baris.nilai),
      baris.nilai === null ? "–" : baris.predikat || "–",
    ]),
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: { top: 4.5, right: 6, bottom: 4.5, left: 6 },
      textColor: WARNA.tinta,
      lineColor: WARNA.garis,
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: WARNA.persis,
      textColor: WARNA.putih,
      fontStyle: "bold",
      fontSize: 7.5,
      halign: "center",
      valign: "middle",
    },
    alternateRowStyles: { fillColor: WARNA.krem },
    columnStyles: {
      0: { cellWidth: 30, halign: "center", textColor: WARNA.abuAbu },
      1: { cellWidth: "auto" },
      2: { cellWidth: 58, halign: "center", fontStyle: "bold" },
      3: { cellWidth: 66, halign: "center" },
    },
    didDrawPage: () => {
      if (dok.getCurrentPageInfo().pageNumber > 1) {
        dok.setFont("helvetica", "bold");
        dok.setFontSize(10);
        dok.setTextColor(WARNA.persis);
        dok.text(`${judul} · ${opsi.mapel.nama}`, tepi, 40);
        dok.setDrawColor(WARNA.garis);
        dok.setLineWidth(0.6);
        dok.line(tepi, 48, lebar - tepi, 48);
      }
    },
  });

  /* ------------------------------ kaki tiap halaman ------------------------------ */
  const jumlahHalaman = dok.getNumberOfPages();
  for (let halaman = 1; halaman <= jumlahHalaman; halaman += 1) {
    dok.setPage(halaman);
    dok.setFont("helvetica", "normal");
    dok.setFontSize(7);
    dok.setTextColor(WARNA.abuAbu);
    dok.text(badan, tepi, tinggi - 18);
    dok.text(`Halaman ${halaman} dari ${jumlahHalaman}`, lebar / 2, tinggi - 18, {
      align: "center",
    });
    dok.text(tanggalIndo(), lebar - tepi, tinggi - 18, { align: "right" });
  }

  return dok.output("blob");
}

/** Nama berkas daftar nilai, mis. nilai-bahasa-arab-i-semester-1.pdf. */
export function namaBerkasDaftarNilai(opsi: OpsiDaftarNilai): string {
  const semester = opsi.mapel.semester ? `-semester-${opsi.mapel.semester}` : "";
  return `${slug(`nilai-${opsi.mapel.nama}`)}${semester}.pdf`;
}

/** Unduh daftar nilai satu mata kuliah sebagai berkas PDF. */
export async function unduhDaftarNilaiPdf(opsi: OpsiDaftarNilai): Promise<void> {
  simpanBlob(await buatDaftarNilaiPdf(opsi), namaBerkasDaftarNilai(opsi));
}

/** Nama berkas unduhan, mis. khs-aisyah-semester-3.pdf. */
export function namaBerkasKhs(opsi: OpsiEksporNilai, pilihan?: number[] | null): string {
  const semester = pilihan?.length ? `semester-${pilihan.join("-")}` : "semester-1-8";
  return `${slug(`khs-${opsi.siswa.nama}`)}-${semester}.pdf`;
}

const simpanBlob = (blob: Blob, nama: string) => {
  const tautan = document.createElement("a");
  const alamat = URL.createObjectURL(blob);
  tautan.href = alamat;
  tautan.download = nama;
  tautan.rel = "noopener";
  document.body.appendChild(tautan);
  tautan.click();
  tautan.remove();
  /* Alamat blob baru dilepas setelah peramban selesai mengunduh. */
  setTimeout(() => URL.revokeObjectURL(alamat), 10000);
};

/** Unduh kartu hasil studi sebagai berkas PDF. */
export async function unduhNilaiPdf(
  opsi: OpsiEksporNilai,
  pilihan?: number[] | null,
): Promise<void> {
  simpanBlob(await buatNilaiPdf(opsi), namaBerkasKhs(opsi, pilihan));
}
