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
  siswa: { nama: string; kelas?: string; prodi?: string; jenjang?: string };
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

type Logo = { dataUrl: string; format: "PNG" | "JPEG"; rasio: number };

/** Logo kop dibaca dari alamat di dalam situs lalu disisipkan sebagai data URL. */
let logoTersimpan: Logo | null | undefined;

async function ambilLogo(alamat?: string): Promise<Logo | null> {
  if (!alamat) return null;
  if (logoTersimpan !== undefined) return logoTersimpan;
  try {
    const jawab = await fetch(alamat, { cache: "force-cache" });
    if (!jawab.ok) throw new Error("logo tidak bisa diambil");
    const isi = await jawab.blob();
    /* Logo PNG dengan latar transparan dipakai apa adanya; jenis lain tetap diterima. */
    const format = isi.type === "image/jpeg" ? "JPEG" : "PNG";
    const dataUrl = await new Promise<string>((selesai, gagal) => {
      const pembaca = new FileReader();
      pembaca.onload = () => selesai(String(pembaca.result));
      pembaca.onerror = () => gagal(new Error("logo gagal dibaca"));
      pembaca.readAsDataURL(isi);
    });
    /* Lebar dan tinggi asli dicatat supaya logo tidak tergencet jadi kotak. */
    const rasio = await new Promise<number>((selesai) => {
      const gambar = new Image();
      const catat = (nilai: number) => selesai(Math.min(6, Math.max(0.15, nilai)));
      gambar.onload = () =>
        catat(
          gambar.naturalWidth && gambar.naturalHeight
            ? gambar.naturalWidth / gambar.naturalHeight
            : 1,
        );
      gambar.onerror = () => catat(1);
      /* Gambar yang tidak kunjung termuat tidak boleh menahan pembuatan berkas. */
      setTimeout(() => catat(1), 1500);
      gambar.src = dataUrl;
    });
    logoTersimpan = { dataUrl, format, rasio };
    return logoTersimpan;
  } catch {
    logoTersimpan = null;
    return null;
  }
}

