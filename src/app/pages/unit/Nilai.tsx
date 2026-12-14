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
import NilaiKampus from "./NilaiKampus";

/**
 * Menu Nilai di Admin Sekolah dan Admin Kampus.
 *
 * Di kampus, penilaian diisi menurut mata kuliah (lihat NilaiKampus): pilih program studi
 * → semester → mata kuliah, lalu seluruh mahasiswa mata kuliah itu tampil sebagai satu
 * tabel nilai. Di sekolah dan madrasah alurnya tetap per peserta: cari peserta, isi
 * nilainya, lalu tekan Terbitkan. Selama belum diterbitkan, isian hanya terlihat di
 * halaman ini; setelah diterbitkan barisnya tampil di portal wali beserta notifikasi.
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
