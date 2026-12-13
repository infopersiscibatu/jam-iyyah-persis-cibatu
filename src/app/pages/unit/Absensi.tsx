import { useCallback, useEffect, useState } from "react";
import { Icon } from "../../components/Icons";
import { KepalaKartu } from "../../components/admin/KepalaKartu";
import { Pesan } from "../../components/admin/Form";
import { KerangkaDaftar } from "../../components/Kerangka";
import { beritahu, mintaKonfirmasi } from "../../lib/notifikasiAdmin";
import {
  daftarAbsensiUnit,
  hapusAbsensiUnit,
  type RekapAbsensiUnit,
  type AbsensiUnit,
} from "../../lib/unitKampus";

/**
 * Menu Absensi di Admin Kampus.
 *
 * Menampilkan rekap kehadiran dosen & staf dari layar absensi wajah (#/absensi/kampus):
 * siapa yang sudah hadir beserta jamnya, siapa yang belum, dan tombol untuk membuka
 * layar absensi itu pada tab baru.
 */

/** Tanggal hari ini dalam bentuk YYYY-MM-DD menurut waktu perangkat. */
function tanggalLokal(): string {
  const sekarang = new Date();
  const geser = new Date(sekarang.getTime() - sekarang.getTimezoneOffset() * 60000);
  return geser.toISOString().slice(0, 10);
}

