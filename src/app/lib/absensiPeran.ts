/**
 * Sebutan peran pada absensi kampus.
 *
 * Satu orang bisa terdaftar sebagai dosen sekaligus staf. Kehadirannya dicatat pada
 * kedua baris, jadi tampilan perlu menyebut keduanya: "dosen dan staf" — bukan hanya
 * salah satu.
 */

/** "dosen" → "Dosen", "staf" → "Staf". */
export function labelPeran(jenis: string): string {
  return jenis === "staf" ? "Staf" : "Dosen";
}

/**
 * Daftar peran → sebutan yang enak dibaca.
 * ["dosen"] → "Dosen", ["dosen","staf"] → "Dosen dan Staf".
 */
export function sebutanPeran(jenis: string[] | undefined | null): string {
  const unik: string[] = [];
  for (const j of jenis ?? []) {
    const label = labelPeran(j);
    if (!unik.includes(label)) unik.push(label);
  }
  if (unik.length === 0) return "";
  if (unik.length === 1) return unik[0];
  return `${unik.slice(0, -1).join(", ")} dan ${unik[unik.length - 1]}`;
}
