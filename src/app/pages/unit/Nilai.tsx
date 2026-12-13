import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "../../components/Icons";
import { Angka, Kolom, Pesan, Pilih } from "../../components/admin/Form";
import PemilihPeserta, { KartuPeserta } from "../../components/unit/PemilihPeserta";
import { beritahu, mintaKonfirmasi } from "../../lib/notifikasiAdmin";
import { useIstilah } from "../../lib/istilah";
import { useProfil } from "../../lib/profil";
import { useSesiUnit } from "../../lib/sesiUnit";
import type { SiswaUnit } from "../../lib/unitSekolah";
import {
  ambilNilaiSiswa,
  daftarLingkupNilai,
  hapusNilaiUnit,
  simpanNilaiBanyak,
  simpanNilaiUnit,
  terbitkanNilaiUnit,
  ubahNilaiUnit,
  type JawabanLingkupNilai,
  type MahasiswaLingkup,
  type MuatanNilai,
  type NilaiUnit,
  type RekapSemester,
} from "../../lib/unitNilai";
import { KerangkaDaftar, KerangkaKartu } from "../../components/Kerangka";

/**
 * Menu Nilai di Admin Sekolah dan Admin Kampus.
 *
 * Di kampus, petugas menelusuri program studi → semester → mahasiswa, lalu seluruh mata
 * kuliah mahasiswa itu tampil sebagai satu tabel: angka dan predikatnya diisi sekaligus
 * dan disimpan dengan satu tombol, tidak lagi satu mata kuliah per kali. Semester &
 * program studi mahasiswa dibaca dari kelas dan programnya pada menu Kelas, sehingga
 * daftar mata kuliahnya selalu sesuai dengan keduanya.
 *
 * Di sekolah dan madrasah alurnya tetap seperti sebelumnya: cari peserta, isi satu nilai,
 * lalu tekan Terbitkan. Selama belum diterbitkan, isian hanya terlihat di halaman ini;
 * setelah diterbitkan barisnya tampil di portal wali beserta notifikasi ke HP wali.
 */
export default function Nilai({ onBukaMenu }: { onBukaMenu?: (id: string) => void }) {
  const t = useIstilah();
  /* Semester & program studi hanya ada di jenjang kampus; jenjang lain memakai alur lama. */
  return t.tingkat === "Semester" ? (
    <NilaiKampus onBukaMenu={onBukaMenu} />
  ) : (
    <NilaiSekolah onBukaMenu={onBukaMenu} />
  );
}

