import { useCallback, useEffect, useState } from "react";
import { Icon } from "../../components/Icons";
import { KepalaKartu } from "../../components/admin/KepalaKartu";
import { Pesan } from "../../components/admin/Form";
import { KerangkaDaftar } from "../../components/Kerangka";
import { beritahu, mintaKonfirmasi } from "../../lib/notifikasiAdmin";
import {
  daftarAbsensiUnit,
  hapusAbsensiUnit,
  type CatatanAbsensi,
  type OrangAbsensi,
  type RekapAbsensiUnit,
} from "../../lib/unitKampus";

/**
 * Menu Absensi di Admin Kampus.
 *
 * Kehadiran dosen & staf dari layar absensi wajah (#/absensi/kampus) disusun sebagai
 * daftar hadir bulanan seperti di kertas: satu baris untuk setiap orang, satu kolom
 * untuk setiap tanggal. Sel bertanda centang berarti orang itu hadir pada tanggal
 * tersebut; jam masuknya tampil saat disentuh. Dosen dan staf dipisah pada dua tabel.
 */

/** Bulan berjalan menurut perangkat dalam bentuk YYYY-MM. */
function bulanLokal(): string {
  const sekarang = new Date();
  const geser = new Date(sekarang.getTime() - sekarang.getTimezoneOffset() * 60000);
  return geser.toISOString().slice(0, 7);
}

const NAMA_BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

/** "2026-12" → "Desember 2026". */
function namaBulan(bulan: string): string {
  const [tahun, bln] = String(bulan).split("-").map((n) => Number.parseInt(n, 10));
  if (!tahun || !bln) return bulan;
  return `${NAMA_BULAN[bln - 1] ?? bln} ${tahun}`;
}

