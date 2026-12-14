import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "../../components/Icons";
import { Pesan } from "../../components/admin/Form";
import { KerangkaKartu } from "../../components/Kerangka";
import { useIstilah } from "../../lib/istilah";
import { useProfil } from "../../lib/profil";
import { useSesiUnit } from "../../lib/sesiUnit";
import {
  daftarLingkupNilai,
  daftarMapelNilai,
  daftarNilaiMapel,
  predikatNilai,
  simpanNilaiMapel,
  terbitkanNilaiMapel,
  type JawabanIsiMapel,
  type MapelNilaiKampus,
} from "../../lib/unitNilai";

/**
 * Menu Nilai jenjang kampus, diisi menurut mata kuliah.
 *
 * Alurnya: pilih program studi → pilih semester → klik satu mata kuliah → seluruh
 * mahasiswa program studi itu pada semester tersebut muncul sebagai tabel, lengkap dengan
 * kolom nilai. Predikat terisi otomatis dari angkanya (A ≥ 85, B ≥ 70, C ≥ 60, D ≥ 50,
 * E di bawah 50). Satu tombol menyimpan seluruh baris, dan satu tombol menerbitkannya ke
 * portal wali.
 *
 * Berkas yang diunduh dari halaman ini adalah daftar nilai mata kuliah itu — laporan KHS
 * dari sisi mata kuliah, bukan per mahasiswa.
 */

const SEMESTER = [1, 2, 3, 4, 5, 6, 7, 8];

const KARTU = "rounded-2xl border border-black/[0.08] bg-white p-4";

/** Tombol pilihan pada langkah program studi dan semester. */
const gayaPilihan = (aktif: boolean) =>
  `flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition active:scale-[0.99] ${
    aktif
      ? "border-persis-800 bg-persis-800 text-white"
      : "border-black/[0.12] bg-white text-ink-900"
  }`;

