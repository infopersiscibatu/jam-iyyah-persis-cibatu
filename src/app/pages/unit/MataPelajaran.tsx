import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "../../components/Icons";
import { KepalaKartu } from "../../components/admin/KepalaKartu";
import { Kolom, Pilih, Pesan, TombolIkon, TombolSimpan } from "../../components/admin/Form";
import Lembar from "./Lembar";
import { beritahu, mintaKonfirmasi } from "../../lib/notifikasiAdmin";
import { useIstilah } from "../../lib/istilah";
import {
  daftarMapelUnit,
  hapusMapelUnit,
  tambahMapelBanyak,
  tambahMapelUnit,
  ubahMapelUnit,
  type MapelUnit,
  type ProgramMapel,
} from "../../lib/unitNilai";
import { KerangkaDaftar } from "../../components/Kerangka";

/**
 * Menu Mata Pelajaran / Mata Kuliah di Admin Sekolah dan Admin Kampus.
 *
 * Pada jenjang perguruan tinggi halaman ini bertingkat:
 *   1. kartu setiap program studi,
 *   2. daftar semester 1–8 milik program studi itu,
 *   3. daftar mata kuliah semester tersebut, tempat mata kuliah diisi.
 *
 * Cakupan mata kuliah mengikuti kodenya. MKU (mata kuliah umum) disimpan satu baris
 * data untuk prodi yang dipilih saja — petugas mencentang prodi mana saja yang memakai
 * mata kuliah itu, jadi tidak lagi otomatis berlaku pada semua prodi. MKP (mata kuliah
 * prodi) hanya tampil pada prodi pemiliknya. Jenis dipilih lewat dropdown di borang,
 * dan awalan kodenya disiapkan otomatis supaya pengisian cepat.
 *
 * Jenjang lain (sekolah, madrasah, MA) tetap memakai alur lama: kartu program lalu
 * daftar mata pelajaran, tanpa tingkat semester.
 */

const SEMUA_SEMESTER = [1, 2, 3, 4, 5, 6, 7, 8];

/** Jenis pada borang: MKP/MKU (berkode) atau kode bebas seperti data lama. */
type JenisIsian = "MKP" | "MKU" | "BEBAS";

type BarisBaru = {
  kunci: number;
  nama: string;
  jenis: JenisIsian;
  kode: string;
  kelompok: string;
  /** SKS yang diketik sebagai teks, kosong berarti belum diisi. */
  sks: string;
};

let urutBaris = 0;
const barisKosong = (jumlah = 4, jenis: JenisIsian = "MKP", awalan = ""): BarisBaru[] =>
  Array.from({ length: jumlah }, () => ({
    kunci: (urutBaris += 1),
    nama: "",
    jenis,
    kode: jenis === "BEBAS" ? "" : awalan,
    kelompok: "",
    sks: "",
  }));

/** Singkatan program studi dari namanya, mis. "Pendidikan Agama Islam (PAI)" → PAI. */
const kodeProdi = (nama: string) => {
  const dalamKurung = nama.match(/\(([^)]+)\)\s*$/);
  const dasar = (dalamKurung ? dalamKurung[1] : nama).replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return dasar.slice(0, 8) || "PRODI";
};

const awalanJenis = (jenis: JenisIsian, prodi: string) =>
  jenis === "MKU" ? "MKU-" : jenis === "MKP" ? `MKP-${prodi || "PRODI"}-` : "";

/** Bagian nomor dari kode lengkap, supaya petugas cukup mengetik nomornya. */
const tailKode = (kode: string, prodi: string) => {
  let sisa = kode
    .trim()
    .toUpperCase()
    .replace(/^MK[UP][-_\s]*/, "");
  if (prodi) sisa = sisa.replace(new RegExp(`^${prodi}[-_\\s]*`), "");
  return sisa;
};

const jenisDariKode = (kode: string): JenisIsian => {
  const k = kode.trim().toUpperCase();
  if (k.startsWith("MKU")) return "MKU";
  if (k.startsWith("MKP")) return "MKP";
  return "BEBAS";
};

const kodeDenganJenis = (kode: string, jenis: JenisIsian, prodi: string) =>
  jenis === "BEBAS"
    ? kode.trim().toUpperCase()
    : `${awalanJenis(jenis, prodi)}${tailKode(kode, prodi)}`;

