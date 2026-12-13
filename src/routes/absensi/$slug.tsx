import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";
import LayarMuat from "@/app/components/LayarMuat";

/**
 * Alamat asli untuk layar absensi kampus: namadomain/absensi/kampus.
 *
 * Aplikasi ini memakai alamat ber-hash (#/absensi/kampus). Halaman ini menyiapkan
 * hash tersebut lalu menampilkan aplikasi yang sama, sehingga alamat tanpa hash pun
 * bisa dibuka langsung — misalnya dari tautan WhatsApp atau layar tablet di kampus.
 */
const AppPersis = lazy(() => import("@/app/App"));

export const Route = createFileRoute("/absensi/$slug")({
  head: () => ({
    meta: [
      { title: "Absensi Kampus — PERSIS Cibatu" },
      {
        name: "description",
        content: "Absensi kehadiran dosen dan staf kampus PERSIS Cibatu: pilih nama, lalu tandai hadir offline atau online.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: HalamanAbsensi,
});

function HalamanAbsensi() {
  const [siap, setSiap] = useState(false);

  useEffect(() => {
    if (!window.location.hash.startsWith("#/absensi")) {
      window.location.replace("#/absensi/kampus");
    }
    setSiap(true);
  }, []);

  if (!siap) return <LayarMuat />;

  return (
    <ClientOnly fallback={<LayarMuat />}>
      <Suspense fallback={<LayarMuat />}>
        <AppPersis />
      </Suspense>
    </ClientOnly>
  );
}
