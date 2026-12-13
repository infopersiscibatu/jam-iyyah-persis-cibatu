import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

/**
 * Kerangka muat awal: digambar oleh CSS sebaris ini, jadi muncul sebelum berkas
 * gaya situs dan React siap. Bentuknya sengaja sama dengan kerangka halaman pada
 * src/app/components/LayarMuat.tsx (kepala situs, kartu utama, menu, daftar kabar,
 * navigasi bawah) supaya layar pembuka sistem HP menyatu mulus ke kerangka halaman
 * — tanpa kedipan hijau, hitam, atau putih saat aplikasi dibuka.
 */
const GAYA_MUAT = `
  html { color-scheme: light; }
  html, body { margin: 0; }
  html:not(.persis-muat-selesai) body { background: #f8faf8; }
  /* Kerangka halaman: bentuk yang sama dengan src/app/components/LayarMuat.tsx. */
  #persis-muat {
    position: fixed; inset: 0; z-index: 90; display: flex; flex-direction: column;
    background: #f8faf8; overflow: hidden;
  }
  #persis-muat .kepala {
    flex: none; display: flex; align-items: center; gap: 12px;
    background: #0e4b2b; padding: 12px 20px;
    animation: persis-kerangka 1.6s ease-in-out infinite;
  }
  #persis-muat i { display: block; border-radius: 6px; background: rgba(16, 35, 26, 0.07); }
  #persis-muat .bulat { width: 40px; height: 40px; border-radius: 9999px; background: rgba(255, 255, 255, 0.15); flex: none; }
  #persis-muat .nama { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; }
  #persis-muat .nama i { width: 96px; height: 8px; border-radius: 4px; background: rgba(255, 255, 255, 0.18); }
  #persis-muat .nama i:nth-child(2) { width: 144px; height: 14px; background: rgba(255, 255, 255, 0.26); }
  #persis-muat .nama i:nth-child(3) { width: 80px; }
  #persis-muat .isi {
    flex: 1; width: 100%; max-width: 620px; margin: 0 auto; padding: 16px 20px 0;
    overflow: hidden; animation: persis-kerangka 1.6s ease-in-out infinite;
  }
  #persis-muat .sapaan { display: flex; flex-direction: column; gap: 8px; margin-bottom: 14px; }
  #persis-muat .sapaan i:first-child { width: 96px; height: 10px; background: rgba(16, 35, 26, 0.05); }
  #persis-muat .sapaan i:last-child { width: 176px; height: 14px; }
  #persis-muat .kartu { position: relative; height: 168px; border-radius: 18px; margin-bottom: 14px; }
  #persis-muat .kartu i { position: absolute; left: 16px; background: rgba(255, 255, 255, 0.7); }
  #persis-muat .kartu i:first-child { bottom: 32px; width: 68%; height: 12px; }
  #persis-muat .kartu i:last-child { bottom: 16px; width: 32%; height: 8px; background: rgba(255, 255, 255, 0.45); }
  #persis-muat .menu { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  #persis-muat .menu i { height: 74px; border-radius: 12px; }
  #persis-muat .baris { display: flex; align-items: center; justify-content: space-between; margin: 20px 0 10px; }
  #persis-muat .baris i:first-child { width: 112px; height: 12px; }
  #persis-muat .baris i:last-child { width: 56px; height: 10px; }
  #persis-muat .daftar { display: flex; flex-direction: column; gap: 8px; }
  #persis-muat .daftar > div {
    display: flex; align-items: center; gap: 12px; padding: 10px;
    background: #fff; border: 1px solid #ebeeec; border-radius: 16px;
  }
  #persis-muat .daftar > div > i { flex: none; width: 72px; height: 56px; border-radius: 10px; }
  #persis-muat .daftar span { flex: 1; display: flex; flex-direction: column; gap: 8px; }
  #persis-muat .daftar span i { width: 100%; height: 10px; }
  #persis-muat .daftar span i:last-child { width: 64%; background: rgba(16, 35, 26, 0.055); }
  #persis-muat .kisi { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  #persis-muat .kisi i { height: 104px; border-radius: 12px; }
  #persis-muat .bawah { flex: none; padding: 8px 16px calc(14px + env(safe-area-inset-bottom)); }
  #persis-muat .pil {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    max-width: 430px; height: 68px; margin: 0 auto; padding: 0 12px;
    background: #fff; border: 1px solid #ebeeec; border-radius: 26px;
    animation: persis-kerangka 1.6s ease-in-out infinite;
  }
  #persis-muat .pil i { width: 36px; height: 36px; border-radius: 9999px; background: rgba(16, 35, 26, 0.06); }
  #persis-muat .pil i:first-child { width: 86px; background: rgba(16, 35, 26, 0.09); }
  @keyframes persis-kerangka {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.62; }
  }
  html.persis-muat-selesai #persis-muat { display: none; }
  @media (prefers-reduced-motion: reduce) {
    #persis-muat .kepala, #persis-muat .isi, #persis-muat .pil { animation: none; }
  }
`;

/**
 * Layar muat dilepas begitu aplikasi benar-benar tampil (halaman situs sudah
 * memiliki penandanya), dan paling lambat 12 detik atau 2,5 detik setelah seluruh
 * berkas selesai dimuat — supaya tidak ada yang tertahan di layar muat.
 */
const SKRIP_MUAT = `(function () {
  var akar = document.documentElement;
  var mulai = Date.now();
  var selesai = false;
  function tutup() {
    if (selesai) return;
    selesai = true;
    akar.classList.add("persis-muat-selesai");
  }
  var pengawas = window.setInterval(function () {
    if (document.querySelector("[data-testid]") || Date.now() - mulai > 12000) {
      window.clearInterval(pengawas);
      window.setTimeout(tutup, 80);
    }
  }, 80);
  window.addEventListener("load", function () {
    window.setTimeout(function () { if (Date.now() - mulai > 1200) tutup(); }, 2500);
  });
})();`;

