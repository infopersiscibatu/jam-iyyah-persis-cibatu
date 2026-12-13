import { describe, expect, it } from "vitest";
// @ts-expect-error berkas server lama ditulis JavaScript tanpa tipe
import pasangRuteAbsensiKampus from "../legacy-api/ruang-absensi-kampus.js";

/**
 * Uji alur absensi kampus tanpa wajah: pilih nama pada dropdown dosen/staf, pilih mode
 * (offline atau online), tekan Absen. Satu nama yang ada di kedua daftar tercatat dua kali.
 */

type Baris = Record<string, unknown>;

type Orang = { jenis: "dosen" | "staf"; id: string; nama: string };

function buatApp() {
  const rute: Record<string, (req: unknown, res: unknown) => Promise<unknown>> = {};
  return {
    app: {
      get: (jalur: string, fn: (req: unknown, res: unknown) => Promise<unknown>) => {
        rute[`GET ${jalur}`] = fn;
      },
      post: (jalur: string, fn: (req: unknown, res: unknown) => Promise<unknown>) => {
        rute[`POST ${jalur}`] = fn;
      },
    },
    panggil: async (kunci: string, req: unknown) => {
      const jawab: { kode?: number; body?: Baris } = {};
      const res = {
        status(kode: number) {
          jawab.kode = kode;
          return res;
        },
        json(body: Baris) {
          jawab.body = body;
          return res;
        },
      };
      await rute[kunci](req, res);
      return jawab;
    },
  };
}

function buatTanya(opsi: { orang: Orang[]; izinkanAlter?: boolean }) {
  /** Catatan kehadiran yang tersimpan: kunci "jenis:id:tanggal". */
  const tersimpan = new Map<string, { id: string; jenis: string; nama: string; mode: string; jam: string }>();
  const inserts: { jenis: string; id: string; mode: string | null }[] = [];
  const alter: string[] = [];
  let urutan = 0;

  const tanya = async (sql: string, nilai: unknown[] = []) => {
    const teks = String(sql).replace(/\s+/g, " ").trim();

    if (teks.startsWith("alter table absensi_kampus")) {
      alter.push(teks);
      if (opsi.izinkanAlter === false) throw new Error("permission denied for table absensi_kampus");
      return { rows: [] };
    }
    if (teks.includes("from unit_pendidikan u")) {
      return { rows: [{ id: "unit-1", nama: "STAI PERSIS Cibatu" }] };
    }
    if (teks.startsWith("select (now() at time zone 'Asia/Jakarta')::date::text as tanggal")) {
      return { rows: [{ tanggal: "2026-05-12", jam: "07:12" }] };
    }
    if (teks.includes("from unit_dosen where unit_id = $1 order by coalesce(urutan, 0), nama")) {
      return { rows: opsi.orang.filter((o) => o.jenis === "dosen").map((o) => ({ id: o.id, nama: o.nama })) };
    }
    if (teks.includes("from unit_staf where unit_id = $1 order by nama")) {
      return { rows: opsi.orang.filter((o) => o.jenis === "staf").map((o) => ({ id: o.id, nama: o.nama })) };
    }
    if (teks.startsWith("insert into absensi_kampus")) {
      const pakaiMode = teks.includes("mode");
      const jenis = String(nilai[1]);
      const orangId = String(nilai[2]);
      const mode = pakaiMode ? String(nilai[4]) : null;
      const kunci = `${jenis}:${orangId}:2026-05-12`;
      inserts.push({ jenis, id: orangId, mode });
      if (tersimpan.has(kunci)) return { rows: [] };
      urutan += 1;
      tersimpan.set(kunci, {
        id: String(urutan),
        jenis,
        nama: String(nilai[3]),
        mode: mode ?? "offline",
        jam: "07:12",
      });
      return { rows: [{ id: String(urutan), jam: "07:12" }] };
    }
    if (teks.startsWith("select to_char(masuk at time zone 'Asia/Jakarta', 'HH24:MI') as jam")) {
      const kunci = `${String(nilai[1])}:${String(nilai[2])}:2026-05-12`;
      const ada = tersimpan.get(kunci);
      return { rows: ada ? [{ jam: ada.jam, mode: teks.includes("mode") ? ada.mode : null }] : [] };
    }
    if (teks.includes("from absensi_kampus a")) {
      return {
        rows: [...tersimpan.values()].map((c) => ({
          id: c.id,
          nama: c.nama,
          jenis: c.jenis,
          mode: teks.includes("a.mode") ? c.mode : null,
          jam: c.jam,
        })),
      };
    }
    throw new Error(`SQL belum ditangani uji: ${teks.slice(0, 90)}`);
  };

  return { tanya, inserts, alter, tersimpan };
}

const satuDosenSatuStafSama: Orang[] = [
  { jenis: "dosen", id: "d1", nama: "Ahmad Fauzi" },
  { jenis: "staf", id: "s1", nama: "Ahmad Fauzi, S.Pd." },
];

