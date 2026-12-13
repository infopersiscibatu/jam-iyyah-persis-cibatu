import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icons";
import { ambilAbsensiKampus, catatAbsensi, type AbsensiHariIni, type RingkasanAbsensi } from "../lib/absensiKampus";
import { labelPeran, sebutanPeran } from "../lib/absensiPeran";
import { bacaSidik, bukaKamera, muatWajah, pesanKamera, tutupKamera } from "../lib/wajah";

/**
 * Halaman absensi wajah kampus (#/absensi/kampus).
 *
 * Dipakai sebagai layar absensi di kampus: kamera menyala, wajah yang terlihat
 * dicocokkan dengan wajah dosen/staf yang tersimpan, lalu kehadirannya dicatat
 * (sekali sehari per orang). Tanpa PIN — cukup arahkan wajah ke kamera.
 */
type Hasil = { tipe: "sukses" | "info" | "galat"; judul: string; isi: string };

const tanggalPanjang = (nilai: string | null) => {
  if (!nilai) return "";
  const tanggal = new Date(`${nilai}T00:00:00`);
  if (Number.isNaN(tanggal.getTime())) return nilai;
  return tanggal.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
};

export default function HalamanAbsensiKampus({ onBeranda }: { onBeranda?: () => void }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const aliranRef = useRef<MediaStream | null>(null);
  const sibukRef = useRef(false);
  const jedaRef = useRef(0);

  const [ringkas, setRingkas] = useState<RingkasanAbsensi | null>(null);
  const [galatMuat, setGalatMuat] = useState<string | null>(null);
  const [statusKamera, setStatusKamera] = useState<"memuat" | "siap" | "galat">("memuat");
  const [pesanKameraTeks, setPesanKameraTeks] = useState<string | null>(null);
  const [memindai, setMemindai] = useState(false);
  const [hasil, setHasil] = useState<Hasil | null>(null);

  const muatRingkas = useCallback(async () => {
    try {
      const jawab = await ambilAbsensiKampus();
      setRingkas(jawab);
      setGalatMuat(null);
    } catch (e) {
      setGalatMuat(e instanceof Error ? e.message : "Absensi kampus belum bisa dimuat.");
    }
  }, []);

  useEffect(() => {
    void muatRingkas();
  }, [muatRingkas]);

  /* Nyalakan kamera + pustaka pengenal wajah begitu halaman dibuka. */
  useEffect(() => {
    let batal = false;
    (async () => {
      try {
        await muatWajah();
        if (batal || !videoRef.current) return;
        aliranRef.current = await bukaKamera(videoRef.current);
        if (batal) return;
        setStatusKamera("siap");
        setMemindai(true);
      } catch (e) {
        if (!batal) {
          setStatusKamera("galat");
          setPesanKameraTeks(pesanKamera(e));
        }
      }
    })();
    return () => {
      batal = true;
      tutupKamera(aliranRef.current);
      aliranRef.current = null;
    };
  }, []);

  const periksa = useCallback(async () => {
    const video = videoRef.current;
    if (!video || sibukRef.current || Date.now() < jedaRef.current) return;
    sibukRef.current = true;
    try {
      const sidik = await bacaSidik(video);
      if (!sidik) return;
      const jawab = await catatAbsensi(sidik);
      if (jawab.hariIni) setRingkas((r) => (r ? { ...r, hariIni: jawab.hariIni as AbsensiHariIni[] } : r));

      if (jawab.cocok && !jawab.sudah) {
        /* Bila namanya ada di daftar dosen sekaligus staf, keduanya tercatat sekali absen. */
        const peran = sebutanPeran(jawab.jenisTercatat) || labelPeran(jawab.jenis ?? "dosen");
        const ganda = (jawab.jenisTercatat?.length ?? 0) > 1;
        setHasil({
          tipe: "sukses",
          judul: `${jawab.nama} — tercatat hadir`,
          isi: `Pukul ${jawab.jam} WIB · ${peran}.${ganda ? " Kehadirannya mengisi kolom dosen dan staf sekaligus." : " Terima kasih."}`,
        });
        jedaRef.current = Date.now() + 7000;
        void muatRingkas();
      } else if (jawab.cocok && jawab.sudah) {
        setHasil({ tipe: "info", judul: jawab.nama ?? "Sudah absen", isi: jawab.pesan ?? "" });
        jedaRef.current = Date.now() + 5000;
      } else {
        setHasil({
          tipe: "info",
          judul: "Wajah belum dikenali",
          isi: jawab.pesan ?? "Pastikan wajah menghadap kamera dengan cahaya cukup.",
        });
      }
    } catch (e) {
      setHasil({
        tipe: "galat",
        judul: "Absensi gagal dicatat",
        isi: e instanceof Error ? e.message : "Coba lagi sebentar.",
      });
    } finally {
      sibukRef.current = false;
    }
  }, [muatRingkas]);

  /* Pemindaian berkala: cukup berdiri di depan kamera, tidak perlu menekan tombol. */
  useEffect(() => {
    if (!memindai || statusKamera !== "siap") return;
    const waktu = window.setInterval(() => void periksa(), 1600);
    return () => window.clearInterval(waktu);
  }, [memindai, statusKamera, periksa]);

  const berwajah = ringkas?.terdaftar.berwajah ?? 0;
  const hadir = ringkas?.hariIni ?? [];
  /* Ada nama yang muncul lebih dari sekali hari ini: orang yang terdaftar sebagai
     dosen sekaligus staf. Kehadirannya memang dicatat pada kedua baris itu. */
  const namaHadir = hadir.map((h) => h.nama.trim().toLowerCase());
  const adaGanda = namaHadir.some((n, i) => namaHadir.indexOf(n) !== i);

  return (
    <main data-testid="absensi-kampus" className="min-h-dvh bg-cream-50 pb-10">
      <header className="bg-persis-900 px-4 pt-4 pb-6 text-white">
        <div className="mx-auto flex w-full max-w-[560px] items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-[0.18em] text-white/70 uppercase">Absensi Wajah</p>
            <h1 className="mt-1 truncate text-[17px] font-bold">{ringkas?.unit.nama ?? "Kampus PERSIS Cibatu"}</h1>
            <p className="mt-0.5 text-[11px] text-white/80">{tanggalPanjang(ringkas?.tanggal ?? null)}</p>
          </div>
          {onBeranda ? (
            <button
              type="button"
              data-testid="absensi-beranda"
              onClick={onBeranda}
              className="shrink-0 rounded-full border border-white/30 px-3 py-1.5 text-[10.5px] font-semibold text-white"
            >
              Situs
            </button>
          ) : null}
        </div>
      </header>

      <div className="mx-auto w-full max-w-[560px] px-4">
        <section className="-mt-3 rounded-2xl border border-black/[0.08] bg-white p-3 shadow-[0_16px_40px_-30px_rgba(7,41,26,0.6)]">
          <div className="relative overflow-hidden rounded-xl bg-ink-900">
            <video
              ref={videoRef}
              data-testid="absensi-video"
              playsInline
              muted
              /*
               * Gambar kamera dicerminkan seperti cermin: menoleh ke kanan terlihat
               * menoleh ke kanan juga di layar. Pencerminan hanya pada tampilan —
               * sidik wajah tetap dihitung dari gambar asli kamera.
               */
              className="aspect-[4/3] w-full -scale-x-100 object-cover"
            />
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className="h-[64%] w-[56%] rounded-[46%/56%] border-2 border-dashed border-white/70" />
            </div>
            {statusKamera === "memuat" ? (
              <p className="absolute inset-x-0 bottom-2 text-center text-[10.5px] font-semibold text-white/85">
                Menyiapkan kamera & pengenal wajah…
              </p>
            ) : null}
            {statusKamera === "galat" ? (
              <p
                data-testid="absensi-kamera-galat"
                className="absolute inset-x-3 bottom-3 rounded-lg bg-black/45 px-2 py-1.5 text-center text-[10.5px] leading-relaxed text-white"
              >
                {pesanKameraTeks}
              </p>
            ) : null}
            {statusKamera === "siap" ? (
              <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-[9.5px] font-semibold text-white">
                <Icon name="eye" className="h-3 w-3" />
                {memindai ? "Memindai wajah…" : "Kamera siap"}
              </span>
            ) : null}
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <span
              data-testid="absensi-status-pindai"
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-persis-50 py-2.5 text-[11px] font-semibold text-persis-900"
            >
              <Icon name={statusKamera === "siap" ? "eye" : "info"} className="h-[15px] w-[15px]" />
              {statusKamera === "siap"
                ? memindai
                  ? "Pindai wajah berjalan — tidak perlu menekan apa pun"
                  : "Pemindaian dijeda"
                : "Kamera belum siap"}
            </span>
            <button
              type="button"
              data-testid="absensi-jeda"
              onClick={() => setMemindai((v) => !v)}
              disabled={statusKamera !== "siap"}
              className="rounded-full border border-black/[0.12] px-3 py-2.5 text-[11px] font-semibold text-ink-700 disabled:opacity-50"
            >
              {memindai ? "Jeda" : "Lanjut"}
            </button>
          </div>
          <p className="mt-2 text-justify text-[10px] leading-relaxed text-ink-600">
            Cukup hadapkan wajah ke kamera — kehadiran langsung tercatat begitu wajah dikenali, sekali sehari per
            orang. Bila wajah tidak dikenali, petugas dapat memperbarui wajah pada menu Dosen/Staf di Admin Kampus.
          </p>
        </section>

        {galatMuat ? (
          <p
            data-testid="absensi-galat"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10.5px] text-rose-700"
          >
            {galatMuat}
          </p>
        ) : null}

        {hasil ? (
          <div
            data-testid="absensi-hasil"
            className={`mt-3 rounded-2xl border px-3.5 py-3 ${
              hasil.tipe === "sukses"
                ? "border-persis-800/25 bg-persis-50"
                : hasil.tipe === "galat"
                  ? "border-rose-200 bg-rose-50"
                  : "border-amber-200 bg-amber-50"
            }`}
          >
            <p className="flex items-center gap-2 text-[12px] font-bold text-ink-900">
              <Icon
                name={hasil.tipe === "sukses" ? "check" : hasil.tipe === "galat" ? "x" : "info"}
                className="h-4 w-4 text-persis-900"
              />
              {hasil.judul}
            </p>
            <p className="mt-1 text-[10.5px] leading-relaxed text-ink-700">{hasil.isi}</p>
          </div>
        ) : null}

        {berwajah === 0 ? (
          <p
            data-testid="absensi-belum-ada-wajah"
            className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-justify text-[10.5px] leading-relaxed text-amber-800"
          >
            Belum ada wajah dosen/staf yang tersimpan. Buka <strong>Admin Kampus → Dosen</strong> atau{" "}
            <strong>Staf</strong>, tekan tombol <strong>Wajah</strong> pada baris orangnya, lalu simpan wajah.
          </p>
        ) : null}

        <section className="mt-3 rounded-2xl border border-black/[0.08] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-bold text-ink-900">Hadir hari ini</h2>
            <span className="rounded-full bg-cream-100 px-2 py-0.5 text-[9.5px] font-bold text-persis-900">
              {hadir.length} orang
            </span>
          </div>

          {hadir.length === 0 ? (
            <p data-testid="absensi-kosong" className="mt-2 border-t border-black/[0.06] pt-2 text-[10.5px] text-ink-600">
              Belum ada yang absen hari ini.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-black/[0.06] border-t border-black/[0.06]">
              {hadir.map((h) => (
                <li key={h.id} data-testid={`absensi-baris-${h.id}`} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-[11.5px] font-semibold text-ink-900">{h.nama}</span>
                    <span className="text-[9.5px] text-ink-600 capitalize">{labelPeran(h.jenis)}</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-persis-50 px-2 py-0.5 text-[10px] font-bold text-persis-900">
                    {h.jam} WIB
                  </span>
                </li>
              ))}
            </ul>
          )}

          {adaGanda ? (
            <p
              data-testid="absensi-catatan-ganda"
              className="mt-2 rounded-lg bg-mint-100/70 px-2.5 py-2 text-justify text-[9.5px] leading-relaxed text-persis-900"
            >
              Nama yang muncul dua kali terdaftar sebagai dosen sekaligus staf. Sekali absen mengisi kedua barisnya,
              jadi kolom dosen dan staf pada rekap sama-sama terisi.
            </p>
          ) : null}

          <p className="mt-3 border-t border-black/[0.06] pt-2 text-[9.5px] leading-relaxed text-ink-500">
            {ringkas?.terdaftar.dosen ?? 0} dosen dan {ringkas?.terdaftar.staf ?? 0} staf terdaftar di kampus ini;
            {" "}
            {berwajah} di antaranya sudah menyimpan wajah. Wajah disimpan sebagai sidik angka, bukan foto.
          </p>
        </section>
      </div>
    </main>
  );
}
