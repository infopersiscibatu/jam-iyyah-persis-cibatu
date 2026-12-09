import { navTampil, useBeranda } from "../lib/beranda";
import { Icon } from "./Icons";

export type TabId = "beranda" | "berita" | "ppdb" | "artikel" | "info";

/**
 * Navigasi bawah situs.
 *
 * Ada dua tampilan, isinya sama (ikon + nama menu di bawah ikon):
 *  - `melayang` → dipakai di halaman beranda: batang mengambang, membulat penuh,
 *    berjarak dari tepi layar, tab aktif berupa pil hijau.
 *  - biasa (bawaan) → dipakai halaman lain: batang penuh menempel di bawah layar
 *    dengan garis pemisah, seperti desain sebelumnya.
 */
export default function BottomNav({
  active,
  onChange,
  melayang = false,
}: {
  active: string | null;
  onChange: (t: string) => void;
  /** Tampilan mengambang, khusus halaman beranda. */
  melayang?: boolean;
}) {
  const tab = navTampil(useBeranda());

  if (melayang) {
    return (
      <nav
        aria-label="Navigasi bawah"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pt-2"
        style={{ paddingBottom: "max(0.9rem, env(safe-area-inset-bottom))" }}
      >
        <ul className="pointer-events-auto flex w-full max-w-[430px] items-center justify-between gap-1 rounded-[26px] border border-line bg-white/95 px-3 py-3 max-[359px]:gap-0.5 max-[359px]:px-1.5 max-[359px]:py-2 shadow-[0_22px_44px_-18px_rgba(7,41,26,0.45)] backdrop-blur-md">
          {tab.map((t) => {
            const ini = active === t.halaman;
            return (
              <li key={t.halaman} className="flex flex-1 justify-center">
                <button
                  type="button"
                  onClick={() => onChange(t.halaman)}
                  aria-current={ini ? "page" : undefined}
                  title={t.label}
                  data-testid={`nav-${t.halaman}`}
                  className="flex items-center justify-center transition active:scale-95"
                >
                  {ini ? (
                    /* Tab aktif: ikon dengan nama menu di samping kanannya, dalam pil hijau. */
                    <span className="flex items-center gap-2 rounded-full bg-persis-900 px-4 py-2.5 text-white max-[359px]:gap-1.5 max-[359px]:px-2.5 shadow-[0_10px_20px_-14px_rgba(7,41,26,0.9)]">
                      <Icon name={t.ikon} className="h-[18px] w-[18px] shrink-0" />
                      <span className="text-[10.5px] font-bold whitespace-nowrap">{t.label}</span>
                    </span>
                  ) : (
                    /* Tab lain: ikon dengan nama menu di bawahnya. */
                    <span className="flex flex-col items-center gap-1.5 rounded-full px-2 py-1 text-ink-600 max-[359px]:gap-1 max-[359px]:px-1 transition hover:bg-mist hover:text-ink-900">
                      <Icon name={t.ikon} className="h-[21px] w-[21px] shrink-0" />
                      <span className="max-w-[58px] truncate text-[10px] max-[359px]:text-[9px] leading-none font-semibold">
                        {t.label}
                      </span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Navigasi bawah"
      className="fixed bottom-0 left-0 z-40 w-full border-t border-black/5 bg-white/95 backdrop-blur"
    >
      <ul
        className="mx-auto grid w-full max-w-[620px] px-2 pt-1.5"
        style={{
          paddingBottom: "max(0.375rem, env(safe-area-inset-bottom))",
          gridTemplateColumns: `repeat(${Math.max(tab.length, 1)}, minmax(0, 1fr))`,
        }}
      >
        {tab.map((t) => {
          const ini = active === t.halaman;
          return (
            <li key={t.halaman}>
              <button
                type="button"
                onClick={() => onChange(t.halaman)}
                aria-current={ini ? "page" : undefined}
                data-testid={`nav-${t.halaman}`}
                className={`flex w-full flex-col items-center gap-1 rounded-xl py-1.5 transition active:scale-95 ${
                  ini ? "text-persis-900" : "text-ink-400"
                }`}
              >
                <Icon name={t.ikon} className="h-[21px] w-[21px]" />
                <span className={`text-[10px] ${ini ? "font-bold" : "font-medium"}`}>{t.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Menu bawah khusus portal wali santri.
 *
 * Ukurannya mengikuti gambar rujukan: bilah putih 60 px, ikon 22 px, nama menu
 * 10,5 px dan sejajar rata untuk semua menu. Menu tengah (Profil) adalah menu
 * utama: bulatan putih 44 px berbayang sebagai alas, di dalamnya bulatan emas
 * 40 px dengan ikon gelap — persis susunan pada gambar contoh (cincin putih
 * hanya 2 px, seperti pada contoh). Bulatan itu menjulang 7 px di atas garis
 * bilah dan tidak menggeser nama menu di bawahnya.
 * Bagian lain yang sedang dibuka ditandai lingkaran hijau muda beranimasi halus
 * (tidak mengambang).
 */
export const tabWali = [
  { id: "beranda", label: "Beranda", icon: "home" },
  { id: "nilai", label: "Nilai", icon: "clipboard" },
  { id: "profil", label: "Profil", icon: "user" },
  { id: "tagihan", label: "Tagihan", icon: "wallet" },
  { id: "tahfidz", label: "Tahfidz", icon: "book-open" },
] as const;

export type TabWali = (typeof tabWali)[number]["id"];
export type TabWaliIsi = Exclude<TabWali, "beranda">;

export function BottomNavWali({
  active,
  onPilih,
  onBeranda,
}: {
  active: TabWali;
  onPilih: (t: TabWaliIsi) => void;
  onBeranda: () => void;
}) {
  return (
    <nav
      aria-label="Navigasi portal wali"
      className="fixed bottom-0 left-0 z-40 w-full border-t border-line bg-white shadow-[0_-6px_16px_-14px_rgba(7,41,26,0.45)]"
    >
      <ul
        className="mx-auto grid w-full max-w-[620px] grid-cols-5"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {tabWali.map((t) => {
          const ini = active === t.id;
          /* Menu tengah (Profil) adalah menu utama portal: warnanya tetap emas,
             tidak berubah walau bagian lain yang sedang dibuka. */
          const utama = t.id === "profil";
          return (
            <li key={t.id} className="flex">
              <button
                type="button"
                onClick={() => (t.id === "beranda" ? onBeranda() : onPilih(t.id))}
                aria-current={ini ? "page" : undefined}
                data-testid={`nav-wali-${t.id}`}
                className="group flex w-full flex-col items-center pt-3 pb-[6px] transition active:scale-95"
              >
                {/* Kotak ikon tingginya sama untuk semua menu supaya nama menu rata. */}
                <span className="relative grid h-[22px] w-[22px] place-items-center">
                  {utama ? (
                    <>
                      {/* Bulatan putih berbayang (alas) + bulatan emas di dalamnya. */}
                      <span className="absolute -top-[20px] left-1/2 grid h-[44px] w-[44px] -translate-x-1/2 place-items-center rounded-full bg-white shadow-[0_3px_8px_-3px_rgba(7,41,26,0.32)]">
                        <span className="grid h-[40px] w-[40px] place-items-center rounded-full bg-[#f5b463]">
                          <Icon name={t.icon} className="h-[20px] w-[20px] text-persis-950" />
                        </span>
                      </span>
                      <span aria-hidden="true" className="block h-[22px] w-[22px]" />
                    </>
                  ) : (
                    <>
                      {ini ? (
                        <span className="pilih-muncul absolute top-1/2 left-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full bg-mint-100" />
                      ) : null}
                      <Icon
                        name={t.icon}
                        className={`relative h-[22px] w-[22px] ${ini ? "text-persis-950" : "text-persis-950/85 group-hover:text-persis-800"}`}
                      />
                    </>
                  )}
                </span>
                <span
                  className={`mt-[7px] text-[10.5px] leading-[13px] ${
                    utama || ini ? "font-semibold text-persis-950" : "font-medium text-ink-600"
                  }`}
                >
                  {t.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
