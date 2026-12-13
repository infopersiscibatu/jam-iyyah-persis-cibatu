import { useCallback, useEffect, useState } from "react";
import { Icon } from "../../components/Icons";
import { KepalaKartu } from "../../components/admin/KepalaKartu";
import { Kolom, Pesan } from "../../components/admin/Form";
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
 * Di sinilah daftar mata pelajaran pada jenjang unit ini didata: nama, kode, dan
 * kelompoknya (mis. kelompok agama atau umum). Menu Nilai mengambil pilihan dari daftar
 * ini, sehingga nama mata pelajaran selalu seragam. Mata pelajaran yang sudah dipakai
 * pada sebuah nilai tidak dapat dihapus sebelum nilainya dibersihkan.
 *
 * Pada jenjang yang punya program studi (kampus, MA) halaman ini bertingkat: yang
 * tampil lebih dahulu adalah kartu setiap program studi beserta jumlah mata kuliahnya,
 * lalu daftar mata kuliah program itu terbuka setelah kartunya ditekan. Selain itu mata
 * kuliah dapat didata sekaligus banyak lewat tabel, bukan satu per satu.
 */

/** Satu baris isian pada tabel tambah sekaligus. */
type BarisBaru = { kunci: number; nama: string; kode: string; kelompok: string };

let urutBaris = 0;
const barisKosong = (jumlah = 5): BarisBaru[] =>
  Array.from({ length: jumlah }, () => ({ kunci: (urutBaris += 1), nama: "", kode: "", kelompok: "" }));

