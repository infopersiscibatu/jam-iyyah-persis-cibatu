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
} from "../../lib/unitKampus";
import { KerangkaDaftar } from "../../components/Kerangka";

/**
 * Menu Dosen di Admin Kampus.
 *
 * Isiannya hanya nama dosen — tidak lagi dihubungkan dengan mata kuliah yang diampu,
 * karena mata kuliah pada menu Nilai sudah ditentukan oleh semester dan program studi
 * mahasiswanya. Kehadiran dosen tetap dicatat di layar absensi kampus.
 */
export default function Dosen() {
  const t = useIstilah();

  const [daftar, setDaftar] = useState<DosenUnit[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [cari, setCari] = useState("");
  const [borang, setBorang] = useState<{ buka: boolean; sunting: DosenUnit | null }>({
    buka: false,
    sunting: null,
  });
  const [nama, setNama] = useState("");
  const [sibuk, setSibuk] = useState(false);

  const muat = useCallback(async () => {
    setMemuat(true);
    setGalat(null);
    try {
      const jawab = await daftarDosenUnit();
      setDaftar(jawab.dosen);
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
    setNama(sunting?.nama ?? "");
  };

  const simpan = async () => {
    const bersih = nama.trim();
    if (bersih.length < 3) {
      setGalat("Nama dosen minimal 3 huruf.");
      return;
    }
    setSibuk(true);
    setGalat(null);
    try {
      const jawab = borang.sunting
        ? await ubahDosenUnit(borang.sunting.id, { nama: bersih })
        : await tambahDosenUnit({ nama: bersih });
      setDaftar(jawab.dosen);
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

  const disaring = daftar.filter((d) => {
    const kata = cari.trim().toLowerCase();
    if (!kata) return true;
    return d.nama.toLowerCase().includes(kata);
  });

  return (
    <div className="space-y-4" data-testid="dosen-page">
      <section className="rounded-2xl border border-black/[0.08] bg-white p-4">
        <KepalaKartu
          judul="Dosen"
          keterangan={`Data dosen ${t.statUnit} ini. Cukup nama dosen — tanpa mata kuliah yang diampu.`}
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

        <label className="mt-3 block">
          <span className="field-label">Cari dosen</span>
          <input
            type="text"
            data-testid="dosen-cari"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Nama dosen"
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
              <li
                key={d.id}
                data-testid={`dosen-baris-${d.id}`}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <span className="min-w-0 flex-1 text-[12px] font-semibold text-ink-900">
                  {d.nama}
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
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
          {daftar.length} dosen terdaftar di {t.unit} ini. Kehadiran dosen dicatat lewat tombol
          Absen di{" "}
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
          keterangan="Isi nama dosen, lalu tekan Simpan."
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
              nilai={nama}
              testid="dosen-nama"
              placeholder="mis. Dr. Ahmad Fauzi, M.Pd."
              maks={120}
              onUbah={setNama}
            />
          </div>
        </Lembar>
      ) : null}
    </div>
  );
}
