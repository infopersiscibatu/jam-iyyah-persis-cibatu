import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "../components/Icons";
import PilihNama from "../components/PilihNama";
import { KerangkaDaftar } from "../components/Kerangka";
import {
  ambilAbsensiKampus,
  catatAbsensi,
  type AbsensiHariIni,
  type JawabanAbsen,
  type ModeAbsensi,
  type RingkasanAbsensi,
} from "../lib/absensiKampus";
import { labelPeran } from "../lib/absensiPeran";

/**
 * Halaman absensi kampus (#/absensi/kampus).
 *
 * Tanpa kamera dan tanpa pengenalan wajah. Petugas memilih nama pada dua pilihan —
 * dosen dan staf, boleh salah satu atau keduanya — menentukan mode kehadiran
 * (offline = hadir di kampus, online = hadir daring), lalu menekan Absen. Nama yang
 * terdaftar sebagai dosen sekaligus staf otomatis terisi pada kedua kolom.
 */
const tanggalPanjang = (nilai: string | null) => {
  if (!nilai) return "";
  const tanggal = new Date(`${nilai}T00:00:00`);
  if (Number.isNaN(tanggal.getTime())) return nilai;
  return tanggal.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
};

/** Label ringkas sebuah catatan: nama + peran + jam. */
const labelCatatan = (c: { nama: string; jenis: string; jam: string }) =>
  `${c.nama} (${labelPeran(c.jenis)}, ${c.jam} WIB)`;