/**
 * Pengalih tautan bagikan.
 *
 * Tautan yang dibagikan berbentuk namadomain/judul-konten (tanpa tanda #), sedangkan
 * seluruh halaman situs memakai alamat #/…. Bila peramban membuka alamat pendek itu
 * pada kerangka aplikasi, isinya tidak ditemukan dan halaman tampak kosong. Skrip ini
 * menanyakan jenis kontennya kepada layanan situs lalu langsung memindahkan pembaca ke
 * alamat #/ yang benar — sebelum aplikasi sempat tampil.
 */
const SKRIP_TAUTAN = `(function () {
  var jalur = "";
  try {
    jalur = decodeURIComponent(window.location.pathname || "").replace(/\\/+$/, "");
  } catch (galat) { return; }
  var hash = window.location.hash || "";
  if (hash && hash !== "#" && hash !== "#/") return; /* sudah memakai alamat #/ */
  var bagian = jalur.split("/").filter(Boolean);
  if (bagian.length !== 1) return; /* hanya tautan pendek namadomain/slug */
  if (/^(api|berkas|assets|favicon|manifest|sw)\\./i.test(bagian[0])) return;
  if (/^(api|berkas|assets)$/i.test(bagian[0])) return;
  var slug = bagian[0];
  if (!/^[\\p{L}\\p{N}_-]{1,200}$/u.test(slug)) return;
  fetch("/api/tautan?slug=" + encodeURIComponent(slug), { headers: { accept: "application/json" } })
    .then(function (jawab) { return jawab.ok ? jawab.json() : null; })
    .then(function (data) {
      if (data && typeof data.tujuan === "string" && data.tujuan !== "/") {
        window.location.replace(data.tujuan);
        return;
      }
      window.location.replace("/");
    })
    .catch(function () { window.location.replace("/"); });
})();`;

/**
 * Pemulihan saat berkas halaman versi lama tidak ditemukan.
 *
 * Setiap kali situs diperbarui, nama berkas halamannya ikut berganti. Halaman yang
 * masih terbuka dari versi sebelumnya bisa meminta berkas lama yang sudah dihapus
 * (jawabannya 404) — misalnya saat membuka borang berita yang memuat editor teks
 * kaya. Skrip ini mendengarkan kegagalan seperti itu lalu memuat ulang halaman
 * sekali, sehingga versi baru terpakai dan borangnya terbuka normal kembali.
 */
const SKRIP_PEMULIHAN = `(function () {
  var kunci = "persis-muat-ulang-berkas";
  function muatUlang() {
    try {
      var terakhir = Number(window.sessionStorage.getItem(kunci) || 0);
      /* Jangan sampai berulang-ulang: paling sering sekali per dua menit, sehingga
         gangguan sesaat pulih sendiri tanpa membuat halaman memuat ulang terus. */
      if (Date.now() - terakhir < 120000) return;
      window.sessionStorage.setItem(kunci, String(Date.now()));
    } catch (galat) { /* penyimpanan tidak tersedia */ }
    window.location.reload();
  }
  window.addEventListener("vite:preloadError", muatUlang);
  window.addEventListener("error", function (peristiwa) {
    var pesan = peristiwa && peristiwa.message ? String(peristiwa.message) : "";
    if (/dynamically imported module|Importing a module script failed|Loading chunk/i.test(pesan)) muatUlang();
  });
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", function (peristiwa) {
      if (peristiwa.data && peristiwa.data.tipe === "muat-ulang") muatUlang();
    });
  }
})();`;

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1.0, viewport-fit=cover" },
      { name: "theme-color", content: "#0e4b2b" },
      /* Halaman ini hanya bertema terang: tanpa ini peramban bisa menggambar
         latar gelap (tampak hitam) selama situs dimuat di HP bertema gelap. */
      { name: "color-scheme", content: "light" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "PERSIS Cibatu" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.png", type: "image/png", sizes: "64x64" },
      { rel: "manifest", href: "/manifest.json" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
        <style dangerouslySetInnerHTML={{ __html: GAYA_MUAT }} />
      </head>
      <body>
        <div id="persis-muat" role="status" aria-live="polite" aria-label="Memuat data situs">
          <div className="kepala">
            <i className="bulat" />
            <span className="nama">
              <i />
              <i />
              <i />
            </span>
            <i className="bulat" />
          </div>
          <div className="isi">
            <div className="sapaan">
              <i />
              <i />
            </div>
            <div className="kartu">
              <i />
              <i />
            </div>
            <div className="menu">
              <i />
              <i />
              <i />
              <i />
            </div>
            <div className="baris">
              <i />
              <i />
            </div>
            <div className="daftar">
              {[0, 1, 2].map((i) => (
                <div key={i}>
                  <i />
                  <span>
                    <i />
                    <i />
                  </span>
                </div>
              ))}
            </div>
            <div className="baris">
              <i />
              <i />
            </div>
            <div className="kisi">
              <i />
              <i />
              <i />
              <i />
            </div>
          </div>
          <div className="bawah">
            <div className="pil">
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
          </div>
        </div>
        {children}
        <script dangerouslySetInnerHTML={{ __html: SKRIP_TAUTAN }} />
        <script dangerouslySetInnerHTML={{ __html: SKRIP_PEMULIHAN }} />
        <Scripts />
        <script dangerouslySetInnerHTML={{ __html: SKRIP_MUAT }} />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
