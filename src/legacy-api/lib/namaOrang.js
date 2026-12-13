// @ts-nocheck
/**
 * Menyamakan nama orang pada daftar dosen dan staf kampus.
 *
 * Satu orang bisa didata dua kali: sekali di menu Dosen, sekali di menu Staf. Namanya
 * sering ditulis berbeda sedikit — "Ahmad Fauzi" dan "Ahmad Fauzi, S.Pd." atau
 * "Dr. Ahmad Fauzi". Karena itu nama dibandingkan tanpa huruf besar/kecil, tanpa tanda
 * baca, tanpa gelar di depan, dan hanya pada dua kata pertama (nama orangnya).
 *
 * Aturannya sengaja konservatif: kalau dua kata pertama berbeda, orangnya dianggap
 * berbeda, supaya kehadiran tidak tercatat pada orang yang salah.
 */

/** Gelar/sapaan di depan nama yang tidak dipakai saat membandingkan. */
const SAPAAN = new Set([
  "h",
  "hj",
  "haji",
  "hajjah",
  "kh",
  "prof",
  "dr",
  "drs",
  "dra",
  "drs",
  "ir",
  "ust",
  "ustadz",
  "ustadzah",
  "ustad",
  "ajengan",
  "kiai",
  "kyai",
]);

/** Huruf kecil, tanda baca dibuang, spasi dirapatkan: "Ahmad  Fauzi, S.Pd." → "ahmad fauzi s pd". */
export function namaBersih(nama) {
  return String(nama ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\u00c0-\u024f\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Nama tanpa sapaan di depan, lalu dua kata pertama: "Dr. Ahmad Fauzi, M.Pd." → "ahmad fauzi". */
export function namaInti(nama) {
  const kata = namaBersih(nama).split(" ").filter(Boolean);
  while (kata.length > 1 && SAPAAN.has(kata[0])) kata.shift();
  return kata.slice(0, 2).join(" ");
}

/**
 * Apakah dua nama mungkin orang yang sama.
 *
 * - Nama utuh sama (tanpa gelar depan dan tanda baca) → sama.
 * - Dua kata pertama sama (mis. salah satu memakai gelar di belakang) → sama.
 * - Selain itu → berbeda.
 */
export function namaSama(a, b) {
  const bersihA = namaBersih(a);
  const bersihB = namaBersih(b);
  if (!bersihA || !bersihB) return false;
  if (bersihA === bersihB) return true;

  const intiA = namaInti(a);
  const intiB = namaInti(b);
  /* Dua kata pertama sama, dan keduanya memang nama orang (minimal dua kata). */
  if (intiA !== intiB) return false;
  return intiA.split(" ").filter(Boolean).length >= 2;
}

/** Beberapa nama sekaligus: apakah ada yang sama dengan `nama`. */
export function adaNamaSama(daftar, nama) {
  return (daftar ?? []).some((x) => namaSama(typeof x === "string" ? x : x?.nama, nama));
}

/* Modul rute memakai impor bawaan, mengikuti gaya berkas lain di folder ini. */
export default { namaBersih, namaInti, namaSama, adaNamaSama };
