/**
 * Logo kop berkas (PDF dan Excel).
 *
 * Tiga hal dikerjakan sekaligus di sini:
 *  1. berkas logo diambil sekali lalu disimpan di cache per alamat;
 *  2. gambarnya digambar ulang ke kanvas dan disimpan sebagai PNG, sehingga pustaka PDF
 *     selalu menerima PNG sungguhan — bukan WebP/JPEG yang salah jenis, yang membuat
 *     kopnya keluar sebagai kotak hitam;
 *  3. latar hitam yang menyatu dengan tepi gambar dibuang, jadi logo yang terlanjur
 *     berlatar hitam tetap tampil bersih di kop.
 *
 * Bila kanvas tidak tersedia (mis. lingkungan uji tanpa kanvas), berkas aslinya dipakai
 * apa adanya supaya kop tetap berjalan.
 */

export type LogoKop = {
  /** PNG siap sisip (data URL). */
  dataUrl: string;
  /** Lebar / tinggi asli gambar, supaya logo tidak tergencet jadi kotak. */
  rasio: number;
};

/** Sisi terpanjang gambar setelah diperkecil; cukup tajam untuk kop 46–56 pt. */
const SISI_MAKS = 200;
/** Batas kanal RGB yang dianggap hitam saat latar dibuang. */
const AMBANG_HITAM = 28;
/** Gambar yang tidak kunjung termuat tidak boleh menahan pembuatan berkas. */
const BATAS_MUAT = 1500;

const simpan = new Map<string, LogoKop | null>();

/** Mengosongkan cache — dipakai bila logo sekolah diganti. */
export function lupakanLogo() {
  simpan.clear();
}

const muatGambar = (alamat: string) =>
  new Promise<HTMLImageElement>((selesai, gagal) => {
    const gambar = new Image();
    let beres = false;
    const tutup = (lanjut: () => void) => {
      if (beres) return;
      beres = true;
      gambar.onload = null;
      gambar.onerror = null;
      lanjut();
    };
    gambar.onload = () => tutup(() => selesai(gambar));
    gambar.onerror = () => tutup(() => gagal(new Error("logo tidak bisa ditampilkan")));
    setTimeout(() => tutup(() => gagal(new Error("logo terlalu lama dimuat"))), BATAS_MUAT);
    gambar.src = alamat;
  });

/**
 * Membuang latar hitam yang menyentuh tepi gambar.
 *
 * Hanya piksel gelap yang tersambung ke tepi yang dihapus, sehingga garis atau tulisan
 * hitam di dalam logo (yang dikelilingi warna lain) tidak ikut hilang.
 */
export function buangLatarHitam(data: Uint8ClampedArray, lebar: number, tinggi: number) {
  const gelap = (n: number) => {
    const i = n * 4;
    return (
      data[i + 3] > 0 &&
      data[i] <= AMBANG_HITAM &&
      data[i + 1] <= AMBANG_HITAM &&
      data[i + 2] <= AMBANG_HITAM
    );
  };
  const dilihat = new Uint8Array(lebar * tinggi);
  const antre: number[] = [];
  const dorong = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= lebar || y >= tinggi) return;
    const n = y * lebar + x;
    if (dilihat[n] || !gelap(n)) return;
    dilihat[n] = 1;
    antre.push(n);
  };

  for (let x = 0; x < lebar; x += 1) {
    dorong(x, 0);
    dorong(x, tinggi - 1);
  }
  for (let y = 0; y < tinggi; y += 1) {
    dorong(0, y);
    dorong(lebar - 1, y);
  }

  while (antre.length > 0) {
    const n = antre.pop() as number;
    /* Piksel yang dibuang diberi transparan penuh. */
    data[n * 4 + 3] = 0;
    const x = n % lebar;
    const y = (n - x) / lebar;
    dorong(x - 1, y);
    dorong(x + 1, y);
    dorong(x, y - 1);
    dorong(x, y + 1);
  }
}

/** Menggambar ulang logo ke kanvas: PNG ukuran kecil, latar hitam tepi dibuang. */
function dariKanvas(gambar: HTMLImageElement): LogoKop | null {
  const lebarAsli = gambar.naturalWidth || gambar.width;
  const tinggiAsli = gambar.naturalHeight || gambar.height;
  if (!lebarAsli || !tinggiAsli) return null;

  const rasio = Math.min(6, Math.max(0.15, lebarAsli / tinggiAsli));
  const skala = Math.min(1, SISI_MAKS / Math.max(lebarAsli, tinggiAsli));
  const lebar = Math.max(1, Math.round(lebarAsli * skala));
  const tinggi = Math.max(1, Math.round(tinggiAsli * skala));

  const kanvas = document.createElement("canvas");
  kanvas.width = lebar;
  kanvas.height = tinggi;
  const konteks = kanvas.getContext("2d");
  if (!konteks) return null;

  konteks.drawImage(gambar, 0, 0, lebar, tinggi);
  try {
    const piksel = konteks.getImageData(0, 0, lebar, tinggi);
    buangLatarHitam(piksel.data, lebar, tinggi);
    konteks.putImageData(piksel, 0, 0);
  } catch {
    /* Kanvas menolak dibaca: pakai gambar apa adanya. */
  }

  const dataUrl = kanvas.toDataURL("image/png");
  if (!dataUrl.startsWith("data:image/png")) return null;
  return { dataUrl, rasio };
}

/** Isi berkas logo sebagai data URL — dipakai sebagai sumber gambar di semua lingkungan. */
const bacaDataUrl = (isi: Blob) =>
  new Promise<string>((selesai, gagal) => {
    const pembaca = new FileReader();
    pembaca.onload = () => selesai(String(pembaca.result));
    pembaca.onerror = () => gagal(new Error("logo gagal dibaca"));
    pembaca.readAsDataURL(isi);
  });

/**
 * Menyiapkan logo untuk kop berkas.
 *
 * Hasilnya `null` bila logonya tidak ada atau gagal dibaca — kopnya lalu dibuat dengan
 * tulisan saja, jadi laporan tidak pernah gagal hanya karena logo.
 */
export async function siapkanLogo(url?: string): Promise<LogoKop | null> {
  const alamat = (url ?? "").trim();
  if (!alamat) return null;
  const tersimpan = simpan.get(alamat);
  if (tersimpan !== undefined) return tersimpan;

  try {
    const jawab = await fetch(alamat, { credentials: "same-origin" });
    if (!jawab.ok) throw new Error("logo tidak terbaca");
    const isi = await jawab.blob();
    /*
     * Sumbernya data URL milik berkas itu sendiri: kanvas tidak menjadi "tercemar"
     * sehingga gambarnya tetap bisa dibaca dan disimpan sebagai PNG.
     */
    const asal = await bacaDataUrl(isi);
    const gambar = await muatGambar(asal).catch(() => null);
    const bisaDipakai = isi.type === "image/png" || isi.type === "image/jpeg";
    const hasil =
      (gambar ? dariKanvas(gambar) : null) ?? (bisaDipakai ? { dataUrl: asal, rasio: 1 } : null);
    simpan.set(alamat, hasil);
    return hasil;
  } catch {
    simpan.set(alamat, null);
    return null;
  }
}
