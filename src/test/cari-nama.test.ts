import { describe, expect, it } from "vitest";

import { kataKunci, saringNama } from "../app/lib/cariNama";

/** Pencarian nama pada dropdown absensi kampus. */

const orang = [
  { id: "d1", nama: "Dr. Ahmad Fauzi, M.Pd." },
  { id: "d2", nama: "Siti Nurhaliza" },
  { id: "d3", nama: "Abdul Rahman Wahid" },
  { id: "s1", nama: "Neng Yuliasari" },
];

const id = (daftar: { id: string }[]) => daftar.map((o) => o.id);

describe("pencarian nama", () => {
  it("tanpa kata kunci menampilkan semua", () => {
    expect(id(saringNama(orang, ""))).toEqual(["d1", "d2", "d3", "s1"]);
    expect(id(saringNama(orang, "   "))).toEqual(["d1", "d2", "d3", "s1"]);
  });

  it("mencari sebagian nama tanpa memedulikan huruf besar dan tanda baca", () => {
    expect(id(saringNama(orang, "FAUZI"))).toEqual(["d1"]);
    expect(id(saringNama(orang, "fauzi"))).toEqual(["d1"]);
    expect(id(saringNama(orang, "m.pd"))).toEqual(["d1"]);
    expect(id(saringNama(orang, "yulia"))).toEqual(["s1"]);
  });

  it("kata kunci boleh dipecah dan urutannya bebas", () => {
    expect(id(saringNama(orang, "fauzi ahmad"))).toEqual(["d1"]);
    expect(id(saringNama(orang, "ahmad dr"))).toEqual(["d1"]);
    expect(id(saringNama(orang, "rahman abdul"))).toEqual(["d3"]);
    expect(id(saringNama(orang, "ahmad siti"))).toEqual([]);
  });

  it("kata yang tidak ada menghasilkan daftar kosong", () => {
    expect(saringNama(orang, "zzz")).toEqual([]);
  });

  it("kata kunci dirapikan menjadi kata-kata kecil", () => {
    expect(kataKunci("  Dr. Ahmad  ")).toEqual(["dr", "ahmad"]);
    expect(kataKunci("S.Pd.")).toEqual(["s", "pd"]);
  });
});