describe("absensi kampus tanpa wajah", () => {
  it("menyiapkan dua pilihan (dosen dan staf) beserta daftar hadir hari ini", async () => {
    const { app, panggil } = buatApp();
    const { tanya, alter } = buatTanya({
      orang: [...satuDosenSatuStafSama, { jenis: "staf", id: "s2", nama: "Neng Yuliasari" }],
    });
    pasangRuteAbsensiKampus(app, { tanya });

    const jawab = await panggil("GET /api/absensi/kampus", {});

    expect(jawab.kode).toBeUndefined();
    /* Setiap pilihan membawa id pasangannya di daftar seberang, supaya kolom lainnya
       bisa terisi otomatis di layar absensi. */
    expect(jawab.body?.dosen).toEqual([{ id: "d1", nama: "Ahmad Fauzi", kembarStaf: "s1" }]);
    expect(jawab.body?.staf).toEqual([
      { id: "s1", nama: "Ahmad Fauzi, S.Pd.", kembarDosen: "d1" },
      { id: "s2", nama: "Neng Yuliasari", kembarDosen: null },
    ]);
    expect(jawab.body?.terdaftar).toEqual({ dosen: 1, staf: 2 });
    expect(jawab.body?.modeTersedia).toBe(true);
    expect(alter.length).toBe(1);
  });

  it("satu kali absen mengisi kolom dosen dan staf bila namanya ada di keduanya", async () => {
    const { app, panggil } = buatApp();
    const { tanya, inserts } = buatTanya({ orang: satuDosenSatuStafSama });
    pasangRuteAbsensiKampus(app, { tanya });

    const jawab = await panggil("POST /api/absensi/kampus", {
      body: { dosenId: "d1", mode: "online" },
    });

    expect(jawab.kode).toBeUndefined();
    expect(jawab.body?.mode).toBe("online");
    expect((jawab.body?.tercatat as Baris[]).map((c) => c.jenis)).toEqual(["dosen", "staf"]);
    expect(String(jawab.body?.pesan)).toContain("sebagai dosen dan staf");
    expect(inserts.map((i) => i.mode)).toEqual(["online", "online"]);
    expect((jawab.body?.hariIni as Baris[]).length).toBe(2);
  });

  it("dosen dan staf yang berbeda dicatat masing-masing, offline lewat ceklis", async () => {
    const { app, panggil } = buatApp();
    const { tanya, inserts } = buatTanya({
      orang: [
        { jenis: "dosen", id: "d1", nama: "Ahmad Fauzi" },
        { jenis: "staf", id: "s2", nama: "Neng Yuliasari" },
      ],
    });
    pasangRuteAbsensiKampus(app, { tanya });

    const jawab = await panggil("POST /api/absensi/kampus", {
      body: { dosenId: "d1", stafId: "s2", mode: "offline" },
    });

    expect(inserts.map((i) => i.jenis)).toEqual(["dosen", "staf"]);
    expect(inserts.every((i) => i.mode === "offline")).toBe(true);
    expect(String(jawab.body?.pesan)).toContain("tercatat offline");
    const hariIni = jawab.body?.hariIni as Baris[];
    expect(hariIni.every((h) => h.mode === "offline")).toBe(true);
  });

  it("absen kedua tidak menggandakan catatan", async () => {
    const { app, panggil } = buatApp();
    const { tanya } = buatTanya({ orang: satuDosenSatuStafSama });
    pasangRuteAbsensiKampus(app, { tanya });

    await panggil("POST /api/absensi/kampus", { body: { dosenId: "d1", mode: "offline" } });
    const kedua = await panggil("POST /api/absensi/kampus", { body: { dosenId: "d1", mode: "online" } });

    expect(kedua.body?.tercatat).toEqual([]);
    expect((kedua.body?.ulang as Baris[]).map((c) => c.jenis)).toEqual(["dosen", "staf"]);
    expect(String(kedua.body?.pesan)).toContain("sudah absen hari ini");
    /* Mode yang tercatat pertama tidak berubah walau pilihan kedua berbeda. */
    expect((kedua.body?.ulang as Baris[]).every((c) => c.mode === "offline")).toBe(true);
  });

  it("menolak isian yang tidak lengkap atau mode yang tidak dikenal", async () => {
    const { app, panggil } = buatApp();
    const { tanya } = buatTanya({ orang: satuDosenSatuStafSama });
    pasangRuteAbsensiKampus(app, { tanya });

    const kosong = await panggil("POST /api/absensi/kampus", { body: { mode: "offline" } });
    expect(kosong.kode).toBe(400);
    expect(String(kosong.body?.pesan)).toContain("Pilih minimal satu nama");

    const modeSalah = await panggil("POST /api/absensi/kampus", {
      body: { dosenId: "d1", mode: "daring" },
    });
    expect(modeSalah.kode).toBe(400);

    const orangAsing = await panggil("POST /api/absensi/kampus", {
      body: { dosenId: "d9", mode: "offline" },
    });
    expect(orangAsing.kode).toBe(404);
  });

  it("tetap mencatat bila kolom mode belum bisa ditambahkan", async () => {
    const { app, panggil } = buatApp();
    const { tanya, inserts } = buatTanya({ orang: satuDosenSatuStafSama, izinkanAlter: false });
    pasangRuteAbsensiKampus(app, { tanya });

    const jawab = await panggil("POST /api/absensi/kampus", {
      body: { dosenId: "d1", mode: "online" },
    });

    expect(jawab.kode).toBeUndefined();
    expect(jawab.body?.modeTersimpan).toBe(false);
    expect(inserts.every((i) => i.mode === null)).toBe(true);
    expect((jawab.body?.tercatat as Baris[]).every((c) => c.mode === "offline")).toBe(true);
  });
});