function NilaiSekolah({ onBukaMenu }: { onBukaMenu?: (id: string) => void }) {
  const t = useIstilah();
  const [pilih, setPilih] = useState<SiswaUnit | null>(null);
  const [muatan, setMuatan] = useState<MuatanNilai | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [sunting, setSunting] = useState<NilaiUnit | null>(null);
  const [baris, setBaris] = useState({ mapelId: "", nilai: "", predikat: "", semester: "" });
  /* Petugas sengaja menampilkan seluruh mata kuliah, bukan hanya lingkup peserta ini. */
  const [semua, setSemua] = useState(false);

  const pakaiMuatan = (jawab: MuatanNilai) => setMuatan(jawab);

  /**
   * Buka nilai seorang peserta. Daftar mata kuliah yang dimuat sudah mengikuti semester
   * dan program studi peserta tersebut (dibaca dari kelas & programnya pada menu Kelas).
   */
  const bukaSiswa = async (s: SiswaUnit) => {
    setPilih(s);
    setMuatan(null);
    setPesan(null);
    setGalat(null);
    setSunting(null);
    setSemua(false);
    setMemuat(true);
    try {
      const jawab = await ambilNilaiSiswa(s.id);
      pakaiMuatan(jawab);
      setBaris({
        mapelId: jawab.mapel[0]?.id ?? "",
        nilai: "",
        predikat: "",
        semester: jawab.semesterBerjalan ?? "",
      });
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Data nilai belum bisa dimuat.");
    } finally {
      setMemuat(false);
    }
  };

  /**
   * Muat ulang data peserta yang sedang dibuka.
   *
   * `lingkupPenuh` menampilkan seluruh mata kuliah jenjang — dipakai bila petugas perlu
   * mengisi nilai di luar semester/prodi peserta, mis. memperbaiki nilai semester lama.
   */
  const muatUlang = async (lingkupPenuh: boolean) => {
    if (!pilih) return;
    setSemua(lingkupPenuh);
    setMemuat(true);
    setGalat(null);
    setPesan(null);
    try {
      const jawab = await ambilNilaiSiswa(pilih.id, { semua: lingkupPenuh });
      pakaiMuatan(jawab);
      /* Pilihan mata kuliah bisa berganti setelah daftarnya berubah. */
      setBaris((b) => ({
        ...b,
        mapelId: jawab.mapel.some((m) => m.id === b.mapelId)
          ? b.mapelId
          : (jawab.mapel[0]?.id ?? ""),
      }));
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Data nilai belum bisa dimuat.");
    } finally {
      setMemuat(false);
    }
  };

  const jalankan = async (kerja: () => Promise<MuatanNilai>, sesudah?: () => void) => {
    setSibuk(true);
    setGalat(null);
    setPesan(null);
    try {
      const jawab = await kerja();
      pakaiMuatan(jawab);
      setPesan(jawab.pesan ?? null);
      sesudah?.();
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Perubahan belum bisa disimpan.");
    } finally {
      setSibuk(false);
    }
  };

  const simpan = async () => {
    if (!pilih) return;
    if (!baris.nilai.trim()) {
      setGalat("Nilai belum diisi.");
      return;
    }
    if (!sunting && !baris.mapelId) {
      setGalat(`Pilih dulu ${t.materiKecil}nya.`);
      return;
    }
    await jalankan(
      () =>
        sunting
          ? ubahNilaiUnit(sunting.id, {
              nilai: baris.nilai,
              predikat: baris.predikat,
              semester: baris.semester,
              semua,
            })
          : simpanNilaiUnit({
              santriId: pilih.id,
              mapelId: baris.mapelId,
              nilai: baris.nilai,
              predikat: baris.predikat,
              semester: baris.semester,
              semua,
            }),
      () => {
        setSunting(null);
        setBaris((b) => ({ mapelId: b.mapelId, nilai: "", predikat: "", semester: b.semester }));
      },
    );
  };

  const mulaiSunting = (n: NilaiUnit) => {
    setSunting(n);
    setBaris({
      mapelId: n.mapelId,
      nilai: String(n.nilai),
      predikat: n.predikat,
      semester: n.semester,
    });
  };

  const hapus = async (n: NilaiUnit) => {
    const ya = await mintaKonfirmasi(`Hapus nilai ${n.mapel}?`, {
      judul: "Hapus nilai",
      labelYa: "Ya, hapus",
    });
    if (!ya) return;
    await jalankan(
      () => hapusNilaiUnit(n.id, semua),
      () => setSunting(null),
    );
  };

  const terbitkan = async () => {
    if (!pilih) return;
    const ya = await mintaKonfirmasi(
      `Terbitkan nilai ${pilih.nama}? Nilainya langsung tampil di portal wali dan notifikasi dikirim ke HP wali yang terdaftar.`,
      { judul: "Terbitkan nilai ke portal wali", nada: "tanya", labelYa: "Ya, terbitkan" },
    );
    if (!ya) return;
    setSibuk(true);
    setGalat(null);
    setPesan(null);
    try {
      const jawab = await terbitkanNilaiUnit(pilih.id, semua);
      pakaiMuatan(jawab);
      setPesan(jawab.pesan ?? null);
      if ((jawab.jumlah ?? 0) > 0) beritahu("sukses", jawab.pesan ?? "Nilai sudah diterbitkan.");
      else beritahu("galat", "Tidak ada nilai baru untuk diterbitkan.");
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Penerbitan gagal.");
    } finally {
      setSibuk(false);
    }
  };

  /* Lingkup dari server: true bila seluruh mata kuliah sedang ditampilkan. */
  const lingkup = muatan?.lingkup;
  const lingkupPenuh = lingkup?.semua === true;
  const adaMapel = (muatan?.mapel ?? []).length > 0;
  const semesterKurang = lingkup?.kampus === true && !lingkup.semester;
  const prodiKurang = lingkup?.kampus === true && !lingkup.prodi;

  const opsiMapel = (muatan?.mapel ?? []).map((m) => ({
    nilai: m.id,
    label:
      lingkupPenuh && m.semester
        ? `${m.nama} · ${t.tingkat} ${m.semester}${m.jurusan ? ` · ${m.jurusan}` : ""}`
        : m.nama,
  }));

  return (
    <div className="space-y-4" data-testid="nilai-page">
      <PemilihPeserta
        pilih={pilih}
        onPilih={(s) => void bukaSiswa(s)}
        testid="nilai-pemilih"
        keterangan={`Cari nama ${t.sebutanKecil} atau nama walinya, lalu pilih satu untuk mengisi nilai ${t.materiKecil}nya.`}
      />

      {!pilih ? <KartuPeserta siswa={null} /> : null}

      {pilih && memuat ? (
        <section className="rounded-2xl border border-black/[0.08] bg-white p-4">
          <KerangkaKartu baris={3} />
        </section>
      ) : null}

      {pilih && !memuat && muatan ? (
        <>
          <KartuPeserta siswa={pilih} kanan={`${muatan.ringkas.nilai.terbit} nilai terbit`} />

          {galat ? <Pesan tipe="galat" teks={galat} /> : null}
          {pesan ? <Pesan tipe="sukses" teks={pesan} /> : null}

          {/*
           * Lingkup mata kuliah: semester & program studi peserta dibaca dari kelas dan
           * programnya pada menu Kelas, sehingga pilihan mata kuliah di bawahnya hanya
           * yang terkelompokkan pada semester & prodi tersebut.
           */}
          {lingkup?.kampus ? (
            <section
              data-testid="nilai-lingkup"
              className="rounded-2xl border border-black/[0.08] bg-white p-4"
            >
              <h2 className="font-header text-[13.5px] font-bold text-ink-900">
                Lingkup {t.materi.toLowerCase()}
              </h2>
              <p className="mt-0.5 text-justify text-[11px] leading-relaxed text-ink-600">
                {lingkupPenuh
                  ? `Seluruh ${t.materiKecil} pada jenjang ini ditampilkan. Pilih yang sesuai dengan ${t.tingkat.toLowerCase()} dan program studi ${t.sebutanKecil}nya.`
                  : `${t.materi} di bawah hanya yang terkelompokkan pada ${t.tingkat.toLowerCase()} dan program studi ${t.sebutanKecil} ini — dibaca dari ${t.tingkat.toLowerCase()} pada menu ${t.tingkat} beserta program studinya.`}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span
                  data-testid="nilai-lingkup-semester"
                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                    lingkup.semester
                      ? "bg-mint-deep text-persis-900"
                      : "bg-pastelgold text-gold-700"
                  }`}
                >
                  {lingkup.semester
                    ? `${t.tingkat} ${lingkup.semester}`
                    : `${t.tingkat} belum diisi`}
                </span>
                <span
                  data-testid="nilai-lingkup-prodi"
                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                    lingkup.prodi ? "bg-mint-deep text-persis-900" : "bg-pastelgold text-gold-700"
                  }`}
                >
                  {lingkup.prodi?.nama || `${t.jurusan} belum diisi`}
                </span>
              </div>

              {!lingkupPenuh && (semesterKurang || prodiKurang) ? (
                <p
                  data-testid="nilai-lingkup-kurang"
                  className="mt-2 text-justify text-[10.5px] leading-relaxed text-gold-700"
                >
                  {semesterKurang
                    ? `${t.tingkat} ${t.sebutanKecil} belum terbaca, jadi semua ${t.materiKecil} jenjang ini ikut ditampilkan.`
                    : `${t.jurusan} ${t.sebutanKecil} belum terbaca, jadi ${t.materiKecil} semua program studi ikut ditampilkan.`}{" "}
                  Lengkapi datanya agar daftarnya tepat.
                </p>
              ) : null}

              {!lingkupPenuh && semesterKurang && onBukaMenu ? (
                <button
                  type="button"
                  data-testid="nilai-buka-kelas"
                  onClick={() => onBukaMenu("kelas")}
                  className="mt-2.5 w-full rounded-full border border-persis-800/25 bg-mint-deep py-2 text-[11px] font-bold text-persis-900"
                >
                  Isi {t.tingkat.toLowerCase()} di menu {t.tingkat}
                </button>
              ) : null}

              <button
                type="button"
                data-testid="nilai-semua-mapel"
                disabled={sibuk}
                onClick={() => void muatUlang(!lingkupPenuh)}
                className="mt-2.5 w-full rounded-full border border-black/[0.12] bg-white py-2 text-[11px] font-semibold text-ink-700 disabled:opacity-50"
              >
                {lingkupPenuh
                  ? `Kembali ke lingkup ${t.tingkat.toLowerCase()} & program studi`
                  : `Tampilkan semua ${t.materiKecil}`}
              </button>
            </section>
          ) : null}

          <section
            className="rounded-2xl border border-black/[0.08] bg-white p-4"
            data-testid="nilai-kartu"
          >
            <h2 className="font-header text-[13.5px] font-bold text-ink-900">
              Nilai {t.materi.toLowerCase()}
            </h2>
            <p className="mt-0.5 text-justify text-[11px] leading-relaxed text-ink-600">
              {muatan.ringkas.nilai.menunggu > 0
                ? `${muatan.ringkas.nilai.menunggu} nilai belum diterbitkan — belum terlihat wali.`
                : muatan.nilai.length > 0
                  ? "Semua nilai yang tersimpan sudah diterbitkan."
                  : `Belum ada nilai tersimpan untuk ${t.sebutanKecil} ini.`}
            </p>

            {muatan.nilai.length > 0 ? (
              <ul className="mt-3 divide-y divide-black/[0.06] border-t border-black/[0.06]">
                {muatan.nilai.map((n) => (
                  <li
                    key={n.id}
                    data-testid={`nilai-baris-${n.id}`}
                    className="flex items-start justify-between gap-3 py-2.5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12px] font-semibold text-ink-900">
                        {n.mapel}
                      </span>
                      <span className="mt-0.5 block text-[10.5px] text-persis-900">
                        {[
                          n.predikat ? `Predikat ${n.predikat}` : "",
                          n.semester || "tanpa semester",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                      <span
                        className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
                          n.terbit ? "bg-mint-deep text-persis-800" : "bg-pastelgold text-gold-700"
                        }`}
                      >
                        {n.terbit ? "Sudah terbit" : "Belum terbit"}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="font-header block text-[14px] font-extrabold text-ink-900">
                        {n.nilai.toLocaleString("id-ID")}
                      </span>
                      <span className="mt-1 flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          data-testid={`nilai-ubah-${n.id}`}
                          onClick={() => mulaiSunting(n)}
                          aria-label={`Ubah nilai ${n.mapel}`}
                          className="grid h-7 w-7 place-items-center rounded-lg border border-black/[0.10] text-ink-600"
                        >
                          <Icon name="pencil" className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          data-testid={`nilai-hapus-${n.id}`}
                          onClick={() => void hapus(n)}
                          aria-label={`Hapus nilai ${n.mapel}`}
                          className="grid h-7 w-7 place-items-center rounded-lg border border-rose-200 text-rose-600"
                        >
                          <Icon name="trash" className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p
                data-testid="nilai-baris-kosong"
                className="mt-3 border-t border-black/[0.06] pt-3 text-justify text-[11px] leading-relaxed text-ink-600"
              >
                Belum ada nilai tersimpan untuk {t.sebutanKecil} ini.
              </p>
            )}

            {!adaMapel ? (
              <div
                data-testid="nilai-tanpa-mapel"
                className="mt-4 border-t border-black/[0.06] pt-3.5"
              >
                <p className="text-justify text-[11px] leading-relaxed text-persis-900">
                  {lingkup?.kampus && !lingkupPenuh
                    ? `Belum ada ${t.materiKecil} untuk ${lingkup.semester ? `${t.tingkat.toLowerCase()} ${lingkup.semester}` : `${t.tingkat.toLowerCase()} ${t.sebutanKecil}`}${lingkup.prodi ? ` program studi ${lingkup.prodi.nama}` : ""}. `
                    : `Belum ada ${t.materiKecil} yang terdaftar pada jenjang ini. `}
                  Data {t.materiKecil}nya diisi lebih dahulu pada menu{" "}
                  {t.materiKecil === "mata kuliah" ? "Mata Kuliah" : "Mata Pelajaran"}, lalu di sini
                  tinggal dipilih.
                </p>
                {lingkup?.kampus && !lingkupPenuh ? (
                  <button
                    type="button"
                    data-testid="nilai-tanpa-mapel-semua"
                    onClick={() => void muatUlang(true)}
                    className="mt-3 w-full rounded-full border border-black/[0.12] bg-white py-2.5 text-[11px] font-semibold text-ink-700"
                  >
                    Tampilkan semua {t.materiKecil}
                  </button>
                ) : null}
                {onBukaMenu ? (
                  <button
                    type="button"
                    data-testid="nilai-buka-mapel"
                    onClick={() => onBukaMenu("mapel")}
                    className="mt-3 w-full rounded-full bg-persis-900 py-2.5 text-[11.5px] font-bold text-white"
                  >
                    Buka menu {t.materiKecil === "mata kuliah" ? "Mata Kuliah" : "Mata Pelajaran"}
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="mt-4 space-y-3 border-t border-black/[0.06] pt-3.5">
                <p className="text-[10px] font-bold tracking-[0.12em] text-persis-900 uppercase">
                  {sunting ? `Ubah nilai ${sunting.mapel}` : `Tambah nilai ${t.materiKecil}`}
                </p>

                {!sunting ? (
                  <Pilih
                    label={t.materi}
                    nilai={baris.mapelId}
                    testid="nilai-pilih-mapel"
                    placeholder={`— pilih ${t.materiKecil} —`}
                    opsi={opsiMapel}
                    petunjuk={
                      lingkup?.kampus && !lingkupPenuh
                        ? `Hanya ${t.materiKecil} ${lingkup.semester ? `${t.tingkat.toLowerCase()} ${lingkup.semester}` : `${t.tingkat.toLowerCase()} ${t.sebutanKecil}`}${lingkup.prodi ? ` program studi ${lingkup.prodi.nama}` : ""} yang ditampilkan.`
                        : `Daftar ini berasal dari menu ${t.materiKecil === "mata kuliah" ? "Mata Kuliah" : "Mata Pelajaran"}.`
                    }
                    onUbah={(v) => setBaris((b) => ({ ...b, mapelId: v }))}
                  />
                ) : null}

                <div className="grid grid-cols-2 gap-3">
                  <Angka
                    label="Nilai (0–100)"
                    nilai={baris.nilai}
                    testid="nilai-angka"
                    placeholder="88"
                    onUbah={(v) => setBaris((b) => ({ ...b, nilai: v }))}
                  />
                  <Kolom
                    label="Predikat (opsional)"
                    nilai={baris.predikat}
                    testid="nilai-predikat"
                    placeholder="otomatis"
                    onUbah={(v) => setBaris((b) => ({ ...b, predikat: v }))}
                  />
                </div>
                <Kolom
                  label={`${t.tahunAkademik} / semester`}
                  nilai={baris.semester}
                  testid="nilai-semester"
                  placeholder="Ganjil 1447 H"
                  onUbah={(v) => setBaris((b) => ({ ...b, semester: v }))}
                />

                <div className="flex gap-2">
                  <button
                    type="button"
                    data-testid="nilai-simpan"
                    disabled={sibuk}
                    onClick={() => void simpan()}
                    className="flex-1 rounded-full bg-persis-900 py-2.5 text-[11.5px] font-bold text-white disabled:opacity-50"
                  >
                    {sibuk ? "Menyimpan…" : sunting ? "Simpan perubahan" : "Simpan nilai"}
                  </button>
                  {sunting ? (
                    <button
                      type="button"
                      data-testid="nilai-batal"
                      onClick={() => {
                        setSunting(null);
                        setBaris((b) => ({ ...b, nilai: "", predikat: "" }));
                      }}
                      className="rounded-full border border-black/[0.12] px-4 py-2.5 text-[11.5px] font-semibold text-ink-600"
                    >
                      Batal
                    </button>
                  ) : null}
                </div>
              </div>
            )}

            <div className="mt-4 border-t border-black/[0.06] pt-3.5">
              <button
                type="button"
                data-testid="nilai-terbit"
                disabled={sibuk || muatan.ringkas.nilai.menunggu === 0}
                onClick={() => void terbitkan()}
                className="w-full rounded-full border border-persis-800/25 bg-mint-deep py-2.5 text-[11.5px] font-bold text-persis-900 disabled:opacity-50"
              >
                Terbitkan{" "}
                {muatan.ringkas.nilai.menunggu > 0
                  ? `${muatan.ringkas.nilai.menunggu} nilai`
                  : "nilai"}
              </button>
              <p className="mt-2 text-justify text-[10px] leading-relaxed text-ink-600">
                Notifikasi nilai dikirim ke HP wali yang terdaftar beserta nama lengkap{" "}
                {t.sebutanKecil}nya begitu nilainya diterbitkan.
              </p>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}

/* ------------------- alur kampus: prodi → semester → mahasiswa ------------------- */

/** Penanda pilihan "tanpa program studi", karena id prodi selalu berupa teks. */
const TANPA_PRODI = "__tanpa__";

/** Satu baris tabel nilai: satu mata kuliah beserta nilai yang sudah tersimpan. */
type BarisNilaiTabel = {
  mapelId: string;
  nama: string;
  /** Semester mata kuliah menurut menu Mata Kuliah (0 bila belum diisi). */
  semesterMapel: number;
  /** Bobot SKS mata kuliah (0 bila belum diisi). */
  sks: number;
  /** Program studi pemilik mata kuliah; kosong untuk MKU. */
  jurusan: string;
  /** Nilai yang sudah tersimpan untuk mata kuliah ini, bila ada. */
  tersimpan: NilaiUnit | null;
  /** Nilai tersimpan yang mata kuliahnya di luar semester/prodi mahasiswa ini. */
  luarLingkup: boolean;
};

const KARTU_LANGKAH = "rounded-2xl border border-black/[0.08] bg-white p-4";

/** Tombol pilihan pada langkah program studi dan semester. */
const gayaPilihan = (aktif: boolean) =>
  `flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition active:scale-[0.99] ${
    aktif
      ? "border-persis-800 bg-persis-800 text-white"
      : "border-black/[0.12] bg-white text-ink-900"
  }`;

/**
 * Menu Nilai jenjang kampus.
 *
 * Alurnya: pilih program studi → pilih semester → pilih mahasiswa → seluruh mata kuliah
 * mahasiswa itu tampil sebagai satu tabel. Angka dan predikat diisi sekaligus lalu
 * disimpan dengan satu tombol, sehingga tidak perlu membuka satu mata kuliah per kali.
 *
 * Semester mahasiswa dibaca dari kelasnya (menu Kelas) dan program studinya dari data
 * mahasiswa, sama seperti penyaringan mata kuliah pada menu Mata Kuliah.
 */
function NilaiKampus({ onBukaMenu }: { onBukaMenu?: (id: string) => void }) {
  const t = useIstilah();
  /* Kop berkas PDF: identitas situs dan nama unit pendidikan. */
  const { identitas } = useProfil();
  const { sesi } = useSesiUnit();

  /* Daftar mahasiswa beserta semester & program studinya. */
  const [lingkup, setLingkup] = useState<JawabanLingkupNilai | null>(null);
  const [memuatDaftar, setMemuatDaftar] = useState(true);

  /* Langkah 1 dan 2: program studi dan semester yang sedang dibuka. */
  const [prodiId, setProdiId] = useState<string | null>(null);
  const [semester, setSemester] = useState<number | null>(null);
  const [cari, setCari] = useState("");

  /* Mahasiswa yang dibuka beserta nilai-nilainya. */
  const [mahasiswa, setMahasiswa] = useState<MahasiswaLingkup | null>(null);
  const [muatan, setMuatan] = useState<MuatanNilai | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [semua, setSemua] = useState(false);
  /* Kartu semester 1–8 yang sedang dibuka pada halaman mahasiswa ini. */
  const [semesterKe, setSemesterKe] = useState<number | null>(null);
  const [isian, setIsian] = useState<Record<string, { nilai: string; predikat: string }>>({});
  const [semesterTeks, setSemesterTeks] = useState("");
  /* Unduhan PDF yang sedang dibuat: satu semester atau seluruhnya. */
  const [sibukPdf, setSibukPdf] = useState<"satu" | "semua" | null>(null);

  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);

  const muatDaftar = useCallback(async () => {
    setMemuatDaftar(true);
    try {
      const jawab = await daftarLingkupNilai();
      setLingkup(jawab);
      setGalat(null);
      /* Program studi pertama langsung dibuka supaya langkahnya lebih singkat. */
      setProdiId((kini) => (kini === null ? (jawab.prodi[0]?.id ?? null) : kini));
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Daftar mahasiswa belum bisa dimuat.");
    } finally {
      setMemuatDaftar(false);
    }
  }, []);

  useEffect(() => {
    void muatDaftar();
  }, [muatDaftar]);

  const semuaSiswa = useMemo(() => lingkup?.siswa ?? [], [lingkup]);
  const daftarProdi = useMemo(() => lingkup?.prodi ?? [], [lingkup]);
  const jumlahSiswaProdi = (id: string) => {
    const kunci = id === TANPA_PRODI ? "" : id;
    return semuaSiswa.filter((s) => s.prodiId === kunci).length;
  };
  const adaTanpaProdi = semuaSiswa.some((s) => !s.prodiId);

  const siswaProdi = useMemo(() => {
    if (prodiId === null) return [];
    const kunci = prodiId === TANPA_PRODI ? "" : prodiId;
    return semuaSiswa.filter((s) => s.prodiId === kunci);
  }, [semuaSiswa, prodiId]);

  const jumlahSiswaSemester = (nilai: number) =>
    siswaProdi.filter((s) => (s.semester ?? 0) === nilai).length;
  const adaTanpaSemester = siswaProdi.some((s) => s.semester === null);
  const siswaSemester =
    semester === null ? [] : siswaProdi.filter((s) => (s.semester ?? 0) === semester);
  const kataCari = cari.trim().toLowerCase();
  const siswaTampil = kataCari
    ? siswaSemester.filter((s) => s.nama.toLowerCase().includes(kataCari))
    : siswaSemester;

  const namaProdi = (id: string) =>
    daftarProdi.find((p) => p.id === id)?.nama || "Tanpa program studi";
  const labelSemester = (nilai: number | null) =>
    nilai ? `${t.tingkat} ${nilai}` : `${t.tingkat} belum diisi`;

  /** Isian awal tabel: nilai yang sudah tersimpan, selebihnya kosong. */
  const isianDari = (jawab: MuatanNilai) => {
    const peta: Record<string, { nilai: string; predikat: string }> = {};
    for (const m of jawab.mapel) peta[m.id] = { nilai: "", predikat: "" };
    for (const n of jawab.nilai)
      peta[n.mapelId] = { nilai: String(n.nilai), predikat: n.predikat ?? "" };
    return peta;
  };

  /**
   * Muat satu mahasiswa pada satu kartu semester.
   *
   * Nilai yang pernah disimpan tetap berada di semester tempat mata kuliahnya, jadi
   * setelah mahasiswa naik ke semester berikutnya nilai lama tetap bisa dibuka di kartu
   * semesternya masing-masing. Bila `semesterPilih` kosong, server memakai semester
   * mahasiswa itu sendiri (dari kelasnya di menu Kelas).
   */
  const muatMahasiswa = async (
    s: MahasiswaLingkup,
    semesterPilih: number | null,
    lingkupPenuh = false,
  ) => {
    setSemua(lingkupPenuh);
    setSemesterKe(semesterPilih);
    setMuatan(null);
    setGalat(null);
    setPesan(null);
    setMemuat(true);
    try {
      const jawab = await ambilNilaiSiswa(s.id, {
        semua: lingkupPenuh,
        semester: lingkupPenuh ? null : semesterPilih,
      });
      setMuatan(jawab);
      setIsian(isianDari(jawab));
      setSemesterTeks(jawab.semesterBerjalan ?? "");
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Nilai mahasiswa ini belum bisa dimuat.");
    } finally {
      setMemuat(false);
    }
  };

  const bukaMahasiswa = async (s: MahasiswaLingkup) => {
    setMahasiswa(s);
    await muatMahasiswa(s, s.semester ?? null);
  };

  /** Pindah kartu semester pada halaman mahasiswa yang sedang dibuka. */
  const bukaSemester = async (nilai: number) => {
    if (!mahasiswa) return;
    await muatMahasiswa(mahasiswa, nilai);
  };

  const kembali = () => {
    setMahasiswa(null);
    setMuatan(null);
    setIsian({});
    setPesan(null);
    setGalat(null);
    setSemesterKe(null);
  };

  /* Baris tabel: seluruh mata kuliah pada lingkup mahasiswa ini, ditambah nilai lama
     yang mata kuliahnya sudah di luar lingkup supaya tetap terlihat dan bisa dibetulkan. */
  const barisTabel = useMemo<BarisNilaiTabel[]>(() => {
    const mapel = muatan?.mapel ?? [];
    const nilai = muatan?.nilai ?? [];
    const peta = new Map(nilai.map((n) => [n.mapelId, n]));
    const baris: BarisNilaiTabel[] = mapel.map((m) => ({
      mapelId: m.id,
      nama: m.nama,
      semesterMapel: m.semester ?? 0,
      sks: m.sks ?? 0,
      jurusan: m.jurusan ?? "",
      tersimpan: peta.get(m.id) ?? null,
      luarLingkup: false,
    }));
    const dikenal = new Set(mapel.map((m) => m.id));
    for (const n of nilai) {
      if (dikenal.has(n.mapelId)) continue;
      /* Nilai lama hanya ikut tampil pada semesternya sendiri (atau saat semua dibuka). */
      const semesterNilai = n.mapelSemester ?? 0;
      if (!semua && semesterNilai !== 0 && semesterNilai !== semesterKe) continue;
      baris.push({
        mapelId: n.mapelId,
        nama: n.mapel,
        semesterMapel: semesterNilai,
        sks: 0,
        jurusan: "",
        tersimpan: n,
        luarLingkup: true,
      });
    }
    return baris;
  }, [muatan, semua, semesterKe]);

  const ubahIsian = (mapelId: string, bagian: "nilai" | "predikat", nilai: string) =>
    setIsian((kini) => {
      const sebelumnya = kini[mapelId] ?? { nilai: "", predikat: "" };
      return { ...kini, [mapelId]: { ...sebelumnya, [bagian]: nilai } };
    });

  /* Hanya baris yang berubah yang dikirim, supaya nilai yang sudah terbit tidak
     ikut kembali menjadi "belum terbit" tanpa perlu. */
  const perubahan = useMemo(
    () =>
      barisTabel.filter((r) => {
        const isi = isian[r.mapelId];
        if (!isi || !isi.nilai.trim()) return false;
        const angkaBaru = Number(isi.nilai.replace(",", "."));
        if (!Number.isFinite(angkaBaru)) return false;
        if (!r.tersimpan) return true;
        return (
          angkaBaru !== r.tersimpan.nilai ||
          isi.predikat.trim().toUpperCase() !== (r.tersimpan.predikat ?? "").toUpperCase()
        );
      }),
    [barisTabel, isian],
  );

  const simpanSemua = async () => {
    if (!mahasiswa) return;
    if (perubahan.length === 0) {
      setGalat("Belum ada nilai yang diisi atau diubah pada tabel ini.");
      return;
    }
    setSibuk(true);
    setGalat(null);
    setPesan(null);
    try {
      const jawab = await simpanNilaiBanyak({
        santriId: mahasiswa.id,
        semester: semesterTeks,
        semesterKe,
        semua,
        baris: perubahan.map((r) => ({
          mapelId: r.mapelId,
          nama: r.nama,
          nilai: isian[r.mapelId]?.nilai ?? "",
          predikat: isian[r.mapelId]?.predikat ?? "",
        })),
      });
      setMuatan(jawab);
      setIsian(isianDari(jawab));
      setPesan(jawab.pesan ?? null);
      if ((jawab.tersimpan ?? 0) > 0) beritahu("sukses", jawab.pesan ?? "Nilai tersimpan.");
      else beritahu("galat", jawab.pesan ?? "Nilai belum tersimpan.");
      void muatDaftar();
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Nilai belum bisa disimpan.");
    } finally {
      setSibuk(false);
    }
  };

  const hapusBaris = async (r: BarisNilaiTabel) => {
    if (!r.tersimpan) return;
    const ya = await mintaKonfirmasi(`Hapus nilai ${r.nama}?`, {
      judul: "Hapus nilai",
      labelYa: "Ya, hapus",
    });
    if (!ya) return;
    setSibuk(true);
    setGalat(null);
    setPesan(null);
    try {
      const jawab = await hapusNilaiUnit(r.tersimpan.id, semua, semesterKe);
      setMuatan(jawab);
      setIsian(isianDari(jawab));
      setPesan(jawab.pesan ?? null);
      void muatDaftar();
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Nilai belum bisa dihapus.");
    } finally {
      setSibuk(false);
    }
  };

  const terbitkan = async () => {
    if (!mahasiswa) return;
    const ya = await mintaKonfirmasi(
      `Terbitkan nilai ${mahasiswa.nama}? Nilainya langsung tampil di portal wali dan notifikasi dikirim ke HP wali yang terdaftar.`,
      { judul: "Terbitkan nilai ke portal wali", nada: "tanya", labelYa: "Ya, terbitkan" },
    );
    if (!ya) return;
    setSibuk(true);
    setGalat(null);
    setPesan(null);
    try {
      const jawab = await terbitkanNilaiUnit(mahasiswa.id, semua, semesterKe);
      setMuatan(jawab);
      setIsian(isianDari(jawab));
      setPesan(jawab.pesan ?? null);
      if ((jawab.jumlah ?? 0) > 0) beritahu("sukses", jawab.pesan ?? "Nilai sudah diterbitkan.");
      else beritahu("galat", "Tidak ada nilai baru untuk diterbitkan.");
      void muatDaftar();
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Penerbitan gagal.");
    } finally {
      setSibuk(false);
    }
  };

  /**
   * Unduh kartu hasil studi sebagai PDF.
   *
   * `satu` mencetak semester yang sedang dibuka saja, `semua` mencetak semester 1–8
   * sekaligus. Datanya diambil ulang dengan seluruh mata kuliah jenjang, lalu disusun per
   * semester — jadi berkasnya memuat nilai semester lama yang sudah tersimpan.
   */
  const unduhPdf = async (mode: "satu" | "semua") => {
    if (!mahasiswa || sibuk || sibukPdf) return;
    setSibukPdf(mode);
    setGalat(null);
    setPesan(null);
    try {
      const data = await ambilNilaiSiswa(mahasiswa.id, { semua: true });
      const { susunKhs, unduhNilaiPdf } = await import("../../lib/eksporNilai");
      const nomor = semesterKe ?? mahasiswa.semester ?? null;
      const pilihan = mode === "satu" && nomor !== null ? [nomor] : null;
      const bagian = susunKhs(data, pilihan);
      await unduhNilaiPdf(
        {
          siswa: {
            nama: mahasiswa.nama,
            /* Semester mahasiswa (dari menu Kelas), bukan nama kelasnya. */
            semester: nomor ?? mahasiswa.semester ?? undefined,
            kelas: mahasiswa.kelas,
            prodi:
              data.lingkup?.prodi?.nama ||
              (mahasiswa.prodiId ? namaProdi(mahasiswa.prodiId) : undefined),
            jenjang: t.statUnit,
          },
          semester: bagian,
          tahunAkademik: semesterTeks || data.semesterBerjalan || undefined,
          keterangan:
            mode === "satu"
              ? `${t.tingkat} ${nomor ?? "-"}`
              : `Seluruh ${t.tingkat.toLowerCase()} 1–8`,
          /* Kop berkas: nama sekolah/kampus itu sendiri, bukan nama situs. */
          unit: sesi?.unit?.nama ?? identitas.namaLengkap ?? "",
          logo: sesi?.unit?.logo?.trim() || identitas.logo,
          /* Alamat & kontak unit untuk kop surat berkas. */
          alamat: sesi?.unit?.alamat?.trim() || identitas.alamat || "",
          kontak: sesi?.unit?.kontak?.trim() || identitas.telepon || identitas.whatsapp || "",
          email: sesi?.unit?.email?.trim() || identitas.email || "",
          judul: "Kartu Hasil Studi",
        },
        pilihan,
      );
      beritahu("sukses", "Berkas PDF kartu hasil studi sudah diunduh.");
    } catch (e) {
      setGalat(
        e instanceof Error ? e.message : "Berkas PDF belum bisa dibuat. Coba lagi sebentar.",
      );
    } finally {
      setSibukPdf(null);
    }
  };

  /* ------------------------------ tampilan ------------------------------ */

  /* Rekap kartu semester 1–8 dari server; cadangan kosong bila jawabannya belum memuat. */
  const rekapSemester = useMemo<RekapSemester[]>(
    () =>
      muatan?.semester?.length
        ? muatan.semester
        : [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ semester: n, mapel: 0, nilai: 0, terbit: 0 })),
    [muatan],
  );

  if (mahasiswa) {
    const menunggu = muatan?.ringkas.nilai.menunggu ?? 0;
    return (
      <div className="space-y-4" data-testid="nilai-kampus">
        {galat ? <Pesan tipe="galat" teks={galat} /> : null}
        {pesan ? <Pesan tipe="sukses" teks={pesan} /> : null}

        <section className={KARTU_LANGKAH} data-testid="nilai-mahasiswa-terpilih">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold tracking-[0.14em] text-persis-900 uppercase">
                {[labelSemester(mahasiswa.semester), namaProdi(mahasiswa.prodiId)].join(" · ")}
              </p>
              <p className="font-header mt-1 text-[13.5px] font-bold text-ink-900">
                {mahasiswa.nama}
              </p>
              <p className="mt-0.5 text-[10.5px] text-persis-900">
                {[
                  mahasiswa.kelas ? `${t.tingkat} ${mahasiswa.kelas}` : `${t.tingkat} belum diisi`,
                  muatan ? `${muatan.ringkas.nilai.jumlah} nilai tersimpan` : "",
                  muatan ? `${muatan.ringkas.nilai.terbit} terbit` : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <button
              type="button"
              data-testid="nilai-ganti-mahasiswa"
              onClick={kembali}
              className="shrink-0 rounded-full border border-black/[0.12] bg-white px-3 py-1.5 text-[10.5px] font-semibold text-ink-700"
            >
              Ganti
            </button>
          </div>
        </section>

        {/*
         * Kartu semester 1–8: nilai yang sudah disimpan tetap berada pada semester mata
         * kuliahnya, jadi semester yang sudah dilalui bisa dibuka kembali kapan saja.
         */}
        <section className={KARTU_LANGKAH} data-testid="nilai-kartu-semester">
          <h2 className="font-header text-[13.5px] font-bold text-ink-900">
            Nilai per {t.tingkat.toLowerCase()}
          </h2>
          <p className="mt-0.5 text-justify text-[11px] leading-relaxed text-ink-600">
            Pilih {t.tingkat.toLowerCase()} untuk melihat dan mengisi nilainya. Nilai pada{" "}
            {t.tingkat.toLowerCase()} sebelumnya tetap tersimpan walaupun {t.sebutanKecil} sudah
            naik ke {t.tingkat.toLowerCase()} berikutnya.
          </p>

          <div className="mt-3 grid grid-cols-4 gap-2">
            {rekapSemester.map((r) => {
              const aktif = !semua && semesterKe === r.semester;
              return (
                <button
                  key={r.semester}
                  type="button"
                  data-testid={`nilai-kartu-semester-${r.semester}`}
                  aria-pressed={aktif}
                  onClick={() => void bukaSemester(r.semester)}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border py-2 text-center transition active:scale-[0.99] ${
                    aktif
                      ? "border-persis-800 bg-persis-800 text-white"
                      : r.nilai > 0
                        ? "border-persis-800/25 bg-mint-deep/50 text-persis-900"
                        : "border-black/[0.12] bg-white text-ink-900"
                  }`}
                >
                  <span className="text-[14px] font-extrabold">{r.semester}</span>
                  <span className="text-[9px] font-bold opacity-80">
                    {r.mapel} {t.materiKecil === "mata kuliah" ? "MK" : "mapel"}
                  </span>
                  <span className="text-[9px] opacity-80">
                    {r.nilai > 0 ? `${r.nilai} nilai` : "belum ada"}
                  </span>
                </button>
              );
            })}
          </div>

          {muatan?.mapelTanpaSemester ? (
            <p className="mt-2 text-justify text-[10px] leading-relaxed text-gold-700">
              {muatan.mapelTanpaSemester} {t.materiKecil} belum berisi {t.tingkat.toLowerCase()}{" "}
              pada menu {t.materiKecil === "mata kuliah" ? "Mata Kuliah" : "Mata Pelajaran"}, jadi
              ikut tampil pada setiap {t.tingkat.toLowerCase()}.
            </p>
          ) : null}

          {!semua && semesterKe === null ? (
            <p className="mt-2 text-justify text-[10px] leading-relaxed text-gold-700">
              {t.tingkat} {t.sebutanKecil} ini belum terbaca dari kelasnya, jadi seluruh{" "}
              {t.materiKecil} ditampilkan.{" "}
              {onBukaMenu ? (
                <button
                  type="button"
                  data-testid="nilai-buka-kelas"
                  onClick={() => onBukaMenu("kelas")}
                  className="font-bold underline"
                >
                  Isi {t.tingkat.toLowerCase()}nya di menu {t.tingkat}
                </button>
              ) : null}
            </p>
          ) : null}

          <button
            type="button"
            data-testid="nilai-semua-mapel"
            disabled={sibuk || memuat}
            onClick={() => void muatMahasiswa(mahasiswa, semesterKe, !semua)}
            className="mt-3 w-full rounded-full border border-black/[0.12] bg-white py-2 text-[11px] font-semibold text-ink-700 disabled:opacity-50"
          >
            {semua
              ? `Kembali ke nilai per ${t.tingkat.toLowerCase()}`
              : `Tampilkan semua ${t.materiKecil}`}
          </button>

          {/* Kartu hasil studi bisa diunduh untuk semester yang dibuka atau seluruhnya. */}
          <div className="mt-2.5 grid gap-2 border-t border-black/[0.06] pt-3 sm:grid-cols-2">
            <button
              type="button"
              data-testid="nilai-unduh-semester"
              disabled={sibuk || memuat || semesterKe === null || sibukPdf !== null}
              onClick={() => void unduhPdf("satu")}
              className="flex items-center justify-center gap-1.5 rounded-full border border-persis-800/25 bg-mint-deep py-2 text-[11px] font-bold text-persis-900 disabled:opacity-50"
            >
              <Icon name="clipboard" className="h-3.5 w-3.5" />
              {sibukPdf === "satu"
                ? "Menyiapkan PDF…"
                : `Unduh PDF ${t.tingkat.toLowerCase()} ${semesterKe ?? ""}`.trim()}
            </button>
            <button
              type="button"
              data-testid="nilai-unduh-semua"
              disabled={sibuk || memuat || sibukPdf !== null}
              onClick={() => void unduhPdf("semua")}
              className="flex items-center justify-center gap-1.5 rounded-full bg-persis-900 py-2 text-[11px] font-bold text-white disabled:opacity-50"
            >
              <Icon name="clipboard" className="h-3.5 w-3.5" />
              {sibukPdf === "semua"
                ? "Menyiapkan PDF…"
                : `Unduh PDF semua ${t.tingkat.toLowerCase()} (1–8)`}
            </button>
          </div>
          <p className="mt-2 text-justify text-[10px] leading-relaxed text-ink-600">
            Berkas PDF memuat seluruh {t.materiKecil} pada {t.tingkat.toLowerCase()} tersebut
            beserta nilai dan predikatnya. Nilai yang belum diterbitkan ditandai tanda bintang.
          </p>
        </section>

        {memuat ? (
          <section className={KARTU_LANGKAH}>
            <KerangkaDaftar baris={6} />
          </section>
        ) : null}

        {!memuat && muatan ? (
          <section className={KARTU_LANGKAH} data-testid="nilai-tabel">
            <h2 className="font-header text-[13.5px] font-bold text-ink-900">
              Nilai {t.materi.toLowerCase()}
            </h2>
            <p className="mt-0.5 text-justify text-[11px] leading-relaxed text-ink-600">
              {semua
                ? `Seluruh ${t.materiKecil} jenjang ini ditampilkan. Isi yang perlu saja, lalu simpan sekali.`
                : semesterKe
                  ? `Isi angka 0–100 untuk setiap ${t.materiKecil} ${t.tingkat.toLowerCase()} ${semesterKe} program studi ${muatan.lingkup?.prodi?.nama ?? namaProdi(mahasiswa.prodiId)}, lalu simpan sekali. Predikat terisi otomatis bila dibiarkan kosong.`
                  : `Seluruh ${t.materiKecil} ditampilkan karena ${t.tingkat.toLowerCase()} ${t.sebutanKecil} belum terbaca. Isi yang perlu saja, lalu simpan sekali.`}
            </p>

            {barisTabel.length > 0 ? (
              <ul
                className="mt-3 divide-y divide-black/[0.06] border-t border-black/[0.06]"
                data-testid="nilai-tabel-baris"
              >
                {barisTabel.map((r) => {
                  const isi = isian[r.mapelId] ?? { nilai: "", predikat: "" };
                  return (
                    <li key={r.mapelId} data-testid={`nilai-baris-${r.mapelId}`} className="py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-[12px] font-semibold text-ink-900">{r.nama}</p>
                          <p className="mt-0.5 text-[10px] leading-relaxed text-persis-900">
                            {[
                              r.semesterMapel ? `${t.tingkat} ${r.semesterMapel}` : "",
                              r.sks > 0 ? `${r.sks} SKS` : "",
                              r.jurusan,
                              r.luarLingkup ? "di luar lingkup" : "",
                              r.tersimpan
                                ? r.tersimpan.terbit
                                  ? "sudah terbit"
                                  : "belum terbit"
                                : "belum ada nilai",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <input
                            inputMode="decimal"
                            value={isi.nilai}
                            onChange={(e) => ubahIsian(r.mapelId, "nilai", e.target.value)}
                            placeholder="0–100"
                            aria-label={`Nilai ${r.nama}`}
                            className="w-[62px] rounded-lg border border-black/[0.12] bg-white px-2 py-1.5 text-center text-[12px] font-semibold text-ink-900 outline-none focus:border-persis-700"
                          />
                          <input
                            value={isi.predikat}
                            onChange={(e) => ubahIsian(r.mapelId, "predikat", e.target.value)}
                            placeholder="A"
                            aria-label={`Predikat ${r.nama}`}
                            className="w-[44px] rounded-lg border border-black/[0.12] bg-white px-1.5 py-1.5 text-center text-[12px] uppercase text-ink-900 outline-none focus:border-persis-700"
                          />
                          {r.tersimpan ? (
                            <button
                              type="button"
                              data-testid={`nilai-hapus-${r.mapelId}`}
                              aria-label={`Hapus nilai ${r.nama}`}
                              onClick={() => void hapusBaris(r)}
                              className="grid h-7 w-7 place-items-center rounded-lg border border-rose-200 text-rose-600"
                            >
                              <Icon name="trash" className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div
                data-testid="nilai-tanpa-mapel"
                className="mt-3 border-t border-black/[0.06] pt-3"
              >
                <p className="text-justify text-[11px] leading-relaxed text-persis-900">
                  Belum ada {t.materiKecil} untuk {labelSemester(mahasiswa.semester)} program studi{" "}
                  {namaProdi(mahasiswa.prodiId)}. Data {t.materiKecil}nya diisi lebih dahulu pada
                  menu {t.materiKecil === "mata kuliah" ? "Mata Kuliah" : "Mata Pelajaran"}.
                </p>
              </div>
            )}

            {barisTabel.length > 0 ? (
              <>
                <div className="mt-3 border-t border-black/[0.06] pt-3">
                  <Kolom
                    label={`${t.tahunAkademik} / semester`}
                    nilai={semesterTeks}
                    testid="nilai-semester-teks"
                    placeholder="Ganjil 1447 H"
                    onUbah={setSemesterTeks}
                  />
                </div>

                <button
                  type="button"
                  data-testid="nilai-simpan-semua"
                  disabled={sibuk || perubahan.length === 0}
                  onClick={() => void simpanSemua()}
                  className="mt-3 w-full rounded-full bg-persis-900 py-2.5 text-[11.5px] font-bold text-white disabled:opacity-50"
                >
                  {sibuk
                    ? "Menyimpan…"
                    : perubahan.length > 0
                      ? `Simpan ${perubahan.length} nilai sekaligus`
                      : "Simpan semua nilai"}
                </button>
              </>
            ) : null}

            <div className="mt-2.5">
              <button
                type="button"
                data-testid="nilai-terbit"
                disabled={sibuk || menunggu === 0}
                onClick={() => void terbitkan()}
                className="w-full rounded-full border border-persis-800/25 bg-mint-deep py-2.5 text-[11.5px] font-bold text-persis-900 disabled:opacity-50"
              >
                Terbitkan {menunggu > 0 ? `${menunggu} nilai` : "nilai"}
              </button>
              <p className="mt-2 text-justify text-[10px] leading-relaxed text-ink-600">
                Notifikasi nilai dikirim ke HP wali yang terdaftar beserta nama lengkap{" "}
                {t.sebutanKecil}nya begitu nilainya diterbitkan.
              </p>
            </div>
          </section>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="nilai-kampus">
      {galat ? <Pesan tipe="galat" teks={galat} /> : null}
      {pesan ? <Pesan tipe="sukses" teks={pesan} /> : null}

      <section className={KARTU_LANGKAH} data-testid="nilai-langkah-prodi">
        <h2 className="font-header text-[13.5px] font-bold text-ink-900">1. Pilih program studi</h2>
        <p className="mt-0.5 text-justify text-[11px] leading-relaxed text-ink-600">
          {t.materi} dan {t.sebutanKecil} dikelompokkan menurut program studi masing-masing.
        </p>
        {memuatDaftar ? (
          <div className="mt-3">
            <KerangkaDaftar baris={2} />
          </div>
        ) : daftarProdi.length === 0 && !adaTanpaProdi ? (
          <p className="mt-3 text-justify text-[11px] leading-relaxed text-persis-900">
            Belum ada program studi yang terdaftar pada jenjang ini.
          </p>
        ) : (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {daftarProdi.map((p) => (
              <button
                key={p.id}
                type="button"
                data-testid={`nilai-prodi-${p.id}`}
                aria-pressed={prodiId === p.id}
                onClick={() => {
                  setProdiId(p.id);
                  setSemester(null);
                  setCari("");
                }}
                className={gayaPilihan(prodiId === p.id)}
              >
                <span className="min-w-0 flex-1 truncate">{p.nama}</span>
                <span className="shrink-0 text-[10px] font-bold opacity-80">
                  {jumlahSiswaProdi(p.id)}
                </span>
              </button>
            ))}
            {adaTanpaProdi ? (
              <button
                type="button"
                data-testid="nilai-prodi-tanpa"
                aria-pressed={prodiId === TANPA_PRODI}
                onClick={() => {
                  setProdiId(TANPA_PRODI);
                  setSemester(null);
                  setCari("");
                }}
                className={gayaPilihan(prodiId === TANPA_PRODI)}
              >
                <span className="min-w-0 flex-1 truncate">Tanpa program studi</span>
                <span className="shrink-0 text-[10px] font-bold opacity-80">
                  {jumlahSiswaProdi(TANPA_PRODI)}
                </span>
              </button>
            ) : null}
          </div>
        )}
      </section>

      {prodiId !== null ? (
        <section className={KARTU_LANGKAH} data-testid="nilai-langkah-semester">
          <h2 className="font-header text-[13.5px] font-bold text-ink-900">
            2. Pilih {t.tingkat.toLowerCase()}
          </h2>
          <p className="mt-0.5 text-justify text-[11px] leading-relaxed text-ink-600">
            {t.tingkat} dibaca dari {t.tingkat.toLowerCase()} pada data {t.sebutanKecil} di menu{" "}
            {t.tingkat}.
          </p>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <button
                key={s}
                type="button"
                data-testid={`nilai-semester-${s}`}
                aria-pressed={semester === s}
                onClick={() => {
                  setSemester(s);
                  setCari("");
                }}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border py-2 text-center transition active:scale-[0.99] ${
                  semester === s
                    ? "border-persis-800 bg-persis-800 text-white"
                    : "border-black/[0.12] bg-white text-ink-900"
                }`}
              >
                <span className="text-[14px] font-extrabold">{s}</span>
                <span className="text-[9.5px] font-bold opacity-80">
                  {jumlahSiswaSemester(s)} mahasiswa
                </span>
              </button>
            ))}
          </div>
          {adaTanpaSemester ? (
            <button
              type="button"
              data-testid="nilai-semester-tanpa"
              aria-pressed={semester === 0}
              onClick={() => {
                setSemester(0);
                setCari("");
              }}
              className={`${gayaPilihan(semester === 0)} mt-2 w-full`}
            >
              <span className="min-w-0 flex-1 truncate">{t.tingkat} belum diisi</span>
              <span className="shrink-0 text-[10px] font-bold opacity-80">
                {jumlahSiswaSemester(0)}
              </span>
            </button>
          ) : null}
        </section>
      ) : null}

      {prodiId !== null && semester !== null ? (
        <section className={KARTU_LANGKAH} data-testid="nilai-langkah-mahasiswa">
          <h2 className="font-header text-[13.5px] font-bold text-ink-900">
            3. Pilih {t.sebutanKecil}
          </h2>
          <p className="mt-0.5 text-justify text-[11px] leading-relaxed text-ink-600">
            Klik satu nama untuk membuka tabel seluruh {t.materiKecil}nya.
          </p>

          <label className="mt-3 block">
            <span className="field-label">Cari {t.sebutanKecil}</span>
            <input
              type="text"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder={`Nama ${t.sebutanKecil}`}
              aria-label={`Cari ${t.sebutanKecil}`}
              data-testid="nilai-cari-mahasiswa"
              className="w-full rounded-xl border border-black/[0.12] bg-white px-3 py-2.5 text-[12px] text-ink-900 outline-none focus:border-persis-700"
            />
          </label>

          {siswaTampil.length === 0 ? (
            <p
              data-testid="nilai-mahasiswa-kosong"
              className="mt-3 text-justify text-[11px] leading-relaxed text-persis-900"
            >
              {kataCari
                ? `Tidak ada ${t.sebutanKecil} dengan nama itu pada ${labelSemester(semester)}.`
                : `Belum ada ${t.sebutanKecil} pada ${labelSemester(semester)} program studi ${namaProdi(prodiId)}.`}
            </p>
          ) : (
            <ul
              className="mt-3 divide-y divide-black/[0.06] border-t border-black/[0.06]"
              data-testid="nilai-daftar-mahasiswa"
            >
              {siswaTampil.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    data-testid={`nilai-pilih-${s.id}`}
                    onClick={() => void bukaMahasiswa(s)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-semibold text-ink-900">
                        {s.nama}
                      </span>
                      <span className="mt-0.5 block text-[10px] text-persis-900">
                        {[
                          s.kelas ? `${t.tingkat} ${s.kelas}` : `${t.tingkat} belum diisi`,
                          `${s.jumlahNilai} nilai`,
                          s.jumlahTerbit ? `${s.jumlahTerbit} terbit` : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-ink-600" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