/** Geser satu bulan: ("2026-01", -1) → "2025-12". */
function geserBulan(bulan: string, langkah: number): string {
  const [tahun, bln] = String(bulan).split("-").map((n) => Number.parseInt(n, 10));
  if (!tahun || !bln) return bulan;
  const tanggal = new Date(Date.UTC(tahun, bln - 1 + langkah, 1));
  return `${tanggal.getUTCFullYear()}-${String(tanggal.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Huruf hari, dimulai dari Minggu. */
const HURUF_HARI = ["M", "S", "S", "R", "K", "J", "S"];

const dua = (angka: number) => String(angka).padStart(2, "0");

/** Satu tabel daftar hadir: dosen atau staf. */
function TabelHadir({
  judul,
  testid,
  orang,
  hari,
  bulan,
  tanggalIni,
  sibuk,
  onHapus,
  catatanKosong,
}: {
  judul: string;
  testid: string;
  orang: OrangAbsensi[];
  hari: number;
  bulan: string;
  tanggalIni: string | null;
  sibuk: string | null;
  onHapus: (orang: OrangAbsensi, tanggal: number, catatan: CatatanAbsensi) => void;
  catatanKosong: string;
}) {
  const [tahun, bln] = String(bulan).split("-").map((n) => Number.parseInt(n, 10));
  const tanggal = Array.from({ length: Math.max(0, hari) }, (_, i) => i + 1);
  const hadir = orang.filter((o) => o.total > 0).length;

  const info = (t: number) => {
    const waktu = new Date(tahun, bln - 1, t);
    const pekan = waktu.getDay();
    return {
      huruf: HURUF_HARI[pekan] ?? "",
      akhirPekan: pekan === 0 || pekan === 6,
      ini: `${bulan}-${dua(t)}` === tanggalIni,
    };
  };

  return (
    <section className="mt-4 rounded-2xl border border-black/[0.08] bg-white p-3.5" data-testid={testid}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-header text-[12.5px] leading-tight font-extrabold text-ink-900">
          Daftar hadir {judul}
        </h3>
        <span className="text-[9.5px] font-bold tracking-[0.04em] text-ink-600 uppercase">
          {hadir} dari {orang.length} pernah hadir
        </span>
      </div>

      {orang.length === 0 ? (
        <p className="mt-2 border-t border-black/[0.06] pt-2 text-[10.5px] text-ink-600">{catatanKosong}</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="border-collapse text-[10px]" data-testid={`${testid}-tabel`}>
            <thead>
              <tr>
                <th
                  scope="col"
                  className="sticky left-0 z-10 min-w-[9.5rem] border border-black/[0.06] bg-white px-2 py-1 text-left text-[9px] font-bold tracking-[0.04em] text-ink-600 uppercase"
                >
                  Nama
                </th>
                {tanggal.map((t) => {
                  const i = info(t);
                  return (
                    <th
                      key={t}
                      scope="col"
                      aria-label={`Tanggal ${t}`}
                      className={`w-7 border border-black/[0.06] px-0 py-0.5 text-center align-middle font-bold ${
                        i.ini ? "bg-mint-100 text-persis-900" : i.akhirPekan ? "bg-cream-100 text-ink-600" : "text-ink-600"
                      }`}
                    >
                      <span className="block leading-none">{t}</span>
                      <span className="block text-[7.5px] leading-none font-medium text-ink-400">{i.huruf}</span>
                    </th>
                  );
                })}
                <th
                  scope="col"
                  className="w-9 border border-black/[0.06] px-1 py-1 text-center text-[9px] font-bold tracking-[0.04em] text-ink-600 uppercase"
                >
                  Jml
                </th>
              </tr>
            </thead>
            <tbody>
              {orang.map((o) => (
                <tr key={o.id}>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 max-w-[13rem] truncate border border-black/[0.06] bg-white px-2 py-1 text-left text-[10.5px] font-semibold whitespace-nowrap text-ink-900"
                  >
                    {o.nama}
                    {o.ganda ? (
                      <span
                        title="Nama ini terdaftar di daftar dosen dan staf — satu kali absen mengisi kedua barisnya."
                        className="ml-1.5 rounded bg-mint-100 px-1 py-0.5 text-[8px] font-bold text-persis-900"
                      >
                        dosen &amp; staf
                      </span>
                    ) : null}
                    {o.punyaWajah ? null : (
                      <span className="ml-1.5 rounded bg-amber-100 px-1 py-0.5 text-[8px] font-bold text-amber-800">
                        tanpa wajah
                      </span>
                    )}
                  </th>
                  {tanggal.map((t) => {
                    const i = info(t);
                    const catatan = o.hari[String(t)];
                    return (
                      <td
                        key={t}
                        className={`border border-black/[0.06] px-0 py-0.5 text-center align-middle ${
                          i.ini ? "bg-mint-100" : i.akhirPekan ? "bg-cream-50" : ""
                        }`}
                      >
                        {catatan ? (
                          <button
                            type="button"
                            disabled={sibuk === catatan.id}
                            onClick={() => onHapus(o, t, catatan)}
                            aria-label={`${o.nama} hadir tanggal ${t} ${namaBulan(bulan)} pukul ${catatan.jam} WIB — tekan untuk menghapus catatan`}
                            title={`${o.nama} · ${t} ${namaBulan(bulan)} · ${catatan.jam} WIB — tekan untuk menghapus`}
                            className="mx-auto grid h-6 w-6 place-items-center rounded-md bg-mint-100 text-persis-900 transition active:scale-95 disabled:opacity-40"
                          >
                            <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.8} />
                          </button>
                        ) : (
                          <span className="block h-6" aria-hidden="true" />
                        )}
                      </td>
                    );
                  })}
                  <td className="border border-black/[0.06] px-1 py-1 text-center font-bold text-ink-900">{o.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function Absensi() {
  const [bulan, setBulan] = useState(bulanLokal);
  const [rekap, setRekap] = useState<RekapAbsensiUnit | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);

  const muat = useCallback(async (dipilih: string) => {
    setMemuat(true);
    setGalat(null);
    try {
      setRekap(await daftarAbsensiUnit(dipilih));
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Daftar hadir belum bisa dimuat.");
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    void muat(bulan);
  }, [muat, bulan]);

  const hapus = async (orang: OrangAbsensi, tanggal: number, catatan: CatatanAbsensi) => {
    const ya = await mintaKonfirmasi(
      `Hapus catatan kehadiran ${orang.nama} pada ${tanggal} ${namaBulan(bulan)} pukul ${catatan.jam} WIB?`,
      { judul: "Hapus Catatan Absensi", labelYa: "Ya, hapus" },
    );
    if (!ya) return;
    setSibuk(catatan.id);
    try {
      const jawab = await hapusAbsensiUnit(catatan.id);
      beritahu("sukses", jawab.pesan ?? "Catatan kehadiran dihapus.");
      await muat(bulan);
    } catch (e) {
      const teks = e instanceof Error ? e.message : "Catatan belum bisa dihapus.";
      setGalat(teks);
      beritahu("galat", teks);
    } finally {
      setSibuk(null);
    }
  };

  const ringkas = rekap?.ringkas;
  const bulanDitampilkan = rekap?.bulan ?? bulan;

  return (
    <div className="space-y-4" data-testid="absensi-admin-page">
      <section className="rounded-2xl border border-black/[0.08] bg-white p-4">
        <KepalaKartu
          judul="Absensi"
          keterangan="Daftar hadir dosen dan staf dalam satu bulan, seperti absensi di kertas: sel bertanda centang berarti hadir pada tanggal tersebut. Kehadiran tercatat otomatis dari layar absensi wajah — sekali sehari per orang. Bila satu nama terdaftar sebagai dosen sekaligus staf, satu kali absen mengisi kedua barisnya."
          angka={ringkas?.catatan ?? 0}
          labelAngka="Catatan"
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

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            data-testid="absensi-admin-bulan-lalu"
            onClick={() => setBulan(geserBulan(bulan, -1))}
            className="grid h-9 w-9 place-items-center rounded-xl border border-black/[0.12] text-ink-600"
          >
            <Icon name="chevron-right" className="h-4 w-4 rotate-180" />
          </button>
          <input
            type="month"
            aria-label="Bulan absensi"
            data-testid="absensi-admin-bulan"
            value={bulan}
            onChange={(e) => setBulan(e.target.value || bulanLokal())}
            className="min-w-0 flex-1 rounded-xl border border-black/[0.12] bg-white px-3 py-2 text-[12px] font-semibold text-ink-900"
          />
          <button
            type="button"
            aria-label="Bulan berikutnya"
            data-testid="absensi-admin-bulan-depan"
            onClick={() => setBulan(geserBulan(bulan, 1))}
            className="grid h-9 w-9 place-items-center rounded-xl border border-black/[0.12] text-ink-600"
          >
            <Icon name="chevron-right" className="h-4 w-4" />
          </button>
          {rekap?.bulanIni && rekap.bulanIni !== bulan ? (
            <button
              type="button"
              onClick={() => setBulan(rekap.bulanIni)}
              className="rounded-xl border border-persis-800/25 bg-mint-100 px-3 py-2 text-[10.5px] font-bold text-persis-900"
            >
              Bulan ini
            </button>
          ) : null}
        </div>

        {galat ? <Pesan tipe="galat" teks={galat} /> : null}

        {memuat ? (
          <div className="mt-3">
            <KerangkaDaftar baris={5} />
          </div>
        ) : rekap ? (
          <>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-persis-800/20 bg-mint-100 px-3 py-2">
                <p className="font-header text-[15px] font-extrabold text-persis-900">
                  {ringkas?.hadirDosen ?? 0}/{ringkas?.dosen ?? 0}
                </p>
                <p className="text-[9.5px] font-bold tracking-[0.04em] text-ink-600 uppercase">Dosen pernah hadir</p>
              </div>
              <div className="rounded-xl border border-persis-800/20 bg-mint-100 px-3 py-2">
                <p className="font-header text-[15px] font-extrabold text-persis-900">
                  {ringkas?.hadirStaf ?? 0}/{ringkas?.staf ?? 0}
                </p>
                <p className="text-[9.5px] font-bold tracking-[0.04em] text-ink-600 uppercase">Staf pernah hadir</p>
              </div>
            </div>

            {(ringkas?.ganda ?? 0) > 0 ? (
              <p
                data-testid="absensi-admin-ganda"
                className="mt-3 rounded-xl border border-persis-800/20 bg-mint-100 px-3 py-2 text-justify text-[10px] leading-relaxed text-persis-900"
              >
                {ringkas?.ganda} nama terdaftar sebagai dosen sekaligus staf (ditandai{" "}
                <span className="font-bold">dosen &amp; staf</span>). Sekali absen lewat kamera mengisi kedua barisnya,
                jadi kolom dosen dan kolom staf pada tanggal itu sama-sama terisi.
              </p>
            ) : null}

            {ringkas && ringkas.berwajah === 0 ? (
              <p
                data-testid="absensi-admin-belum-ada-wajah"
                className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-justify text-[10.5px] leading-relaxed text-amber-800"
              >
                Belum ada wajah tersimpan, jadi absensi belum bisa dipakai. Buka menu <strong>Dosen</strong> atau{" "}
                <strong>Staf</strong>, tekan tombol <strong>mata</strong> pada baris orangnya, lalu simpan wajahnya.
              </p>
            ) : null}

            <TabelHadir
              judul="dosen"
              testid="absensi-admin-dosen"
              orang={rekap?.dosen ?? []}
              hari={rekap?.hari ?? 0}
              bulan={bulanDitampilkan}
              tanggalIni={rekap?.tanggalIni ?? null}
              sibuk={sibuk}
              onHapus={hapus}
              catatanKosong="Belum ada dosen terdaftar. Tambahkan lewat menu Dosen."
            />

            <TabelHadir
              judul="staf"
              testid="absensi-admin-staf"
              orang={rekap?.staf ?? []}
              hari={rekap?.hari ?? 0}
              bulan={bulanDitampilkan}
              tanggalIni={rekap?.tanggalIni ?? null}
              sibuk={sibuk}
              onHapus={hapus}
              catatanKosong="Belum ada staf terdaftar. Tambahkan lewat menu Staf."
            />

            <p className="mt-3 border-t border-black/[0.06] pt-2 text-[9.5px] leading-relaxed text-ink-600">
              Tanda centang berarti hadir. Ketuk centangnya untuk menghapus catatan pada tanggal itu. Kolom bertanda
              gelap adalah hari ini; kolom Sabtu–Minggu diberi warna berbeda. {ringkas?.berwajah ?? 0} orang sudah
              menyimpan wajah — wajah disimpan sebagai sidik angka, bukan foto. Kehadiran dicatat dari layar absensi di
              alamat <strong>/absensi/kampus</strong>.
            </p>
          </>
        ) : null}
      </section>
    </div>
  );
}
