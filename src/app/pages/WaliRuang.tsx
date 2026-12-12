import { Icon } from "../components/Icons";
import { identitas } from "../data/content";
import { rupiah } from "../lib/format";
import { useIstilah } from "../lib/istilah";
import type { DataWali } from "../lib/waliPortal";

/**
 * Tampilan baru portal wali santri (ruang siswa).
 *
 * Susunannya mengikuti rancangan rujukan: kepala situs terang, sapaan, kartu utama
 * hijau tua dengan cincin kemajuan, petak menu cepat, satu baris keterangan, lalu
 * dua kartu "Berikutnya untukmu". Isi kartu diambil dari data yang sudah ada di
 * portal (tagihan, nilai, tahfidz) — tidak ada menu baru yang ditambahkan.
 */

/** Tanggal hari ini, mis. "Senin, 8 Desember 2025". */
export function tanggalHariIni(): string {
  return new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Kepala situs portal: lambang, nama lembaga, penanda "Ruang siswa", lonceng, dan avatar. */
export function KepalaWali({
  foto,
  inisial,
  onNotifikasi,
  onProfil,
}: {
  foto?: string;
  inisial?: string;
  onNotifikasi?: () => void;
  onProfil?: () => void;
}) {
  /* Nama ringkas untuk kepala situs: "PERSIS" + kota cabang, mis. "PERSIS Cibatu". */
  const kota = identitas.wilayah.split(/[–—-]/)[0]?.trim();
  const merek = kota ? `PERSIS ${kota}` : identitas.nama;
  /* Penyebutan ruang dan profil mengikuti jenjang unit: "Ruang Siswa"/"Ruang Mahasiswa". */
  const istilah = useIstilah();

  return (
    <header className="sticky top-0 z-40 w-full bg-persis-900 shadow-[0_1px_0_0_rgba(255,255,255,0.08)] lg:hidden">
      <div className="mx-auto flex w-full max-w-[620px] lg:max-w-[1160px] items-center gap-2 px-4 py-2.5">
        <img
          src={identitas.logo}
          alt="Logo PC PERSIS Cibatu"
          className="h-8 w-8 shrink-0 object-contain"
          draggable={false}
        />
        <span className="font-header min-w-0 truncate text-[14.5px] font-extrabold tracking-[-0.01em] text-white">
          {merek}
        </span>
        <span className="mx-0.5 h-4 w-px shrink-0 bg-white/20" />
        <span className="shrink-0 text-[9.5px] font-semibold tracking-[0.14em] text-gold-300 uppercase">
          {istilah.ruang}
        </span>

        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          {onNotifikasi ? (
            <button
              type="button"
              onClick={onNotifikasi}
              aria-label="Notifikasi"
              className="grid h-9 w-9 place-items-center rounded-full text-white/90 transition hover:bg-white/10 active:scale-95"
            >
              <Icon name="bell" className="h-[19px] w-[19px]" />
            </button>
          ) : null}
          {onProfil ? (
            <button
              type="button"
              onClick={onProfil}
              aria-label={istilah.profilPeserta}
              className="grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-white/25 bg-white/10 transition active:scale-95"
            >
              {foto ? (
                <img src={foto} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="font-header text-[11px] font-extrabold text-white">{inisial || "?"}</span>
              )}
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}

/** Cincin kemajuan pada kartu utama. */
function Cincin({ persen }: { persen: number }) {
  const jari = 30;
  const keliling = 2 * Math.PI * jari;
  return (
    <span className="relative grid h-[84px] w-[84px] shrink-0 place-items-center">
      <svg viewBox="0 0 72 72" className="h-[84px] w-[84px] -rotate-90" aria-hidden="true">
        <circle cx="36" cy="36" r={jari} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="3.5" />
        <circle
          cx="36"
          cy="36"
          r={jari}
          fill="none"
          stroke="#ecd27f"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={keliling}
          strokeDashoffset={keliling - (keliling * persen) / 100}
        />
      </svg>
      <span className="font-header absolute text-[15px] font-extrabold text-white">{persen}%</span>
    </span>
  );
}

/** Satu petak menu cepat. */
function Petak({
  ikon,
  label,
  warna,
  onClick,
  jumlah,
}: {
  ikon: string;
  label: string;
  warna: string;
  onClick: () => void;
  jumlah?: number;
}) {
  return (
    <button type="button" onClick={onClick} className="flex flex-col items-center gap-1.5 transition active:scale-95">
      <span className={`relative grid h-[52px] w-[52px] place-items-center rounded-[16px] ${warna}`}>
        <Icon name={ikon} className="h-[21px] w-[21px]" />
        {jumlah ? (
          <span className="absolute -top-1 -right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-persis-900 px-1 text-[9px] font-extrabold text-white">
            {jumlah > 9 ? "9+" : jumlah}
          </span>
        ) : null}
      </span>
      <span className="text-[10.5px] font-semibold text-ink-700">{label}</span>
    </button>
  );
}

/**
 * Bagian pembuka ruang siswa: sapaan, kartu utama, menu cepat, keterangan singkat,
 * dan dua kartu "Berikutnya untukmu".
 */
export function BerandaWali({
  data,
  onPilih,
  onBayar,
  onProfil,
}: {
  data: DataWali;
  onPilih: (t: "nilai" | "tagihan" | "tahfidz") => void;
  onBayar: () => void;
  /** Membuka rincian profil santri. */
  onProfil: () => void;
}) {
  const namaDepan = (data.santri.nama || "").trim().split(/\s+/)[0] || "Ananda";
  const belum = data.tagihan.filter((t) => t.status === "belum");
  const totalBelum = data.ringkasan.belum.nominal;
  const totalLunas = data.ringkasan.lunas.nominal;
  const semua = totalLunas + totalBelum;
  const persen = semua > 0 ? Math.round((totalLunas / semua) * 100) : 100;

  const tagihanTerdekat = [...belum].sort((a, b) => (a.jatuhTempo ?? "9999").localeCompare(b.jatuhTempo ?? "9999"))[0];
  const nilaiTerbaru = data.nilai[0];
  const setoranTerakhir = data.tahfidz.setoran[0];

  const keterangan =
    belum.length > 0
      ? `Ada ${belum.length} tagihan yang belum lunas${data.ringkasan.bulanBelum > 0 ? `, ${data.ringkasan.bulanBelum} di antaranya tagihan bulanan` : ""}. Buka menu Tagihan untuk melihat rinciannya.`
      : "Tidak ada tagihan yang menunggu pembayaran. Terima kasih atas ketertiban pembayarannya.";

  return (
    <>
      <p className="text-[10.5px] font-medium text-ink-400">{tanggalHariIni()}</p>
      <h1 className="font-header mt-1 text-[20px] leading-[1.2] font-extrabold text-ink-900">
        Halo, {namaDepan}.
        <br />
        Yuk, mulai belajar.
      </h1>

      {/* Kartu utama: kemajuan pembayaran ananda. */}
      <section className="mt-3.5 rounded-[20px] bg-persis-900 px-4 py-4 text-white">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-header text-[13.5px] leading-snug font-extrabold">
              Langkah kecil,
              <br />
              ilmu baru.
            </p>
            <button
              type="button"
              onClick={onBayar}
              data-testid="wali-hero-tagihan"
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-gold-300 px-3.5 py-2 text-[11px] font-bold text-persis-950 transition active:scale-95"
            >
              Lihat tagihan
              <Icon name="arrow-right" className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="text-center">
            <Cincin persen={persen} />
            <p className="mt-1 text-[9.5px] font-medium text-white/70">
              {belum.length > 0 ? `${belum.length} tagihan menunggu` : "Tagihan lunas"}
            </p>
          </div>
        </div>
      </section>

      {/* Menu cepat: hanya menuju bagian yang memang ada di portal ini. */}
      <div className="mt-5 flex items-center justify-between">
        <h2 className="font-header text-[13px] font-extrabold text-ink-900">Mau lihat apa?</h2>
        <span className="text-[10px] font-medium text-ink-400">Menu cepat</span>
      </div>
      <div className="mt-2.5 grid grid-cols-4 gap-2">
        <Petak
          ikon="clipboard"
          label="Nilai"
          warna="bg-pastel-green text-persis-800"
          onClick={() => onPilih("nilai")}
        />
        <Petak
          ikon="wallet"
          label="Tagihan"
          warna="bg-pastelgold text-gold-700"
          onClick={() => onPilih("tagihan")}
          jumlah={belum.length}
        />
        <Petak
          ikon="book-open"
          label="Tahfidz"
          warna="bg-pastelrose text-rose-700"
          onClick={() => onPilih("tahfidz")}
        />
        <Petak ikon="user" label="Profil" warna="bg-cream-100 text-persis-900" onClick={onProfil} />
      </div>

      {/* Keterangan singkat keadaan tagihan. */}
      <div className="mt-4 flex items-start gap-2 border-t border-line pt-3">
        <Icon name="info" className="mt-[1px] h-[15px] w-[15px] shrink-0 text-ink-400" />
        <p className="text-[10.5px] leading-relaxed text-ink-600">{keterangan}</p>
      </div>

      {/* Dua kartu ringkas berwarna lembut. */}
      <div className="mt-5 flex items-center justify-between">
        <h2 className="font-header text-[13px] font-extrabold text-ink-900">Berikutnya untukmu</h2>
        <Icon name="clock" className="h-4 w-4 text-ink-400" />
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onBayar}
          data-testid="wali-ringkas-tagihan"
          className="rounded-[18px] bg-pastelgold p-3 text-left transition active:scale-[0.98]"
        >
          <Icon name="wallet" className="h-[17px] w-[17px] text-gold-700" />
          <p className="font-header mt-2.5 text-[12px] leading-snug font-extrabold text-persis-950">
            {belum.length > 0 ? rupiah(totalBelum) : "Tidak ada tagihan"}
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-ink-600">
            {belum.length === 0
              ? "Semua tagihan sudah lunas."
              : tagihanTerdekat?.jatuhTempo
                ? `Jatuh tempo ${new Date(`${tagihanTerdekat.jatuhTempo}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long" })}`
                : `${belum.length} tagihan belum dibayar`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onPilih("nilai")}
          data-testid="wali-ringkas-nilai"
          className="rounded-[18px] bg-mint-100 p-3 text-left transition active:scale-[0.98]"
        >
          <Icon name="clipboard" className="h-[17px] w-[17px] text-persis-800" />
          <p className="font-header mt-2.5 text-[12px] leading-snug font-extrabold text-persis-950">
            {nilaiTerbaru ? nilaiTerbaru.mapel : data.nilai.length === 0 ? "Nilai belum terbit" : `${data.nilai.length} nilai`}
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-ink-600">
            {nilaiTerbaru
              ? `Nilai ${nilaiTerbaru.nilai.toLocaleString("id-ID")}${nilaiTerbaru.predikat ? ` · predikat ${nilaiTerbaru.predikat}` : ""}`
              : setoranTerakhir
                ? `Setoran terakhir: ${setoranTerakhir.materi}`
                : "Nilai dan setoran tahfidz tampil di sini setelah diterbitkan."}
          </p>
        </button>
      </div>
    </>
  );
}

/** Judul bagian pada tab selain profil. */
export function JudulWali({ judul, keterangan }: { judul: string; keterangan: string }) {
  return (
    <div className="mb-1">
      <h1 className="font-header text-[17px] font-extrabold text-ink-900">{judul}</h1>
      <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-600">{keterangan}</p>
    </div>
  );
}
