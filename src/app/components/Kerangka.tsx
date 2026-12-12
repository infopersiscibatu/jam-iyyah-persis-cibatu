/**
 * Kerangka isi (skeleton) yang tampil selama data halaman sedang dimuat.
 *
 * Bentuknya mengikuti susunan kartu aslinya supaya halaman tidak terasa kosong dan tidak
 * "melompat" saat data tiba. Dipakai portal wali (beranda) dan halaman pembayaran tagihan.
 * Pembaca layar hanya mendengar keterangan "Memuat…", batang-batangnya ditandai aria-hidden.
 */

/** Satu batang kerangka. Warnanya lembut dan mengikuti lebar kelas yang diberikan. */
export function Kerangka({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`block rounded-md bg-black/[0.08] ${className}`} />;
}

const dasar = "animate-pulse motion-reduce:animate-none";

/** Kerangka daftar tabel: baris judul kolom, lalu beberapa baris isi berfoto inisial. */
export function KerangkaTabel({
  baris = 6,
  kolom = 3,
  className = "",
}: {
  baris?: number;
  kolom?: number;
  className?: string;
}) {
  return (
    <div role="status" aria-busy="true" className={`${dasar} ${className}`}>
      <span className="sr-only">Memuat daftar…</span>
      <div className="flex items-center gap-3 border-b border-black/[0.06] pb-2">
        {Array.from({ length: Math.max(2, kolom) }).map((_, i) => (
          <Kerangka key={i} className={`h-2.5 ${i === 0 ? "w-24" : "flex-1"}`} />
        ))}
      </div>
      {Array.from({ length: Math.max(1, baris) }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 border-b border-black/[0.04] py-2.5 last:border-b-0">
          <span aria-hidden="true" className="h-7 w-7 shrink-0 rounded-full bg-black/[0.08]" />
          <div className="min-w-0 flex-1">
            <Kerangka className="h-2.5 w-2/3" />
            <Kerangka className="mt-1.5 h-2 w-1/3" />
          </div>
          <Kerangka className="h-2.5 w-16" />
        </div>
      ))}
    </div>
  );
}

