import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icons";
import { bacaSidik, bukaKamera, muatWajah, pesanKamera, rataSidik, tutupKamera } from "../../lib/wajah";

/**
 * Perekam wajah untuk menyimpan wajah dosen/staf di panel Admin Kampus.
 *
 * Kamera dinyalakan, wajah diambil tiga kali (jarak ±0,7 detik), lalu sidiknya
 * dirata-rata dan dikirim ke server. Foto tidak disimpan — hanya angka sidik wajah.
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
  const [jepretan, setJepretan] = useState(0);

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
    setJepretan(0);
    const kumpulan: number[][] = [];
    try {
      for (let i = 0; i < 3; i += 1) {
        const sidik = await bacaSidik(video);
        if (sidik) {
          kumpulan.push(sidik);
          setJepretan(kumpulan.length);
        }
        if (i < 2) await new Promise((r) => setTimeout(r, 700));
      }
      const rata = rataSidik(kumpulan);
      if (!rata) {
        setStatus("siap");
        setPesan("Wajah belum terbaca. Dekatkan wajah ke kamera, hadapkan lurus, dan pastikan cahaya cukup.");
        return;
      }
      await onSidik(rata);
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
          className="aspect-[4/3] w-full object-cover"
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
            Merekam wajah… {jepretan}/3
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
          Hadapkan wajah {nama} lurus ke kamera dengan cahaya cukup. Wajah diambil tiga kali agar pengenalan
          saat absensi lebih tepat. Foto tidak disimpan — hanya sidik wajahnya.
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
        {status === "mengambil" ? "Merekam…" : "Ambil & simpan wajah"}
      </button>
    </div>
  );
}
