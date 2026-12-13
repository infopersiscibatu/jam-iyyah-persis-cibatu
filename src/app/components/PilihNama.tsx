import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icons";
import { saringNama } from "../lib/cariNama";

/**
 * Dropdown nama dengan kolom pencarian.
 *
 * Dipakai layar absensi kampus: daftar dosen/staf bisa panjang, jadi nama dicari dengan
 * mengetik beberapa huruf. Pilihan yang sudah tersimpan tampil pada tombolnya; tombol ✕
 * mengosongkannya kembali.
 */
export default function PilihNama<T extends { id: string; nama: string }>({
  label,
  testid,
  orang,
  nilai,
  onPilih,
  disabled = false,
  kosong = "Belum ada nama",
  catatan,
  testidCatatan,
  lencana,
}: {
  label: string;
  /** Awalan data-testid: `<testid>` untuk tombol, `<testid>-cari` untuk kolom pencarian. */
  testid: string;
  orang: readonly T[];
  nilai: string;
  onPilih: (id: string) => void;
  disabled?: boolean;
  /** Tulisan pada tombol ketika belum ada yang dipilih. */
  kosong?: string;
  /** Keterangan kecil di bawah tombol, mis. "terisi otomatis". */
  catatan?: string | null;
  testidCatatan?: string;
  /** Lencana pada satu baris pilihan, mis. "juga staf". */
  lencana?: (o: T) => string | null;
}) {
  const [buka, setBuka] = useState(false);
  const [cari, setCari] = useState("");
  const kotak = useRef<HTMLDivElement | null>(null);
  const kolomCari = useRef<HTMLInputElement | null>(null);

  const terpilih = orang.find((o) => o.id === nilai) ?? null;
  const hasil = saringNama(orang, cari);

  /* Kolom pencarian selalu mulai kosong dan langsung siap diketik. */
  useEffect(() => {
    if (!buka) {
      setCari("");
      return;
    }
    const timer = window.setTimeout(() => kolomCari.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [buka]);

  /* Menekan di luar kotak menutup daftar. */
  useEffect(() => {
    if (!buka) return;
    const diLuar = (e: MouseEvent | TouchEvent) => {
      if (!kotak.current) return;
      if (kotak.current.contains(e.target as Node)) return;
      setBuka(false);
    };
    document.addEventListener("mousedown", diLuar);
    document.addEventListener("touchstart", diLuar);
    return () => {
      document.removeEventListener("mousedown", diLuar);
      document.removeEventListener("touchstart", diLuar);
    };
  }, [buka]);

  const pilih = (id: string) => {
    onPilih(id);
    setBuka(false);
  };

  return (
    <div ref={kotak} className="relative">
      <span className="mb-1 block text-[10.5px] font-bold tracking-[0.04em] text-ink-600 uppercase">{label}</span>

      <div className="flex items-stretch gap-1.5">
        <button
          type="button"
          data-testid={testid}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={buka}
          aria-label={`${label}: ${terpilih ? terpilih.nama : "belum dipilih"}`}
          onClick={() => setBuka((b) => !b)}
          className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border border-black/[0.12] bg-white px-3 py-2.5 text-left disabled:bg-cream-100"
        >
          <span
            className={`truncate text-[12px] font-semibold ${terpilih ? "text-ink-900" : "text-ink-400"}`}
          >
            {terpilih ? terpilih.nama : kosong}
          </span>
          <Icon name="chevron-right" className={`h-3.5 w-3.5 shrink-0 text-ink-400 ${buka ? "-rotate-90" : "rotate-90"}`} />
        </button>

        {terpilih && !disabled ? (
          <button
            type="button"
            data-testid={`${testid}-kosongkan`}
            aria-label={`Kosongkan pilihan ${label}`}
            onClick={() => {
              onPilih("");
              setBuka(false);
            }}
            className="grid w-9 shrink-0 place-items-center rounded-xl border border-black/[0.12] text-ink-500"
          >
            <Icon name="x" className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {catatan ? (
        <p
          data-testid={testidCatatan}
          className="mt-1 flex items-start gap-1 text-[9.5px] leading-relaxed font-semibold text-persis-900"
        >
          <Icon name="check" className="mt-[1px] h-3 w-3 shrink-0" strokeWidth={3} />
          {catatan}
        </p>
      ) : null}

      {buka && !disabled ? (
        <div className="absolute z-30 mt-1 w-full rounded-xl border border-black/[0.10] bg-white shadow-[0_18px_44px_-24px_rgba(7,41,26,0.55)]">
          <div className="border-b border-black/[0.06] p-2">
            <input
              ref={kolomCari}
              data-testid={`${testid}-cari`}
              type="search"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setBuka(false);
                if (e.key === "Enter" && hasil.length > 0) {
                  e.preventDefault();
                  pilih(hasil[0].id);
                }
              }}
              placeholder="Cari nama…"
              aria-label={`Cari ${label.toLowerCase()}`}
              className="w-full rounded-lg border border-black/[0.10] bg-cream-50 px-2.5 py-2 text-[12px] text-ink-900 placeholder:text-ink-400 focus:outline-none"
            />
          </div>
          <ul role="listbox" aria-label={`Daftar ${label.toLowerCase()}`} className="max-h-56 overflow-y-auto py-1">
            {hasil.length === 0 ? (
              <li className="px-3 py-2 text-[11px] text-ink-500">Tidak ada nama yang cocok.</li>
            ) : (
              hasil.map((o) => {
                const tanda = lencana?.(o) ?? null;
                const aktif = o.id === nilai;
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={aktif}
                      data-testid={`${testid}-opsi-${o.id}`}
                      onClick={() => pilih(o.id)}
                      className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[11.5px] ${
                        aktif ? "bg-persis-50 font-bold text-persis-900" : "text-ink-800"
                      }`}
                    >
                      <span className="min-w-0 truncate">{o.nama}</span>
                      {tanda ? (
                        <span className="shrink-0 rounded-full bg-mint-100 px-1.5 py-0.5 text-[8.5px] font-bold text-persis-900">
                          {tanda}
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
          <p className="border-t border-black/[0.06] px-3 py-1.5 text-[9px] text-ink-500">
            {hasil.length} dari {orang.length} nama
          </p>
        </div>
      ) : null}
    </div>
  );
}
