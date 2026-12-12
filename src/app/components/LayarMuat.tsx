/**
 * Kerangka halaman (skeleton) selama data situs dimuat.
 *
 * Sebelumnya pengunjung melihat layar hijau berlogo dengan tulisan "Memuat Data".
 * Sekarang yang tampil adalah bentuk halaman yang sedang disiapkan — kepala situs,
 * kartu utama, baris menu, daftar kabar, dan navigasi bawah — sebagai blok abu-abu
 * yang berdenyut. Begitu data tiba, kerangka ini ditutup dan halaman aslinya sudah
 * lengkap, jadi peralihan terasa seperti halaman yang "terisi", bukan berpindah layar.
 *
 * Bentuknya sengaja sama dengan kerangka di src/routes/__root.tsx dan
 * src/routes/index.tsx supaya tidak ada kedipan saat aplikasi mulai berjalan.
 */
export default function LayarMuat() {
  return (
    <div
      data-testid="layar-muat"
      role="status"
      aria-live="polite"
      aria-label="Memuat data situs"
      className="fixed inset-0 z-[80] flex flex-col overflow-hidden bg-page"
    >
      {/* Kepala situs: lambang, nama lembaga, dan tombol notifikasi. */}
      <div className="animate-pulse shrink-0 bg-persis-900">
        <div className="mx-auto flex w-full max-w-[620px] lg:max-w-[1160px] items-center gap-3 px-5 py-3">
          <span className="h-10 w-10 shrink-0 rounded-full bg-white/15" />
          <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <span className="block h-2 w-24 rounded bg-white/15" />
            <span className="block h-3.5 w-36 rounded bg-white/25" />
            <span className="block h-2 w-20 rounded bg-white/15" />
          </div>
          <span className="h-10 w-10 shrink-0 rounded-full bg-white/15" />
        </div>
      </div>

      {/* Isi halaman: sapaan, kartu utama, menu jenjang, kabar, dan galeri. */}
      <div className="animate-pulse mx-auto w-full max-w-[620px] lg:max-w-[1160px] flex-1 overflow-hidden px-5 pt-4">
        <div className="space-y-2">
          <span className="block h-2.5 w-24 rounded bg-black/[0.06]" />
          <span className="block h-3.5 w-44 rounded bg-black/[0.08]" />
        </div>

        {/* Kartu utama (carousel beranda). */}
        <div className="relative mt-3.5 h-[168px] overflow-hidden rounded-[18px] bg-black/[0.07]">
          <span className="absolute inset-x-4 bottom-4 block space-y-2">
            <span className="block h-3 w-3/4 rounded bg-white/70" />
            <span className="block h-2 w-1/3 rounded bg-white/45" />
          </span>
        </div>

        {/* Baris menu jenjang pendidikan. */}
        <div className="mt-3.5 grid grid-cols-4 gap-2">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="block h-[74px] rounded-xl bg-black/[0.06]" />
          ))}
        </div>

        {/* Judul bagian + daftar kabar. */}
        <div className="mt-5 flex items-center justify-between">
          <span className="block h-3 w-28 rounded bg-black/[0.08]" />
          <span className="block h-2.5 w-14 rounded bg-black/[0.06]" />
        </div>
        <div className="mt-2.5 space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-2.5">
              <span className="h-14 w-[72px] shrink-0 rounded-lg bg-black/[0.07]" />
              <span className="flex-1 space-y-2">
                <span className="block h-2.5 w-full rounded bg-black/[0.07]" />
                <span className="block h-2.5 w-2/3 rounded bg-black/[0.06]" />
              </span>
            </div>
          ))}
        </div>

        {/* Judul bagian + kisi dokumentasi. */}
        <div className="mt-5 flex items-center justify-between">
          <span className="block h-3 w-24 rounded bg-black/[0.08]" />
          <span className="block h-2.5 w-14 rounded bg-black/[0.06]" />
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="block h-[104px] rounded-xl bg-black/[0.07]" />
          ))}
        </div>
      </div>

      {/* Navigasi bawah: satu menu aktif berbentuk pil, sisanya bulat. */}
      <div className="shrink-0 px-4 pt-2 pb-[max(0.9rem,env(safe-area-inset-bottom))]">
        <div className="animate-pulse mx-auto flex h-[68px] w-full max-w-[430px] items-center justify-between gap-2 rounded-[26px] border border-line bg-white px-3">
          <span className="block h-9 w-[86px] rounded-full bg-black/[0.08]" />
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="block h-9 w-9 rounded-full bg-black/[0.06]" />
          ))}
        </div>
      </div>
    </div>
  );
}
