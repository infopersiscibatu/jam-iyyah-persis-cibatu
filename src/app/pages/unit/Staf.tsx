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
import PerekamWajah from "../../components/unit/PerekamWajah";
import { hapusWajahUnit, simpanWajahUnit } from "../../lib/absensiKampus";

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
  /* Wajah untuk absensi: sidik wajah staf disimpan lewat borang kamera. */
  const [wajah, setWajah] = useState<{ buka: boolean; target: StafUnit | null }>({ buka: false, target: null });
  const [sibukWajah, setSibukWajah] = useState(false);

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

  const simpanWajah = async (sidik: number[]) => {
    if (!wajah.target) return;
    setSibukWajah(true);
    setGalat(null);
    try {
      const jawab = await simpanWajahUnit("staf", wajah.target.id, sidik);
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
      const jawab = await hapusWajahUnit("staf", wajah.target.id);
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
                  <span
                    className={`mt-1 ml-1 inline-block rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
                      s.punyaWajah ? "bg-persis-50 text-persis-900" : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {s.punyaWajah ? "wajah tersimpan" : "wajah belum ada"}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    data-testid={`staf-wajah-${s.id}`}
                    onClick={() => setWajah({ buka: true, target: s })}
                    aria-label={`Simpan wajah ${s.nama}`}
                    className={`grid h-8 w-8 place-items-center rounded-lg border ${
                      s.punyaWajah ? "border-persis-800/25 bg-persis-50 text-persis-900" : "border-black/[0.10] text-persis-900"
                    }`}
                  >
                    <Icon name="eye" className="h-3.5 w-3.5" />
                  </button>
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
          Tombol <Icon name="eye" className="inline h-3 w-3 align-[-1px]" /> menyimpan wajah staf untuk absensi
          wajah di{}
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

      {wajah.buka && wajah.target ? (
        <Lembar
          testid="staf-wajah-borang"
          judul={`Wajah ${wajah.target.nama}`}
          keterangan="Wajah ini dipakai layar absensi kampus untuk mencatat kehadiran."
          onTutup={() => setWajah({ buka: false, target: null })}
          aksi={
            <span className="flex items-center gap-2">
              {wajah.target.punyaWajah ? (
                <button
                  type="button"
                  data-testid="staf-wajah-hapus"
                  disabled={sibukWajah}
                  onClick={() => void hapusWajah()}
                  className="rounded-full border border-rose-200 px-3 py-2 text-[11px] font-semibold text-rose-600 disabled:opacity-50"
                >
                  Hapus wajah
                </button>
              ) : null}
              <button
                type="button"
                data-testid="staf-wajah-tutup"
                onClick={() => setWajah({ buka: false, target: null })}
                className="rounded-full bg-persis-900 px-4 py-2.5 text-[11.5px] font-bold text-white"
              >
                Tutup
              </button>
            </span>
          }
        >
          <PerekamWajah
            testid="staf-wajah"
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