/** Berkas PDF kartu hasil studi satu mahasiswa. */
export async function buatNilaiPdf(opsi: OpsiEksporNilai): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;

  const dok = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4", compress: true });
  const lebar = dok.internal.pageSize.getWidth();
  const tinggi = dok.internal.pageSize.getHeight();
  const tepi = 34;
  const lebarIsi = lebar - tepi * 2;

  const logo = await ambilLogo(opsi.logo);
  /* Kop menyebut sekolah/kampusnya, bukan nama situs. */
  const badan = opsi.unit?.trim() || opsi.badan?.trim() || "";
  const judul = opsi.judul?.trim() || "Kartu Hasil Studi";

  /* ------------------------------------ kop ------------------------------------ */
  let tepiKanan = lebar - tepi;
  if (logo) {
    /* Tinggi tetap 34 pt, lebarnya mengikuti bentuk asli logo (tidak gepeng). */
    const tinggiLogo = 34;
    const lebarLogo = Math.min(70, Math.max(12, tinggiLogo * logo.rasio));
    dok.addImage(
      logo.dataUrl,
      logo.format,
      lebar - tepi - lebarLogo,
      26 + (tinggiLogo - tinggiLogo) / 2,
      lebarLogo,
      tinggiLogo,
      "logokhs",
    );
    tepiKanan = lebar - tepi - lebarLogo - 10;
  }

  const lebarKop = lebarIsi / 2 - (logo ? 54 : 0);
  dok.setFont("helvetica", "bold");
  dok.setFontSize(11);
  dok.setTextColor(WARNA.persis);
  dok.text(dok.splitTextToSize(badan, lebarKop), tepiKanan, 40, { align: "right" });

  dok.setFont("helvetica", "bold");
  dok.setFontSize(15);
  dok.setTextColor(WARNA.persis);
  dok.text(judul, tepi, 38);

  dok.setFont("helvetica", "normal");
  dok.setFontSize(8.5);
  dok.setTextColor(WARNA.tintaMuda);
  const barisKeterangan = [opsi.keterangan, opsi.tahunAkademik].filter(Boolean).join(" · ");
  if (barisKeterangan) dok.text(barisKeterangan, tepi, 51);

  dok.setFontSize(7.5);
  dok.setTextColor(WARNA.abuAbu);
  dok.text(`Dicetak ${tanggalIndo()}`, tepi, 62);

  dok.setDrawColor(WARNA.persis);
  dok.setLineWidth(1.3);
  dok.line(tepi, 72, lebar - tepi, 72);
  dok.setDrawColor(WARNA.garis);
  dok.setLineWidth(0.6);
  dok.line(tepi, 74.5, lebar - tepi, 74.5);

  /* -------------------------------- identitas -------------------------------- */
  const identitas: { label: string; isi: string }[] = [
    { label: "Nama", isi: opsi.siswa.nama || "–" },
    { label: "Kelas", isi: opsi.siswa.kelas?.trim() || "–" },
    { label: "Program studi", isi: opsi.siswa.prodi?.trim() || (opsi.siswa.jenjang ?? "–") },
  ];

  /* Kolom nilai diberi lebar tetap; nama panjang dibungkus supaya tidak keluar kotak. */
  const geserNilai = 96;
  const lebarNilai = lebarIsi - geserNilai - 14;
  dok.setFont("helvetica", "bold");
  dok.setFontSize(9.5);
  const barisIdentitas = identitas.map((baris) => ({
    ...baris,
    potongan: dok.splitTextToSize(baris.isi, lebarNilai) as string[],
  }));
  const tinggiKotak =
    14 + barisIdentitas.reduce((jumlah, b) => jumlah + Math.max(1, b.potongan.length) * 17, 0) + 2;

  dok.setFillColor(WARNA.krem);
  dok.setDrawColor(WARNA.garis);
  dok.setLineWidth(0.6);
  dok.roundedRect(tepi, 84, lebarIsi, tinggiKotak, 6, 6, "FD");

  let yIdentitas = 94;
  for (const baris of barisIdentitas) {
    yIdentitas += 16;
    dok.setFont("helvetica", "normal");
    dok.setFontSize(8);
    dok.setTextColor(WARNA.abuAbu);
    dok.text(`${baris.label} :`, tepi + 12, yIdentitas + 1);
    dok.setFont("helvetica", "bold");
    dok.setFontSize(9.5);
    dok.setTextColor(WARNA.tinta);
    dok.text(baris.potongan, tepi + geserNilai, yIdentitas + 2);
    yIdentitas += (Math.max(1, baris.potongan.length) - 1) * 17;
  }

  /* ----------------------------- tabel per semester ----------------------------- */
  let y = 84 + tinggiKotak + 26;
  const semuaBaris = opsi.semester.flatMap((b) => b.baris);
  const bernilai = semuaBaris.filter((b) => b.nilai !== null);
  const rata = bernilai.length
    ? bernilai.reduce((jumlah, b) => jumlah + (b.nilai ?? 0), 0) / bernilai.length
    : null;
  const adaBelumTerbit = bernilai.some((b) => !b.terbit);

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

    const dinilai = bagian.baris.filter((b) => b.nilai !== null);
    const rataBagian = dinilai.length
      ? dinilai.reduce((jumlah, b) => jumlah + (b.nilai ?? 0), 0) / dinilai.length
      : null;
    dok.setFont("helvetica", "normal");
    dok.setFontSize(7.5);
    dok.setTextColor(WARNA.abuAbu);
    const totalSks = bagian.baris.reduce((jumlah, b) => jumlah + (b.sks ?? 0), 0);
    dok.text(
      `${bagian.baris.length} mata kuliah · ${totalSks > 0 ? `${totalSks} SKS · ` : ""}${dinilai.length} bernilai${rataBagian === null ? "" : ` · rata-rata ${angkaNilai(rataBagian)}`}`,
      lebar - tepi,
      y,
      { align: "right" },
    );

    autoTable(dok, {
      startY: y + 6,
      margin: { left: tepi, right: tepi, bottom: 46 },
      theme: "grid",
      head: [["No", "Mata kuliah", "SKS", "Nilai", "Predikat"]],
      body: bagian.baris.map((baris, urutan) => [
        String(urutan + 1),
        baris.nama,
        baris.sks ? String(baris.sks) : "–",
        baris.adaNilai ? `${angkaNilai(baris.nilai)}${baris.terbit ? "" : "*"}` : "–",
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

  /* -------------------------------- ringkasan -------------------------------- */
  if (rata !== null) {
    dok.setFont("helvetica", "normal");
    dok.setFontSize(8);
    dok.setTextColor(WARNA.abuAbu);
    if (adaBelumTerbit) {
      dok.text("* nilai belum diterbitkan ke portal wali", tepi, y);
      y += 12;
    }
    dok.setFont("helvetica", "bold");
    dok.setFontSize(9);
    dok.setTextColor(WARNA.persis);
    dok.text(
      `${bernilai.length} mata kuliah bernilai dari ${semuaBaris.length} · rata-rata ${angkaNilai(rata)}`,
      tepi,
      y,
    );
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
