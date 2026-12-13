import { useMemo, useState } from "react";
import { Icon } from "../Icons";
import { identitas } from "../../data/content";
import { useIstilah } from "../../lib/istilah";
import { susunBagian, unduhNilaiPdf } from "../../lib/eksporNilai";
import type { DataWali, NilaiWali } from "../../lib/waliPortal";

/**
 * Kartu nilai pada portal wali/mahasiswa.
 *
 * Di jenjang kampus, nilai ditampilkan per semester: wali memilih kartu semester 1–8 lalu
 * melihat seluruh mata kuliah semester itu beserta nilainya — termasuk semester yang sudah
 * dilalui, karena nilainya tetap tersimpan. Isinya bisa diunduh sebagai PDF, satu semester
 * atau seluruh semester sekaligus.
 *
 * Di sekolah dan madrasah (tanpa semester) tampilannya tetap seperti sebelumnya: daftar
 * nilai yang sudah diterbitkan.
 */

const tanggalPendek = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
};

const angka = (n: number) => n.toLocaleString("id-ID");

/** Satu baris tabel: mata kuliah dan nilainya bila sudah terbit. */
type BarisTabel = {
  mapelId: string;
  nama: string;
  /** Bobot SKS mata kuliah (0 bila belum diisi petugas). */
  sks: number;
  nilai: NilaiWali | null;
};

