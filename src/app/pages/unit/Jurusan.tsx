import { useCallback, useEffect, useState } from "react";
import { Icon } from "../../components/Icons";
import { KepalaKartu } from "../../components/admin/KepalaKartu";
import { Kolom, Pesan } from "../../components/admin/Form";
import Lembar from "./Lembar";
import { beritahu, mintaKonfirmasi } from "../../lib/notifikasiAdmin";
import { useIstilah } from "../../lib/istilah";
import {
  daftarJurusanUnit,
  hapusJurusanUnit,
  tambahJurusanUnit,
  ubahJurusanUnit,
  type JurusanUnit,
} from "../../lib/unitKampus";
import { KerangkaDaftar } from "../../components/Kerangka";

/**
 * Menu Program Studi (jurusan) di Admin Kampus.
 *
 * Isiannya hanya nama program studi. Program yang didaftarkan di sini langsung
 * tersedia sebagai pilihan program pada borang mahasiswa dan halaman jenjang publik.
 * Program yang sudah dipakai mahasiswa tidak bisa dihapus sebelum mahasiswanya
 * dipindahkan ke program lain.
 */
export default function Jurusan({ onBukaMenu }: { onBukaMenu?: (id: string) => void }) {
  const t = useIstilah();
  const judul = t.jurusan;

  const [daftar, setDaftar] = useState<JurusanUnit[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [cari, setCari] = useState("");
  const [borang, setBorang] = useState<{ buka: boolean; sunting: JurusanUnit | null }>({
    buka: false,
    sunting: null,
  });
  const [nama, setNama] = useState("");
  const [sibuk, setSibuk] = useState(false);

  const muat = useCallback(async () => {
    setMemuat(true);
    setGalat(null);
    try {
      const jawab = await daftarJurusanUnit();
      setDaftar(jawab.jurusan);
    } catch (e) {
      setGalat(e instanceof Error ? e.message : `${judul} belum bisa dimuat.`);
    } finally {
      setMemuat(false);
    }
  }, [judul]);

  useEffect(() => {
    void muat();
  }, [muat]);

  const bukaBorang = (sunting: JurusanUnit | null) => {
    setBorang({ buka: true, sunting });
    setNama(sunting?.nama ?? "");
  };

  const simpan = async () => {
    const bersih = nama.trim();
    if (bersih.length < 2) {
      setGalat(`Nama ${judul.toLowerCase()} minimal 2 huruf.`);
      return;
    }
    setSibuk(true);
    setGalat(null);
    try {
      const jawab = borang.sunting
        ? await ubahJurusanUnit(borang.sunting.id, { nama: bersih })
        : await tambahJurusanUnit({ nama: bersih });
      setDaftar(jawab.jurusan);
      setPesan(jawab.pesan ?? "Data tersimpan.");
      beritahu("sukses", jawab.pesan ?? "Data tersimpan.");
      setBorang({ buka: false, sunting: null });
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Data belum bisa disimpan.");
    } finally {
      setSibuk(false);
    }
  };

  const hapus = async (j: JurusanUnit) => {
    const ya = await mintaKonfirmasi(`Hapus ${judul.toLowerCase()} ${j.nama}?`, {
      judul: `Hapus ${judul}`,
      labelYa: "Ya, hapus",
    });
    if (!ya) return;
    setSibuk(true);
    setGalat(null);
    try {
      const jawab = await hapusJurusanUnit(j.id);
      setDaftar(jawab.jurusan);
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

  const disaring = daftar.filter((j) => {
    const kata = cari.trim().toLowerCase();
    return !kata || j.nama.toLowerCase().includes(kata);
  });

  return (
    <div className="space-y-4" data-testid="jurusan-page">
      <section className="rounded-2xl border border-black/[0.08] bg-white p-4">
        <KepalaKartu
          judul={judul}
          keterangan={`Daftar ${judul.toLowerCase()} di ${t.statUnit} ini. ${judul} yang didata di sini langsung muncul sebagai pilihan program pada borang ${t.sebutanKecil}.`}
          tombol={
            <button
              type="button"
              data-testid="jurusan-tambah"
              onClick={() => bukaBorang(null)}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-persis-900 py-2.5 text-[11.5px] font-semibold text-white"
            >
              <Icon name="plus" className="h-[15px] w-[15px]" />
              Tambah {judul}
            </button>
          }
        />

        {galat ? <Pesan tipe="galat" teks={galat} /> : null}
        {pesan ? <Pesan tipe="sukses" teks={pesan} /> : null}

        <label className="mt-3 block">
          <span className="field-label">Cari {judul.toLowerCase()}</span>
          <input
            type="text"
            data-testid="jurusan-cari"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder={`Nama ${judul.toLowerCase()}`}
            className="w-full rounded-xl border border-black/[0.10] bg-white px-3.5 py-2.5 text-[12.5px] text-ink-900 outline-none placeholder:text-ink-400 focus:border-persis-800/40"
          />
        </label>

        {memuat ? (
          <KerangkaDaftar baris={3} className="mt-3" />
        ) : disaring.length === 0 ? (
          <p
            data-testid="jurusan-kosong"
            className="mt-3 border-t border-black/[0.06] pt-3 text-justify text-[11px] leading-relaxed text-ink-600"
          >
            {daftar.length === 0
              ? `Belum ada ${judul.toLowerCase()} yang terdaftar. Tekan Tambah untuk mendata ${judul.toLowerCase()} pertama.`
              : `Tidak ada ${judul.toLowerCase()} yang cocok dengan pencarian.`}
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-black/[0.06] border-t border-black/[0.06]">
            {disaring.map((j) => (
              <li key={j.id} data-testid={`jurusan-baris-${j.id}`} className="flex items-start justify-between gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-semibold text-ink-900">{j.nama}</span>
                  <span className="mt-1 inline-block rounded-full bg-cream-100 px-2 py-0.5 text-[9.5px] font-bold text-persis-900">
                    {j.jumlah > 0 ? `${j.jumlah} ${t.sebutanKecil}` : `belum ada ${t.sebutanKecil}`}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    data-testid={`jurusan-ubah-${j.id}`}
                    onClick={() => bukaBorang(j)}
                    aria-label={`Ubah ${j.nama}`}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-black/[0.10] text-ink-600"
                  >
                    <Icon name="pencil" className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid={`jurusan-hapus-${j.id}`}
                    onClick={() => void hapus(j)}
                    aria-label={`Hapus ${j.nama}`}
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
          {daftar.length} {judul.toLowerCase()} terdaftar. {judul} yang sudah dipakai {t.sebutanKecil} tidak dapat
          dihapus sebelum programnya dipindahkan pada menu {t.sebutan}.
          {onBukaMenu ? (
            <>
              {" "}
              Lengkapi juga daftar mata kuliah lebih dahulu pada menu{" "}
              <button
                type="button"
                data-testid="jurusan-ke-mapel"
                onClick={() => onBukaMenu("mapel")}
                className="font-bold text-persis-900 underline"
              >
                {t.materiKecil === "mata kuliah" ? "Mata Kuliah" : "Mata Pelajaran"}
              </button>
              .
            </>
          ) : null}
        </p>
      </section>

      {borang.buka ? (
        <Lembar
          testid="jurusan-borang"
          judul={borang.sunting ? `Ubah ${borang.sunting.nama}` : `Tambah ${judul}`}
          keterangan={`Nama ${judul.toLowerCase()} saja. Program baru langsung bisa dipilih pada borang ${t.sebutanKecil}.`}
          onTutup={() => setBorang({ buka: false, sunting: null })}
          aksi={
            <button
              type="button"
              data-testid="jurusan-simpan"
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
              label={`Nama ${judul.toLowerCase()}`}
              nilai={nama}
              testid="jurusan-nama"
              placeholder="mis. Pendidikan Bahasa Arab"
              maks={120}
              onUbah={setNama}
            />
            <p className="text-justify text-[10px] leading-relaxed text-ink-600">
              Cukup nama programnya. Alamat halaman program dibuat otomatis oleh sistem.
            </p>
          </div>
        </Lembar>
      ) : null}
    </div>
  );
}
