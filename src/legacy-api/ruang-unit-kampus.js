// @ts-nocheck
import __m0 from "./lib/unit.js";
import __mNama from "./lib/namaOrang.js";

/**
 * Rute halaman Admin Kampus (unit perguruan tinggi):
 *  - Program studi (jurusan): tambah, ubah nama, dan hapus;
 *  - Dosen: nama beserta mata kuliah yang diampu (pilihan mata kuliah diambil
 *    dari menu Mata Kuliah jenjang kampus itu);
 *  - Staf: nama dan jabatan (jabatan ditulis bebas oleh petugas).
 *
 * Semua permintaan disaring dengan unit_id dari sesi, jadi kampus yang satu tidak
 * melihat data kampus lain. Program studi memakai tabel `jurusan` milik jenjang,
 * karena daftar itu juga dipakai borang mahasiswa dan halaman jenjang publik.
 */
const bantuanUnit = __m0;

const __ekspor = function pasangRuteKampus(app, { tanya }) {
  const { satu, sekolahWajib, angka } = bantuanUnit(tanya);

  const rapikan = (nilai, batas) => {
    if (nilai === null || nilai === undefined) return null;
    const teks = String(nilai).replace(/\r\n/g, "\n").trim();
    return teks ? teks.slice(0, batas) : null;
  };

  /** Jenjang pendidikan milik unit pada sesi, sekaligus penanda unitnya ada. */
  const jenjangUnit = async (unitId) => {
    const u = await satu("select jenjang_id from unit_pendidikan where id = $1", [unitId]);
    return u?.jenjang_id ?? null;
  };

  /** Singkatan program dari huruf awal tiap kata, mis. "Pendidikan Bahasa Arab" → PBA. */
  const singkatanProgram = (nama) => {
    const kata = String(nama || "")
      .replace(/[^A-Za-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean);
    const huruf = kata.map((k) => k.charAt(0).toUpperCase()).join("");
    return (huruf.length >= 2 ? huruf : String(nama || "").slice(0, 4).toUpperCase()).slice(0, 20);
  };

  const kodeBaru = (awalan) =>
    `${awalan}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

  /** Ubah nama program menjadi alamat (slug) yang aman dan belum terpakai. */
  const slugProgram = async (jenjangId, nama, kecuali = null) => {
    const dasar =
      String(nama || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40) || "program";
    let calon = dasar;
    for (let i = 2; i < 60; i += 1) {
      const dipakai = await satu(
        "select id from jurusan where jenjang_id = $1 and slug = $2 and ($3::text is null or id <> $3)",
        [jenjangId, calon, kecuali],
      );
      if (!dipakai) return calon;
      calon = `${dasar}-${i}`;
    }
    return `${dasar}-${Date.now().toString(36)}`;
  };

  /* -------------------------------- program studi -------------------------------- */

  const daftarJurusan = async (unitId, jenjangId) => {
    const { rows } = await tanya(
      `select j.id, j.slug, j.nama, j.urutan,
              (select count(*)::int from santri s
                where s.unit_id = $1 and s.program = j.slug) as jumlah
         from jurusan j
        where j.jenjang_id = $2
        order by j.urutan nulls last, j.nama`,
      [unitId, jenjangId],
    );
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      nama: r.nama ?? "",
      jumlah: angka(r.jumlah),
    }));
  };

  app.get("/api/unit/kampus/jurusan", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const jenjangId = await jenjangUnit(sesi.unit_id);
      if (!jenjangId) return res.status(404).json({ pesan: "Unit pendidikan tidak ditemukan." });
      res.json({ ok: true, jurusan: await daftarJurusan(sesi.unit_id, jenjangId) });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.post("/api/unit/kampus/jurusan", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const jenjangId = await jenjangUnit(sesi.unit_id);
      if (!jenjangId) return res.status(404).json({ pesan: "Unit pendidikan tidak ditemukan." });

      const nama = rapikan(req.body?.nama, 120);
      if (!nama) return res.status(400).json({ pesan: "Nama program studi belum diisi." });
      if (nama.length < 2) return res.status(400).json({ pesan: "Nama program studi minimal 2 huruf." });

      const sama = await satu(
        "select id from jurusan where jenjang_id = $1 and lower(nama) = lower($2)",
        [jenjangId, nama],
      );
      if (sama) return res.status(400).json({ pesan: `Program studi "${nama}" sudah terdaftar.` });

      const slug = await slugProgram(jenjangId, nama);
      const id = kodeBaru("jr");
      const urutan = angka(
        (await satu("select coalesce(max(urutan), 0)::int + 1 as n from jurusan where jenjang_id = $1", [jenjangId]))?.n,
      );
      await tanya(
        `insert into jurusan (id, jenjang_id, slug, singkatan, nama, fokus, urutan, aktif)
         values ($1, $2, $3, $4, $5, '[]'::jsonb, $6, true)`,
        [id, jenjangId, slug, singkatanProgram(nama), nama, urutan],
      );
      /* Program baru langsung dipakai unit ini supaya muncul di borang mahasiswa. */
      await tanya(
        `update unit_pendidikan
            set jurusan = jurusan || to_jsonb($2::text)
          where id = $1 and not (jurusan ? $2)`,
        [sesi.unit_id, slug],
      );

      res.json({
        ok: true,
        jurusan: await daftarJurusan(sesi.unit_id, jenjangId),
        pesan: `Program studi ${nama} ditambahkan.`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.put("/api/unit/kampus/jurusan/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const jenjangId = await jenjangUnit(sesi.unit_id);
      if (!jenjangId) return res.status(404).json({ pesan: "Unit pendidikan tidak ditemukan." });

      const jurusan = await satu("select id, nama from jurusan where id = $1 and jenjang_id = $2", [
        String(req.params.id),
        jenjangId,
      ]);
      if (!jurusan) return res.status(404).json({ pesan: "Program studi tidak ditemukan pada jenjang ini." });

      const nama = rapikan(req.body?.nama, 120) ?? jurusan.nama;
      if (nama.length < 2) return res.status(400).json({ pesan: "Nama program studi minimal 2 huruf." });

      const sama = await satu(
        "select id from jurusan where jenjang_id = $1 and lower(nama) = lower($2) and id <> $3",
        [jenjangId, nama, jurusan.id],
      );
      if (sama) return res.status(400).json({ pesan: `Program studi "${nama}" sudah terdaftar.` });

      await tanya("update jurusan set nama = $2, diperbarui = now() where id = $1", [jurusan.id, nama]);

      res.json({
        ok: true,
        jurusan: await daftarJurusan(sesi.unit_id, jenjangId),
        pesan: `Program studi ${nama} diperbarui.`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.delete("/api/unit/kampus/jurusan/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const jenjangId = await jenjangUnit(sesi.unit_id);
      if (!jenjangId) return res.status(404).json({ pesan: "Unit pendidikan tidak ditemukan." });

      const jurusan = await satu("select id, slug, nama from jurusan where id = $1 and jenjang_id = $2", [
        String(req.params.id),
        jenjangId,
      ]);
      if (!jurusan) return res.status(404).json({ pesan: "Program studi tidak ditemukan pada jenjang ini." });

      const dipakai = await satu("select count(*)::int as n from santri where unit_id = $1 and program = $2", [
        sesi.unit_id,
        jurusan.slug,
      ]);
      if (angka(dipakai?.n) > 0) {
        return res.status(400).json({
          pesan: `Program studi ini dipakai ${dipakai.n} mahasiswa. Pindahkan program mereka lebih dahulu pada menu Mahasiswa.`,
        });
      }

      await tanya("update unit_pendidikan set jurusan = jurusan - $2 where id = $1", [sesi.unit_id, jurusan.slug]);
      await tanya("delete from jurusan where id = $1", [jurusan.id]);

      res.json({
        ok: true,
        jurusan: await daftarJurusan(sesi.unit_id, jenjangId),
        pesan: `Program studi ${jurusan.nama} dihapus.`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /* ----------------------------------- dosen ----------------------------------- */

  const daftarMapel = async (jenjangId) => {
    const { rows } = await tanya(
      "select id, nama from mata_pelajaran where jenjang_id = $1 and aktif order by kelompok nulls last, nama",
      [jenjangId],
    );
    return rows.map((r) => ({ id: r.id, nama: r.nama ?? "" }));
  };

  const daftarDosen = async (unitId) => {
    const { rows } = await tanya(
      `select d.id, d.nama, d.urutan, (d.wajah is not null) as punya_wajah, d.wajah_dibuat,
              coalesce(
                (select json_agg(json_build_object('id', m.id, 'nama', m.nama) order by m.nama)
                   from unit_dosen_mapel dm
                   join mata_pelajaran m on m.id = dm.mapel_id
                  where dm.dosen_id = d.id),
                '[]'::json
              ) as mapel
         from unit_dosen d
        where d.unit_id = $1
        order by d.urutan, d.nama`,
      [unitId],
    );
    return rows.map((r) => ({
      id: r.id,
      nama: r.nama ?? "",
      mapel: Array.isArray(r.mapel) ? r.mapel : [],
      /** Sidik wajah tersimpan (menu Dosen → tombol Wajah). */
      punyaWajah: Boolean(r.punya_wajah),
      wajahDiperbarui: r.wajah_dibuat ? new Date(r.wajah_dibuat).toISOString() : null,
    }));
  };

  /** Mata kuliah yang dikirim borang: larik id, disaring agar hanya milik jenjang ini. */
  const mapelSah = async (jenjangId, nilai) => {
    const diminta = Array.isArray(nilai) ? nilai.map((x) => String(x).trim()).filter(Boolean) : [];
    if (diminta.length === 0) return [];
    const { rows } = await tanya(
      "select id from mata_pelajaran where jenjang_id = $1 and id = any($2)",
      [jenjangId, diminta],
    );
    return rows.map((r) => r.id);
  };

  const simpanMapelDosen = async (dosenId, mapelIds) => {
    await tanya("delete from unit_dosen_mapel where dosen_id = $1", [dosenId]);
    for (const mapelId of mapelIds) {
      await tanya("insert into unit_dosen_mapel (dosen_id, mapel_id) values ($1, $2) on conflict do nothing", [
        dosenId,
        mapelId,
      ]);
    }
  };

  app.get("/api/unit/kampus/dosen", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const jenjangId = await jenjangUnit(sesi.unit_id);
      if (!jenjangId) return res.status(404).json({ pesan: "Unit pendidikan tidak ditemukan." });
      res.json({
        ok: true,
        dosen: await daftarDosen(sesi.unit_id),
        mapel: await daftarMapel(jenjangId),
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.post("/api/unit/kampus/dosen", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const jenjangId = await jenjangUnit(sesi.unit_id);
      if (!jenjangId) return res.status(404).json({ pesan: "Unit pendidikan tidak ditemukan." });

      const nama = rapikan(req.body?.nama, 120);
      if (!nama) return res.status(400).json({ pesan: "Nama dosen belum diisi." });
      if (nama.length < 3) return res.status(400).json({ pesan: "Nama dosen minimal 3 huruf." });

      const sama = await satu("select id from unit_dosen where unit_id = $1 and lower(nama) = lower($2)", [
        sesi.unit_id,
        nama,
      ]);
      if (sama) return res.status(400).json({ pesan: `Dosen "${nama}" sudah terdaftar.` });

      const id = kodeBaru("ud");
      const urutan = angka(
        (await satu("select coalesce(max(urutan), 0)::int + 1 as n from unit_dosen where unit_id = $1", [
          sesi.unit_id,
        ]))?.n,
      );
      await tanya("insert into unit_dosen (id, unit_id, nama, urutan) values ($1, $2, $3, $4)", [
        id,
        sesi.unit_id,
        nama,
        urutan,
      ]);
      await simpanMapelDosen(id, await mapelSah(jenjangId, req.body?.mapel));

      res.json({
        ok: true,
        dosen: await daftarDosen(sesi.unit_id),
        mapel: await daftarMapel(jenjangId),
        pesan: `Dosen ${nama} ditambahkan.`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.put("/api/unit/kampus/dosen/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const jenjangId = await jenjangUnit(sesi.unit_id);
      if (!jenjangId) return res.status(404).json({ pesan: "Unit pendidikan tidak ditemukan." });

      const dosen = await satu("select id, nama from unit_dosen where id = $1 and unit_id = $2", [
        String(req.params.id),
        sesi.unit_id,
      ]);
      if (!dosen) return res.status(404).json({ pesan: "Dosen tidak ditemukan di kampus ini." });

      const nama = rapikan(req.body?.nama, 120) ?? dosen.nama;
      if (nama.length < 3) return res.status(400).json({ pesan: "Nama dosen minimal 3 huruf." });

      const sama = await satu(
        "select id from unit_dosen where unit_id = $1 and lower(nama) = lower($2) and id <> $3",
        [sesi.unit_id, nama, dosen.id],
      );
      if (sama) return res.status(400).json({ pesan: `Dosen "${nama}" sudah terdaftar.` });

      await tanya("update unit_dosen set nama = $2, diperbarui = now() where id = $1", [dosen.id, nama]);
      await simpanMapelDosen(dosen.id, await mapelSah(jenjangId, req.body?.mapel));

      res.json({
        ok: true,
        dosen: await daftarDosen(sesi.unit_id),
        mapel: await daftarMapel(jenjangId),
        pesan: `Data dosen ${nama} diperbarui.`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.delete("/api/unit/kampus/dosen/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const dosen = await satu("select id, nama from unit_dosen where id = $1 and unit_id = $2", [
        String(req.params.id),
        sesi.unit_id,
      ]);
      if (!dosen) return res.status(404).json({ pesan: "Dosen tidak ditemukan di kampus ini." });

      await tanya("delete from unit_dosen where id = $1", [dosen.id]);
      const jenjangId = await jenjangUnit(sesi.unit_id);
      res.json({
        ok: true,
        dosen: await daftarDosen(sesi.unit_id),
        mapel: jenjangId ? await daftarMapel(jenjangId) : [],
        pesan: `Dosen ${dosen.nama} dihapus.`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /* ----------------------------------- staf ----------------------------------- */

  const daftarStaf = async (unitId) => {
    const { rows } = await tanya(
      `select id, nama, jabatan, (wajah is not null) as punya_wajah, wajah_dibuat
         from unit_staf where unit_id = $1 order by urutan, nama`,
      [unitId],
    );
    return rows.map((r) => ({
      id: r.id,
      nama: r.nama ?? "",
      jabatan: r.jabatan ?? "",
      punyaWajah: Boolean(r.punya_wajah),
      wajahDiperbarui: r.wajah_dibuat ? new Date(r.wajah_dibuat).toISOString() : null,
    }));
  };

  app.get("/api/unit/kampus/staf", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      res.json({ ok: true, staf: await daftarStaf(sesi.unit_id) });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.post("/api/unit/kampus/staf", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const nama = rapikan(req.body?.nama, 120);
      const jabatan = rapikan(req.body?.jabatan, 80);
      if (!nama) return res.status(400).json({ pesan: "Nama staf belum diisi." });
      if (nama.length < 3) return res.status(400).json({ pesan: "Nama staf minimal 3 huruf." });
      if (!jabatan) return res.status(400).json({ pesan: "Jabatan staf belum diisi." });

      const sama = await satu("select id from unit_staf where unit_id = $1 and lower(nama) = lower($2)", [
        sesi.unit_id,
        nama,
      ]);
      if (sama) return res.status(400).json({ pesan: `Staf "${nama}" sudah terdaftar.` });

      const id = kodeBaru("us");
      const urutan = angka(
        (await satu("select coalesce(max(urutan), 0)::int + 1 as n from unit_staf where unit_id = $1", [
          sesi.unit_id,
        ]))?.n,
      );
      await tanya("insert into unit_staf (id, unit_id, nama, jabatan, urutan) values ($1, $2, $3, $4, $5)", [
        id,
        sesi.unit_id,
        nama,
        jabatan,
        urutan,
      ]);

      res.json({ ok: true, staf: await daftarStaf(sesi.unit_id), pesan: `Staf ${nama} ditambahkan.` });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.put("/api/unit/kampus/staf/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const staf = await satu("select id, nama from unit_staf where id = $1 and unit_id = $2", [
        String(req.params.id),
        sesi.unit_id,
      ]);
      if (!staf) return res.status(404).json({ pesan: "Staf tidak ditemukan di kampus ini." });

      const nama = rapikan(req.body?.nama, 120) ?? staf.nama;
      const jabatan = rapikan(req.body?.jabatan, 80);
      if (nama.length < 3) return res.status(400).json({ pesan: "Nama staf minimal 3 huruf." });
      if (!jabatan) return res.status(400).json({ pesan: "Jabatan staf belum diisi." });

      const sama = await satu(
        "select id from unit_staf where unit_id = $1 and lower(nama) = lower($2) and id <> $3",
        [sesi.unit_id, nama, staf.id],
      );
      if (sama) return res.status(400).json({ pesan: `Staf "${nama}" sudah terdaftar.` });

      await tanya("update unit_staf set nama = $2, jabatan = $3, diperbarui = now() where id = $1", [
        staf.id,
        nama,
        jabatan,
      ]);

      res.json({ ok: true, staf: await daftarStaf(sesi.unit_id), pesan: `Data staf ${nama} diperbarui.` });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /* ---------------------------------- wajah ---------------------------------- */
  /* Sidik wajah (128 angka) dari peramban disimpan pada baris dosen/staf, lalu
     dipakai halaman #/absensi/kampus untuk mengenali wajah saat absen. */

  const PANJANG_SIDIK = 128;

  const bacaSidik = (nilai) => {
    if (!Array.isArray(nilai) || nilai.length !== PANJANG_SIDIK) return null;
    const angka = nilai.map((x) => Number(x));
    return angka.every((x) => Number.isFinite(x)) ? angka : null;
  };

  const tabelWajah = (jenis) => (jenis === "dosen" ? "unit_dosen" : jenis === "staf" ? "unit_staf" : null);

  /** Daftar terbaru dosen + staf beserta status wajahnya. */
  const muatanWajah = async (unitId) => {
    const jenjangId = await jenjangUnit(unitId);
    return {
      dosen: await daftarDosen(unitId),
      staf: await daftarStaf(unitId),
      mapel: jenjangId ? await daftarMapel(jenjangId) : [],
    };
  };

  app.post("/api/unit/kampus/wajah", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const jenis = String(req.body?.jenis ?? "").trim();
      const tabel = tabelWajah(jenis);
      if (!tabel) return res.status(400).json({ pesan: "Jenis pemilik wajah harus dosen atau staf." });

      const sidik = bacaSidik(req.body?.sidik);
      if (!sidik) {
        return res.status(400).json({ pesan: "Wajah belum terbaca. Ulangi pengambilan wajah dengan pencahayaan cukup." });
      }

      const orang = await satu(`select id, nama from ${tabel} where id = $1 and unit_id = $2`, [
        String(req.body?.id ?? ""),
        sesi.unit_id,
      ]);
      if (!orang) return res.status(404).json({ pesan: "Data tidak ditemukan di kampus ini." });

      await tanya(`update ${tabel} set wajah = $2::text::jsonb, wajah_dibuat = now(), diperbarui = now() where id = $1`, [
        orang.id,
        JSON.stringify(sidik),
      ]);

      res.json({
        ok: true,
        ...(await muatanWajah(sesi.unit_id)),
        pesan: `Wajah ${orang.nama} tersimpan. Sekarang bisa dipakai untuk absensi.`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.delete("/api/unit/kampus/wajah/:jenis/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const tabel = tabelWajah(String(req.params.jenis ?? "").trim());
      if (!tabel) return res.status(400).json({ pesan: "Jenis pemilik wajah harus dosen atau staf." });

      const orang = await satu(`select id, nama from ${tabel} where id = $1 and unit_id = $2`, [
        String(req.params.id ?? ""),
        sesi.unit_id,
      ]);
      if (!orang) return res.status(404).json({ pesan: "Data tidak ditemukan di kampus ini." });

      await tanya(`update ${tabel} set wajah = null, wajah_dibuat = null, diperbarui = now() where id = $1`, [
        orang.id,
      ]);

      res.json({
        ok: true,
        ...(await muatanWajah(sesi.unit_id)),
        pesan: `Wajah ${orang.nama} dihapus.`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /* --------------------------------- absensi --------------------------------- */
  /*
   * Rekap kehadiran dosen & staf dari layar absensi wajah (#/absensi/kampus).
   *
   * Disajikan sebagai daftar hadir bulanan seperti di kertas: satu baris untuk setiap
   * dosen/staf, satu kolom untuk setiap tanggal. Kolom yang terisi berarti orang itu
   * hadir pada tanggal tersebut, beserta jam masuknya.
   */

  const BULAN_SAH = /^\d{4}-(0[1-9]|1[0-2])$/;

  /** Bulan berjalan menurut waktu Indonesia (WIB) dalam bentuk YYYY-MM. */
  const bulanBerjalan = async () =>
    (await satu("select to_char(now() at time zone 'Asia/Jakarta', 'YYYY-MM') as bulan"))?.bulan ?? "";

  /** Jumlah hari pada sebuah bulan ("2026-02" → 28). */
  const jumlahHari = (bulan) => {
    const [tahun, bln] = String(bulan).split("-").map((n) => Number.parseInt(n, 10));
    if (!tahun || !bln) return 0;
    return new Date(Date.UTC(tahun, bln, 0)).getUTCDate();
  };

  /** Dosen dan staf kampus — urutan dosen mengikuti menu Dosen, staf menurut nama. */
  const daftarOrang = async (unitId) => {
    const dosen = await tanya(
      `select id, nama, (wajah is not null) as punya_wajah
         from unit_dosen
        where unit_id = $1
        order by coalesce(urutan, 0), nama`,
      [unitId],
    );
    const staf = await tanya(
      `select id, nama, (wajah is not null) as punya_wajah
         from unit_staf
        where unit_id = $1
        order by nama`,
      [unitId],
    );

    /* Satu orang bisa terdaftar sebagai dosen sekaligus staf (dua baris, dua id).
       Barisnya ditandai `ganda` supaya tampilan bisa menjelaskan bahwa satu kali absen
       mengisi kedua baris itu. Nama disamakan dengan aturan lib/namaOrang.js, jadi
       "Ahmad Fauzi" di daftar dosen tetap cocok dengan "Ahmad Fauzi, S.Pd." di daftar staf. */
    const tandai = (daftar, lain) =>
      daftar.map((o) => ({ ...o, ganda: __mNama.adaNamaSama(lain, o.nama) }));

    const dosenBertanda = tandai(dosen.rows, staf.rows);
    const stafBertanda = tandai(staf.rows, dosen.rows);
    return {
      dosen: dosenBertanda,
      staf: stafBertanda,
      /** Jumlah orang pada daftar dosen yang namanya juga ada di daftar staf. */
      ganda: dosenBertanda.filter((o) => o.ganda).length,
    };
  };

  const rekapAbsensiBulan = async (unitId, bulan) => {
    const jumlah = jumlahHari(bulan);
    const orang = await daftarOrang(unitId);

    const { rows } = await tanya(
      `select a.id::text as id, a.jenis, a.orang_id,
              extract(day from a.tanggal)::int as tanggal,
              to_char(a.masuk at time zone 'Asia/Jakarta', 'HH24:MI') as jam
         from absensi_kampus a
        where a.unit_id = $1
          and a.tanggal >= $2::date
          and a.tanggal < ($2::date + interval '1 month')
        order by a.tanggal, a.masuk`,
      [unitId, `${bulan}-01`],
    );

    /* Kehadiran dikumpulkan per orang: { "3": { id, jam }, "4": { … } } */
    const peta = new Map();
    for (const r of rows) {
      const kunci = `${r.jenis}:${r.orang_id}`;
      const isi = peta.get(kunci) ?? {};
      isi[String(r.tanggal)] = { id: String(r.id), jam: r.jam ?? "" };
      peta.set(kunci, isi);
    }

    const baris = (jenis, daftar) =>
      daftar.map((o) => {
        const isi = peta.get(`${jenis}:${o.id}`) ?? {};
        return {
          id: String(o.id),
          nama: o.nama ?? "",
          punyaWajah: Boolean(o.punya_wajah),
          /** Namanya juga terdaftar pada daftar dosen/staf yang lain. */
          ganda: Boolean(o.ganda),
          /** Tanggal (1–31) → catatan kehadiran pada tanggal itu. */
          hari: isi,
          total: Object.keys(isi).length,
        };
      });

    const dosen = baris("dosen", orang.dosen);
    const staf = baris("staf", orang.staf);
    const sekarang = await satu(
      "select (now() at time zone 'Asia/Jakarta')::date::text as tanggal, to_char(now() at time zone 'Asia/Jakarta', 'YYYY-MM') as bulan",
    );

    return {
      ok: true,
      bulan,
      /** Bulan hari ini menurut server — dipakai untuk tombol "Bulan ini". */
      bulanIni: sekarang?.bulan ?? "",
      /** Tanggal hari ini (YYYY-MM-DD) — kolomnya ditandai pada tabel. */
      tanggalIni: sekarang?.tanggal ?? null,
      hari: jumlah,
      dosen,
      staf,
      ringkas: {
        dosen: dosen.length,
        staf: staf.length,
        berwajah: [...dosen, ...staf].filter((o) => o.punyaWajah).length,
        hadirDosen: dosen.filter((o) => o.total > 0).length,
        hadirStaf: staf.filter((o) => o.total > 0).length,
        catatan: rows.length,
        /** Jumlah orang yang terdaftar sebagai dosen sekaligus staf. */
        ganda: orang.ganda ?? 0,
      },
    };
  };

  app.get("/api/unit/kampus/absensi", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const diminta = String(req.query?.bulan ?? "").trim();
      const bulan = BULAN_SAH.test(diminta) ? diminta : await bulanBerjalan();
      res.json(await rekapAbsensiBulan(sesi.unit_id, bulan));
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /* Menghapus satu catatan kehadiran: dipakai bila wajah orang lain ikut tercatat. */
  app.delete("/api/unit/kampus/absensi/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const id = String(req.params.id ?? "").trim();
      if (!/^\d{1,18}$/.test(id)) return res.status(400).json({ pesan: "Catatan absensi tidak dikenali." });

      const hapus = await satu(
        "delete from absensi_kampus where id = $1::bigint and unit_id = $2 returning nama",
        [id, sesi.unit_id],
      );
      if (!hapus) return res.status(404).json({ pesan: "Catatan absensi tidak ditemukan di kampus ini." });

      res.json({ ok: true, pesan: `Catatan kehadiran ${hapus.nama} dihapus.` });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.delete("/api/unit/kampus/staf/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const staf = await satu("select id, nama from unit_staf where id = $1 and unit_id = $2", [
        String(req.params.id),
        sesi.unit_id,
      ]);
      if (!staf) return res.status(404).json({ pesan: "Staf tidak ditemukan di kampus ini." });

      await tanya("delete from unit_staf where id = $1", [staf.id]);
      res.json({ ok: true, staf: await daftarStaf(sesi.unit_id), pesan: `Staf ${staf.nama} dihapus.` });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });
};

export default __ekspor;
