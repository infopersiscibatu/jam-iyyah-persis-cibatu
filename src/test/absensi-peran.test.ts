import { describe, expect, it } from "vitest";
import { labelPeran, sebutanPeran } from "../app/lib/absensiPeran";

describe("sebutan peran absensi kampus", () => {
  it("menyebut satu peran apa adanya", () => {
    expect(labelPeran("dosen")).toBe("Dosen");
    expect(labelPeran("staf")).toBe("Staf");
    expect(sebutanPeran(["dosen"])).toBe("Dosen");
    expect(sebutanPeran(["staf"])).toBe("Staf");
  });

  it("menyebut dosen dan staf sekaligus bila namanya ada di keduanya", () => {
    expect(sebutanPeran(["dosen", "staf"])).toBe("Dosen dan Staf");
    expect(sebutanPeran(["staf", "dosen"])).toBe("Staf dan Dosen");
  });

  it("tidak mengulang peran yang sama", () => {
    expect(sebutanPeran(["dosen", "dosen"])).toBe("Dosen");
    expect(sebutanPeran([])).toBe("");
    expect(sebutanPeran(undefined)).toBe("");
  });
});