/** "2026-12-13" → "Sabtu, 13 Desember 2026". */
function tanggalPanjang(nilai: string): string {
  const tanggal = new Date(`${nilai}T00:00:00`);
  if (Number.isNaN(tanggal.getTime())) return nilai;
  return tanggal.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export default function Absensi() {
  const [tanggal, setTanggal] = useState(tanggalLokal);
  const [rekap, setRekap] = useState<RekapAbsensiUnit | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);

  const muat = useCallback(async (hari: string) => {
    setMemuat(true);
    setGalat(null);
    try {
      setRekap(await daftarAbsensiUnit(hari));
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Rekap absensi belum bisa dimuat.");
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    void muat(tanggal);
  }, [muat, tanggal]);

  const hapus = async (baris: AbsensiUnit) => {
    const ya = await mintaKonfirmasi(
      `Hapus catatan kehadiran ${baris.nama} pukul ${baris.jam}? Catatan ini akan hilang dari rekap.`,
      { judul: "Hapus Catatan Absensi", labelYa: "Ya, hapus" },
    );
    if (!ya) return;
    setSibuk(baris.id);
    try {
      const jawab = await hapusAbsensiUnit(baris.id);
      beritahu("sukses", jawab.pesan ?? "Catatan kehadiran dihapus.");
      await muat(tanggal);
    } catch (e) {
      const teks = e instanceof Error ? e.message : "Catatan belum bisa dihapus.";
      setGalat(teks);
      beritahu("galat", teks);
    } finally {
      setSibuk(null);
    }
  };

  const hadir = rekap?.hadir ?? [];
  const belum = rekap?.belum ?? [];
  const ringkas = rekap?.ringkas;
  const dosenHadir = ringkas?.hadirDosen ?? 0;
  const stafHadir = ringkas?.hadirStaf ?? 0;
  const belumDosen = belum.filter((b) => b.jenis === "dosen").length;
  const belumStaf = belum.filter((b) => b.jenis === "staf").length;

  return (
    <div className="space-y-4" data-testid="absensi-admin-page">
      <section className="rounded-2xl border border-black/[0.08] bg-white p-4">
        <KepalaKartu
          judul="Absensi"
          keterangan="Kehadiran dosen dan staf dari layar absensi wajah. Kehadiran tercatat otomatis saat wajah dikenali — sekali sehari per orang."
          angka={hadir.length}
          labelAngka="Hadir"
          testidAngka="absensi-admin-jumlah"
          tombol={
            <a
              href="/absensi/kampus"
              target="_blank"
              rel="noreferrer"
              data-testid="absensi-admin-buka-layar"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-persis-900 py-2.5 text-[11.5px] font-semibold text-white"
            >
              <Icon name="eye" className="h-[15px] w-[15px]" />
              Buka layar absensi wajah
            </a>
          }
        />

        <label className="mt-3 block">
          <span className="mb-1 block text-[10px] font-bold tracking-[0.04em] text-ink-600 uppercase">Tanggal</span>
          <input
            type="date"
            data-testid="absensi-admin-tanggal"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value || tanggalLokal())}
            className="w-full rounded-xl border border-black/[0.12] bg-white px-3 py-2 text-[12px] font-semibold text-ink-900"
          />
        </label>

        {galat ? <Pesan tipe="galat" teks={galat} /> : null}

        {memuat ? (
          <div className="mt-3">
            <KerangkaDaftar baris={5} />
          </div>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-persis-800/20 bg-persis-50 px-3 py-2">
                <p className="font-header text-[15px] font-extrabold text-persis-900">
                  {dosenHadir}/{ringkas?.dosen ?? 0}
                </p>
                <p className="text-[9.5px] font-bold tracking-[0.04em] text-ink-600 uppercase">Dosen hadir</p>
              </div>
              <div className="rounded-xl border border-persis-800/20 bg-persis-50 px-3 py-2">
                <p className="font-header text-[15px] font-extrabold text-persis-900">
                  {stafHadir}/{ringkas?.staf ?? 0}
                </p>
                <p className="text-[9.5px] font-bold tracking-[0.04em] text-ink-600 uppercase">Staf hadir</p>
              </div>
            </div>

            {ringkas && ringkas.berwajah === 0 ? (
              <p
                data-testid="absensi-admin-belum-ada-wajah"
                className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-justify text-[10.5px] leading-relaxed text-amber-800"
              >
                Belum ada wajah tersimpan, jadi absensi belum bisa dipakai. Buka menu <strong>Dosen</strong> atau{" "}
                <strong>Staf</strong>, tekan tombol <strong>mata</strong> pada baris orangnya, lalu simpan wajahnya.
              </p>
            ) : null}

            <h3 className="mt-4 text-[12px] font-bold text-ink-900">Sudah hadir — {tanggalPanjang(rekap?.tanggal ?? tanggal)}</h3>
            {hadir.length === 0 ? (
              <p data-testid="absensi-admin-kosong" className="mt-1 border-t border-black/[0.06] pt-2 text-[10.5px] text-ink-600">
                Belum ada kehadiran yang tercatat pada tanggal ini.
              </p>
            ) : (
              <ul className="mt-1 divide-y divide-black/[0.06] border-t border-black/[0.06]">
                {hadir.map((h) => (
                  <li
                    key={h.id}
                    data-testid={`absensi-admin-baris-${h.id}`}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[11.5px] font-semibold text-ink-900">{h.nama}</span>
                      <span className="text-[9.5px] text-ink-500">
                        {h.jenis === "staf" ? "Staf" : "Dosen"}
                        {h.skor === null ? "" : ` · kemiripan wajah ${Math.round((1 - Math.min(1, h.skor / 0.5)) * 100)}%`}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span className="rounded-full bg-persis-50 px-2 py-0.5 text-[10px] font-bold text-persis-900">
                        {h.jam} WIB
                      </span>
                      <button
                        type="button"
                        data-testid={`absensi-admin-hapus-${h.id}`}
                        disabled={sibuk === h.id}
                        onClick={() => void hapus(h)}
                        aria-label={`Hapus catatan kehadiran ${h.nama}`}
                        className="grid h-7 w-7 place-items-center rounded-lg border border-rose-200 text-rose-600 disabled:opacity-50"
                      >
                        <Icon name="trash" className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <h3 className="mt-4 text-[12px] font-bold text-ink-900">
              Belum hadir — {belumDosen} dosen, {belumStaf} staf
            </h3>
            {belum.length === 0 ? (
              <p className="mt-1 border-t border-black/[0.06] pt-2 text-[10.5px] text-ink-600">
                Semua dosen dan staf sudah tercatat hadir. Alhamdulillah.
              </p>
            ) : (
              <ul data-testid="absensi-admin-belum" className="mt-1 divide-y divide-black/[0.06] border-t border-black/[0.06]">
                {belum.map((b) => (
                  <li key={`${b.jenis}-${b.id}`} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0 truncate text-[11.5px] font-medium text-ink-800">{b.nama}</span>
                    <span className="shrink-0 text-[9.5px] text-ink-500 capitalize">{b.jenis}</span>
                  </li>
                ))}
              </ul>
            )}

            <p className="mt-3 border-t border-black/[0.06] pt-2 text-[9.5px] leading-relaxed text-ink-500">
              {rekap?.ringkas.berwajah ?? 0} orang sudah menyimpan wajah. Wajah disimpan sebagai sidik angka, bukan
              foto. Kehadiran dicatat dari layar absensi di alamat <strong>/absensi/kampus</strong>.
            </p>
          </>
        )}
      </section>
    </div>
  );
}