export default function HalamanAbsensiKampus({ onBeranda }: { onBeranda?: () => void }) {
  const [ringkas, setRingkas] = useState<RingkasanAbsensi | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galatMuat, setGalatMuat] = useState<string | null>(null);

  const [dosenId, setDosenId] = useState("");
  const [stafId, setStafId] = useState("");
  /** Kolom yang terisi otomatis karena namanya juga terdaftar di daftar seberang. */
  const [otomatis, setOtomatis] = useState<"dosen" | "staf" | null>(null);
  const [mode, setMode] = useState<ModeAbsensi>("offline");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [hasil, setHasil] = useState<JawabanAbsen | null>(null);

  const muatRingkas = useCallback(async () => {
    try {
      const jawab = await ambilAbsensiKampus();
      setRingkas(jawab);
      setGalatMuat(null);
    } catch (e) {
      setGalatMuat(e instanceof Error ? e.message : "Absensi kampus belum bisa dimuat.");
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    void muatRingkas();
  }, [muatRingkas]);

  const hadir = ringkas?.hariIni ?? [];
  const jumlahDosen = ringkas?.terdaftar.dosen ?? 0;
  const jumlahStaf = ringkas?.terdaftar.staf ?? 0;
  const kosong = !memuat && jumlahDosen === 0 && jumlahStaf === 0;

  /** Nama yang muncul lebih dari sekali hari ini: dosen sekaligus staf. */
  const adaGanda = useMemo(() => {
    const nama = hadir.map((h) => h.nama.trim().toLowerCase());
    return nama.some((n, i) => nama.indexOf(n) !== i);
  }, [hadir]);

  /**
   * Pilih nama pada kolom dosen. Bila orangnya juga terdaftar sebagai staf, kolom staf
   * langsung terisi — satu kali absen mengisi kedua kolom pada rekap. Pilihan yang
   * tidak punya pasangan membersihkan isian otomatis sebelumnya.
   */
  const pilihDosen = (id: string) => {
    setDosenId(id);
    const kembar = (ringkas?.dosen ?? []).find((o) => o.id === id)?.kembarStaf ?? null;
    /* Menekan kolom dosen berarti isian otomatis pada kolom dosen sudah selesai. */
    let berikut = otomatis === "dosen" ? null : otomatis;
    if (kembar) {
      setStafId(kembar);
      berikut = "staf";
    } else if (berikut === "staf") {
      setStafId("");
      berikut = null;
    }
    setOtomatis(berikut);
  };

  /** Sebaliknya: memilih staf yang juga dosen langsung mengisi kolom dosen. */
  const pilihStaf = (id: string) => {
    setStafId(id);
    const kembar = (ringkas?.staf ?? []).find((o) => o.id === id)?.kembarDosen ?? null;
    let berikut = otomatis === "staf" ? null : otomatis;
    if (kembar) {
      setDosenId(kembar);
      berikut = "dosen";
    } else if (berikut === "dosen") {
      setDosenId("");
      berikut = null;
    }
    setOtomatis(berikut);
  };

  const kirim = async () => {
    setGalat(null);
    if (!dosenId && !stafId) {
      setGalat("Pilih dulu nama dosen atau staf yang hadir.");
      return;
    }
    setSibuk(true);
    try {
      const jawab = await catatAbsensi({ dosenId: dosenId || null, stafId: stafId || null, mode });
      setHasil(jawab);
      setRingkas((r) => (r ? { ...r, hariIni: jawab.hariIni as AbsensiHariIni[] } : r));
      setDosenId("");
      setStafId("");
      setOtomatis(null);
      void muatRingkas();
    } catch (e) {
      setGalat(e instanceof Error ? e.message : "Absensi belum bisa dicatat.");
    } finally {
      setSibuk(false);
    }
  };

  return (
    <main data-testid="absensi-kampus" className="min-h-dvh bg-cream-50 pb-10">
      <header className="bg-persis-900 px-4 pt-4 pb-6 text-white">
        <div className="mx-auto flex w-full max-w-[860px] items-start justify-between gap-3 lg:max-w-[900px]">
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-[0.18em] text-white/70 uppercase">Absensi</p>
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

      <div className="mx-auto w-full max-w-[860px] px-4 lg:max-w-[900px]">
        <section className="-mt-3 rounded-2xl border border-black/[0.08] bg-white p-4 shadow-[0_16px_40px_-30px_rgba(7,41,26,0.6)]">
          <h2 className="font-header text-[13.5px] font-extrabold text-ink-900">Pilih yang hadir</h2>
          <p className="mt-1 text-[10.5px] leading-relaxed text-ink-600">
            Ketuk kolomnya untuk mencari nama — cukup tulis beberapa huruf. Pilih nama pada kolom dosen, kolom
            staf, atau keduanya: nama yang terdaftar sebagai dosen sekaligus staf langsung mengisi kolom lainnya.
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <PilihNama
              label="Dosen"
              testid="absensi-pilih-dosen"
              orang={ringkas?.dosen ?? []}
              nilai={dosenId}
              onPilih={pilihDosen}
              disabled={memuat || jumlahDosen === 0}
              kosong={jumlahDosen === 0 ? "Belum ada dosen" : "— pilih dosen —"}
              lencana={(o) => (o.kembarStaf ? "juga staf" : null)}
              catatan={otomatis === "dosen" ? "Terisi otomatis karena juga terdaftar sebagai dosen." : null}
              testidCatatan="absensi-dosen-otomatis"
            />

            <PilihNama
              label="Staf"
              testid="absensi-pilih-staf"
              orang={ringkas?.staf ?? []}
              nilai={stafId}
              onPilih={pilihStaf}
              disabled={memuat || jumlahStaf === 0}
              kosong={jumlahStaf === 0 ? "Belum ada staf" : "— pilih staf —"}
              lencana={(o) => (o.kembarDosen ? "juga dosen" : null)}
              catatan={otomatis === "staf" ? "Terisi otomatis karena juga terdaftar sebagai staf." : null}
              testidCatatan="absensi-staf-otomatis"
            />
          </div>

          <fieldset className="mt-4">
            <legend className="mb-1.5 text-[10.5px] font-bold tracking-[0.04em] text-ink-600 uppercase">
              Mode kehadiran
            </legend>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Mode kehadiran">
              <button
                type="button"
                role="radio"
                aria-checked={mode === "offline"}
                data-testid="absensi-mode-offline"
                onClick={() => setMode("offline")}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-[11.5px] font-bold transition ${
                  mode === "offline"
                    ? "border-persis-900 bg-persis-900 text-white"
                    : "border-black/[0.12] bg-white text-ink-700"
                }`}
              >
                <Icon name="check" className="h-4 w-4" strokeWidth={2.8} />
                Offline
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === "online"}
                data-testid="absensi-mode-online"
                onClick={() => setMode("online")}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-[11.5px] font-bold transition ${
                  mode === "online"
                    ? "border-persis-900 bg-persis-900 text-white"
                    : "border-black/[0.12] bg-white text-ink-700"
                }`}
              >
                <Icon name="info" className="h-4 w-4" />
                Online
              </button>
            </div>
            <p className="mt-1.5 text-[10px] leading-relaxed text-ink-500">
              {mode === "offline"
                ? "Offline: hadir langsung di kampus, pada rekap ditandai ceklis."
                : "Online: hadir daring, pada rekap ditulis “Online”."}
            </p>
          </fieldset>

          <button
            type="button"
            data-testid="absensi-simpan"
            onClick={() => void kirim()}
            disabled={sibuk || memuat || kosong}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-persis-900 py-3 text-[12.5px] font-bold text-white disabled:opacity-50"
          >
            <Icon name={sibuk ? "clock" : "check"} className="h-4 w-4" strokeWidth={2.6} />
            {sibuk ? "Mencatat…" : "Absen"}
          </button>

          {galat ? (
            <p data-testid="absensi-galat-simpan" className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-[10.5px] text-rose-700">
              {galat}
            </p>
          ) : null}
        </section>

        {galatMuat ? (
          <p
            data-testid="absensi-galat"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10.5px] text-rose-700"
          >
            {galatMuat}
          </p>
        ) : null}

        {ringkas && ringkas.modeTersedia === false ? (
          <p
            data-testid="absensi-mode-cadangan"
            className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-justify text-[10.5px] leading-relaxed text-amber-800"
          >
            Database belum bisa menyimpan pilihan Online/Offline, jadi kehadiran dicatat sebagai offline. Hubungi
            pengelola situs bila pilihan online tetap diperlukan.
          </p>
        ) : null}

        {kosong ? (
          <p
            data-testid="absensi-belum-ada-orang"
            className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-justify text-[10.5px] leading-relaxed text-amber-800"
          >
            Belum ada dosen atau staf terdaftar, jadi absensi belum bisa dipakai. Buka <strong>Admin Kampus</strong>{" "}
            → menu <strong>Dosen</strong> atau <strong>Staf</strong>, lalu tambahkan namanya.
          </p>
        ) : null}

        {hasil ? (
          <div
            data-testid="absensi-hasil"
            className="mt-3 rounded-2xl border border-persis-800/25 bg-persis-50 px-3.5 py-3"
          >
            <p className="flex items-center gap-2 text-[12px] font-bold text-ink-900">
              <Icon name="check" className="h-4 w-4 text-persis-900" strokeWidth={2.8} />
              Absensi tercatat · {hasil.mode === "online" ? "Online" : "Offline"}
            </p>
            <p className="mt-1 text-[10.5px] leading-relaxed text-ink-700">{hasil.pesan}</p>
            {hasil.tercatat.length > 0 ? (
              <ul className="mt-1.5 space-y-0.5">
                {hasil.tercatat.map((c, i) => (
                  <li key={`${c.jenis}-${c.nama}-${i}`} className="text-[10.5px] text-ink-700">
                    • {labelCatatan(c)}
                  </li>
                ))}
              </ul>
            ) : null}
            {hasil.ulang.length > 0 ? (
              <p className="mt-1.5 text-[10px] leading-relaxed text-ink-600">
                Sudah tercatat lebih dahulu hari ini: {hasil.ulang.map(labelCatatan).join(", ")}.
              </p>
            ) : null}
          </div>
        ) : null}

        <section className="mt-3 rounded-2xl border border-black/[0.08] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-bold text-ink-900">Hadir hari ini</h2>
            <span className="rounded-full bg-cream-100 px-2 py-0.5 text-[9.5px] font-bold text-persis-900">
              {hadir.length} catatan
            </span>
          </div>

          {memuat ? (
            <KerangkaDaftar baris={3} className="mt-2" />
          ) : hadir.length === 0 ? (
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
                  <span className="flex shrink-0 items-center gap-1.5">
                    {h.mode === "online" ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9.5px] font-bold text-amber-800">
                        Online
                      </span>
                    ) : (
                      <span
                        title="Hadir di kampus"
                        className="grid h-5 w-5 place-items-center rounded-md bg-mint-100 text-persis-900"
                      >
                        <Icon name="check" className="h-3 w-3" strokeWidth={3} />
                      </span>
                    )}
                    <span className="rounded-full bg-persis-50 px-2 py-0.5 text-[10px] font-bold text-persis-900">
                      {h.jam} WIB
                    </span>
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
              Nama yang muncul dua kali terdaftar sebagai dosen sekaligus staf. Sekali absen mengisi kedua barisnya.
            </p>
          ) : null}

          <p className="mt-3 border-t border-black/[0.06] pt-2 text-[9.5px] leading-relaxed text-ink-500">
            {jumlahDosen} dosen dan {jumlahStaf} staf terdaftar di kampus ini. Kehadiran dicatat sekali sehari per
            orang: ceklis untuk hadir offline, tulisan Online untuk hadir daring. Rekap bulanannya ada di Admin Kampus
            → Absensi.
          </p>
        </section>
      </div>
    </main>
  );
}