export default function MataPelajaran({ onBukaMenu }: { onBukaMenu?: (id: string) => void }) {
  const t = useIstilah();
  const judulMenu = t.materiKecil === "mata kuliah" ? "Mata Kuliah" : "Mata Pelajaran";
  const satuanAngka = t.materiKecil === "mata kuliah" ? "MK" : "Mapel";

  /* Hanya jenjang kampus (istilah "Semester") yang memakai tingkat semester. */
  const modeSemester = t.tingkat === "Semester";

  const [daftar, setDaftar] = useState<MapelUnit[]>([]);
  const [program, setProgram] = useState<ProgramMapel[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [cari, setCari] = useState("");

  /* Posisi halaman: program studi yang dibuka dan semester yang dibuka. */
  const [prodiBuka, setProdiBuka] = useState<string | null>(null);
  const [semesterBuka, setSemesterBuka] = useState<number | null>(null);

  const [borang, setBorang] = useState<{ buka: boolean; sunting: MapelUnit | null }>({
    buka: false,
    sunting: null,
  });
  const [isian, setIsian] = useState({
    jenis: "MKP" as JenisIsian,
    nomor: "",
    kodeBebas: "",
    nama: "",
    semester: 1,
    kelompok: "",
    /* Bobot SKS sebagai teks supaya bisa dikosongkan. */
    sks: "",
    /* Prodi pemakai MKU; kosong berarti semua prodi (data lama). */
    prodiMku: [] as string[],
  });
  const [galatBorang, setGalatBorang] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);

  const [tabel, setTabel] = useState<{ buka: boolean; baris: BarisBaru[]; tempel: string }>({
    buka: false,
    baris: [],
    tempel: "",
  });
  const [galatTabel, setGalatTabel] = useState<string | null>(null);

  const muat = useCallback(async () => {
    setMemuat(true);
    setGalat(null);
    try {
      const jawab = await daftarMapelUnit();
      setDaftar(jawab.mapel);
      setProgram(jawab.jurusan ?? []);
    } catch (e) {
      setGalat(
        e instanceof Error ? e.message : `Daftar ${judulMenu.toLowerCase()} belum bisa dimuat.`,
      );
    } finally {
      setMemuat(false);
    }
  }, [judulMenu]);

  useEffect(() => {
    void muat();
  }, [muat]);

  const perluProgram = program.length > 0;
  const prodiAktif = perluProgram ? (program.find((p) => p.id === prodiBuka) ?? null) : null;
  const prodiKode = prodiAktif ? kodeProdi(prodiAktif.nama) : "";
  const awalan = awalanJenis(isian.jenis, prodiKode);

  /**
   * Mata kuliah terlihat pada sebuah prodi: MKP milik prodi itu, dan MKU hanya pada prodi
   * yang dicentang di borang. MKU tanpa centang (data lama) tetap tampil di semua prodi.
   */
  const untukProdi = (m: MapelUnit, id: string) => {
    if (m.jurusanId) return m.jurusanId === id;
    const dipilihProdi = m.jurusanIds ?? [];
    return dipilihProdi.length === 0 || dipilihProdi.includes(id);
  };
  const isiProdi = (id: string) => daftar.filter((m) => untukProdi(m, id));
  const isiSemester = (id: string, semester: number) =>
    daftar.filter((m) => untukProdi(m, id) && m.semester === semester);

  const jumlahProdi = (p: ProgramMapel) => isiProdi(p.id).length;
  const jumlahMkpProdi = (p: ProgramMapel) =>
    isiProdi(p.id).filter((m) => m.jurusanId === p.id).length;
  const jumlahMku = (p: ProgramMapel) => isiProdi(p.id).filter((m) => m.jurusanId === "").length;

  /** Mata kuliah lama yang belum punya semester, supaya tetap bisa ditempatkan. */
  const tanpaSemester =
    modeSemester && prodiAktif ? isiProdi(prodiAktif.id).filter((m) => m.semester === 0) : [];

  /** Daftar yang sedang ditampilkan pada tingkat ketiga. */
  const sumber = useMemo(() => {
    if (perluProgram && prodiAktif) {
      return modeSemester
        ? semesterBuka === null
          ? []
          : isiSemester(prodiAktif.id, semesterBuka)
        : isiProdi(prodiAktif.id);
    }
    return daftar;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daftar, perluProgram, prodiAktif, modeSemester, semesterBuka]);

  const kata = cari.trim().toLowerCase();
  const cocok = (m: MapelUnit) =>
    !kata ||
    m.nama.toLowerCase().includes(kata) ||
    (m.kode ?? "").toLowerCase().includes(kata) ||
    (m.kelompok ?? "").toLowerCase().includes(kata);

  const disaring = sumber.filter(cocok);
  const grupMkp =
    perluProgram && prodiAktif ? disaring.filter((m) => m.jurusanId === prodiAktif.id) : disaring;
  const grupMku = perluProgram && prodiAktif ? disaring.filter((m) => m.jurusanId === "") : [];

  /** Tingkat yang sedang tampil, dipakai untuk judul dan tombol kembali. */
  const tingkat: "prodi" | "semester" | "isi" =
    perluProgram && !prodiAktif
      ? "prodi"
      : perluProgram && modeSemester && semesterBuka === null
        ? "semester"
        : "isi";

  const labelSemester = (s: number) => (s === 0 ? "Belum ada semester" : `${t.tingkat} ${s}`);
  const namaTempat = !prodiAktif
    ? t.statUnit
    : modeSemester && semesterBuka !== null
      ? labelSemester(semesterBuka)
      : prodiAktif.nama;

  /* --------------------------------- navigasi -------------------------------- */

  const bukaProdi = (id: string) => {
    setProdiBuka(id);
    setSemesterBuka(null);
    setCari("");
    window.scrollTo({ top: 0 });
  };

  const bukaSemester = (s: number) => {
    setSemesterBuka(s);
    setCari("");
    window.scrollTo({ top: 0 });
  };

  const kembali = () => {
    if (perluProgram && modeSemester && semesterBuka !== null) {
      setSemesterBuka(null);
    } else {
      setProdiBuka(null);
      setSemesterBuka(null);
    }
    setCari("");
  };

  /* ---------------------------------- borang --------------------------------- */

  const bukaBorang = (sunting: MapelUnit | null) => {
    const jenisSunting: JenisIsian = sunting
      ? jenisDariKode(sunting.kode ?? "")
      : modeSemester
        ? "MKP"
        : "BEBAS";
    setBorang({ buka: true, sunting });
    setIsian({
      jenis: jenisSunting,
      nomor: sunting ? tailKode(sunting.kode ?? "", prodiKode) : "",
      kodeBebas: sunting && jenisSunting === "BEBAS" ? (sunting.kode ?? "") : "",
      nama: sunting?.nama ?? "",
      semester: sunting?.semester && sunting.semester > 0 ? sunting.semester : (semesterBuka ?? 1),
      kelompok: sunting?.kelompok ?? "",
      sks: sunting?.sks ? String(sunting.sks) : "",
      prodiMku: sunting && !sunting.jurusanId ? (sunting.jurusanIds ?? []) : [],
    });
    setGalatBorang(null);
  };

  const simpan = async () => {
    if (perluProgram && !prodiAktif) {
      setGalatBorang(`Pilih ${t.jurusan.toLowerCase()} terlebih dahulu.`);
      return;
    }
    if (isian.nama.trim().length < 2) {
      setGalatBorang(`Nama ${t.materiKecil} minimal 2 huruf.`);
      return;
    }
    if (isian.jenis !== "BEBAS" && isian.nomor.trim() === "") {
      setGalatBorang(`Nomor kode belum diisi, misalnya ${awalan}01.`);
      return;
    }
    /* SKS harus angka 1–12 bila diisi. */
    const sksTeks = isian.sks.trim();
    const sks = sksTeks === "" ? undefined : Number(sksTeks);
    if (sks !== undefined && (!Number.isInteger(sks) || sks < 1 || sks > 12)) {
      setGalatBorang("SKS harus angka 1 sampai 12, misalnya 3.");
      return;
    }
    /* MKU tidak lagi berlaku untuk semua prodi: pilih prodi pemakainya lebih dahulu. */
    if (isian.jenis === "MKU" && perluProgram && isian.prodiMku.length === 0) {
      setGalatBorang("Pilih minimal satu program studi yang memakai mata kuliah MKU ini.");
      return;
    }

    const kode =
      isian.jenis === "BEBAS"
        ? isian.kodeBebas.trim().toUpperCase()
        : `${awalan}${isian.nomor.trim().toUpperCase()}`;

    setSibuk(true);
    setGalatBorang(null);
    try {
      const kirim = {
        nama: isian.nama.trim(),
        kode: kode || undefined,
        kelompok: isian.kelompok.trim() || undefined,
        /* MKU menyimpan daftar prodi pemakainya; MKP tetap satu prodi. */
        jurusanId: isian.jenis === "MKU" ? undefined : prodiAktif?.id,
        jurusanIds: isian.jenis === "MKU" ? isian.prodiMku : undefined,
        semester: modeSemester ? isian.semester : undefined,
        sks,
      };
      const jawab = borang.sunting
        ? await ubahMapelUnit(borang.sunting.id, { ...kirim, aktif: borang.sunting.aktif })
        : await tambahMapelUnit(kirim);

      setDaftar(jawab.mapel);
      if (jawab.jurusan) setProgram(jawab.jurusan);
      setPesan(jawab.pesan ?? "Data tersimpan.");
      beritahu("sukses", jawab.pesan ?? "Data tersimpan.");
      setBorang({ buka: false, sunting: null });

      /* Setelah disimpan, tampilkan semester tempat mata kuliah itu berada. */
      if (modeSemester && isian.semester !== semesterBuka) setSemesterBuka(isian.semester);
      setCari("");
    } catch (e) {
      const teks = e instanceof Error ? e.message : "Data belum bisa disimpan.";
      setGalatBorang(teks);
      beritahu("galat", teks);
    } finally {
      setSibuk(false);
    }
  };

  const hapus = async (m: MapelUnit) => {
    const ya = await mintaKonfirmasi(
      m.jurusanId === "" && perluProgram
        ? `Hapus ${m.nama}? Kodenya MKU, jadi mata kuliah ini hilang dari ${
            (m.jurusanIds ?? []).length === 0
              ? "semua program studi"
              : (m.jurusanIds ?? [])
                  .map((id) => program.find((p) => p.id === id)?.nama)
                  .filter(Boolean)
                  .join(", ")
          }.`
        : `Hapus ${m.nama} dari daftar ${judulMenu.toLowerCase()}?`,
      { judul: `Hapus ${judulMenu}`, labelYa: "Ya, hapus" },
    );
    if (!ya) return;
    setSibuk(true);
    setGalat(null);
    try {
      const jawab = await hapusMapelUnit(m.id);
      setDaftar(jawab.mapel);
      setPesan(jawab.pesan ?? "Data dihapus.");
      beritahu("sukses", jawab.pesan ?? "Data dihapus.");
    } catch (e) {
      const teks = e instanceof Error ? e.message : "Data belum bisa dihapus.";
      setGalat(teks);
      beritahu("galat", teks);
    } finally {
      setSibuk(false);
    }
  };

  /* ---------------------------- tambah lewat tabel --------------------------- */

  const jenisTabel = modeSemester ? "MKP" : "BEBAS";

  const bukaTabel = () => {
    setTabel({
      buka: true,
      baris: barisKosong(4, jenisTabel, awalanJenis(jenisTabel, prodiKode)),
      tempel: "",
    });
    setGalatTabel(null);
  };

  const ubahBaris = (kunci: number, bagian: Partial<BarisBaru>) =>
    setTabel((b) => ({
      ...b,
      baris: b.baris.map((r) => (r.kunci === kunci ? { ...r, ...bagian } : r)),
    }));

  /** Ganti jenis lewat dropdown: awalan kode ikut berganti, nomornya tetap. */
  const gantiJenisBaris = (kunci: number, jenis: JenisIsian) =>
    setTabel((b) => ({
      ...b,
      baris: b.baris.map((r) =>
        r.kunci === kunci ? { ...r, jenis, kode: kodeDenganJenis(r.kode, jenis, prodiKode) } : r,
      ),
    }));

  const pakaiTempel = () => {
    const isi = tabel.tempel
      .split("\n")
      .map((n) => n.trim())
      .filter(Boolean);
    if (isi.length === 0) {
      setGalatTabel("Belum ada daftar yang ditempel.");
      return;
    }
    setGalatTabel(null);
    setTabel((b) => ({
      ...b,
      tempel: "",
      baris: isi.map((n) => {
        const [nama, kodeMentah, kelompok, sksMentah] = n
          .split(/[;\t]/)
          .map((x) => (x ?? "").trim());
        const sksAngka = modeSemester ? (sksMentah ?? "").replace(/[^0-9]/g, "").slice(0, 2) : "";
        const kode = (kodeMentah ?? "").toUpperCase();
        const jenis = jenisDariKode(kode);
        return {
          kunci: (urutBaris += 1),
          nama: (nama ?? "").slice(0, 80),
          jenis,
          kode:
            jenis === "BEBAS"
              ? kode.slice(0, 20)
              : kodeDenganJenis(kode || awalanJenis(jenis, prodiKode), jenis, prodiKode),
          kelompok: (kelompok ?? "").slice(0, 40),
          sks: sksAngka,
        };
      }),
    }));
  };

  const barisSiap = tabel.baris.filter(
    (b) => b.nama.trim() !== "" && (b.jenis === "BEBAS" || tailKode(b.kode, prodiKode) !== ""),
  ).length;

  const simpanTabel = async () => {
    if (perluProgram && !prodiAktif) {
      setGalatTabel(`Pilih ${t.jurusan.toLowerCase()} terlebih dahulu.`);
      return;
    }
    if (modeSemester && semesterBuka === null) {
      setGalatTabel(`Pilih ${t.tingkat.toLowerCase()} terlebih dahulu.`);
      return;
    }
    const baris = tabel.baris
      .filter(
        (b) => b.nama.trim() !== "" && (b.jenis === "BEBAS" || tailKode(b.kode, prodiKode) !== ""),
      )
      .map((b) => ({
        nama: b.nama.trim(),
        kode: kodeDenganJenis(b.kode, b.jenis, prodiKode) || undefined,
        kelompok: b.kelompok.trim() || undefined,
        sks: b.sks.trim() === "" ? undefined : Number(b.sks.trim()),
      }));
    if (baris.length === 0) {
      setGalatTabel(`Belum ada baris yang diisi. Isi nama ${t.materiKecil} lebih dahulu.`);
      return;
    }
    setSibuk(true);
    setGalatTabel(null);
    try {
      const jawab = await tambahMapelBanyak({
        jurusanId: prodiAktif?.id,
        semester: modeSemester ? (semesterBuka ?? undefined) : undefined,
        baris,
      });
      setDaftar(jawab.mapel);
      if (jawab.jurusan) setProgram(jawab.jurusan);
      setPesan(jawab.pesan ?? "Data tersimpan.");
      beritahu(
        (jawab.dilewati?.length ?? 0) > 0 ? "galat" : "sukses",
        jawab.pesan ?? "Data tersimpan.",
      );
      setTabel({ buka: false, baris: [], tempel: "" });
    } catch (e) {
      setGalatTabel(e instanceof Error ? e.message : "Data belum bisa disimpan.");
    } finally {
      setSibuk(false);
    }
  };

  /* --------------------------------- tampilan -------------------------------- */

  const kartuProgram = (
    <div className="mt-3 grid gap-2.5 sm:grid-cols-2" data-testid="mapel-prodi">
      {program.map((p) => (
        <button
          key={p.id}
          type="button"
          data-testid={`mapel-prodi-${p.id}`}
          onClick={() => bukaProdi(p.id)}
          className="flex items-center gap-3 rounded-xl border border-black/[0.08] bg-white px-3 py-3 text-left transition-colors hover:border-persis-800/30 hover:bg-cream-50"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-cream-100 text-persis-900">
            <Icon name="graduation-cap" className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12px] font-semibold text-ink-900">{p.nama}</span>
            <span className="mt-0.5 block text-[10.5px] text-ink-600">
              {jumlahProdi(p) === 0
                ? `belum ada ${t.materiKecil}`
                : `${jumlahProdi(p)} ${t.materiKecil} · ${jumlahMkpProdi(p)} MKP · ${jumlahMku(p)} MKU`}
            </span>
          </span>
          <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-ink-400" />
        </button>
      ))}
    </div>
  );

  const kartuSemester = (
    <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4" data-testid="mapel-semester">
      {SEMUA_SEMESTER.map((s) => {
        const isi = prodiAktif ? isiSemester(prodiAktif.id, s) : [];
        const kosong = isi.length === 0;
        const mkuSemester = isi.filter((m) => m.jurusanId === "").length;
        return (
          <button
            key={s}
            type="button"
            data-testid={`mapel-semester-${s}`}
            onClick={() => bukaSemester(s)}
            className={`relative flex flex-col rounded-xl border px-3 py-2.5 text-left transition ${
              kosong
                ? "border-dashed border-black/[0.14] bg-white hover:border-persis-800/30 hover:bg-cream-50"
                : "border-black/[0.08] bg-white hover:border-persis-800/30 hover:bg-cream-50"
            }`}
          >
            <span className="text-[8.5px] font-bold tracking-[0.1em] text-ink-400 uppercase">
              {t.tingkat}
            </span>
            <span className="font-header text-[21px] leading-none font-extrabold text-persis-900">
              {s}
            </span>
            <span className="mt-1.5 text-[10px] leading-snug text-ink-600">
              {kosong ? `belum ada ${t.materiKecil}` : `${isi.length} ${satuanAngka}`}
            </span>
            {!kosong ? (
              <span className="mt-1 text-[9px] font-semibold text-persis-800">
                {isi.length - mkuSemester} MKP · {mkuSemester} MKU
              </span>
            ) : null}
            <Icon
              name="chevron-right"
              className="absolute top-2.5 right-2 h-3.5 w-3.5 text-ink-400"
            />
          </button>
        );
      })}

      {tanpaSemester.length > 0 ? (
        <button
          type="button"
          data-testid="mapel-semester-tanpa"
          onClick={() => bukaSemester(0)}
          className="col-span-2 flex items-start gap-2 rounded-xl border border-gold-300/70 bg-cream-100 px-3 py-2.5 text-left sm:col-span-4"
        >
          <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-gold-700" />
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-bold text-persis-900">
              {tanpaSemester.length} {t.materiKecil} belum punya {t.tingkat.toLowerCase()}
            </span>
            <span className="mt-0.5 block text-[10px] leading-relaxed text-ink-600">
              Data lama dari sebelum menu ini diperbarui. Tekan untuk menempatkannya pada{" "}
              {t.tingkat.toLowerCase()} 1–8.
            </span>
          </span>
          <Icon name="chevron-right" className="mt-1 h-4 w-4 shrink-0 text-ink-400" />
        </button>
      ) : null}
    </div>
  );

  const barisMapel = (m: MapelUnit) => (
    <li
      key={m.id}
      data-testid={`mapel-baris-${m.id}`}
      className="flex items-start justify-between gap-3 py-2.5"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] font-semibold text-ink-900">{m.nama}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[10.5px] text-persis-900">
          {m.kode ? (
            <span
              className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                m.jenis === "MKU" ? "bg-gold-500/20 text-gold-700" : "bg-mint-100 text-persis-900"
              }`}
            >
              {m.kode}
            </span>
          ) : null}
          {modeSemester ? (
            <span className={m.semester > 0 ? "" : "font-semibold text-gold-700"}>
              {m.semester > 0 ? `${t.tingkat} ${m.semester}` : "belum ada semester"}
            </span>
          ) : null}
          {modeSemester ? (
            m.sks > 0 ? (
              <span className="font-semibold text-persis-900">{m.sks} SKS</span>
            ) : (
              <span className="text-ink-400">SKS belum diisi</span>
            )
          ) : null}
          {m.kelompok ? <span>{m.kelompok}</span> : null}
          {m.jurusanId === "" && perluProgram ? (
            <span>
              ·{" "}
              {(m.jurusanIds ?? []).length === 0
                ? "semua prodi"
                : (m.jurusanIds ?? [])
                    .map((id) => kodeProdi(program.find((p) => p.id === id)?.nama ?? ""))
                    .filter(Boolean)
                    .join(", ")}
            </span>
          ) : null}
          {m.aktif ? null : <span className="font-semibold text-rose-600">nonaktif</span>}
        </span>
        <span className="mt-1 inline-block rounded-full bg-cream-100 px-2 py-0.5 text-[9.5px] font-bold text-persis-900">
          {m.jumlahNilai > 0
            ? `dipakai ${m.jumlahNilai} nilai (${m.jumlahTerbit} terbit)`
            : "belum dipakai pada nilai"}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        <TombolIkon
          nama="pencil"
          label={`Ubah ${m.nama}`}
          testid={`mapel-ubah-${m.id}`}
          onClick={() => bukaBorang(m)}
        />
        <TombolIkon
          nama="trash"
          label={`Hapus ${m.nama}`}
          testid={`mapel-hapus-${m.id}`}
          bahaya
          onClick={() => void hapus(m)}
        />
      </span>
    </li>
  );

  const judul =
    tingkat === "prodi"
      ? judulMenu
      : tingkat === "semester"
        ? (prodiAktif?.nama ?? judulMenu)
        : namaTempat;
  const angkaKepala =
    tingkat === "prodi"
      ? daftar.length
      : tingkat === "semester"
        ? prodiAktif
          ? jumlahProdi(prodiAktif)
          : 0
        : sumber.length;

  return (
    <div className="space-y-4" data-testid="mapel-page">
      <section className="rounded-2xl border border-black/[0.08] bg-white p-4">
        <KepalaKartu
          judul={judul}
          keterangan={
            tingkat === "prodi"
              ? `Pilih ${t.jurusan.toLowerCase()} untuk membuka ${
                  modeSemester
                    ? `${t.tingkat.toLowerCase()} 1–8, lalu isi ${t.materiKecil} pada ${t.tingkat.toLowerCase()} itu`
                    : `daftar ${t.materiKecil}`
                }.`
              : tingkat === "semester"
                ? `${t.tingkat} 1–8 pada ${prodiAktif?.nama ?? ""}. Tekan satu ${t.tingkat.toLowerCase()} untuk melihat dan mengisi ${t.materiKecil}nya.`
                : `${prodiAktif ? `${prodiAktif.nama}${modeSemester && semesterBuka !== null ? ` · ${t.tingkat.toLowerCase()} ${semesterBuka}` : ""}. ` : ""}${
                    perluProgram ? "MKP hanya milik prodi ini; MKU dipakai prodi yang dipilih." : ""
                  }`
          }
          angka={angkaKepala}
          labelAngka={satuanAngka}
          testidAngka="mapel-jumlah"
          tombol={
            tingkat === "isi" && !(modeSemester && semesterBuka === 0) ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  data-testid="mapel-tambah"
                  onClick={() => bukaBorang(null)}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-persis-900 py-2.5 text-[11.5px] font-semibold text-white"
                >
                  <Icon name="plus" className="h-[15px] w-[15px]" />
                  Tambah {t.materiKecil}
                </button>
                <button
                  type="button"
                  data-testid="mapel-buka-tabel"
                  onClick={bukaTabel}
                  className="flex w-full items-center justify-center gap-2 rounded-full border border-persis-900/25 bg-cream-50 py-2.5 text-[11.5px] font-semibold text-persis-900"
                >
                  <Icon name="clipboard" className="h-[15px] w-[15px]" />
                  Tambah lewat tabel
                </button>
              </div>
            ) : null
          }
        />

        {galat ? <Pesan tipe="galat" teks={galat} /> : null}
        {pesan ? <Pesan tipe="sukses" teks={pesan} /> : null}

        {memuat ? (
          <KerangkaDaftar baris={3} className="mt-3" />
        ) : tingkat === "prodi" ? (
          <>
            {kartuProgram}
            <p className="mt-3 border-t border-black/[0.06] pt-3 text-justify text-[10.5px] leading-relaxed text-ink-600">
              Kode <span className="font-bold">MKU</span> menyimpan satu data mata kuliah umum yang
              muncul hanya pada <span className="font-semibold">program studi yang dicentang</span>{" "}
              di borangnya. Kode <span className="font-bold">MKP</span> hanya muncul pada program
              studi tempat ia diisi.
            </p>
            {program.length === 0 && t.unit === "kampus" && onBukaMenu ? (
              <div className="mt-3 rounded-xl bg-cream-100 px-3 py-2">
                <p className="text-justify text-[10.5px] leading-relaxed text-persis-900">
                  Belum ada {t.jurusan.toLowerCase()} pada kampus ini.{" "}
                  <button
                    type="button"
                    data-testid="mapel-ke-jurusan"
                    onClick={() => onBukaMenu("jurusan")}
                    className="font-bold underline"
                  >
                    Buka menu {t.jurusan}
                  </button>{" "}
                  untuk mendata {t.jurusan.toLowerCase()} lebih dahulu.
                </p>
              </div>
            ) : null}
          </>
        ) : tingkat === "semester" ? (
          <>
            <button
              type="button"
              data-testid="mapel-kembali-prodi"
              onClick={kembali}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-black/[0.10] px-3 py-1.5 text-[10.5px] font-semibold text-persis-900"
            >
              <Icon name="chevron-right" className="h-3.5 w-3.5 rotate-180" />
              Semua {t.jurusan}
            </button>
            {kartuSemester}
            <p className="mt-3 border-t border-black/[0.06] pt-3 text-justify text-[10.5px] leading-relaxed text-ink-600">
              Jumlah MKU pada setiap {t.tingkat.toLowerCase()} mengikuti prodi yang memakainya, jadi
              angkanya bisa berbeda antarprodi. MKP hanya dihitung pada prodi ini.
            </p>
          </>
        ) : (
          <>
            {perluProgram ? (
              <button
                type="button"
                data-testid="mapel-kembali"
                onClick={kembali}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-black/[0.10] px-3 py-1.5 text-[10.5px] font-semibold text-persis-900"
              >
                <Icon name="chevron-right" className="h-3.5 w-3.5 rotate-180" />
                {modeSemester ? `${t.tingkat} 1–8` : `Semua ${t.jurusan}`}
              </button>
            ) : null}

            {modeSemester && semesterBuka === 0 ? (
              <p className="mt-3 rounded-xl border border-gold-300/70 bg-cream-100 px-3 py-2 text-justify text-[10.5px] leading-relaxed text-persis-900">
                Ini {t.materiKecil} lama yang belum ditempatkan pada semester mana pun. Tekan tombol
                ubah pada salah satunya, lalu pilih semesternya.
              </p>
            ) : null}

            <label className="mt-3 block">
              <span className="field-label">Cari {t.materiKecil}</span>
              <input
                type="text"
                data-testid="mapel-cari"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder={`Nama, kode, atau kelompok ${t.materiKecil}`}
                className="w-full rounded-xl border border-black/[0.10] bg-white px-3.5 py-2.5 text-[12.5px] text-ink-900 outline-none placeholder:text-ink-400 focus:border-persis-800/40"
              />
            </label>

            {disaring.length === 0 ? (
              <p
                data-testid="mapel-kosong"
                className="mt-3 border-t border-black/[0.06] pt-3 text-justify text-[11px] leading-relaxed text-ink-600"
              >
                {sumber.length === 0
                  ? `Belum ada ${t.materiKecil}${prodiAktif ? ` pada ${prodiAktif.nama}` : ""}${
                      modeSemester && semesterBuka !== null
                        ? ` ${t.tingkat.toLowerCase()} ${semesterBuka}`
                        : ""
                    }. Tekan Tambah ${t.materiKecil} atau Tambah lewat tabel untuk mendata sekaligus.`
                  : `Tidak ada ${t.materiKecil} yang cocok dengan pencarian.`}
              </p>
            ) : (
              <>
                {grupMkp.length > 0 ? (
                  <div className="mt-3" data-testid="mapel-grup-mkp">
                    {perluProgram && prodiAktif ? (
                      <p className="border-b border-black/[0.08] pb-1.5 text-[10px] font-bold tracking-[0.06em] text-persis-900 uppercase">
                        {t.materiKecil} prodi · MKP
                      </p>
                    ) : null}
                    <ul className="divide-y divide-black/[0.06]">{grupMkp.map(barisMapel)}</ul>
                  </div>
                ) : null}

                {grupMku.length > 0 ? (
                  <div className="mt-4" data-testid="mapel-grup-mku">
                    <p className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] pb-1.5 text-[10px] font-bold tracking-[0.06em] text-gold-700 uppercase">
                      <span>{t.materiKecil} umum · MKU</span>
                      <span className="text-[9px] font-semibold text-ink-400">
                        sesuai prodi yang dipilih
                      </span>
                    </p>
                    <ul className="divide-y divide-black/[0.06]">{grupMku.map(barisMapel)}</ul>
                  </div>
                ) : null}
              </>
            )}

            <p className="mt-3 border-t border-black/[0.06] pt-3 text-justify text-[10.5px] leading-relaxed text-ink-600">
              {sumber.length} {t.materiKecil} pada {namaTempat}. MKU disimpan satu kali untuk prodi
              yang dicentang, jadi mengubah daftar prodinya ikut mengubah tampilannya pada prodi
              lain yang memakai mata kuliah itu. {judulMenu} yang sudah dipakai pada sebuah nilai
              tidak dapat dihapus — hapus nilai itu lebih dahulu pada menu Nilai.
            </p>
          </>
        )}
      </section>

      {/* ------------------------- borang satu mata kuliah ------------------------- */}
      {borang.buka ? (
        <Lembar
          testid="mapel-borang"
          judul={borang.sunting ? `Ubah ${borang.sunting.nama}` : `Tambah ${judulMenu}`}
          keterangan={
            perluProgram
              ? `Tersimpan pada ${prodiAktif?.nama ?? "program studi yang dipilih"}${
                  modeSemester ? ` ${t.tingkat.toLowerCase()} ${isian.semester}` : ""
                }. Kode MKU dipakai bersama prodi yang dicentang di bawah.`
              : `${judulMenu} ini langsung tersedia sebagai pilihan pada menu Nilai.`
          }
          onTutup={() => setBorang({ buka: false, sunting: null })}
          aksi={
            <TombolSimpan
              testid="mapel-simpan"
              onClick={() => void simpan()}
              sibuk={sibuk}
              nonaktif={perluProgram && !prodiAktif}
            />
          }
        >
          <div className="space-y-3">
            {galatBorang ? <Pesan tipe="galat" teks={galatBorang} /> : null}

            <Pilih
              label="Jenis mata kuliah"
              testid="mapel-jenis"
              nilai={isian.jenis}
              onUbah={(v) => setIsian((b) => ({ ...b, jenis: v as JenisIsian }))}
              opsi={[
                {
                  nilai: "MKP",
                  label: `MKP — ${t.materiKecil} prodi${prodiKode ? ` (${prodiKode})` : ""}`,
                },
                { nilai: "MKU", label: "MKU — mata kuliah umum, pilih prodinya" },
                { nilai: "BEBAS", label: "Kode bebas — tanpa awalan MKU/MKP" },
              ]}
              petunjuk="MKU dipakai beberapa prodi sekaligus (pilih prodinya di bawah), MKP hanya di prodi ini. Awalan kode mengikuti pilihan."
            />

            {isian.jenis === "MKU" && perluProgram ? (
              <div data-testid="mapel-mku-prodi">
                <div className="flex items-center justify-between gap-2">
                  <span className="field-label">Program studi yang memakai MKU ini</span>
                  <button
                    type="button"
                    data-testid="mapel-mku-semua"
                    onClick={() =>
                      setIsian((b) => ({
                        ...b,
                        prodiMku:
                          b.prodiMku.length === program.length ? [] : program.map((p) => p.id),
                      }))
                    }
                    className="shrink-0 rounded-full border border-black/[0.10] px-2.5 py-1 text-[10px] font-semibold text-persis-900"
                  >
                    {isian.prodiMku.length === program.length ? "Kosongkan" : "Pilih semua"}
                  </button>
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {program.map((p) => {
                    const aktif = isian.prodiMku.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        data-testid={`mapel-mku-prodi-${p.id}`}
                        aria-pressed={aktif}
                        onClick={() =>
                          setIsian((b) => ({
                            ...b,
                            prodiMku: aktif
                              ? b.prodiMku.filter((x) => x !== p.id)
                              : [...b.prodiMku, p.id],
                          }))
                        }
                        className={`rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition ${
                          aktif
                            ? "border-persis-900 bg-persis-900 text-white"
                            : "border-black/[0.12] bg-white text-ink-600"
                        }`}
                      >
                        {aktif ? "✓ " : ""}
                        {kodeProdi(p.nama)}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1 text-[10px] leading-relaxed text-ink-400">
                  {isian.prodiMku.length} program studi dipilih. Mata kuliah ini hanya muncul pada
                  prodi yang dicentang, termasuk pada menu Nilai.
                </p>
              </div>
            ) : null}

            {isian.jenis === "BEBAS" ? (
              <Kolom
                label="Kode (opsional)"
                nilai={isian.kodeBebas}
                testid="mapel-kode"
                placeholder="mis. FQ-01"
                maks={20}
                onUbah={(v) => setIsian((b) => ({ ...b, kodeBebas: v }))}
                petunjuk="Kode bebas dipakai untuk data lama atau penomoran sendiri."
              />
            ) : (
              <label className="block">
                <span className="field-label">Kode {t.materiKecil}</span>
                <div className="flex overflow-hidden rounded-xl border border-black/[0.10] bg-white focus-within:border-persis-800/40">
                  <span
                    data-testid="mapel-awalan"
                    className="grid shrink-0 place-items-center border-r border-black/[0.08] bg-cream-100 px-3 text-[12px] font-bold text-persis-900"
                  >
                    {awalan}
                  </span>
                  <input
                    type="text"
                    data-testid="mapel-nomor"
                    value={isian.nomor}
                    maxLength={20}
                    onChange={(e) =>
                      setIsian((b) => ({ ...b, nomor: e.target.value.toUpperCase() }))
                    }
                    placeholder="01"
                    className="w-full px-3 py-2.5 text-[12.5px] text-ink-900 outline-none placeholder:text-ink-400"
                  />
                </div>
                <span className="mt-1 block text-[10px] leading-relaxed text-ink-400">
                  Cukup ketik nomornya; awalan dipilih dari jenis.
                </span>
              </label>
            )}

            <Kolom
              label={`Nama ${t.materiKecil}`}
              nilai={isian.nama}
              testid="mapel-nama"
              placeholder={`mis. ${t.materiKecil === "mata kuliah" ? "Fikih Muamalah" : "Fikih"}`}
              maks={80}
              onUbah={(v) => setIsian((b) => ({ ...b, nama: v }))}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              {modeSemester ? (
                <Pilih
                  label={t.tingkat}
                  testid="mapel-semester-pilih"
                  nilai={String(isian.semester)}
                  onUbah={(v) => setIsian((b) => ({ ...b, semester: Number(v) }))}
                  opsi={SEMUA_SEMESTER.map((s) => ({
                    nilai: String(s),
                    label: `${t.tingkat} ${s}`,
                  }))}
                />
              ) : null}
              <Kolom
                label="Kelompok (opsional)"
                nilai={isian.kelompok}
                testid="mapel-kelompok"
                placeholder="mis. Agama"
                maks={40}
                onUbah={(v) => setIsian((b) => ({ ...b, kelompok: v }))}
              />
              {modeSemester ? (
                <Kolom
                  label="SKS"
                  nilai={isian.sks}
                  testid="mapel-sks"
                  placeholder="mis. 3"
                  maks={2}
                  onUbah={(v) =>
                    setIsian((b) => ({ ...b, sks: v.replace(/[^0-9]/g, "").slice(0, 2) }))
                  }
                  petunjuk="Bobot SKS 1–12. Muncul pada daftar mata kuliah dan tabel kartu hasil studi."
                />
              ) : null}
            </div>

            <div
              data-testid="mapel-cakupan"
              className={`rounded-xl border px-3 py-2.5 ${
                isian.jenis === "MKU"
                  ? "border-gold-300/70 bg-cream-100"
                  : "border-mint-100 bg-mint-100/50"
              }`}
            >
              <p className="text-[10.5px] font-bold text-persis-900">
                {isian.jenis === "MKU"
                  ? "MKU — mata kuliah umum"
                  : isian.jenis === "MKP"
                    ? "MKP — mata kuliah prodi"
                    : "Kode bebas"}
              </p>
              <p className="mt-1 text-justify text-[10.5px] leading-relaxed text-ink-600">
                {isian.jenis === "MKU"
                  ? `Tampil pada ${modeSemester ? `${t.tingkat.toLowerCase()} ${isian.semester} ` : ""}untuk ${
                      isian.prodiMku.length === 0
                        ? "belum ada prodi yang dipilih"
                        : isian.prodiMku
                            .map((id) => kodeProdi(program.find((p) => p.id === id)?.nama ?? ""))
                            .join(", ")
                    }. Satu baris data dipakai bersama prodi itu, jadi cukup diisi sekali.`
                  : isian.jenis === "MKP"
                    ? `Hanya tampil pada ${prodiAktif?.nama ?? "prodi ini"}. Program studi lain tidak melihatnya.`
                    : "Kode bebas tidak mengubah cakupan: mata pelajaran mengikuti prodi yang dipilih, atau jenjang bila tanpa prodi."}
              </p>
            </div>
          </div>
        </Lembar>
      ) : null}

      {/* --------------------- borang banyak mata kuliah (tabel) --------------------- */}
      {tabel.buka ? (
        <Lembar
          testid="mapel-tabel"
          judul={`Tambah ${judulMenu} lewat tabel`}
          keterangan={`Semua baris disimpan pada ${prodiAktif ? prodiAktif.nama : t.statUnit}${
            modeSemester && semesterBuka !== null
              ? ` ${t.tingkat.toLowerCase()} ${semesterBuka}`
              : ""
          }. Baris berkode MKU otomatis berlaku untuk prodi ini — tambahkan prodi lain lewat borang satuan.`}
          onTutup={() => setTabel({ buka: false, baris: [], tempel: "" })}
          aksi={
            <div className="space-y-2">
              <TombolSimpan
                testid="mapel-tabel-simpan"
                onClick={() => void simpanTabel()}
                sibuk={sibuk}
                nonaktif={barisSiap === 0}
                label={`Simpan${barisSiap > 0 ? ` ${barisSiap}` : ""} ${t.materiKecil}`}
              />
              <p className="text-center text-[10px] leading-relaxed text-ink-400">
                {barisSiap} baris siap disimpan. Nama atau kode yang sudah terdaftar otomatis
                dilewati.
              </p>
            </div>
          }
        >
          <div className="space-y-3">
            {galatTabel ? <Pesan tipe="galat" teks={galatTabel} /> : null}

            <p className="text-[10px] leading-relaxed text-ink-600">
              Pilih <span className="font-semibold text-persis-900">MKP/MKU</span> pada dropdown
              setiap baris; awalan kodenya menyesuaikan sendiri, jadi cukup ketik nomornya.
            </p>

            <div className="space-y-2">
              {tabel.baris.map((b, i) => (
                <div
                  key={b.kunci}
                  data-testid={`mapel-tabel-baris-${i}`}
                  className="rounded-xl border border-black/[0.08] bg-cream-50/60 p-2"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white text-[9px] font-bold text-ink-400">
                      {i + 1}
                    </span>
                    <input
                      type="text"
                      data-testid={`mapel-tabel-nama-${i}`}
                      value={b.nama}
                      maxLength={80}
                      aria-label={`Nama ${t.materiKecil} baris ${i + 1}`}
                      placeholder={`Nama ${t.materiKecil}`}
                      onChange={(e) => ubahBaris(b.kunci, { nama: e.target.value })}
                      className="w-full min-w-0 flex-1 rounded-lg border border-black/[0.10] bg-white px-2.5 py-2 text-[12px] outline-none placeholder:text-ink-400 focus:border-persis-800/40"
                    />
                    <button
                      type="button"
                      aria-label={`Hapus baris ${i + 1}`}
                      onClick={() =>
                        setTabel((x) => ({
                          ...x,
                          baris: x.baris.filter((r) => r.kunci !== b.kunci),
                        }))
                      }
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-rose-200 text-rose-600"
                    >
                      <Icon name="trash" className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div
                    className={`mt-1.5 grid grid-cols-2 gap-1.5 sm:items-center ${
                      modeSemester
                        ? "sm:grid-cols-[5.5rem_1fr_1fr_3.5rem]"
                        : "sm:grid-cols-[5.5rem_1fr_1fr]"
                    }`}
                  >
                    <select
                      data-testid={`mapel-tabel-jenis-${i}`}
                      value={b.jenis}
                      aria-label={`Jenis baris ${i + 1}`}
                      onChange={(e) => gantiJenisBaris(b.kunci, e.target.value as JenisIsian)}
                      className="order-1 w-full rounded-lg border border-black/[0.10] bg-white px-1.5 py-2 text-[11px] font-bold text-persis-900 outline-none focus:border-persis-800/40"
                    >
                      <option value="MKP">MKP</option>
                      <option value="MKU">MKU</option>
                      <option value="BEBAS">Bebas</option>
                    </select>
                    <input
                      type="text"
                      data-testid={`mapel-tabel-kode-${i}`}
                      value={b.kode}
                      maxLength={24}
                      aria-label={`Kode baris ${i + 1}`}
                      placeholder={modeSemester ? "MKP-…" : "Kode (opsional)"}
                      onChange={(e) => ubahBaris(b.kunci, { kode: e.target.value.toUpperCase() })}
                      className="order-3 col-span-2 w-full min-w-0 rounded-lg border border-black/[0.10] bg-white px-2.5 py-2 text-[11.5px] outline-none placeholder:text-ink-400 focus:border-persis-800/40 sm:order-2 sm:col-span-1"
                    />
                    <input
                      type="text"
                      data-testid={`mapel-tabel-kelompok-${i}`}
                      value={b.kelompok}
                      maxLength={40}
                      aria-label={`Kelompok baris ${i + 1}`}
                      placeholder="Kelompok (opsional)"
                      onChange={(e) => ubahBaris(b.kunci, { kelompok: e.target.value })}
                      className="order-4 col-span-2 w-full rounded-lg border border-black/[0.10] bg-white px-2.5 py-2 text-[11.5px] outline-none placeholder:text-ink-400 focus:border-persis-800/40 sm:order-3 sm:col-span-1"
                    />
                    {modeSemester ? (
                      <input
                        type="text"
                        inputMode="numeric"
                        data-testid={`mapel-tabel-sks-${i}`}
                        value={b.sks}
                        maxLength={2}
                        aria-label={`SKS baris ${i + 1}`}
                        placeholder="SKS"
                        onChange={(e) =>
                          ubahBaris(b.kunci, {
                            sks: e.target.value.replace(/[^0-9]/g, "").slice(0, 2),
                          })
                        }
                        className="order-2 w-full min-w-0 rounded-lg border border-black/[0.10] bg-white px-1.5 py-2 text-center text-[11.5px] font-semibold outline-none placeholder:text-ink-400 focus:border-persis-800/40 sm:order-4"
                      />
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                data-testid="mapel-tabel-tambah-baris"
                onClick={() =>
                  setTabel((b) => ({
                    ...b,
                    baris: [
                      ...b.baris,
                      ...barisKosong(1, jenisTabel, awalanJenis(jenisTabel, prodiKode)),
                    ],
                  }))
                }
                className="flex items-center justify-center gap-1.5 rounded-full border border-persis-900/25 bg-cream-50 py-2 text-[11px] font-semibold text-persis-900"
              >
                <Icon name="plus" className="h-3.5 w-3.5" />
                Tambah baris
              </button>
              <button
                type="button"
                data-testid="mapel-tabel-kosongkan"
                onClick={() =>
                  setTabel((b) => ({
                    ...b,
                    baris: barisKosong(4, jenisTabel, awalanJenis(jenisTabel, prodiKode)),
                  }))
                }
                className="flex items-center justify-center gap-1.5 rounded-full border border-black/[0.10] py-2 text-[11px] font-semibold text-ink-600"
              >
                <Icon name="x" className="h-3.5 w-3.5" />
                Kosongkan tabel
              </button>
            </div>

            <div className="rounded-xl border border-black/[0.08] bg-cream-50/60 p-2.5">
              <p className="text-[10.5px] font-semibold text-persis-900">
                Ingin lebih cepat? Tempel daftarnya
              </p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-ink-600">
                Satu {t.materiKecil} setiap baris. Boleh juga berbentuk Nama; KODE; Kelompok; SKS —
                awalan MKU/MKP pada kode menentukan jenisnya.
              </p>
              <textarea
                data-testid="mapel-tabel-tempel"
                value={tabel.tempel}
                onChange={(e) => setTabel((b) => ({ ...b, tempel: e.target.value }))}
                rows={3}
                aria-label={`Tempel daftar ${t.materiKecil}`}
                placeholder={"Fikih Muamalah; MKP-01; Agama\nBahasa Arab III; MKU-205; Bahasa"}
                className="mt-2 w-full rounded-lg border border-black/[0.10] bg-white px-2.5 py-2 text-[11.5px] leading-relaxed outline-none placeholder:text-ink-400 focus:border-persis-800/40"
              />
              <button
                type="button"
                data-testid="mapel-tabel-pakai-tempel"
                onClick={pakaiTempel}
                className="mt-2 w-full rounded-full bg-persis-900/90 py-2 text-[11px] font-semibold text-white"
              >
                Isi tabel dari daftar ini
              </button>
            </div>
          </div>
        </Lembar>
      ) : null}
    </div>
  );
}
