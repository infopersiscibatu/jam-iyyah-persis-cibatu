import { describe, expect, it } from "vitest";
// @ts-expect-error berkas server lama ditulis JavaScript tanpa tipe
import { adaNamaSama, namaBersih, namaInti, namaSama } from "../legacy-api/lib/namaOrang.js";

/**
 * Aturan penyamaan nama dosen & staf: cukup longgar untuk gelar dan tulisan yang
 * berbeda, cukup ketat supaya dua orang berbeda tidak dianggap sama.
 */

describe("nama orang pada daftar dosen & staf", () => {
  it("merapikan huruf, tanda baca, dan spasi", () => {
    expect(namaBersih("  Ahmad   Fauzi, S.Pd. ")).toBe("ahmad fauzi s pd");
    expect(namaInti("Dr. Ahmad Fauzi, M.Pd.")).toBe("ahmad fauzi");
    expect(namaInti("H. Ahmad Fauzi")).toBe("ahmad fauzi");
  });

  it("menganggap orang yang sama bila nama atau dua kata pertamanya sama", () => {
    expect(namaSama("Ahmad Fauzi", "ahmad fauzi")).toBe(true);
    expect(namaSama("Ahmad Fauzi", "Ahmad  Fauzi")).toBe(true);
    expect(namaSama("Ahmad Fauzi", "Ahmad Fauzi, S.Pd.")).toBe(true);
    expect(namaSama("Ahmad Fauzi", "Dr. Ahmad Fauzi, M.Pd.")).toBe(true);
  });

  it("membedakan orang yang namanya berbeda", () => {
    expect(namaSama("Ahmad Fauzi", "Ahmad Fauzan")).toBe(false);
    expect(namaSama("Ahmad Fauzi", "Ahmad")).toBe(false);
    expect(namaSama("Siti Aminah", "Ahmad Fauzi")).toBe(false);
    expect(namaSama("", "Ahmad Fauzi")).toBe(false);
  });

  it("memeriksa daftar nama sekaligus", () => {
    const staf = [{ nama: "Ahmad Fauzi, S.Pd." }, { nama: "Neng Yuliasari" }];
    expect(adaNamaSama(staf, "Ahmad Fauzi")).toBe(true);
    expect(adaNamaSama(staf, "Ahmad Fauzan")).toBe(false);
    expect(adaNamaSama([], "Ahmad Fauzi")).toBe(false);
  });
});