export default function NilaiKampus({ onBukaMenu }: { onBukaMenu?: (id: string) => void }) {
  const t = useIstilah();
  const { identitas } = useProfil();
  const { sesi } = useSesiUnit();

  /* Langkah 1 & 2: program studi dan semester yang sedang dibuka. */
  const [prodi, setProdi] = useState<{ id: string; nama: string }[]>([]);
  const [prodiId, setProdiId] = useState<string | null>(null);
  const [semester, setSemester] = useState<number | null>(null);

  /* Langkah 3: mata kuliah semester itu. */
  const [mapel, setMapel] = useState<MapelNilaiKampus[]>([]);
  const [tanpaSemester, setTanpaSemester] = useState(0);
  const [tahunAkademik, setTahunAkademik] = useState("");
  const [memuatMapel, setMemuatMapel] = useState(false);

  /* Tabel mahasiswa satu mata kuliah. */
  const [dibuka, setDibuka] = useState<MapelNilaiKampus | null>(null);
  const [isi, setIsi] = useState<JawabanIsiMapel | null>(null);
  const [memuatIsi, setMemuatIsi] = useState(false);
  const [isian, setIsian] = useState<Record<string, string>>({});

  const [sibuk, setSibuk] = useState(false);
  const [sibukPdf, setSibukPdf] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);

  const muatProdi = useCallback(async () => {
    try {
      const jawab = await daftarLingkupNilai();
      setProdi(jawab.prodi);
      /* Program studi pertama langsung dibuka supaya langkahnya lebih singkat. */
      setProdiId((kini) => kini ?? jawab.prodi[0]?.id ?? null);
      setGalat(null);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Program studi belum bisa dimuat.");
    }
  }, []);

  useEffect(() => {
    void muatProdi();
  }, [muatProdi]);

  const muatMapel = useCallback(async () => {
    if (!semester) {
      setMapel([]);
      return;
    }
    setMemuatMapel(true);
    try {
      const jawab = await daftarMapelNilai({ prodi: prodiId ?? undefined, semester });
      setMapel(jawab.mapel);
      setTanpaSemester(jawab.tanpaSemester ?? 0);
      setTahunAkademik(jawab.tahunAkademik ?? "");
      setGalat(null);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Daftar mata kuliah belum bisa dimuat.");
    } finally {
      setMemuatMapel(false);
    }
  }, [prodiId, semester]);

  useEffect(() => {
    setDibuka(null);
    setIsi(null);
    setIsian({});
    setPesan(null);
    void muatMapel();
  }, [muatMapel]);

  const muatIsi = useCallback(
    async (mapelnya: MapelNilaiKampus) => {
      setMemuatIsi(true);
      try {
        const jawab = await daftarNilaiMapel(mapelnya.id, {
          prodi: prodiId ?? undefined,
          semester: semester ?? undefined,
        });
        setIsi(jawab);
        setIsian(
          Object.fromEntries(jawab.santri.map((s) => [s.id, s.nilai ? String(s.nilai.nilai) : ""])),
        );
        setGalat(null);
      } catch (e) {
        setGalat(e instanceof Error ? e.message : "Daftar mahasiswa belum bisa dimuat.");
      } finally {
        setMemuatIsi(false);
      }
    },
    [prodiId, semester],
  );

  const buka = (mapelnya: MapelNilaiKampus) => {
    setDibuka(mapelnya);
    setIsi(null);
    setPesan(null);
    setGalat(null);
    void muatIsi(mapelnya);
  };

  const tutup = () => {
    setDibuka(null);
    setIsi(null);
    setIsian({});
    setPesan(null);
    void muatMapel();
  };

  const jumlahBernilai = useMemo(
    () => Object.values(isian).filter((nilai) => nilai.trim() !== "").length,
    [isian],
  );

  const simpan = async () => {
    if (!dibuka || sibuk) return;
    const baris = Object.entries(isian)
      .filter(([, nilai]) => nilai.trim() !== "")
      .map(([santriId, nilai]) => ({ santriId, nilai }));
    if (baris.length === 0) {
      setGalat("Belum ada nilai yang diisi.");
      return;
    }
    setSibuk(true);
    setGalat(null);
    setPesan(null);
    try {
      const jawab = await simpanNilaiMapel(dibuka.id, { baris });
      setPesan(jawab.pesan ?? "Nilai tersimpan.");
      await muatIsi(dibuka);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Nilai belum bisa disimpan.");
    } finally {
      setSibuk(false);
    }
  };

  const terbitkan = async () => {
    if (!dibuka || sibuk) return;
    setSibuk(true);
    setGalat(null);
    setPesan(null);
    try {
      const jawab = await terbitkanNilaiMapel(dibuka.id);
      setPesan(jawab.pesan ?? "Nilai diterbitkan.");
      await muatIsi(dibuka);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Nilai belum bisa diterbitkan.");
    } finally {
      setSibuk(false);
    }
  };

  const unduh = async () => {
    if (!dibuka || sibukPdf) return;
    setSibukPdf(true);
    setGalat(null);
    try {
      const { unduhDaftarNilaiPdf } = await import("../../lib/eksporNilai");
      await unduhDaftarNilaiPdf({
        judul: "Daftar Nilai",
        unit: sesi?.unit?.nama ?? identitas.namaLengkap ?? "",
        logo: sesi?.unit?.logo?.trim() || identitas.logo,
        alamat: sesi?.unit?.alamat?.trim() || identitas.alamat || "",
        kontak: sesi?.unit?.kontak?.trim() || identitas.telepon || identitas.whatsapp || "",
        email: sesi?.unit?.email?.trim() || identitas.email || "",
        tahunAkademik: tahunAkademik || undefined,
        mapel: {
          nama: dibuka.nama,
          kode: dibuka.kode,
          sks: dibuka.sks,
          semester: dibuka.semester,
          jurusan: isi?.prodi?.nama ?? dibuka.jurusan,
        },
        santri: (isi?.santri ?? []).map((s) => ({
          nis: s.nis,
          nama: s.nama,
          nilai: s.nilai?.nilai ?? null,
          predikat: s.nilai?.predikat ?? "",
        })),
      });
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Berkas belum bisa dibuat. Coba lagi sebentar.");
    } finally {
      setSibukPdf(false);
    }
  };

  const namaProdi = prodi.find((p) => p.id === prodiId)?.nama ?? t.jurusan;

  return (
    <div className="space-y-3">
      <section className={KARTU}>
        <h1 className="font-header text-[15px] font-extrabold text-ink-900">{t.materi}</h1>
        <p className="mt-1 text-justify text-[11.5px] leading-relaxed text-ink-600">
          Nilai diisi menurut {t.materiKecil}: pilih {t.jurusan.toLowerCase()}, pilih{" "}
          {t.tingkat.toLowerCase()}, lalu klik satu {t.materiKecil}. Predikat terisi sendiri dari
          angkanya — di bawah 50 E, 50–59 D, 60–69 C, 70–84 B, 85–100 A.
        </p>
      </section>

      {galat ? <Pesan tipe="galat" teks={galat} /> : null}
      {pesan ? <Pesan tipe="sukses" teks={pesan} /> : null}

      {!dibuka ? (
        <>
          {/* Langkah 1: program studi */}
          <section className={KARTU}>
            <h2 className="font-header text-[13px] font-bold text-ink-900">
              Pilih {t.jurusan.toLowerCase()}
            </h2>
            <div className="mt-2 space-y-1.5">
              {prodi.length === 0 ? (
                <p className="text-[11.5px] leading-relaxed text-ink-600">
                  Belum ada {t.jurusan.toLowerCase()} pada jenjang ini. Tambahkan dulu di menu{" "}
                  {t.jurusan}.
                </p>
              ) : null}
              {prodi.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`nilai-prodi-${p.id}`}
                  aria-pressed={prodiId === p.id}
                  onClick={() => setProdiId(p.id)}
                  className={gayaPilihan(prodiId === p.id)}
                >
                  <span className="text-[12px] font-bold">{p.nama}</span>
                  <Icon name="chevron-right" className="h-4 w-4 shrink-0 opacity-70" />
                </button>
              ))}
            </div>
          </section>

          {/* Langkah 2: semester */}
          <section className={KARTU}>
            <h2 className="font-header text-[13px] font-bold text-ink-900">
              Pilih {t.tingkat.toLowerCase()}
            </h2>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {SEMESTER.map((n) => (
                <button
                  key={n}
                  type="button"
                  data-testid={`nilai-semester-${n}`}
                  aria-pressed={semester === n}
                  onClick={() => setSemester(n)}
                  className={`rounded-xl border py-2 text-[12px] font-bold transition active:scale-[0.98] ${
                    semester === n
                      ? "border-persis-800 bg-persis-800 text-white"
                      : "border-black/[0.12] bg-white text-ink-900"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </section>

          {/* Langkah 3: mata kuliah semester itu */}
          {semester ? (
            <section className={KARTU}>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-header text-[13px] font-bold text-ink-900">
                  {t.materi} {t.tingkat.toLowerCase()} {semester}
                </h2>
                <span className="shrink-0 text-[10px] font-bold text-ink-600">{namaProdi}</span>
              </div>

              {memuatMapel ? <KerangkaKartu baris={4} /> : null}

              {!memuatMapel && mapel.length === 0 ? (
                <p
                  data-testid="nilai-mapel-kosong"
                  className="mt-2 text-justify text-[11.5px] leading-relaxed text-ink-600"
                >
                  Belum ada {t.materiKecil} untuk {namaProdi} pada {t.tingkat.toLowerCase()}{" "}
                  {semester}. Tambahkan dulu di menu {t.materi}.
                </p>
              ) : null}

              <ul className="mt-2 divide-y divide-black/[0.06] border-t border-black/[0.06]">
                {mapel.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      data-testid={`nilai-mapel-${m.id}`}
                      onClick={() => buka(m)}
                      className="flex w-full items-center justify-between gap-3 py-2.5 text-left active:opacity-70"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12px] font-semibold text-ink-900">
                          {m.nama}
                        </span>
                        <span className="mt-0.5 block text-[10px] text-persis-900">
                          {[
                            m.kode,
                            m.sks > 0 ? `${m.sks} SKS` : "",
                            m.kelompok,
                            `${m.jumlahNilai} nilai tersimpan`,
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

              {tanpaSemester > 0 ? (
                <p className="mt-2 text-justify text-[10.5px] leading-relaxed text-gold-700">
                  {tanpaSemester} {t.materiKecil} pada {t.jurusan.toLowerCase()} ini belum berisi{" "}
                  {t.tingkat.toLowerCase()}, jadi belum muncul di daftar. Lengkapi di menu{" "}
                  {t.materi}.
                </p>
              ) : null}
            </section>
          ) : null}
        </>
      ) : (
        <>
          {/* Tabel mahasiswa satu mata kuliah */}
          <section className={KARTU}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-header text-[13.5px] font-extrabold text-ink-900">
                  {dibuka.nama}
                </h2>
                <p className="mt-0.5 text-[10px] text-persis-900">
                  {[
                    isi?.prodi?.nama ?? dibuka.jurusan,
                    `${t.tingkat} ${dibuka.semester}`,
                    dibuka.sks > 0 ? `${dibuka.sks} SKS` : "",
                    tahunAkademik,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <button
                type="button"
                data-testid="nilai-tutup-mapel"
                onClick={tutup}
                className="shrink-0 rounded-full border border-black/[0.12] px-2.5 py-1 text-[10.5px] font-bold text-ink-700"
              >
                Ganti
              </button>
            </div>

            {memuatIsi ? <KerangkaKartu baris={5} /> : null}

            {!memuatIsi && isi && isi.santri.length === 0 ? (
              <p
                data-testid="nilai-santri-kosong"
                className="mt-2 text-justify text-[11.5px] leading-relaxed text-ink-600"
              >
                Belum ada {t.sebutanKecil} {isi.prodi?.nama ?? ""} pada {t.tingkat.toLowerCase()}{" "}
                {isi.semester}. Pastikan {t.tingkat.toLowerCase()} tiap {t.sebutanKecil} sudah diisi
                di menu {t.tingkat}.
              </p>
            ) : null}

            {!memuatIsi && isi && isi.santri.length > 0 ? (
              <>
                <ul
                  className="mt-2 divide-y divide-black/[0.06] border-t border-black/[0.06]"
                  data-testid="nilai-tabel-mahasiswa"
                >
                  {isi.santri.map((s, urutan) => {
                    const nilaiTeks = isian[s.id] ?? "";
                    const predikat = predikatNilai(nilaiTeks);
                    return (
                      <li
                        key={s.id}
                        data-testid={`nilai-baris-${s.id}`}
                        className="flex items-center justify-between gap-2 py-2.5"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-[12px] font-semibold text-ink-900">
                            {urutan + 1}. {s.nama}
                          </span>
                          <span className="mt-0.5 block text-[10px] text-persis-900">
                            {[
                              s.nis ? `NIM ${s.nis}` : "",
                              s.kelas,
                              s.nilai
                                ? s.nilai.terbit
                                  ? "sudah terbit"
                                  : "belum terbit"
                                : "belum dinilai",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          <input
                            inputMode="decimal"
                            data-testid={`nilai-isi-${s.id}`}
                            value={nilaiTeks}
                            aria-label={`Nilai ${s.nama}`}
                            placeholder="0–100"
                            onChange={(e) =>
                              setIsian((kini) => ({ ...kini, [s.id]: e.target.value }))
                            }
                            className="w-[62px] rounded-lg border border-black/[0.12] bg-white px-2 py-1.5 text-center text-[12px] font-semibold text-ink-900 outline-none focus:border-persis-700"
                          />
                          <span
                            data-testid={`nilai-predikat-${s.id}`}
                            className={`grid h-7 w-7 place-items-center rounded-lg text-[11px] font-bold ${
                              predikat
                                ? "bg-mint-deep text-persis-900"
                                : "border border-black/[0.10] text-ink-400"
                            }`}
                          >
                            {predikat || "–"}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-3 space-y-1.5">
                  <p className="text-[10.5px] text-ink-600">
                    {jumlahBernilai} dari {isi.santri.length} {t.sebutanKecil} sudah berisi nilai.
                    Menyimpan selalu mengembalikan status menjadi belum terbit.
                  </p>
                  <button
                    type="button"
                    data-testid="nilai-simpan"
                    disabled={sibuk}
                    onClick={() => void simpan()}
                    className="w-full rounded-full bg-persis-900 py-2.5 text-[11.5px] font-bold text-white disabled:opacity-50"
                  >
                    {sibuk ? "Menyimpan…" : "Simpan semua nilai"}
                  </button>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="nilai-terbitkan"
                      disabled={sibuk}
                      onClick={() => void terbitkan()}
                      className="rounded-full border border-persis-800/25 bg-mint-deep py-2 text-[11px] font-bold text-persis-900 disabled:opacity-50"
                    >
                      Terbitkan
                    </button>
                    <button
                      type="button"
                      data-testid="nilai-unduh"
                      disabled={sibukPdf}
                      onClick={() => void unduh()}
                      className="rounded-full border border-black/[0.12] py-2 text-[11px] font-bold text-ink-900 disabled:opacity-50"
                    >
                      {sibukPdf ? "Menyiapkan…" : "Unduh daftar nilai"}
                    </button>
                  </div>
                </div>
              </>
            ) : null}
          </section>
        </>
      )}

      {!prodiId && onBukaMenu ? (
        <button
          type="button"
          onClick={() => onBukaMenu("jurusan")}
          className="w-full rounded-full border border-persis-800/25 bg-mint-deep py-2 text-[11px] font-bold text-persis-900"
        >
          Buka menu {t.jurusan}
        </button>
      ) : null}
    </div>
  );
}
