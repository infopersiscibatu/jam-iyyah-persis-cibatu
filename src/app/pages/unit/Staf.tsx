import { useCallback, useEffect, useState } from "react";
import { Icon } from "../../components/Icons";
import { KepalaKartu } from "../../components/admin/KepalaKartu";
import { Kolom, Pesan } from "../../components/admin/Form";
import Lembar from "./Lembar";
import { beritahu, mintaKonfirmasi } from "../../lib/notifikasiAdmin";
import { useIstilah } from "../../lib/istilah";
import {
  daftarStafUnit,
  hapusStafUnit,
  tambahStafUnit,
  ubahStafUnit,
  type StafUnit,
} from "../../lib/unitKampus";
import { KerangkaDaftar } from "../../components/Kerangka";

/**
 * Menu Staf di Admin Kampus.
 *
 * Isiannya hanya nama dan jabatan. Jabatan ditulis bebas oleh petugas, misalnya
 * "Kepala Bagian Akademik" atau "Staf Administrasi".
 */
export default function Staf() {
  const t = useIstilah();

  const [daftar, setDaftar] = useState<StafUnit[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [cari, setCari] = useState("");
  const [borang, setBorang] = useState<{ buka: boolean; sunting: StafUnit | null }>({
    buka: false,
    sunting: null,
  });
  const [isian, setIsian] = useState({ nama: "", jabatan: "" });
  const [sibuk, setSibuk] = useState(false);

  const muat = useCallback(async () => {
    setMemuat(true);
    setGalat(null);
    try {
      const jawab = await daftarStafUnit();
      setDaftar(jawab.staf);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Daftar staf belum bisa dimuat.");
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    void muat();
  }, [muat]);

  const bukaBorang = (sunting: StafUnit | null) => {
    setBorang({ buka: true, sunting });
    setIsian({ nama: sunting?.nama ?? "", jabatan: sunting?.jabatan ?? "" });
  };

  const simpan = async () => {
    const nama = isian.nama.trim();
    const jabatan = isian.jabatan.trim();
    if (nama.length < 3) {
      setGalat("Nama staf minimal 3 huruf.");
      return;
    }
    if (!jabatan) {
      setGalat("Jabatan staf belum diisi.");
      return;
    }
    setSibuk(true);
    setGalat(null);
    try {
      const kirim = { nama, jabatan };
      const jawab = borang.sunting ? await ubahStafUnit(borang.sunting.id, kirim) : await tambahStafUnit(kirim);
      setDaftar(jawab.staf);
      setPesan(jawab.pesan ?? "Data tersimpan.");
      beritahu("sukses", jawab.pesan ?? "Data tersimpan.");
      setBorang({ buka: false, sunting: null });
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Data belum bisa disimpan.");
    } finally {
      setSibuk(false);
    }
  };

  const hapus = async (s: StafUnit) => {
    const ya = await mintaKonfirmasi(`Hapus staf ${s.nama} dari daftar?`, {
      judul: "Hapus Staf",
      labelYa: "Ya, hapus",
    });
    if (!ya) return;
    setSibuk(true);
    setGalat(null);
    try {
      const jawab = await hapusStafUnit(s.id);
      setDaftar(jawab.staf);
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

  const disaring = daftar.filter((s) => {
    const kata = cari.trim().toLowerCase();
    if (!kata) return true;
    return s.nama.toLowerCase().includes(kata) || s.jabatan.toLowerCase().includes(kata);
  });

  return (
    <div className="space-y-4" data-testid="staf-page">
      <section className="rounded-2xl border border-black/[0.08] bg-white p-4">
        <KepalaKartu
          judul="Staf"
          keterangan={`Data staf ${t.statUnit} ini: nama dan jabatannya. Jabatan ditulis bebas sesuai kebutuhan kampus.`}
          tombol={
            <button
              type="button"
              data-testid="staf-tambah"
              onClick={() => bukaBorang(null)}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-persis-900 py-2.5 text-[11.5px] font-semibold text-white"
            >
              <Icon name="plus" className="h-[15px] w-[15px]" />
              Tambah Staf
            </button>
          }
        />

        {galat ? <Pesan tipe="galat" teks={galat} /> : null}
        {pesan ? <Pesan tipe="sukses" teks={pesan} /> : null}

        <label className="mt-3 block">
          <span className="field-label">Cari staf</span>
          <input
            type="text"
            data-testid="staf-cari"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Nama atau jabatan"
            className="w-full rounded-xl border border-black/[0.10] bg-white px-3.5 py-2.5 text-[12.5px] text-ink-900 outline-none placeholder:text-ink-400 focus:border-persis-800/40"
          />
        </label>

        {memuat ? (
          <KerangkaDaftar baris={3} className="mt-3" />
        ) : disaring.length === 0 ? (
          <p
            data-testid="staf-kosong"
            className="mt-3 border-t border-black/[0.06] pt-3 text-justify text-[11px] leading-relaxed text-ink-600"
          >
            {daftar.length === 0
              ? "Belum ada staf yang terdaftar. Tekan Tambah Staf untuk mendata staf pertama."
              : "Tidak ada staf yang cocok dengan pencarian."}
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-black/[0.06] border-t border-black/[0.06]">
            {disaring.map((s) => (
              <li key={s.id} data-testid={`staf-baris-${s.id}`} className="flex items-start justify-between gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-semibold text-ink-900">{s.nama}</span>
                  <span className="mt-1 inline-block rounded-full bg-cream-100 px-2 py-0.5 text-[9.5px] font-bold text-persis-900">
                    {s.jabatan}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    data-testid={`staf-ubah-${s.id}`}
                    onClick={() => bukaBorang(s)}
                    aria-label={`Ubah ${s.nama}`}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-black/[0.10] text-ink-600"
                  >
                    <Icon name="pencil" className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid={`staf-hapus-${s.id}`}
                    onClick={() => void hapus(s)}
                    aria-label={`Hapus ${s.nama}`}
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
          {daftar.length} staf terdaftar. Daftar ini hanya memuat staf {t.statUnit.toLowerCase()} yang sedang masuk.
          Kehadiran staf dicatat lewat tombol Absen di{}
          <a
            href="#/absensi/kampus"
            target="_blank"
            rel="noreferrer"
            data-testid="staf-tautan-absensi"
            className="font-bold text-persis-900 underline"
          >
            #/absensi/kampus
          </a>
          .
        </p>
      </section>

      {borang.buka ? (
        <Lembar
          testid="staf-borang"
          judul={borang.sunting ? `Ubah ${borang.sunting.nama}` : "Tambah Staf"}
          keterangan="Isi nama staf dan jabatannya. Jabatan ditulis bebas."
          onTutup={() => setBorang({ buka: false, sunting: null })}
          aksi={
            <button
              type="button"
              data-testid="staf-simpan"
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
              label="Nama staf"
              nilai={isian.nama}
              testid="staf-nama"
              placeholder="mis. Ujang Saepudin"
              maks={120}
              onUbah={(v) => setIsian((b) => ({ ...b, nama: v }))}
            />
            <Kolom
              label="Jabatan"
              nilai={isian.jabatan}
              testid="staf-jabatan"
              placeholder="mis. Kepala Bagian Akademik"
              maks={80}
              onUbah={(v) => setIsian((b) => ({ ...b, jabatan: v }))}
            />
            <p className="text-justify text-[10px] leading-relaxed text-ink-600">
              Jabatan boleh ditulis apa saja, misalnya Staf Administrasi, Kepala Laboratorium, atau Staf Keuangan.
            </p>
          </div>
        </Lembar>
      ) : null}

    </div>
  );
}