export default function KartuNilai({ data }: { data: DataWali }) {
  const istilah = useIstilah();
  const kuliah = data.kuliah;
  /*
   * Kartu semester berlaku di jenjang kampus. Selain dari data server, jenjangnya juga
   * dikenali dari kosa kata portal ("Semester"), supaya kartu tetap muncul walau jawaban
   * server belum memuat lingkup kuliah.
   */
  const kampus =
    kuliah?.kampus === true ||
    istilah.tingkat === "Semester" ||
    data.santri.sebutan === "mahasiswa";
  const daftarNilai = useMemo(() => data.nilai ?? [], [data.nilai]);
  const daftarMapel = useMemo(() => data.mapel ?? [], [data.mapel]);

  /* Semester yang sedang dibuka; null berarti belum dipilih. */
  const [pilihSemester, setPilihSemester] = useState<number | null>(null);
  const [sibukPdf, setSibukPdf] = useState<"satu" | "semua" | null>(null);
  const [galatPdf, setGalatPdf] = useState<string | null>(null);

  /* Jumlah nilai terbit per semester, untuk angka kecil pada kartu semester. */
  const jumlahPerSemester = useMemo(() => {
    const peta = new Map<number, number>();
    for (const n of daftarNilai) {
      const smt = n.mapelSemester ?? 0;
      peta.set(smt, (peta.get(smt) ?? 0) + 1);
    }
    return peta;
  }, [daftarNilai]);

  /* Jumlah mata kuliah kurikulum per semester, untuk label kartu yang belum ada nilainya. */
  const mapelPerSemester = useMemo(() => {
    const peta = new Map<number, number>();
    for (const m of daftarMapel) {
      const smt = m.semester ?? 0;
      peta.set(smt, (peta.get(smt) ?? 0) + 1);
    }
    return peta;
  }, [daftarMapel]);

  const adaLainnya =
    (jumlahPerSemester.get(0) ?? 0) > 0 || (kampus && (mapelPerSemester.get(0) ?? 0) > 0);

  /* Semester yang dibuka pertama kali: semester mahasiswa bila ada nilainya. */
  const semesterAwal = useMemo(() => {
    const pilihan = [1, 2, 3, 4, 5, 6, 7, 8];
    const mahasiswa = kuliah?.semester ?? null;
    if (mahasiswa && (jumlahPerSemester.get(mahasiswa) ?? 0) > 0) return mahasiswa;
    const terisi = pilihan.filter((s) => (jumlahPerSemester.get(s) ?? 0) > 0);
    if (terisi.length > 0) return terisi[terisi.length - 1];
    /* Nilai lama yang mata kuliahnya belum berisi semester dikumpulkan di "Lainnya". */
    if ((jumlahPerSemester.get(0) ?? 0) > 0) return 0;
    return mahasiswa ?? 1;
  }, [kuliah?.semester, jumlahPerSemester]);

  const semester = pilihSemester ?? semesterAwal;

  /* Baris tabel semester yang dibuka: seluruh mata kuliahnya + nilai yang sudah terbit. */
  const baris = useMemo<BarisTabel[]>(() => {
    const perMapel = new Map(daftarNilai.map((n) => [n.mapelId, n]));
    const dariKurikulum = daftarMapel
      .filter((m) => (m.semester ?? 0) === semester)
      .map((m) => ({
        mapelId: m.id,
        nama: m.nama,
        sks: m.sks ?? 0,
        nilai: perMapel.get(m.id) ?? null,
      }));
    /* Nilai lama yang mata kuliahnya sudah tidak aktif tetap ditampilkan. */
    const dikenal = new Set(daftarMapel.map((m) => m.id));
    const tambahan = daftarNilai
      .filter((n) => !dikenal.has(n.mapelId) && (n.mapelSemester ?? 0) === semester)
      .map((n) => ({ mapelId: n.mapelId, nama: n.mapel, sks: 0, nilai: n }));
    return [...dariKurikulum, ...tambahan].sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  }, [daftarMapel, daftarNilai, semester]);

  const bernilaiSemester = baris.filter((b) => b.nilai !== null);
  const rataSemester = bernilaiSemester.length
    ? Math.round(
        (bernilaiSemester.reduce((jumlah, b) => jumlah + (b.nilai?.nilai ?? 0), 0) /
          bernilaiSemester.length) *
          10,
      ) / 10
    : null;

  const labelSemester = (s: number) => (s === 0 ? "Lainnya" : `${istilah.tingkat} ${s}`);

  const unduh = async (mode: "satu" | "semua") => {
    if (sibukPdf) return;
    setSibukPdf(mode);
    setGalatPdf(null);
    try {
      const pilihan = mode === "satu" ? [semester] : null;
      const bagian = susunBagian({
        mapel: daftarMapel,
        nilai: daftarNilai.map((n) => ({
          mapelId: n.mapelId,
          mapel: n.mapel,
          mapelSemester: n.mapelSemester,
          nilai: n.nilai,
          predikat: n.predikat,
          terbit: true,
        })),
        prodi: kuliah?.prodi ?? data.santri.programNama,
        pilihan,
      });
      await unduhNilaiPdf(
        {
          siswa: {
            nama: data.santri.nama,
            /* Semester ananda menurut kelasnya di menu Kelas. */
            semester: kuliah?.semester ?? undefined,
            kelas: data.santri.kelas,
            prodi: kuliah?.prodi || data.santri.programNama,
            jenjang: data.santri.jenjang,
          },
          semester: bagian,
          tahunAkademik: daftarNilai[0]?.semester ?? "",
          keterangan:
            mode === "satu"
              ? labelSemester(semester)
              : `Seluruh ${istilah.tingkat.toLowerCase()} 1–8`,
          /* Kop berkas: nama dan logo sekolah/kampus ananda, bukan nama situs. */
          unit: data.santri.sekolah || identitas.namaLengkap || "",
          logo: data.santri.logo?.trim() || identitas.logo,
          /* Alamat & kontak sekolah/kampus untuk kop surat. */
          alamat: data.santri.unitAlamat?.trim() || identitas.alamat || "",
          kontak: data.santri.unitKontak?.trim() || identitas.telepon || identitas.whatsapp || "",
          email: data.santri.unitEmail?.trim() || identitas.email || "",
          judul: "Kartu Hasil Studi",
        },
        pilihan,
      );
    } catch (e) {
      setGalatPdf(
        e instanceof Error ? e.message : "Berkas PDF belum bisa dibuat. Coba lagi sebentar.",
      );
    } finally {
      setSibukPdf(null);
    }
  };

  return (
    <article
      data-testid="wali-kartu-nilai"
      className="rounded-[20px] border border-line bg-white p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold tracking-[0.14em] text-persis-900 uppercase">
            {istilah.materi}
          </p>
          <p className="mt-1.5 text-[10.5px] text-persis-900">
            {daftarNilai.length > 0
              ? `${daftarNilai.length} nilai sudah terbit${
                  daftarNilai[0]?.semester ? ` · ${daftarNilai[0].semester}` : ""
                }`
              : "Belum ada nilai yang terbit"}
          </p>
        </div>
        {daftarNilai.length > 0 ? (
          <span
            data-testid="wali-nilai-rata"
            className="shrink-0 rounded-full bg-mint-deep px-2.5 py-1 text-[9.5px] font-extrabold tracking-[0.1em] text-persis-800 uppercase"
          >
            Rata-rata {angka(data.rataNilai)}
          </span>
        ) : null}
      </div>

      {kampus ? (
        <div data-testid="wali-nilai-semester">
          {daftarNilai.length === 0 ? (
            <p
              data-testid="wali-nilai-kosong"
              className="mt-3 border-t border-black/[0.06] pt-3 text-justify text-[11.5px] leading-relaxed text-ink-600"
            >
              Belum ada nilai yang diterbitkan {istilah.unit} untuk ananda — daftar{" "}
              {istilah.materiKecil} tiap {istilah.tingkat.toLowerCase()} tetap bisa dibuka di bawah
              ini. Nilai akan muncul di sini — beserta notifikasi ke HP wali — setelah{" "}
              {istilah.pengajarTunggalKecil} {istilah.materiKecil} menilai dan petugas{" "}
              {istilah.unit} menerbitkannya.
            </p>
          ) : null}
          <p className="mt-3 border-t border-black/[0.06] pt-3 text-justify text-[11px] leading-relaxed text-ink-600">
            Pilih {istilah.tingkat.toLowerCase()} untuk melihat daftar {istilah.materiKecil} dan
            nilainya. Nilai {istilah.tingkat.toLowerCase()} yang sudah dilalui tetap tersimpan di
            sini.
          </p>

          <div className="mt-2.5 grid grid-cols-4 gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => {
              const aktif = semester === s;
              const jumlah = jumlahPerSemester.get(s) ?? 0;
              const jumlahMataKuliah = mapelPerSemester.get(s) ?? 0;
              return (
                <button
                  key={s}
                  type="button"
                  data-testid={`wali-nilai-semester-${s}`}
                  aria-pressed={aktif}
                  onClick={() => setPilihSemester(s)}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border py-2 text-center transition active:scale-[0.99] ${
                    aktif
                      ? "border-persis-800 bg-persis-800 text-white"
                      : jumlah > 0
                        ? "border-persis-800/25 bg-mint-deep/50 text-persis-900"
                        : "border-black/[0.12] bg-white text-ink-900"
                  }`}
                >
                  <span className="text-[14px] font-extrabold">{s}</span>
                  <span className="px-0.5 text-center text-[9px] leading-tight font-bold opacity-80">
                    {jumlah > 0
                      ? `${jumlah} nilai`
                      : jumlahMataKuliah > 0
                        ? `${jumlahMataKuliah} ${istilah.materiKecil}`
                        : "belum ada"}
                  </span>
                </button>
              );
            })}
          </div>

          {adaLainnya ? (
            <button
              type="button"
              data-testid="wali-nilai-semester-0"
              aria-pressed={semester === 0}
              onClick={() => setPilihSemester(0)}
              className={`mt-2 flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] font-semibold transition active:scale-[0.99] ${
                semester === 0
                  ? "border-persis-800 bg-persis-800 text-white"
                  : "border-black/[0.12] bg-white text-ink-900"
              }`}
            >
              <span>Nilai lain (tanpa {istilah.tingkat.toLowerCase()})</span>
              <span className="shrink-0 text-[9.5px] font-bold opacity-80">
                {jumlahPerSemester.get(0) ?? 0} nilai
              </span>
            </button>
          ) : null}

          <div className="mt-3 border-t border-black/[0.06] pt-3">
            <div className="flex items-start justify-between gap-2">
              <p className="font-header text-[12.5px] font-extrabold text-ink-900">
                {labelSemester(semester)}
              </p>
              {rataSemester !== null ? (
                <span className="shrink-0 rounded-full bg-mint-deep px-2.5 py-1 text-[9.5px] font-bold text-persis-800">
                  Rata-rata {angka(rataSemester)}
                </span>
              ) : null}
            </div>

            {baris.length === 0 ? (
              <p
                data-testid="wali-nilai-semester-kosong"
                className="mt-2 text-justify text-[11px] leading-relaxed text-ink-600"
              >
                Belum ada {istilah.materiKecil} yang terdaftar pada{" "}
                {labelSemester(semester).toLowerCase()} untuk program studi ananda. Bila seharusnya
                ada, mintalah petugas {istilah.unit} mengisi daftar {istilah.materiKecil} beserta{" "}
                {istilah.tingkat.toLowerCase()}nya di menu {istilah.materi}.
              </p>
            ) : (
              <ul className="mt-1 divide-y divide-black/[0.06]">
                {baris.map((b) => (
                  <li
                    key={b.mapelId}
                    data-testid={`wali-nilai-${b.mapelId}`}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12px] font-semibold text-ink-900">{b.nama}</span>
                      <span className="mt-0.5 block text-[10px] text-persis-900">
                        {[
                          b.sks > 0 ? `${b.sks} SKS` : "",
                          b.nilai
                            ? [
                                b.nilai.predikat ? `Predikat ${b.nilai.predikat}` : "",
                                tanggalPendek(b.nilai.terbitPada)
                                  ? `terbit ${tanggalPendek(b.nilai.terbitPada)}`
                                  : "sudah terbit",
                              ]
                                .filter(Boolean)
                                .join(" · ")
                            : "Belum dinilai",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <span
                      className={`font-header shrink-0 text-[15px] font-extrabold ${
                        b.nilai ? "text-ink-900" : "text-ink-400"
                      }`}
                    >
                      {b.nilai ? angka(b.nilai.nilai) : "–"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-3 grid gap-2 border-t border-black/[0.06] pt-3 sm:grid-cols-2">
            <button
              type="button"
              data-testid="wali-nilai-unduh-semester"
              disabled={sibukPdf !== null}
              onClick={() => void unduh("satu")}
              className="flex items-center justify-center gap-1.5 rounded-full border border-persis-800/25 bg-mint-deep py-2.5 text-[11px] font-bold text-persis-900 disabled:opacity-50"
            >
              <Icon name="clipboard" className="h-3.5 w-3.5" />
              {sibukPdf === "satu" ? "Menyiapkan PDF…" : `Unduh PDF ${labelSemester(semester)}`}
            </button>
            <button
              type="button"
              data-testid="wali-nilai-unduh-semua"
              disabled={sibukPdf !== null}
              onClick={() => void unduh("semua")}
              className="flex items-center justify-center gap-1.5 rounded-full bg-persis-900 py-2.5 text-[11px] font-bold text-white disabled:opacity-50"
            >
              <Icon name="clipboard" className="h-3.5 w-3.5" />
              {sibukPdf === "semua"
                ? "Menyiapkan PDF…"
                : `Unduh PDF semua ${istilah.tingkat.toLowerCase()} (1–8)`}
            </button>
          </div>
          {galatPdf ? <p className="mt-2 text-[10.5px] text-red-700">{galatPdf}</p> : null}
          <p className="mt-2 text-justify text-[10px] leading-relaxed text-ink-600">
            Berkas PDF memuat seluruh {istilah.materiKecil} beserta nilai dan predikatnya, lengkap
            dengan identitas ananda.
          </p>
        </div>
      ) : daftarNilai.length === 0 ? (
        <p
          data-testid="wali-nilai-kosong"
          className="mt-3 border-t border-black/[0.06] pt-3 text-justify text-[11.5px] leading-relaxed text-ink-600"
        >
          Belum ada nilai yang diterbitkan {istilah.unit} untuk ananda. Nilai akan muncul di sini —
          beserta notifikasi ke HP wali — setelah {istilah.pengajarTunggalKecil}{" "}
          {istilah.materiKecil} menilai dan petugas {istilah.unit} menerbitkannya.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-black/[0.06] border-t border-black/[0.06]">
          {daftarNilai.map((n) => (
            <li
              key={n.id}
              data-testid={`wali-nilai-${n.id}`}
              className="flex items-center justify-between gap-3 py-2.5"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] font-semibold text-ink-900">{n.mapel}</span>
                <span className="mt-0.5 block text-[10.5px] text-persis-900">
                  {n.predikat ? `Predikat ${n.predikat} · ` : ""}
                  {n.terbitPada ? `diterbitkan ${tanggalPendek(n.terbitPada)}` : "sudah terbit"}
                </span>
              </span>
              <span className="font-header shrink-0 text-[15px] font-extrabold text-ink-900">
                {angka(n.nilai)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {daftarNilai.length > 0 ? (
        <p className="mt-3 text-justify text-[10.5px] leading-relaxed text-ink-600">
          Nilai yang masih dalam penyusunan belum ditampilkan di portal ini. Bila ada nilai yang
          dirasa belum sesuai, hubungi petugas {istilah.unit} ananda.
        </p>
      ) : null}
    </article>
  );
}