/** Kerangka daftar ringkas satu kolom: label di kiri, nilai di kanan. */
export function KerangkaDaftar({
  baris = 4,
  className = "",
}: {
  baris?: number;
  className?: string;
}) {
  return (
    <div role="status" aria-busy="true" className={`${dasar} ${className}`}>
      <span className="sr-only">Memuat data…</span>
      <div className="divide-y divide-black/[0.04]">
        {Array.from({ length: Math.max(1, baris) }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <Kerangka className="h-3 w-1/2" />
              <Kerangka className="mt-1.5 h-2.5 w-1/3" />
            </div>
            <Kerangka className="h-3 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Kerangka isi kartu: beberapa baris teks di dalam kartu putih. */
export function KerangkaKartu({
  baris = 3,
  className = "",
}: {
  baris?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={`${dasar} rounded-2xl border border-black/[0.08] bg-white p-4 ${className}`}
    >
      <span className="sr-only">Memuat data…</span>
      <Kerangka className="h-2.5 w-24" />
      {Array.from({ length: Math.max(1, baris) }).map((_, i) => (
        <Kerangka key={i} className={`mt-2.5 h-2.5 ${i % 3 === 2 ? "w-8/12" : "w-full"}`} />
      ))}
    </div>
  );
}

/** Kerangka petak angka statistik. */
export function KerangkaStatistik({
  petak = 4,
  className = "",
}: {
  petak?: number;
  className?: string;
}) {
  return (
    <div role="status" aria-busy="true" className={`${dasar} ${className}`}>
      <span className="sr-only">Memuat statistik…</span>
      <div className="grid grid-cols-2 gap-2.5">
        {Array.from({ length: Math.max(2, petak) }).map((_, i) => (
          <div key={i} className="rounded-2xl border border-black/[0.08] bg-white p-3.5">
            <Kerangka className="h-2.5 w-20" />
            <Kerangka className="mt-2 h-5 w-16" />
            <Kerangka className="mt-1.5 h-2 w-24" />
          </div>
        ))}
      </div>
      <div className="mt-3 rounded-2xl border border-black/[0.08] bg-white p-4">
        <Kerangka className="h-2.5 w-32" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="mt-3">
            <div className="flex items-center justify-between gap-3">
              <Kerangka className="h-2.5 w-24" />
              <Kerangka className="h-2.5 w-10" />
            </div>
            <Kerangka className="mt-1.5 h-2 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Kerangka teks bacaan: judul, beberapa paragraf, dan satu blok gambar. */
export function KerangkaTeks({
  baris = 6,
  className = "",
}: {
  baris?: number;
  className?: string;
}) {
  return (
    <div role="status" aria-busy="true" className={`${dasar} ${className}`}>
      <span className="sr-only">Memuat bacaan…</span>
      <Kerangka className="h-5 w-3/4" />
      <Kerangka className="mt-2 h-3 w-1/3" />
      <Kerangka className="mt-4 h-40 w-full rounded-2xl" />
      {Array.from({ length: Math.max(2, baris) }).map((_, i) => (
        <Kerangka key={i} className={`mt-2.5 h-2.5 ${i % 4 === 3 ? "w-7/12" : "w-full"}`} />
      ))}
    </div>
  );
}

/** Kerangka beranda portal wali: sapaan, kartu utama, menu cepat, dua kartu ringkas. */
export function KerangkaPortal() {
  return (
    <div
      data-testid="wali-memuat"
      role="status"
      aria-busy="true"
      className="mx-auto w-full max-w-[620px] animate-pulse px-4 pt-4 motion-reduce:animate-none lg:max-w-[1160px] lg:px-7"
    >
      <span className="sr-only">Memuat data portal wali…</span>

      {/* Tanggal + sapaan */}
      <Kerangka className="h-2.5 w-28" />
      <Kerangka className="mt-2 h-5 w-40" />
      <Kerangka className="mt-1.5 h-5 w-32" />

      {/* Kartu utama hijau */}
      <section className="mt-4 rounded-[20px] bg-persis-900 px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <span aria-hidden="true" className="block h-3.5 w-28 rounded-md bg-white/25" />
            <span aria-hidden="true" className="mt-1.5 block h-3.5 w-20 rounded-md bg-white/25" />
            <span aria-hidden="true" className="mt-3 block h-8 w-28 rounded-full bg-gold-300/50" />
          </div>
          <div className="shrink-0 text-center">
            <span aria-hidden="true" className="mx-auto block h-[74px] w-[74px] rounded-full bg-white/20" />
            <Kerangka className="mx-auto mt-1.5 h-2 w-16 bg-white/25" />
          </div>
        </div>
      </section>

      {/* Judul menu cepat + empat petak */}
      <div className="mt-5 flex items-center justify-between">
        <Kerangka className="h-3 w-28" />
        <Kerangka className="h-2 w-16" />
      </div>
      <div className="mt-2.5 grid grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-[16px] border border-line bg-white p-2">
            <span aria-hidden="true" className="block h-7 w-7 rounded-[10px] bg-black/[0.08]" />
            <Kerangka className="mt-1.5 h-2 w-3/4" />
          </div>
        ))}
      </div>

      {/* Keterangan singkat */}
      <div className="mt-4 flex items-start gap-2 border-t border-line pt-3">
        <span aria-hidden="true" className="mt-[1px] h-[15px] w-[15px] shrink-0 rounded-full bg-black/[0.08]" />
        <div className="min-w-0 flex-1">
          <Kerangka className="h-2.5 w-full" />
          <Kerangka className="mt-1.5 h-2.5 w-2/3" />
        </div>
      </div>

      {/* Dua kartu ringkas */}
      <div className="mt-5 flex items-center justify-between">
        <Kerangka className="h-3 w-36" />
        <span aria-hidden="true" className="h-4 w-4 rounded bg-black/[0.08]" />
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        {["bg-pastelgold/70", "bg-mint-100/80"].map((warna) => (
          <div key={warna} className={`rounded-[18px] p-3 ${warna}`}>
            <span aria-hidden="true" className="block h-[17px] w-[17px] rounded bg-black/[0.08]" />
            <Kerangka className="mt-2.5 h-3 w-3/4" />
            <Kerangka className="mt-1.5 h-2 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Kerangka halaman pembayaran: rincian tagihan, cara pembayaran, langkah, tombol bayar. */
export function KerangkaBayar() {
  return (
    <div
      data-testid="bayar-memuat"
      role="status"
      aria-busy="true"
      className="mt-4 animate-pulse motion-reduce:animate-none"
    >
      <span className="sr-only">Memuat rincian tagihan dan cara pembayaran…</span>

      {/* Rincian tagihan yang dibayar */}
      <div className="rounded-2xl border border-black/[0.08] border-l-[3px] border-l-gold-500 bg-white p-4">
        <Kerangka className="h-2.5 w-24" />
        <Kerangka className="mt-2 h-2.5 w-40" />
        {[0, 1].map((i) => (
          <div key={i} className="mt-3 flex items-start justify-between gap-3 border-t border-black/[0.06] pt-2.5">
            <div className="min-w-0 flex-1">
              <Kerangka className="h-3 w-32" />
              <Kerangka className="mt-1.5 h-2.5 w-24" />
            </div>
            <Kerangka className="h-3 w-16" />
          </div>
        ))}
        <div className="mt-2 flex items-center justify-between border-t border-black/[0.06] pt-3">
          <Kerangka className="h-2.5 w-20" />
          <Kerangka className="h-4 w-24" />
        </div>
      </div>

      {/* Cara pembayaran */}
      <Kerangka className="mt-6 h-3 w-32" />
      <div className="mt-3 space-y-2.5">
        {[0, 1].map((i) => (
          <div key={i} className="flex items-start gap-3 rounded-2xl border border-black/[0.08] bg-white p-3.5">
            <span aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 rounded-full bg-black/[0.08]" />
            <div className="min-w-0 flex-1">
              <Kerangka className="h-3 w-28" />
              <Kerangka className="mt-1.5 h-2.5 w-40" />
            </div>
          </div>
        ))}
      </div>

      {/* Langkah pembayaran */}
      <div className="mt-3 rounded-2xl border border-black/[0.08] border-l-[3px] border-l-gold-500 bg-white p-4">
        <Kerangka className="h-2.5 w-28" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="mt-2.5 flex gap-2.5">
            <span aria-hidden="true" className="mt-[1px] h-4 w-4 shrink-0 rounded-full bg-black/[0.08]" />
            <div className="min-w-0 flex-1">
              <Kerangka className={`h-2.5 ${i === 2 ? "w-8/12" : "w-full"}`} />
            </div>
          </div>
        ))}
      </div>

      {/* Kolom bukti transfer */}
      <div className="mt-3 rounded-2xl border border-black/[0.08] bg-white p-4">
        <Kerangka className="h-2.5 w-32" />
        <Kerangka className="mt-2.5 h-9 w-36 rounded-full" />
        <Kerangka className="mt-2 h-2.5 w-full" />
      </div>

      {/* Tombol Sudah Bayar */}
      <div className="mt-4 rounded-full bg-persis-900/15 py-3.5">
        <span aria-hidden="true" className="mx-auto block h-3 w-28 rounded-md bg-white/60" />
      </div>
    </div>
  );
}
