import { useCallback, useEffect, useState } from "react";
import { Icon } from "../../components/Icons";
import { KepalaKartu } from "../../components/admin/KepalaKartu";
import { Kolom, Pesan } from "../../components/admin/Form";
import Lembar from "./Lembar";
import { beritahu, mintaKonfirmasi } from "../../lib/notifikasiAdmin";
import { useIstilah } from "../../lib/istilah";
import {
  daftarDosenUnit,
  hapusDosenUnit,
  tambahDosenUnit,
  ubahDosenUnit,
  type DosenUnit,
  type MapelPilihan,
} from "../../lib/unitKampus";
import { KerangkaDaftar } from "../../components/Kerangka";
import PerekamWajah from "../../components/unit/PerekamWajah";
import { hapusWajahUnit, simpanWajahUnit } from "../../lib/absensiKampus";

/**
 * Menu Dosen di Admin Kampus.
 *
 * Isiannya hanya nama dosen dan mata kuliah yang diampu. Pilihan mata kuliah diambil
 * dari menu Mata Kuliah jenjang kampus ini, jadi namanya selalu seragam dengan yang
 * dipakai pada menu Nilai.
 */
export default function Dosen({ onBukaMenu }: { onBukaMenu?: (id: string) => void }) {
  const t = useIstilah();
  const judulMapel = t.materiKecil === "mata kuliah" ? "Mata Kuliah" : "Mata Pelajaran";

  const [daftar, setDaftar] = useState<DosenUnit[]>([]);
  const [mapel, setMapel] = useState<MapelPilihan[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [cari, setCari] = useState("");
  const [borang, setBorang] = useState<{ buka: boolean; sunting: DosenUnit | null }>({
    buka: false,
    sunting: null,
  });
  const [isian, setIsian] = useState<{ nama: string; mapel: string[] }>({ nama: "", mapel: [] });
  const [sibuk, setSibuk] = useState(false);
  /* Wajah untuk absensi: sidik wajah dosen disimpan lewat borang kamera. */
  const [wajah, setWajah] = useState<{ buka: boolean; target: DosenUnit | null }>({ buka: false, target: null });
  const [sibukWajah, setSibukWajah] = useState(false);

  const muat = useCallback(async () => {
    setMemuat(true);
    setGalat(null);
    try {
      const jawab = await daftarDosenUnit();
      setDaftar(jawab.dosen);
      setMapel(jawab.mapel);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Daftar dosen belum bisa dimuat.");
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    void muat();
  }, [muat]);

  const bukaBorang = (sunting: DosenUnit | null) => {
    setBorang({ buka: true, sunting });
    setIsian({
      nama: sunting?.nama ?? "",
      mapel: sunting?.mapel.map((m) => m.id) ?? [],
    });
  };

  const alihMapel = (id: string) =>
    setIsian((b) => ({
      ...b,
      mapel: b.mapel.includes(id) ? b.mapel.filter((x) => x !== id) : [...b.mapel, id],
    }));

  const simpan = async () => {
    const bersih = isian.nama.trim();
    if (bersih.length < 3) {
      setGalat("Nama dosen minimal 3 huruf.");
      return;
    }
    setSibuk(true);
    setGalat(null);
    try {
      const kirim = { nama: bersih, mapel: isian.mapel };
      const jawab = borang.sunting
        ? await ubahDosenUnit(borang.sunting.id, kirim)
        : await tambahDosenUnit(kirim);
      setDaftar(jawab.dosen);
      setMapel(jawab.mapel);
      setPesan(jawab.pesan ?? "Data tersimpan.");
      beritahu("sukses", jawab.pesan ?? "Data tersimpan.");
      setBorang({ buka: false, sunting: null });
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Data belum bisa disimpan.");
    } finally {
      setSibuk(false);
    }
  };

  const hapus = async (d: DosenUnit) => {
    const ya = await mintaKonfirmasi(`Hapus dosen ${d.nama} dari daftar?`, {
      judul: "Hapus Dosen",
      labelYa: "Ya, hapus",
    });
    if (!ya) return;
    setSibuk(true);
    setGalat(null);
    try {
      const jawab = await hapusDosenUnit(d.id);
      setDaftar(jawab.dosen);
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

  const simpanWajah = async (sidik: number[]) => {
    if (!wajah.target) return;
    setSibukWajah(true);
    setGalat(null);
    try {
      const jawab = await simpanWajahUnit("dosen", wajah.target.id, sidik);
      setPesan(jawab.pesan ?? "Wajah tersimpan.");
      beritahu("sukses", jawab.pesan ?? "Wajah tersimpan.");
      setWajah({ buka: false, target: null });
      await muat();
    } catch (e) {
      const teks = e instanceof Error ? e.message : "Wajah belum bisa disimpan.";
      setGalat(teks);
      beritahu("galat", teks);
    } finally {
      setSibukWajah(false);
    }
  };

  const hapusWajah = async () => {
    if (!wajah.target) return;
    const ya = await mintaKonfirmasi(`Hapus wajah ${wajah.target.nama}? Absensinya tidak lagi dikenali wajah.`, {
      judul: "Hapus Wajah",
      labelYa: "Ya, hapus",
    });
    if (!ya) return;
    setSibukWajah(true);
    setGalat(null);
    try {
      const jawab = await hapusWajahUnit("dosen", wajah.target.id);
      setPesan(jawab.pesan ?? "Wajah dihapus.");
      beritahu("sukses", jawab.pesan ?? "Wajah dihapus.");
      setWajah({ buka: false, target: null });
      await muat();
    } catch (e) {
      const teks = e instanceof Error ? e.message : "Wajah belum bisa dihapus.";
      setGalat(teks);
      beritahu("galat", teks);
    } finally {
      setSibukWajah(false);
    }
  };

  const disaring = daftar.filter((d) => {
    const kata = cari.trim().toLowerCase();
    if (!kata) return true;
    return (
      d.nama.toLowerCase().includes(kata) ||
      d.mapel.some((m) => m.nama.toLowerCase().includes(kata))
    );
  });

  return (
    <div className="space-y-4" data-testid="dosen-page">
      <section className="rounded-2xl border border-black/[0.08] bg-white p-4">
        <KepalaKartu
          judul="Dosen"
          keterangan={`Data dosen ${t.statUnit} ini: nama dan mata kuliah yang diampu. Pilihan mata kuliah diambil dari menu ${judulMapel}.`}
          tombol={
            <button
              type="button"
              data-testid="dosen-tambah"
              onClick={() => bukaBorang(null)}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-persis-900 py-2.5 text-[11.5px] font-semibold text-white"
            >
              <Icon name="plus" className="h-[15px] w-[15px]" />
              Tambah Dosen
            </button>
          }
        />

        {galat ? <Pesan tipe="galat" teks={galat} /> : null}
        {pesan ? <Pesan tipe="sukses" teks={pesan} /> : null}

        {mapel.length === 0 ? (
          <p className="mt-3 rounded-xl bg-cream-100 px-3 py-2 text-justify text-[10.5px] leading-relaxed text-persis-900">
            Belum ada {t.materiKecil} pada jenjang ini.{" "}
            {onBukaMenu ? (
              <button
                type="button"
                data-testid="dosen-ke-mapel"
                onClick={() => onBukaMenu("mapel")}
                className="font-bold underline"
              >
                Buka menu {judulMapel}
              </button>
            ) : (
              `Buka menu ${judulMapel}`
            )}{" "}
            untuk mendata {t.materiKecil} lebih dahulu, lalu kembali ke halaman ini.
          </p>
        ) : null}

        <label className="mt-3 block">
          <span className="field-label">Cari dosen</span>
          <input
            type="text"
            data-testid="dosen-cari"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Nama dosen atau mata kuliah"
            className="w-full rounded-xl border border-black/[0.10] bg-white px-3.5 py-2.5 text-[12.5px] text-ink-900 outline-none placeholder:text-ink-400 focus:border-persis-800/40"
          />
        </label>

        {memuat ? (
          <KerangkaDaftar baris={4} className="mt-3" />
        ) : disaring.length === 0 ? (
          <p
            data-testid="dosen-kosong"
            className="mt-3 border-t border-black/[0.06] pt-3 text-justify text-[11px] leading-relaxed text-ink-600"
          >
            {daftar.length === 0
              ? "Belum ada dosen yang terdaftar. Tekan Tambah Dosen untuk mendata dosen pertama."
              : "Tidak ada dosen yang cocok dengan pencarian."}
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-black/[0.06] border-t border-black/[0.06]">
            {disaring.map((d) => (
              <li key={d.id} data-testid={`dosen-baris-${d.id}`} className="flex items-start justify-between gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-semibold text-ink-900">{d.nama}</span>
                  {d.mapel.length > 0 ? (
                    <span className="mt-1 flex flex-wrap gap-1">
                      {d.mapel.map((m) => (
                        <span
                          key={m.id}
                          className="rounded-full bg-cream-100 px-2 py-0.5 text-[9.5px] font-semibold text-persis-900"
                        >
                          {m.nama}
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="mt-1 block text-[10px] text-ink-400">belum ada mata kuliah</span>
                  )}
                  <span
                    className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
                      d.punyaWajah ? "bg-persis-50 text-persis-900" : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {d.punyaWajah ? "wajah tersimpan" : "wajah belum ada"}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    data-testid={`dosen-wajah-${d.id}`}
                    onClick={() => setWajah({ buka: true, target: d })}
                    aria-label={`Simpan wajah ${d.nama}`}
                    className={`grid h-8 w-8 place-items-center rounded-lg border ${
                      d.punyaWajah ? "border-persis-800/25 bg-persis-50 text-persis-900" : "border-black/[0.10] text-persis-900"
                    }`}
                  >
                    <Icon name="eye" className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid={`dosen-ubah-${d.id}`}
                    onClick={() => bukaBorang(d)}
                    aria-label={`Ubah ${d.nama}`}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-black/[0.10] text-ink-600"
                  >
                    <Icon name="pencil" className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid={`dosen-hapus-${d.id}`}
                    onClick={() => void hapus(d)}
                    aria-label={`Hapus ${d.nama}`}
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
          {daftar.length} dosen terdaftar. Mata kuliah yang bisa dipilih berasal dari menu {judulMapel} jenjang{" "}
          {t.unit} ini — tambahkan mata kuliah di sana bila belum ada pada daftar pilihan. Tombol{" "}
          <Icon name="eye" className="inline h-3 w-3 align-[-1px]" /> menyimpan wajah dosen untuk absensi wajah
          di{}
          <a
            href="#/absensi/kampus"
            target="_blank"
            rel="noreferrer"
            data-testid="dosen-tautan-absensi"
            className="font-bold text-persis-900 underline"
          >
            #/absensi/kampus
          </a>
          .
        </p>
      </section>

      {borang.buka ? (
        <Lembar
          testid="dosen-borang"
          judul={borang.sunting ? `Ubah ${borang.sunting.nama}` : "Tambah Dosen"}
          keterangan="Isi nama dosen, lalu pilih mata kuliah yang diampu (boleh lebih dari satu)."
          onTutup={() => setBorang({ buka: false, sunting: null })}
          aksi={
            <button
              type="button"
              data-testid="dosen-simpan"
              disabled={sibuk}
              onClick={() => void simpan()}
              className="rounded-full bg-persis-900 px-4 py-2.5 text-[11.5px] font-bold text-white disabled:opacity-50"
            >
              {sibuk ? "Menyimpan…" : "Simpan"}
            </button>
          }
        >
          <div className="space-y-3">
            <Kolom
              label="Nama dosen"
              nilai={isian.nama}
              testid="dosen-nama"
              placeholder="mis. Dr. Ahmad Fauzi, M.Pd."
              maks={120}
              onUbah={(v) => setIsian((b) => ({ ...b, nama: v }))}
            />

            <div>
              <span className="field-label">Mata kuliah yang diampu</span>
              {mapel.length === 0 ? (
                <p
                  data-testid="dosen-mapel-kosong"
                  className="mt-1 text-justify text-[10.5px] leading-relaxed text-ink-600"
                >
                  Belum ada {t.materiKecil} pada jenjang ini. Data {t.materiKecil} lebih dahulu pada menu{" "}
                  {judulMapel}, lalu buka kembali borang ini.
                </p>
              ) : (
                <div className="mt-1 flex flex-wrap gap-1.5" data-testid="dosen-mapel-pilihan">
                  {mapel.map((m) => {
                    const aktif = isian.mapel.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        data-testid={`dosen-mapel-${m.id}`}
                        aria-pressed={aktif}
                        onClick={() => alihMapel(m.id)}
                        className={`rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition ${
                          aktif
                            ? "border-persis-900 bg-persis-900 text-white"
                            : "border-black/[0.12] bg-white text-ink-600"
                        }`}
                      >
                        {aktif ? "✓ " : ""}
                        {m.nama}
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="mt-1.5 text-[10px] text-ink-400">
                {isian.mapel.length} mata kuliah dipilih. Ketuk untuk memilih atau membatalkan.
              </p>
            </div>
          </div>
        </Lembar>
      ) : null}

      {wajah.buka && wajah.target ? (
        <Lembar
          testid="dosen-wajah-borang"
          judul={`Wajah ${wajah.target.nama}`}
          keterangan="Wajah ini dipakai layar absensi kampus untuk mencatat kehadiran."
          onTutup={() => setWajah({ buka: false, target: null })}
          aksi={
            <span className="flex items-center gap-2">
              {wajah.target.punyaWajah ? (
                <button
                  type="button"
                  data-testid="dosen-wajah-hapus"
                  disabled={sibukWajah}
                  onClick={() => void hapusWajah()}
                  className="rounded-full border border-rose-200 px-3 py-2 text-[11px] font-semibold text-rose-600 disabled:opacity-50"
                >
                  Hapus wajah
                </button>
              ) : null}
              <button
                type="button"
                data-testid="dosen-wajah-tutup"
                onClick={() => setWajah({ buka: false, target: null })}
                className="rounded-full bg-persis-900 px-4 py-2.5 text-[11.5px] font-bold text-white"
              >
                Tutup
              </button>
            </span>
          }
        >
          <PerekamWajah
            testid="dosen-wajah"
            nama={wajah.target.nama}
            onSidik={async (sidik) => {
              await simpanWajah(sidik);
            }}
          />
        </Lembar>
      ) : null}
    </div>
  );
}
