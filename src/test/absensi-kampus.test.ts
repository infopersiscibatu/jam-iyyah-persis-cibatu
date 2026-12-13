import { describe, expect, it } from "vitest";
// @ts-expect-error berkas server lama ditulis JavaScript tanpa tipe
import pasangRuteAbsensiKampus from "../legacy-api/ruang-absensi-kampus.js";

/**
 * Uji alur absensi kampus: satu orang yang terdaftar sebagai dosen sekaligus staf
 * harus tercatat pada kedua barisnya sekali absen.
 */

const SIDIK = Array.from({ length: 128 }, (_, i) => i / 128);

type Baris = Record<string, unknown>;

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

function buatTanya(opsi: { orang: { jenis: string; id: string; nama: string }[]; denganWajah?: boolean }) {
  const tersimpan = new Set<string>();
  const inserts: { jenis: string; orang_id: string }[] = [];

  const tanya = async (sql: string, nilai: unknown[] = []) => {
    const teks = String(sql).replace(/\s+/g, " ").trim();

    if (teks.includes("from unit_pendidikan u")) {
      return { rows: [{ id: "unit-1", nama: "STAI PERSIS Cibatu" }] };
    }
    if (teks.startsWith("select (now() at time zone 'Asia/Jakarta')::date::text as tanggal")) {
      return { rows: [{ tanggal: "2026-05-12", jam: "07:12" }] };
    }
    if (teks.includes("then 'dosen' as jenis, id, nama, wajah")) {
      return { rows: [] };
    }
    if (teks.includes("select 'dosen' as jenis, id, nama, wajah from unit_dosen where unit_id = $1 and wajah is not null")) {
      return {
        rows: opsi.denganWajah === false
          ? []
          : opsi.orang.map((o) => ({ jenis: o.jenis, id: o.id, nama: o.nama, wajah: SIDIK })),
      };
    }
    if (teks.includes("select q.jenis, q.id, q.nama")) {
      return { rows: opsi.orang.map((o) => ({ jenis: o.jenis, id: o.id, nama: o.nama })) };
    }
    if (teks.startsWith("insert into absensi_kampus")) {
      const jenis = String(nilai[1]);
      const orangId = String(nilai[2]);
      const kunci = `${jenis}:${orangId}`;
      inserts.push({ jenis, orang_id: orangId });
      if (tersimpan.has(kunci)) return { rows: [] };
      tersimpan.add(kunci);
      return { rows: [{ id: String(tersimpan.size), jam: "07:12" }] };
    }
    if (teks.startsWith("select to_char(masuk at time zone 'Asia/Jakarta', 'HH24:MI') as jam")) {
      const kunci = `${String(nilai[1])}:${String(nilai[2])}`;
      return { rows: tersimpan.has(kunci) ? [{ jam: "07:12" }] : [] };
    }
    if (teks.includes("from absensi_kampus a")) {
      return {
        rows: [...tersimpan].map((k, i) => {
          const [jenis, orangId] = k.split(":");
          const orang = opsi.orang.find((o) => o.jenis === jenis && String(o.id) === orangId);
          return { id: String(i + 1), nama: orang?.nama ?? "", jenis, skor: 0, jam: "07:12" };
        }),
      };
    }
    if (teks.includes("(select count(*)::int from unit_dosen")) {
      return { rows: [{ dosen: 1, staf: 1, dosen_wajah: 1, staf_wajah: 0 }] };
    }
    throw new Error(`SQL belum ditangani uji: ${teks.slice(0, 90)}`);
  };

  return { tanya, inserts, tersimpan };
}

describe("absensi kampus", () => {
  it("satu absen mengisi baris dosen dan staf bila namanya ada di keduanya", async () => {
    const { app, panggil } = buatApp();
    const { tanya, inserts } = buatTanya({
      orang: [
        { jenis: "dosen", id: "d1", nama: "Ahmad Fauzi" },
        { jenis: "staf", id: "s1", nama: "Ahmad  Fauzi" },
      ],
    });
    pasangRuteAbsensiKampus(app, { tanya });

    const jawab = await panggil("POST /api/absensi/kampus", { body: { sidik: SIDIK } });

    expect(jawab.kode).toBeUndefined();
    expect(jawab.body?.cocok).toBe(true);
    expect(jawab.body?.sudah).toBe(false);
    expect(jawab.body?.jenisTercatat).toEqual(["dosen", "staf"]);
    expect(String(jawab.body?.pesan)).toContain("dosen dan staf");
    expect(inserts.map((i) => i.jenis)).toEqual(["dosen", "staf"]);
    expect((jawab.body?.hariIni as unknown[]).length).toBe(2);
  });

  it("absen kedua tidak menggandakan catatan", async () => {
    const { app, panggil } = buatApp();
    const { tanya, inserts } = buatTanya({
      orang: [
        { jenis: "dosen", id: "d1", nama: "Ahmad Fauzi" },
        { jenis: "staf", id: "s1", nama: "Ahmad Fauzi" },
      ],
    });
    pasangRuteAbsensiKampus(app, { tanya });

    await panggil("POST /api/absensi/kampus", { body: { sidik: SIDIK } });
    const kedua = await panggil("POST /api/absensi/kampus", { body: { sidik: SIDIK } });

    expect(kedua.body?.sudah).toBe(true);
    expect(String(kedua.body?.pesan)).toContain("sudah absen");
    expect(kedua.body?.jenisTercatat).toEqual(["dosen", "staf"]);
    /* Percobaan kedua tetap menyisipkan untuk kedua jenis, tetapi basis data menolaknya. */
    expect(inserts.length).toBe(4);
  });

  it("orang yang hanya terdaftar sebagai dosen tetap satu baris", async () => {
    const { app, panggil } = buatApp();
    const { tanya } = buatTanya({ orang: [{ jenis: "dosen", id: "d1", nama: "Siti Aminah" }] });
    pasangRuteAbsensiKampus(app, { tanya });

    const jawab = await panggil("POST /api/absensi/kampus", { body: { sidik: SIDIK } });

    expect(jawab.body?.jenisTercatat).toEqual(["dosen"]);
    expect(String(jawab.body?.pesan)).toContain("sebagai dosen");
    expect((jawab.body?.hariIni as unknown[]).length).toBe(1);
  });

  it("nama yang ditulis dengan gelar tetap dikenali sebagai orang yang sama", async () => {
    const { app, panggil } = buatApp();
    const { tanya } = buatTanya({
      orang: [
        { jenis: "dosen", id: "d1", nama: "Ahmad Fauzi" },
        { jenis: "staf", id: "s1", nama: "Dr. Ahmad Fauzi, M.Pd." },
        /* Orang lain yang namanya berbeda tidak ikut tercatat. */
        { jenis: "staf", id: "s2", nama: "Ahmad Fauzan" },
      ],
    });
    pasangRuteAbsensiKampus(app, { tanya });

    const jawab = await panggil("POST /api/absensi/kampus", { body: { sidik: SIDIK } });

    expect(jawab.body?.jenisTercatat).toEqual(["dosen", "staf"]);
    const hadir = jawab.body?.hariIni as { nama: string }[];
    expect(hadir.map((h) => h.nama)).toEqual(["Ahmad Fauzi", "Dr. Ahmad Fauzi, M.Pd."]);
  });
});
