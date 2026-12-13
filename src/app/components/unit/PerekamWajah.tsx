import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icons";
import { bacaSidik, bukaKamera, muatWajah, pesanKamera, rataSidik, tutupKamera } from "../../lib/wajah";

/**
 * Perekam wajah untuk menyimpan wajah dosen/staf di panel Admin Kampus.
 *
 * Kamera dinyalakan, wajah diambil satu kali, lalu sidiknya dikirim ke server.
 * Foto tidak disimpan — hanya angka sidik wajah.
 */
export default function PerekamWajah({
  nama,
  onSidik,
  testid = "rekam-wajah",
}: {
  nama: string;
  onSidik: (sidik: number[]) => Promise<void> | void;
  testid?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const aliranRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<"memuat" | "siap" | "mengambil" | "galat">("memuat");
  const [pesan, setPesan] = useState<string | null>(null);

  useEffect(() => {
    let batal = false;
    (async () => {
      try {
        await muatWajah();
        if (batal || !videoRef.current) return;
        aliranRef.current = await bukaKamera(videoRef.current);
        if (batal) return;
        setStatus("siap");
      } catch (e) {
        if (!batal) {
          setStatus("galat");
          setPesan(pesanKamera(e));
        }
      }
    })();
    return () => {
      batal = true;
      tutupKamera(aliranRef.current);
      aliranRef.current = null;
    };
  }, []);

  const ambil = async () => {
    const video = videoRef.current;
    if (!video || status === "mengambil") return;
    setStatus("mengambil");
    setPesan(null);
    try {
      /* Satu jepretan saja: cukup wajah terlihat jelas sekali. */
      const sidik = await bacaSidik(video);
      const satu = sidik ? rataSidik([sidik]) : null;
      if (!satu) {
        setStatus("siap");
        setPesan("Wajah belum terbaca. Dekatkan wajah ke kamera, hadapkan lurus, dan pastikan cahaya cukup.");
        return;
      }
      await onSidik(satu);
      setStatus("siap");
    } catch (e) {
      setStatus("siap");
      setPesan(pesanKamera(e));
    }
  };

  return (
    <div className="space-y-3" data-testid={testid}>
      <div className="relative overflow-hidden rounded-2xl bg-ink-900">
        <video
          ref={videoRef}
          data-testid={`${testid}-video`}
          playsInline
          muted
          /*
           * Gambar kamera dicerminkan seperti cermin: menoleh ke kanan terlihat
           * menoleh ke kanan juga di layar, sesuai kebiasaan orang bercermin.
           * Pencerminan hanya pada tampilan — sidik wajah tetap dihitung dari
           * gambar asli kamera, jadi pengenalannya tidak terpengaruh.
           */
          className="aspect-[4/3] w-full -scale-x-100 object-cover"
        />
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="h-[62%] w-[54%] rounded-[46%/56%] border-2 border-dashed border-white/70" />
        </div>
        {status === "memuat" ? (
          <p className="absolute inset-x-0 bottom-2 text-center text-[10.5px] font-semibold text-white/80">
            Menyiapkan kamera…
          </p>
        ) : null}
        {status === "mengambil" ? (
          <p
            data-testid={`${testid}-proses`}
            className="absolute inset-x-0 bottom-2 text-center text-[10.5px] font-semibold text-white"
          >
            Mengambil wajah…
          </p>
        ) : null}
      </div>

      {status === "galat" ? (
        <p data-testid={`${testid}-galat`} className="text-justify text-[10.5px] leading-relaxed text-rose-600">
          {pesan}
        </p>
      ) : pesan ? (
        <p data-testid={`${testid}-pesan`} className="text-justify text-[10.5px] leading-relaxed text-rose-600">
          {pesan}
        </p>
      ) : (
        <p className="text-justify text-[10px] leading-relaxed text-ink-600">
          Hadapkan wajah {nama} lurus ke kamera dengan cahaya cukup, lalu tekan tombol di bawah. Wajah diambil
          satu kali. Foto tidak disimpan — hanya sidik wajahnya.
        </p>
      )}

      <button
        type="button"
        data-testid={`${testid}-ambil`}
        disabled={status !== "siap"}
        onClick={() => void ambil()}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-persis-900 py-2.5 text-[11.5px] font-semibold text-white disabled:opacity-50"
      >
        <Icon name="eye" className="h-[15px] w-[15px]" />
        {status === "mengambil" ? "Mengambil…" : "Ambil & simpan wajah"}
      </button>
    </div>
  );
}
