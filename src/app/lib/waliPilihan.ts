import { useEffect, useState } from "react";

/**
 * Tagihan yang sedang dipilih untuk dibayar. Dipakai bersama oleh portal wali
 * santri dan halaman pembayaran, sama seperti rujukan.
 */
let pilihan: string[] = [];
const pendengar = new Set<() => void>();

function beritahu() {
  pendengar.forEach((p) => p());
}

export function usePilihan() {
  const [, setVersi] = useState(0);
  useEffect(() => {
    const perbarui = () => setVersi((v) => v + 1);
    pendengar.add(perbarui);
    return () => {
      pendengar.delete(perbarui);
    };
  }, []);
  return pilihan;
}

export function ubahPilihan(daftar: string[]) {
  pilihan = daftar;
  beritahu();
}

/** Memilih tepat satu tagihan — dipakai saat wali menekan Bayar pada satu tagihan. */
export function pilihSatu(id: string) {
  pilihan = [id];
  beritahu();
}

/**
 * Tagihan yang paling dekat jatuh temponya; tagihan tanpa jatuh tempo ditaruh paling akhir.
 * Dipakai halaman pembayaran untuk memilihkan tagihan saat wali tidak menandai apa pun.
 */
export function idTagihanTerdekat(
  belum: { id: string; jatuhTempo: string | null }[],
): string | null {
  if (belum.length === 0) return null;
  const urut = [...belum].sort((a, b) =>
    (a.jatuhTempo ?? "9999-12-31").localeCompare(b.jatuhTempo ?? "9999-12-31"),
  );
  return urut[0].id;
}

export function togolPilihan(id: string) {
  pilihan = pilihan.includes(id) ? pilihan.filter((p) => p !== id) : [...pilihan, id];
  beritahu();
}

export function pilihSemua(idBelumDibayar: string[]) {
  pilihan = pilihan.length === idBelumDibayar.length ? [] : idBelumDibayar;
  beritahu();
}

export function bersihkanPilihan() {
  pilihan = [];
  beritahu();
}