export default function MataPelajaran({ onBukaMenu }: { onBukaMenu?: (id: string) => void }) {
  const t = useIstilah();
  const judulMenu = t.materiKecil === "mata kuliah" ? "Mata Kuliah" : "Mata Pelajaran";
  const [daftar, setDaftar] = useState<MapelUnit[]>([]);
  const [program, setProgram] = useState<ProgramMapel[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [cari, setCari] = useState("");
  const [borang, setBorang] = useState<{ buka: boolean; sunting: MapelUnit | null }>({
    buka: false,
    sunting: null,
  });
  const [isian, setIsian] = useState({ nama: "", kode: "", kelompok: "", jurusanId: "" });
  const [sibuk, setSibuk] = useState(false);

  /* Program studi yang kartunya sedang dibuka; null berarti daftar kartu program. */
  const [prodiBuka, setProdiBuka] = useState<string | null>(null);

  /* Tabel tambah sekaligus. */
  const [tabel, setTabel] = useState<{ buka: boolean; jurusanId: string; baris: BarisBaru[]; tempel: string }>({
    buka: false,
    jurusanId: "",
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
      setGalat(e instanceof Error ? e.message : `Daftar ${judulMenu.toLowerCase()} belum bisa dimuat.`);
    } finally {
      setMemuat(false);
    }
  }, [judulMenu]);

  useEffect(() => {
    void muat();
  }, [muat]);

  const bukaBorang = (sunting: MapelUnit | null) => {
    setBorang({ buka: true, sunting });
    setIsian({
      nama: sunting?.nama ?? "",
      kode: sunting?.kode ?? "",
      kelompok: sunting?.kelompok ?? "",
      /* Saat menambah dari dalam satu program studi, program itu langsung terpilih. */
      jurusanId: sunting?.jurusanId ?? prodiBuka ?? "",
    });
  };

  /* Pada jenjang yang punya jurusan (MA, kampus), program studi wajib dipilih dulu. */
  const perluProgram = program.length > 0;
  const programTerpilih = perluProgram && isian.jurusanId !== "";

  /** Program studi yang sedang dibuka; null bila yang tampil daftar kartu program. */
  const prodiAktif = perluProgram ? program.find((p) => p.id === prodiBuka) ?? null : null;

  /** Daftar yang ditampilkan: milik program yang dibuka, atau seluruhnya. */
  const sumber = perluProgram ? (prodiAktif ? daftar.filter((m) => m.jurusanId === prodiAktif.id) : []) : daftar;

  const disaring = sumber.filter((m) => {
    const kata = cari.trim().toLowerCase();
    if (!kata) return true;
    return (
      m.nama.toLowerCase().includes(kata) ||
      (m.kode ?? "").toLowerCase().includes(kata) ||
      (m.kelompok ?? "").toLowerCase().includes(kata) ||
      (m.jurusan ?? "").toLowerCase().includes(kata)
    );
  });

  const jumlahProdi = (id: string) => daftar.filter((m) => m.jurusanId === id).length;

  const simpan = async () => {
    if (perluProgram && !programTerpilih) {
      setGalat("Pilih program studi terlebih dahulu sebelum menambah mata kuliah.");
      return;
    }
    if (isian.nama.trim().length < 2) {
      setGalat(`Nama ${t.materiKecil} minimal 2 huruf.`);
      return;
    }
    setSibuk(true);
    setGalat(null);
    try {
      const kirim = { ...isian, jurusanId: isian.jurusanId || undefined };
      const jawab = borang.sunting
        ? await ubahMapelUnit(borang.sunting.id, { ...kirim, aktif: borang.sunting.aktif })
        : await tambahMapelUnit(kirim);
      setDaftar(jawab.mapel);
      if (jawab.jurusan) setProgram(jawab.jurusan);
      setPesan(jawab.pesan ?? "Data tersimpan.");
      beritahu("sukses", jawab.pesan ?? "Data tersimpan.");
      setBorang({ buka: false, sunting: null });
      /* Setelah mata kuliah baru tersimpan, kembali ke daftar kartu program studi. */
      if (!borang.sunting) setProdiBuka(null);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Data belum bisa disimpan.");
    } finally {
      setSibuk(false);
    }
  };

  const hapus = async (m: MapelUnit) => {
    const ya = await mintaKonfirmasi(`Hapus ${m.nama} dari daftar ${judulMenu.toLowerCase()}?`, {
      judul: `Hapus ${judulMenu}`,
      labelYa: "Ya, hapus",
    });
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

  /* ------------------------- tambah sekaligus lewat tabel ------------------------- */

  const bukaTabel = (jurusanId?: string) => {
    const dipilih = jurusanId ?? prodiAktif?.id ?? (program.length === 1 ? program[0].id : "");
    setTabel({ buka: true, jurusanId: dipilih, baris: barisKosong(5), tempel: "" });
    setGalatTabel(null);
  };

  const ubahBaris = (kunci: number, bagian: Partial<BarisBaru>) =>
    setTabel((b) => ({ ...b, baris: b.baris.map((r) => (r.kunci === kunci ? { ...r, ...bagian } : r)) }));

  const tambahBaris = () => setTabel((b) => ({ ...b, baris: [...b.baris, ...barisKosong(1)] }));

  const hapusBaris = (kunci: number) => setTabel((b) => ({ ...b, baris: b.baris.filter((r) => r.kunci !== kunci) }));

  /** Tempel daftar nama (satu per baris) supaya puluhan mata kuliah tidak diketik satu-satu. */
  const pakaiTempel = () => {
    const nama = tabel.tempel
      .split("\n")
      .map((n) => n.trim())
      .filter(Boolean);
    if (nama.length === 0) {
      setGalatTabel("Belum ada nama yang ditempel.");
      return;
    }
    setGalatTabel(null);
    setTabel((b) => ({
      ...b,
      tempel: "",
      baris: nama
        .map((n) => {
        /* Satu baris boleh berbentuk "Nama; KODE; Kelompok" agar sekalian lengkap. */
        const [namaBaris, kode, kelompok] = n.split(";").map((x) => (x ?? "").trim());
          return {
            kunci: (urutBaris += 1),
            nama: namaBaris.slice(0, 80),
            kode: (kode ?? "").slice(0, 20),
            kelompok: (kelompok ?? "").slice(0, 40),
          };
        })
        .filter((b) => b.nama !== ""),
    }));
  };

  const simpanTabel = async () => {
    if (perluProgram && !tabel.jurusanId) {
      setGalatTabel("Pilih program studi terlebih dahulu.");
      return;
    }
    const baris = tabel.baris
      .map((b) => ({ nama: b.nama.trim(), kode: b.kode.trim(), kelompok: b.kelompok.trim() }))
      .filter((b) => b.nama !== "");
    if (baris.length === 0) {
      setGalatTabel(`Belum ada baris yang diisi. Isi nama ${t.materiKecil} lebih dahulu.`);
      return;
    }
    setSibuk(true);
    setGalatTabel(null);
    try {
      const jawab = await tambahMapelBanyak({ jurusanId: tabel.jurusanId || undefined, baris });
      setDaftar(jawab.mapel);
      if (jawab.jurusan) setProgram(jawab.jurusan);
      setPesan(jawab.pesan ?? "Data tersimpan.");
      beritahu("sukses", jawab.pesan ?? "Data tersimpan.");
      setTabel({ buka: false, jurusanId: "", baris: [], tempel: "" });
      /* Setelah tersimpan, yang tampil kembali adalah kartu program studi. */
      setProdiBuka(null);
    } catch (e) {
      setGalatTabel(e instanceof Error ? e.message : "Data belum bisa disimpan.");
    } finally {
      setSibuk(false);
    }
  };

  const barisTerisi = tabel.baris.filter((b) => b.nama.trim() !== "").length;

  /* --------------------------------- tampilan --------------------------------- */

  const daftarKosong = (teks: string) => (
    <p
      data-testid="mapel-kosong"
      className="mt-3 border-t border-black/[0.06] pt-3 text-justify text-[11px] leading-relaxed text-ink-600"
    >
      {teks}
    </p>
  );

  const kartuProgram = (
    <div className="mt-3 grid gap-2.5 sm:grid-cols-2" data-testid="mapel-prodi">
      {program.map((p) => {
        const jumlah = jumlahProdi(p.id);
        return (
          <button
            key={p.id}
            type="button"
            data-testid={`mapel-prodi-${p.id}`}
            onClick={() => {
              setProdiBuka(p.id);
              setCari("");
            }}
            className="flex items-center gap-3 rounded-xl border border-black/[0.08] bg-white px-3 py-3 text-left transition-colors hover:border-persis-800/30 hover:bg-cream-50"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-cream-100 text-persis-900">
              <Icon name="graduation-cap" className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-semibold text-ink-900">{p.nama}</span>
              <span className="mt-0.5 block text-[10.5px] text-ink-600">
                {jumlah === 0 ? `belum ada ${t.materiKecil}` : `${jumlah} ${t.materiKecil}`}
              </span>
            </span>
            <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-ink-400" />
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4" data-testid="mapel-page">
      <section className="rounded-2xl border border-black/[0.08] bg-white p-4">
        <KepalaKartu
          judul={prodiAktif ? prodiAktif.nama : judulMenu}
          keterangan={
            prodiAktif
              ? `Daftar ${t.materiKecil} pada ${t.jurusan.toLowerCase()} ${prodiAktif.nama}. Tekan tombol kembali untuk melihat ${t.jurusan.toLowerCase()} lain.`
              : `Daftar ${t.materiKecil} pada jenjang ${t.unit} ini${
                  perluProgram ? `, dikelompokkan menurut ${t.jurusan.toLowerCase()}` : ""
                }. Isian di menu Nilai mengambil pilihan dari daftar ini, jadi sebaiknya ${t.materiKecil}nya didata lebih dahulu.`
          }
          angka={prodiAktif ? sumber.length : daftar.length}
          labelAngka={t.materiKecil === "mata kuliah" ? "MK" : "Mapel"}
          testidAngka="mapel-jumlah"
          tombol={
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
                onClick={() => bukaTabel()}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-persis-900/25 bg-cream-50 py-2.5 text-[11.5px] font-semibold text-persis-900"
              >
                <Icon name="clipboard" className="h-[15px] w-[15px]" />
                Tambah lewat tabel
              </button>
            </div>
          }
        />

        {galat ? <Pesan tipe="galat" teks={galat} /> : null}
        {pesan ? <Pesan tipe="sukses" teks={pesan} /> : null}

        {perluProgram && !prodiAktif ? (
          memuat ? (
            <KerangkaDaftar baris={3} className="mt-3" />
          ) : (
            kartuProgram
          )
        ) : (
          <>
            {perluProgram && prodiAktif ? (
              <button
                type="button"
                data-testid="mapel-kembali"
                onClick={() => {
                  setProdiBuka(null);
                  setCari("");
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-black/[0.10] px-3 py-1.5 text-[10.5px] font-semibold text-persis-900"
              >
                <Icon name="chevron-right" className="h-3.5 w-3.5 rotate-180" />
                Semua {t.jurusan}
              </button>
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

            {memuat ? (
              <KerangkaDaftar baris={4} className="mt-3" />
            ) : disaring.length === 0 ? (
              daftarKosong(
                program.length === 0 && t.unit === "kampus"
                  ? `Belum ada ${t.jurusan.toLowerCase()} pada kampus ini. Data ${t.jurusan.toLowerCase()} lebih dahulu pada menu ${t.jurusan}, lalu ${t.materiKecil}nya dapat didata di sini — sekaligus banyak lewat tabel.`
                  : sumber.length === 0
                    ? `Belum ada ${t.materiKecil} yang terdaftar${
                        prodiAktif ? ` pada ${prodiAktif.nama}` : ""
                      }. Tekan Tambah lewat tabel untuk mendata banyak ${t.materiKecil} sekaligus.`
                    : `Tidak ada ${t.materiKecil} yang cocok dengan pencarian.`,
              )
            ) : (
              <ul className="mt-3 divide-y divide-black/[0.06] border-t border-black/[0.06]">
                {disaring.map((m) => (
                  <li
                    key={m.id}
                    data-testid={`mapel-baris-${m.id}`}
                    className="flex items-start justify-between gap-3 py-2.5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12px] font-semibold text-ink-900">{m.nama}</span>
                      <span className="mt-0.5 block text-[10.5px] text-persis-900">
                        {[m.jurusan || "", m.kode ? `Kode ${m.kode}` : "", m.kelompok || "", m.aktif ? "" : "nonaktif"]
                          .filter(Boolean)
                          .join(" · ") || "tanpa kode"}
                      </span>
                      <span className="mt-1 inline-block rounded-full bg-cream-100 px-2 py-0.5 text-[9.5px] font-bold text-persis-900">
                        {m.jumlahNilai > 0
                          ? `dipakai ${m.jumlahNilai} nilai (${m.jumlahTerbit} terbit)`
                          : "belum dipakai pada nilai"}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`mapel-ubah-${m.id}`}
                        onClick={() => bukaBorang(m)}
                        aria-label={`Ubah ${m.nama}`}
                        className="grid h-8 w-8 place-items-center rounded-lg border border-black/[0.10] text-ink-600"
                      >
                        <Icon name="pencil" className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        data-testid={`mapel-hapus-${m.id}`}
                        onClick={() => void hapus(m)}
                        aria-label={`Hapus ${m.nama}`}
                        className="grid h-8 w-8 place-items-center rounded-lg border border-rose-200 text-rose-600"
                      >
                        <Icon name="trash" className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <p className="mt-3 border-t border-black/[0.06] pt-3 text-justify text-[10.5px] leading-relaxed text-ink-600">
              {sumber.length} {t.materiKecil} {prodiAktif ? `pada ${prodiAktif.nama}` : "terdaftar pada jenjang ini"}
              {!prodiAktif && perluProgram ? `, tersebar pada ${program.length} ${t.jurusan.toLowerCase()}` : ""}.{" "}
              {judulMenu} yang sudah dipakai pada sebuah nilai tidak dapat dihapus — hapus nilai itu lebih dahulu pada
              menu Nilai.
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
              ? `Pilih ${t.jurusan.toLowerCase()} lebih dahulu, lalu isi nama ${t.materiKecil}nya.`
              : `${judulMenu} ini langsung tersedia sebagai pilihan pada menu Nilai untuk jenjang ${t.unit} ini.`
          }
          onTutup={() => setBorang({ buka: false, sunting: null })}
          aksi={
            <button
              type="button"
              data-testid="mapel-simpan"
              disabled={sibuk || (perluProgram && !programTerpilih)}
              onClick={() => void simpan()}
              className="w-full rounded-full bg-persis-900 px-4 py-2.5 text-[11.5px] font-bold text-white disabled:opacity-50"
            >
              {sibuk ? "Menyimpan…" : "Simpan"}
            </button>
          }
        >
          <div className="space-y-3">
            {/* Program studi dipilih lebih dahulu; tanpa itu isian mata kuliah belum terbuka. */}
            {perluProgram ? (
              <label className="block">
                <span className="field-label">Program studi</span>
                <select
                  data-testid="mapel-jurusan"
                  value={isian.jurusanId}
                  onChange={(e) => setIsian((b) => ({ ...b, jurusanId: e.target.value }))}
                  className="w-full rounded-xl border border-black/[0.10] bg-white px-3.5 py-2.5 text-[12.5px] text-ink-900 outline-none focus:border-persis-800/40"
                >
                  <option value="">— Pilih program studi —</option>
                  {program.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-[10px] leading-relaxed text-ink-600">
                  {programTerpilih
                    ? `Terpilih: ${program.find((p) => p.id === isian.jurusanId)?.nama ?? ""}`
                    : `Pilih program studi terlebih dahulu, lalu isian ${t.materiKecil} terbuka.`}
                </span>
              </label>
            ) : null}

            {perluProgram && !programTerpilih ? null : (
              <>
                <Kolom
                  label={`Nama ${t.materiKecil}`}
                  nilai={isian.nama}
                  testid="mapel-nama"
                  placeholder={`mis. ${t.materiKecil === "mata kuliah" ? "Fikih Muamalah" : "Fikih"}`}
                  maks={80}
                  onUbah={(v) => setIsian((b) => ({ ...b, nama: v }))}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Kolom
                    label="Kode (opsional)"
                    nilai={isian.kode}
                    testid="mapel-kode"
                    placeholder="mis. FQ-01"
                    maks={20}
                    onUbah={(v) => setIsian((b) => ({ ...b, kode: v }))}
                  />
                  <Kolom
                    label="Kelompok (opsional)"
                    nilai={isian.kelompok}
                    testid="mapel-kelompok"
                    placeholder="mis. Agama"
                    maks={40}
                    onUbah={(v) => setIsian((b) => ({ ...b, kelompok: v }))}
                  />
                </div>
                <p className="text-justify text-[10px] leading-relaxed text-ink-600">
                  Kelompok dipakai untuk mengurutkan daftar, misalnya Agama, Bahasa, atau Umum. Ingin mengisi banyak
                  sekaligus? Pakai tombol Tambah lewat tabel.
                </p>
              </>
            )}

            {program.length === 0 && t.unit === "kampus" ? (
              <div className="rounded-xl bg-cream-100 px-3 py-2">
                <p className="text-justify text-[10.5px] leading-relaxed text-persis-900">
                  Belum ada {t.jurusan.toLowerCase()} pada kampus ini.{" "}
                  {onBukaMenu ? (
                    <button
                      type="button"
                      data-testid="mapel-ke-jurusan"
                      onClick={() => {
                        setBorang({ buka: false, sunting: null });
                        onBukaMenu("jurusan");
                      }}
                      className="font-bold underline"
                    >
                      Buka menu {t.jurusan}
                    </button>
                  ) : (
                    `Buka menu ${t.jurusan}`
                  )}{" "}
                  untuk mendata {t.jurusan.toLowerCase()} lebih dahulu.
                </p>
              </div>
            ) : null}
          </div>
        </Lembar>
      ) : null}

      {/* --------------------- borang banyak mata kuliah (tabel) --------------------- */}
      {tabel.buka ? (
        <Lembar
          testid="mapel-tabel"
          judul={`Tambah ${judulMenu} lewat tabel`}
          keterangan={`Isi tabel di bawah, satu ${t.materiKecil} setiap baris, lalu simpan sekaligus. Kode dan kelompok boleh dikosongkan.`}
          onTutup={() => setTabel({ buka: false, jurusanId: "", baris: [], tempel: "" })}
          aksi={
            <div className="space-y-2">
              <button
                type="button"
                data-testid="mapel-tabel-simpan"
                disabled={sibuk || barisTerisi === 0 || (perluProgram && !tabel.jurusanId)}
                onClick={() => void simpanTabel()}
                className="w-full rounded-full bg-persis-900 px-4 py-2.5 text-[11.5px] font-bold text-white disabled:opacity-50"
              >
                {sibuk
                  ? "Menyimpan…"
                  : `Simpan ${barisTerisi > 0 ? barisTerisi : ""} ${t.materiKecil}${barisTerisi > 1 ? " sekaligus" : ""}`}
              </button>
              <p className="text-center text-[10px] leading-relaxed text-ink-400">
                {barisTerisi} baris terisi. Nama yang sudah terdaftar otomatis dilewati.
              </p>
            </div>
          }
        >
          <div className="space-y-3">
            {galatTabel ? <Pesan tipe="galat" teks={galatTabel} /> : null}

            {perluProgram ? (
              <label className="block">
                <span className="field-label">{t.jurusan}</span>
                <select
                  data-testid="mapel-tabel-jurusan"
                  value={tabel.jurusanId}
                  onChange={(e) => setTabel((b) => ({ ...b, jurusanId: e.target.value }))}
                  className="w-full rounded-xl border border-black/[0.10] bg-white px-3.5 py-2.5 text-[12.5px] text-ink-900 outline-none focus:border-persis-800/40"
                >
                  <option value="">— Pilih {t.jurusan.toLowerCase()} —</option>
                  {program.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-[10px] leading-relaxed text-ink-600">
                  Seluruh baris pada tabel ini disimpan pada {t.jurusan.toLowerCase()} yang dipilih di sini.
                </span>
              </label>
            ) : null}

            {/* Kepala tabel: pada layar lebar tampil sebagai kolom sungguhan. */}
            <div className="hidden grid-cols-[1.6fr_0.7fr_0.9fr_2rem] gap-2 px-1 text-[9.5px] font-bold tracking-[0.06em] text-ink-400 uppercase sm:grid">
              <span>Nama {t.materiKecil}</span>
              <span>Kode</span>
              <span>Kelompok</span>
              <span />
            </div>

            <div className="space-y-2">
              {tabel.baris.map((b, i) => (
                <div
                  key={b.kunci}
                  data-testid={`mapel-tabel-baris-${i}`}
                  className="rounded-xl border border-black/[0.08] bg-cream-50/60 p-2 sm:border-0 sm:bg-transparent sm:p-0"
                >
                  <div className="flex items-start gap-2 sm:grid sm:grid-cols-[1.6fr_0.7fr_0.9fr_2rem] sm:items-center">
                    <span className="mt-2.5 w-4 shrink-0 text-[10px] font-bold text-ink-400 sm:hidden">{i + 1}</span>
                    <div className="grid min-w-0 flex-1 gap-1.5 sm:contents">
                      <input
                        type="text"
                        data-testid={`mapel-tabel-nama-${i}`}
                        value={b.nama}
                        maxLength={80}
                        onChange={(e) => ubahBaris(b.kunci, { nama: e.target.value })}
                        aria-label={`Nama ${t.materiKecil} baris ${i + 1}`}
                        placeholder={`Nama ${t.materiKecil}`}
                        className="w-full rounded-lg border border-black/[0.10] bg-white px-2.5 py-2 text-[12px] text-ink-900 outline-none placeholder:text-ink-400 focus:border-persis-800/40"
                      />
                      <input
                        type="text"
                        data-testid={`mapel-tabel-kode-${i}`}
                        value={b.kode}
                        maxLength={20}
                        onChange={(e) => ubahBaris(b.kunci, { kode: e.target.value })}
                        aria-label={`Kode baris ${i + 1}`}
                        placeholder="Kode"
                        className="w-full rounded-lg border border-black/[0.10] bg-white px-2.5 py-2 text-[12px] text-ink-900 outline-none placeholder:text-ink-400 focus:border-persis-800/40"
                      />
                      <input
                        type="text"
                        data-testid={`mapel-tabel-kelompok-${i}`}
                        value={b.kelompok}
                        maxLength={40}
                        onChange={(e) => ubahBaris(b.kunci, { kelompok: e.target.value })}
                        aria-label={`Kelompok baris ${i + 1}`}
                        placeholder="Kelompok"
                        className="w-full rounded-lg border border-black/[0.10] bg-white px-2.5 py-2 text-[12px] text-ink-900 outline-none placeholder:text-ink-400 focus:border-persis-800/40"
                      />
                    </div>
                    <button
                      type="button"
                      data-testid={`mapel-tabel-hapus-${i}`}
                      onClick={() => hapusBaris(b.kunci)}
                      aria-label={`Hapus baris ${i + 1}`}
                      className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-rose-200 text-rose-600 sm:mt-0"
                    >
                      <Icon name="trash" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                data-testid="mapel-tabel-tambah-baris"
                onClick={tambahBaris}
                className="flex items-center justify-center gap-1.5 rounded-full border border-persis-900/25 bg-cream-50 py-2 text-[11px] font-semibold text-persis-900"
              >
                <Icon name="plus" className="h-3.5 w-3.5" />
                Tambah baris
              </button>
              <button
                type="button"
                data-testid="mapel-tabel-kosongkan"
                onClick={() => setTabel((b) => ({ ...b, baris: barisKosong(5) }))}
                className="flex items-center justify-center gap-1.5 rounded-full border border-black/[0.10] py-2 text-[11px] font-semibold text-ink-600"
              >
                <Icon name="x" className="h-3.5 w-3.5" />
                Kosongkan tabel
              </button>
            </div>

            {/* Isi cepat: tempel daftar dari catatan/Word, satu nama setiap baris. */}
            <div className="rounded-xl border border-black/[0.08] bg-cream-50/60 p-2.5">
              <p className="text-[10.5px] font-semibold text-persis-900">Ingin lebih cepat? Tempel daftarnya</p>
              <p className="mt-0.5 text-justify text-[10px] leading-relaxed text-ink-600">
                Satu {t.materiKecil} setiap baris. Boleh juga berbentuk Nama; KODE; Kelompok.
              </p>
              <textarea
                data-testid="mapel-tabel-tempel"
                value={tabel.tempel}
                onChange={(e) => setTabel((b) => ({ ...b, tempel: e.target.value }))}
                rows={3}
                aria-label={`Tempel daftar ${t.materiKecil}`}
                placeholder={"Fikih Muamalah; FQ-01; Agama\nUshul Fikih; UF-01; Agama"}
                className="mt-2 w-full rounded-lg border border-black/[0.10] bg-white px-2.5 py-2 text-[11.5px] leading-relaxed text-ink-900 outline-none placeholder:text-ink-400 focus:border-persis-800/40"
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
