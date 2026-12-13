/**
 * Deteksi wajah di peramban untuk absensi kampus.
 *
 * Pustaka pengenal wajah (face-api + TensorFlow) dimuat sebagai skrip biasa dari
 * /vendor/face-api.min.js, dan modelnya dari /models. Jadi halaman tidak menambah
 * beban awal situs: baru diunduh saat kamera dipakai.
 *
 * Sidik wajah berupa 128 angka. Yang dikirim ke server hanya angka itu — bukan foto.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type FaceApi = any;

const SUMBER_PUSTAKA = "/vendor/face-api.min.js";
const SUMBER_MODEL = "/models";

let janjiPustaka: Promise<FaceApi> | null = null;

/** Muat skrip deteksi wajah sekali saja; panggilan berikutnya memakai yang sudah ada. */
function muatSkrip(): Promise<void> {
  const sudah = (window as any).faceapi;
  if (sudah) return Promise.resolve();
  return new Promise((selesai, gagal) => {
    const lama = document.querySelector<HTMLScriptElement>("script[data-face-api]");
    if (lama) {
      lama.addEventListener("load", () => selesai());
      lama.addEventListener("error", () => gagal(new Error("Pustaka deteksi wajah gagal dimuat.")));
      if ((window as any).faceapi) selesai();
      return;
    }
    const skrip = document.createElement("script");
    skrip.src = SUMBER_PUSTAKA;
    skrip.async = true;
    skrip.dataset.faceApi = "1";
    skrip.onload = () => selesai();
    skrip.onerror = () => gagal(new Error("Pustaka deteksi wajah gagal dimuat."));
    document.head.appendChild(skrip);
  });
}

/** Pustaka + model siap dipakai. Sekali dimuat, pemakaian berikutnya cepat. */
export function muatWajah(): Promise<FaceApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Deteksi wajah hanya berjalan di peramban."));
  }
  if (!janjiPustaka) {
    janjiPustaka = (async () => {
      await muatSkrip();
      const api = (window as any).faceapi;
      if (!api) throw new Error("Pustaka deteksi wajah tidak tersedia.");
      await Promise.all([
        api.nets.tinyFaceDetector.loadFromUri(SUMBER_MODEL),
        api.nets.faceLandmark68TinyNet.loadFromUri(SUMBER_MODEL),
        api.nets.faceRecognitionNet.loadFromUri(SUMBER_MODEL),
      ]);
      return api;
    })().catch((e) => {
      janjiPustaka = null;
      throw e;
    });
  }
  return janjiPustaka;
}

/** Pesan ramah untuk kegagalan kamera. */
export function pesanKamera(e: unknown): string {
  const teks = e instanceof Error ? e.message : String(e ?? "");
  if (/NotAllowed|Permission|denied/i.test(teks)) {
    return "Izin kamera ditolak. Izinkan akses kamera pada peramban, lalu muat ulang halaman.";
  }
  if (/NotFound|Requested device|no camera|tidak ditemukan/i.test(teks)) {
    return "Kamera tidak ditemukan pada perangkat ini.";
  }
  if (/NotReadable|TrackStart|Could not start/i.test(teks)) {
    return "Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu lalu coba lagi.";
  }
  return teks || "Kamera tidak bisa dibuka.";
}

/** Nyalakan kamera depan dan tampilkan pada elemen video. */
export async function bukaKamera(video: HTMLVideoElement): Promise<MediaStream> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    throw new Error("Peramban ini tidak mendukung akses kamera.");
  }
  if (!window.isSecureContext) {
    throw new Error("Kamera hanya bisa dipakai pada alamat https.");
  }
  const aliran = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 540 } },
    audio: false,
  });
  video.srcObject = aliran;
  video.muted = true;
  video.playsInline = true;
  await video.play().catch(() => undefined);
  /* Tunggu sampai ukuran gambar benar-benar terbaca agar deteksi tidak gagal. */
  for (let i = 0; i < 40; i += 1) {
    if (video.videoWidth > 0 && video.readyState >= 2) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  return aliran;
}

/** Matikan kamera dan lepaskan dari elemen video. */
export function tutupKamera(aliran: MediaStream | null) {
  aliran?.getTracks().forEach((t) => t.stop());
}

/**
 * Ambil sidik wajah (128 angka) dari gambar video. Hasil null bila tidak ada wajah —
 * mis. wajah terlalu jauh, gelap, atau tidak menghadap kamera.
 */
export async function bacaSidik(video: HTMLVideoElement): Promise<number[] | null> {
  if (!video || video.videoWidth === 0) return null;
  const api = await muatWajah();
  const hasil = await api
    .detectSingleFace(
      video,
      new api.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.45 }),
    )
    .withFaceLandmarks(true)
    .withFaceDescriptor();
  if (!hasil?.descriptor) return null;
  const angka = Array.from(hasil.descriptor as Float32Array).map((x) => Number(x));
  return angka.length === 128 ? angka : null;
}

/** Rata-rata beberapa jepretan supaya sidik wajah lebih tahan pencahayaan berbeda. */
export function rataSidik(daftar: number[][]): number[] | null {
  const sah = daftar.filter((d) => Array.isArray(d) && d.length === 128);
  if (sah.length === 0) return null;
  const hasil = new Array(128).fill(0);
  for (const d of sah) for (let i = 0; i < 128; i += 1) hasil[i] += d[i] / sah.length;
  return hasil.map((x) => Number(x.toFixed(6)));
}

/** Jarak dua sidik wajah; makin kecil makin mirip (0 = sama). */
export function jarakSidik(a: number[], b: number[]): number {
  if (a.length !== b.length) return Number.POSITIVE_INFINITY;
  let total = 0;
  for (let i = 0; i < a.length; i += 1) {
    const selisih = a[i] - b[i];
    total += selisih * selisih;
  }
  return Math.sqrt(total);
}
