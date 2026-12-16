// @ts-nocheck
import __m0 from "./lib/unit.js";
import __m1 from "./lib/notifikasiWali.js";
import __m2 from "./lib/quran.js";
import __m3 from "./lib/hapusSantri.js";
/**
 * Rute halaman Admin Sekolah:
 *  - statistik sekolah (jumlah siswa, alumni, rombel, guru, sebaran kelas);
 *  - daftar siswa beserta tambah, ubah, dan hapus — isiannya sama dengan formulir SPMB;
 *  - daftar alumni, termasuk memindahkan siswa yang sudah lulus menjadi alumni.
 *
 * Siswa hasil pendaftaran SPMB yang sudah diverifikasi petugas SPMB masuk sendiri ke
 * tabel siswa di sini (lihat ruang-unit.js → selaraskanSantri). Semua permintaan
 * disaring dengan unit_id dari sesi, jadi satu sekolah tidak melihat data sekolah lain.
 */
const bantuanUnit = __m0;
const pesanWali = __m1;
const bantuanHapusSantri = __m3;
const { periksaSetoran } = __m2;

const STATUS_SANTRI = ["aktif", "calon", "lulus", "pindah", "nonaktif"];

const __ekspor = function pasangRuteUnitSekolah(app, { tanya, push }) {
  const { satu, sekolahWajib, angka } = bantuanUnit(tanya);
  const hapusPeserta = bantuanHapusSantri(tanya);

  const rapikan = (nilai, batas) => {
    if (nilai === null || nilai === undefined) return null;
    const teks = String(nilai).replace(/\r\n/g, "\n").trim();
    return teks ? teks.slice(0, batas) : null;
  };

  const tanggalSah = (nilai) => {
    const teks = rapikan(nilai, 10);
    if (!teks) return null;
    return /^\d{4}-\d{2}-\d{2}$/.test(teks) ? teks : null;
  };

  const angkaBulat = (nilai, cadangan = null) => {
    const n = Number.parseInt(String(nilai ?? ""), 10);
    return Number.isFinite(n) ? n : cadangan;
  };

  const barisSiswa = (r) => ({
    id: r.id,
    nama: r.nama ?? "",
    program: r.program ?? "",
    /** Kelas/rombel peserta didik, dipakai panel nilai & tahfidz. */
    kelas: r.kelas ?? "",
    waliNama: r.wali_nama ?? "",
    waliTelepon: r.wali_telepon ?? "",
    /** PIN yang dipakai wali santri untuk masuk ke portal wali. */
    pinWali: r.pin_wali ?? "",
    /** Nama jurusan (program) yang dipakai, bila terdaftar pada jenjang ini. */
    programNama: r.program_nama ?? "",
    /** Foto profil yang diunggah wali, bila sudah ada. */
    foto: r.foto_url ?? "",
    jenjang: r.jenjang ?? "",
    sekolah: r.sekolah ?? "",
    status: r.status ?? "aktif",
    /** Sudah tercatat di daftar alumni — dipakai borang untuk memilih tombol yang tepat. */
    alumni: Number(r.alumni ?? 0) > 0,
    /** Jumlah tagihan yang belum lunas, dipakai untuk menjelaskan kelulusan yang tertahan. */
    tagihanTerbuka: Number(r.tagihan_terbuka ?? 0),
    dariSpmb: r.pendaftar_id !== null && r.pendaftar_id !== undefined,
    dibuat: r.dibuat ? new Date(r.dibuat).toISOString() : null,
    diperbarui: r.diperbarui ? new Date(r.diperbarui).toISOString() : null,
  });

  /**
   * Daftar program (jurusan) pada jenjang sebuah unit, urut mengikuti daftar
   * program yang dipakai unit itu. Dipakai borang siswa/mahasiswa dan tabelnya.
   */
  const programJenjang = async (unitId) => {
    const u = await satu("select jenjang_id, jurusan from unit_pendidikan where id = $1", [unitId]);
    if (!u) return [];
    const { rows } = await tanya(
      "select slug, nama from jurusan where jenjang_id = $1 order by urutan nulls last, nama",
      [u.jenjang_id],
    );
    const peta = new Map(rows.map((r) => [r.slug, r.nama]));
    const dipakai = Array.isArray(u.jurusan) ? u.jurusan : [];
    const daftar = dipakai.map((slug) => ({ slug, nama: peta.get(slug) ?? slug }));
    for (const r of rows)
      if (!dipakai.includes(r.slug)) daftar.push({ slug: r.slug, nama: r.nama });
    return daftar;
  };

  const barisAlumni = (r) => ({
    id: r.id,
    nama: r.nama ?? "",
    nis: r.nis ?? "",
    tahunLulus: r.tahun_lulus ?? null,
    pekerjaan: r.pekerjaan ?? "",
    instansi: r.instansi ?? "",
    kota: r.kota ?? "",
    telepon: r.telepon ?? "",
    catatan: r.catatan ?? "",
    dariSiswa: (r.santri_id ?? null) !== null,
    santriId: r.santri_id ?? "",
    dibuat: r.dibuat ? new Date(r.dibuat).toISOString() : null,
  });

  const hitungSiswa = async (unitId) => {
    const r = await satu(
      `select count(*) filter (where status = 'aktif')::int as aktif,
              count(*) filter (where status = 'calon')::int as calon,
              count(*) filter (where status = 'lulus')::int as lulus,
              count(*)::int as semua
         from santri where unit_id = $1`,
      [unitId],
    );
    return {
      aktif: angka(r?.aktif),
      calon: angka(r?.calon),
      lulus: angka(r?.lulus),
      semua: angka(r?.semua),
    };
  };

  const hitungAlumni = async (unitId) =>
    angka(
      (await satu("select count(*)::int as n from alumni where unit_id = $1 and aktif", [unitId]))
        ?.n,
    );

  /* ------------------------------- statistik ------------------------------- */

  app.get("/api/unit/sekolah/statistik", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const unit = await satu(
        `select u.id, u.nama, u.slug, u.daerah, u.alamat, u.pimpinan, u.rombel, u.guru, u.staf,
                u.akreditasi, u.npsn, u.berdiri, u.jam, u.status, u.ekstrakurikuler,
                coalesce(jsonb_array_length(u.jurusan), 0) as jurusan,
                j.singkatan, j.nama as jenjang_nama
           from unit_pendidikan u
           left join jenjang j on j.id = u.jenjang_id
          where u.id = $1`,
        [sesi.unit_id],
      );
      if (!unit) return res.status(404).json({ pesan: "Sekolah tidak ditemukan." });

      const siswa = await satu(
        `select count(*)::int as aktif,
                count(distinct kelas)::int as kelas
           from santri
          where unit_id = $1 and status = 'aktif'`,
        [unit.id],
      );

      const calon = await satu(
        `select count(*)::int as n from santri where unit_id = $1 and status = 'calon'`,
        [unit.id],
      );
      const lulus = await satu(
        `select count(*)::int as n from santri where unit_id = $1 and status = 'lulus'`,
        [unit.id],
      );

      const perKelas = (
        await tanya(
          `select coalesce(nullif(trim(kelas), ''), '') as kelas,
                  count(*)::int as jumlah
             from santri
            where unit_id = $1 and status = 'aktif'
            group by 1
            order by 1`,
          [unit.id],
        )
      ).rows.map((r) => ({
        kelas: r.kelas || "Belum ada kelas",
        jumlah: angka(r.jumlah),
      }));

      const alumni = await satu(
        `select count(*)::int as total,
                count(distinct tahun_lulus)::int as angkatan,
                max(tahun_lulus)::int as terakhir
           from alumni where unit_id = $1 and aktif`,
        [unit.id],
      );

      const alumniPerTahun = (
        await tanya(
          `select coalesce(tahun_lulus, 0)::int as tahun, count(*)::int as jumlah
             from alumni
            where unit_id = $1 and aktif
            group by 1
            order by 1 desc`,
          [unit.id],
        )
      ).rows.map((r) => ({
        tahun: r.tahun ? String(r.tahun) : "Tahun belum dicatat",
        jumlah: angka(r.jumlah),
      }));

      const pengurus = await satu(
        "select admin_sekolah from admin_unit_sekolah where unit_id = $1",
        [unit.id],
      );

      res.json({
        ok: true,
        diperbarui: new Date().toISOString(),
        unit: {
          id: unit.id,
          nama: unit.nama,
          slug: unit.slug,
          jenjang: unit.singkatan ?? unit.jenjang_nama ?? "-",
          jenjangNama: unit.jenjang_nama ?? "",
          daerah: unit.daerah ?? "",
          alamat: unit.alamat ?? "",
          pimpinan: unit.pimpinan ?? "",
          akreditasi: unit.akreditasi ?? "",
          npsn: unit.npsn ?? "",
          berdiri: unit.berdiri ? String(unit.berdiri) : "",
          jam: unit.jam ?? "",
          status: unit.status ?? "",
          rombel: angka(unit.rombel),
          guru: angka(unit.guru),
          staf: angka(unit.staf),
          jurusan: angka(unit.jurusan),
          ekstrakurikuler: Array.isArray(unit.ekstrakurikuler) ? unit.ekstrakurikuler.length : 0,
        },
        siswa: {
          aktif: angka(siswa?.aktif),
          kelas: angka(siswa?.kelas),
          calon: angka(calon?.n),
          lulus: angka(lulus?.n),
          perKelas,
        },
        alumni: {
          total: angka(alumni?.total),
          angkatan: angka(alumni?.angkatan),
          terakhir: alumni?.terakhir ? String(alumni.terakhir) : "",
          perTahun: alumniPerTahun,
        },
        pengurusSekolah: String(pengurus?.admin_sekolah ?? "").trim(),
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /* --------------------------------- siswa --------------------------------- */

  /* status: aktif | calon | lulus | semua */
  app.get("/api/unit/sekolah/siswa", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const status = ["aktif", "calon", "lulus", "semua"].includes(String(req.query.status ?? ""))
        ? String(req.query.status)
        : "aktif";
      const cari = rapikan(req.query.cari, 60) ?? "";
      const kelas = rapikan(req.query.kelas, 30) ?? "";
      const batas = Math.min(Math.max(angkaBulat(req.query.batas, 60) ?? 60, 1), 200);
      const lewat = Math.max(angkaBulat(req.query.lewat, 0) ?? 0, 0);

      const nilai = [sesi.unit_id];
      let kondisi = "s.unit_id = $1";
      if (status !== "semua") {
        nilai.push(status);
        kondisi += ` and s.status = $${nilai.length}`;
      }
      if (cari) {
        nilai.push(`%${cari}%`);
        kondisi += ` and (s.nama ilike $${nilai.length} or coalesce(s.wali_nama,'') ilike $${nilai.length} or coalesce(s.wali_telepon,'') ilike $${nilai.length})`;
      }
      if (kelas) {
        nilai.push(kelas);
        kondisi += ` and coalesce(nullif(trim(kelas), ''), '') = $${nilai.length}`;
      }

      const { rows } = await tanya(
        `select s.id, s.nama, s.program, s.kelas, s.wali_nama, s.wali_telepon, s.pin_wali, s.status, s.pendaftar_id,
                (select p.nama from jurusan p where p.jenjang_id = s.jenjang_id and p.slug = s.program) as program_nama,
                (select m.url from media m where m.id = s.foto_media_id) as foto_url,
                (select count(*)::int from alumni a where a.santri_id = s.id) as alumni,
                (select count(*)::int from tagihan t
                  where t.santri_id = s.id and t.status in ('belum', 'menunggu')) as tagihan_terbuka,
                s.dibuat, s.diperbarui,
                coalesce(j.singkatan, j.nama, '') as jenjang,
                u.nama as sekolah
           from santri s
           left join unit_pendidikan u on u.id = s.unit_id
           left join jenjang j on j.id = s.jenjang_id
          where ${kondisi}
          order by s.nama
          limit ${batas} offset ${lewat}`,
        nilai,
      );

      const unit = await satu(
        `select u.nama, u.jurusan, coalesce(j.singkatan, j.nama, '') as jenjang
           from unit_pendidikan u left join jenjang j on j.id = u.jenjang_id
          where u.id = $1`,
        [sesi.unit_id],
      );

      /* Program jurusan yang tersedia pada jenjang unit ini. */
      const programUnit = await programJenjang(sesi.unit_id);

      res.json({
        ok: true,
        status,
        cari,
        kelas,
        batas,
        lewat,
        sekolah: {
          nama: unit?.nama ?? "",
          jenjang: unit?.jenjang ?? "",
          jurusan: Array.isArray(unit?.jurusan) ? unit.jurusan : [],
          /* Daftar program pada jenjang unit ini (slug beserta namanya) untuk pilihan jurusan. */
          program: programUnit,
        },
        siswa: rows.map(barisSiswa),
        penuh: rows.length >= batas,
        ringkasan: await hitungSiswa(sesi.unit_id),
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /*
   * Isian siswa sengaja ringkas: nama lengkap, jurusan (bila sekolah punya jurusan),
   * nama orang tua, dan nomor WhatsApp. Jenjang dan nama sekolah mengikuti sekolahnya.
   */
  const bacaIsianSiswa = (b) => ({
    nama: rapikan(b.nama, 80),
    program: rapikan(b.program, 60),
    wali_nama: rapikan(b.waliNama, 90),
    wali_telepon: rapikan(b.waliTelepon, 30),
    /* PIN portal wali 4–12 angka; angka lebih dari 8 tetap diterima. */
    pin_wali: /^[0-9]{4,12}$/.test(String(b.pinWali ?? "").trim())
      ? String(b.pinWali).trim()
      : null,
  });

  /**
   * PIN yang diketik petugas tetapi bukan 4–12 angka — ditolak dengan pesan yang jelas,
   * bukan dibuang diam-diam supaya PIN yang sudah ada tidak hilang tanpa kabar.
   */
  const pinTidakSah = (b) => {
    const diminta = String(b?.pinWali ?? "").trim();
    return Boolean(diminta) && !/^[0-9]{4,12}$/.test(diminta);
  };

  const PESAN_PIN = "PIN portal wali harus 4 sampai 12 angka.";

  /** PIN wali tidak boleh dipakai dua siswa. */
  const pinTerpakai = async (pin, kecualiId) => {
    if (!pin) return null;
    return satu(
      "select id, nama from santri where pin_wali = $1 and id <> coalesce($2, '') limit 1",
      [pin, kecualiId ?? null],
    );
  };

  app.post("/api/unit/sekolah/siswa", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const isian = bacaIsianSiswa(req.body || {});
      if (!isian.nama || isian.nama.length < 3)
        return res.status(400).json({ pesan: "Nama siswa minimal 3 huruf." });
      if (pinTidakSah(req.body || {})) return res.status(400).json({ pesan: PESAN_PIN });

      const unit = await satu("select id, jenjang_id from unit_pendidikan where id = $1", [
        sesi.unit_id,
      ]);
      if (!unit) return res.status(404).json({ pesan: "Sekolah tidak ditemukan." });

      const dipakai = await pinTerpakai(isian.pin_wali);
      if (dipakai) {
        return res.status(409).json({
          pesan: `PIN ${isian.pin_wali} sudah dipakai oleh ${dipakai.nama}. Gunakan PIN lain.`,
        });
      }

      const id = `sn-${unit.id}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
      await tanya(
        `insert into santri (id, nama, jenjang_id, unit_id, program, wali_nama, wali_telepon,
                             pin_wali, tahun_masuk, status)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'aktif')`,
        [
          id,
          isian.nama,
          unit.jenjang_id,
          unit.id,
          isian.program,
          isian.wali_nama,
          isian.wali_telepon,
          isian.pin_wali,
          new Date().getFullYear(),
        ],
      );

      res.json({ ok: true, id, ringkasan: await hitungSiswa(sesi.unit_id) });
    } catch (e) {
      /* Batas PIN di database belum terlebar: beri pesan yang bisa dipahami petugas. */
      if (/pin_wali_check/i.test(String(e.message))) {
        return res.status(400).json({ pesan: PESAN_PIN });
      }
      res.status(500).json({ pesan: e.message });
    }
  });

  app.put("/api/unit/sekolah/siswa/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const isian = bacaIsianSiswa(req.body || {});
      if (!isian.nama || isian.nama.length < 3)
        return res.status(400).json({ pesan: "Nama siswa minimal 3 huruf." });
      if (pinTidakSah(req.body || {})) return res.status(400).json({ pesan: PESAN_PIN });

      const dipakai = await pinTerpakai(isian.pin_wali, req.params.id);
      if (dipakai) {
        return res.status(409).json({
          pesan: `PIN ${isian.pin_wali} sudah dipakai oleh ${dipakai.nama}. Gunakan PIN lain.`,
        });
      }

      const hasil = await tanya(
        `update santri set
           nama = $3, program = $4, wali_nama = $5, wali_telepon = $6, pin_wali = $7, diperbarui = now()
         where id = $1 and unit_id = $2`,
        [
          req.params.id,
          sesi.unit_id,
          isian.nama,
          isian.program,
          isian.wali_nama,
          isian.wali_telepon,
          isian.pin_wali,
        ],
      );
      if (hasil.rowCount === 0)
        return res.status(404).json({ pesan: "Siswa tidak ditemukan pada sekolah ini." });

      res.json({ ok: true, ringkasan: await hitungSiswa(sesi.unit_id) });
    } catch (e) {
      /* Batas PIN di database belum terlebar: beri pesan yang bisa dipahami petugas. */
      if (/pin_wali_check/i.test(String(e.message))) {
        return res.status(400).json({ pesan: PESAN_PIN });
      }
      res.status(500).json({ pesan: e.message });
    }
  });

  app.delete("/api/unit/sekolah/siswa/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const siswa = await satu(
        "select s.id, s.nama, s.pendaftar_id from santri s where s.id = $1 and s.unit_id = $2",
        [req.params.id, sesi.unit_id],
      );
      if (!siswa) return res.status(404).json({ pesan: "Siswa tidak ditemukan pada sekolah ini." });

      /* Tagihan dan seluruh riwayat pembayarannya ikut dihapus, bukan hanya baris
         pesertanya — kalau tidak, angkanya tetap tertinggal di dashboard Tata Usaha. */
      const bersih = await hapusPeserta.hapus({ santriId: siswa.id });
      if (bersih.santri === 0)
        return res.status(404).json({ pesan: "Siswa tidak ditemukan pada sekolah ini." });

      /*
       * Peserta yang berasal dari SPMB: pendaftarannya tidak dibiarkan berstatus
       * "diverifikasi/diterima" setelah data siswanya dihapus. Kalau dibiarkan,
       * dashboard Admin SPMB terus menghitung pendaftar yang sebenarnya sudah tidak
       * ada, dan datanya bisa hidup lagi tanpa sengaja. Pendaftarannya ditandai batal
       * supaya riwayatnya tetap terbaca di daftar pendaftar.
       */
      let pendaftaranDibatalkan = false;
      if (siswa.pendaftar_id) {
        const hasilPendaftar = await tanya(
          `update spmb_pendaftar
              set status = 'batal',
                  catatan = trim(both ' · ' from coalesce(catatan, '') || ' · Data siswa dihapus dari Admin Sekolah'),
                  diperbarui = now()
            where id = $1 and unit_id = $2 and status in ('diverifikasi', 'diterima')`,
          [siswa.pendaftar_id, sesi.unit_id],
        );
        pendaftaranDibatalkan = (hasilPendaftar.rowCount ?? 0) > 0;
      }

      const ikut = [
        bersih.tagihan > 0 ? `${bersih.tagihan} tagihan` : "",
        bersih.pembayaran > 0 ? `${bersih.pembayaran} riwayat pembayaran` : "",
      ].filter(Boolean);

      res.json({
        ok: true,
        pendaftaranDibatalkan,
        dihapus: { tagihan: bersih.tagihan, pembayaran: bersih.pembayaran },
        pesan:
          `${siswa.nama} dihapus` +
          (ikut.length > 0 ? `, termasuk ${ikut.join(" dan ")}` : "") +
          (pendaftaranDibatalkan
            ? ", dan pendaftaran SPMB-nya ditandai batal supaya tidak terhitung lagi di dashboard SPMB."
            : "."),
        ringkasan: await hitungSiswa(sesi.unit_id),
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /* -------------------------------- alumni --------------------------------- */

  app.get("/api/unit/sekolah/alumni", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      /* Siswa lulus yang tagihannya kini sudah lunas otomatis masuk daftar alumni. */
      await tanya(
        `insert into alumni (id, nis, nama, jenjang_id, unit_id, tahun_lulus, telepon, santri_id, aktif)
         select 'al-' || s.id, s.nis, s.nama, s.jenjang_id, s.unit_id, extract(year from now())::int, s.wali_telepon, s.id, true
           from santri s
          where s.unit_id = $1 and s.status = 'lulus'
            and not exists (select 1 from alumni a where a.santri_id = s.id)
            and not exists (select 1 from tagihan t where t.santri_id = s.id and t.status in ('belum', 'menunggu'))
         on conflict (santri_id) do nothing`,
        [sesi.unit_id],
      );

      const cari = rapikan(req.query.cari, 60) ?? "";
      const nilai = [sesi.unit_id];
      let kondisi = "unit_id = $1 and aktif";
      if (cari) {
        nilai.push(`%${cari}%`);
        kondisi += ` and (nama ilike $${nilai.length} or coalesce(nis,'') ilike $${nilai.length} or coalesce(instansi,'') ilike $${nilai.length})`;
      }

      const { rows } = await tanya(
        `select id, nama, nis, tahun_lulus, pekerjaan, instansi, kota, telepon, catatan, santri_id, dibuat
           from alumni where ${kondisi}
          order by tahun_lulus desc nulls last, nama`,
        nilai,
      );

      res.json({
        ok: true,
        cari,
        alumni: rows.map(barisAlumni),
        total: await hitungAlumni(sesi.unit_id),
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  const bacaIsianAlumni = (b) => ({
    nama: rapikan(b.nama, 80),
    nis: rapikan(b.nis, 24),
    tahun_lulus: angkaBulat(b.tahunLulus, null),
    pekerjaan: rapikan(b.pekerjaan, 60),
    instansi: rapikan(b.instansi, 90),
    kota: rapikan(b.kota, 60),
    telepon: rapikan(b.telepon, 30),
    catatan: rapikan(b.catatan, 300),
  });

  app.post("/api/unit/sekolah/alumni", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const isian = bacaIsianAlumni(req.body || {});
      if (!isian.nama || isian.nama.length < 3)
        return res.status(400).json({ pesan: "Nama alumni minimal 3 huruf." });

      const unit = await satu("select id, jenjang_id from unit_pendidikan where id = $1", [
        sesi.unit_id,
      ]);
      const id = `al-${unit.id}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

      await tanya(
        `insert into alumni (id, nis, nama, jenjang_id, unit_id, tahun_lulus, pekerjaan, instansi, kota, telepon, catatan, aktif)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,true)`,
        [
          id,
          isian.nis,
          isian.nama,
          unit.jenjang_id,
          unit.id,
          isian.tahun_lulus,
          isian.pekerjaan,
          isian.instansi,
          isian.kota,
          isian.telepon,
          isian.catatan,
        ],
      );

      res.json({ ok: true, id, total: await hitungAlumni(sesi.unit_id) });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.put("/api/unit/sekolah/alumni/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const isian = bacaIsianAlumni(req.body || {});
      if (!isian.nama || isian.nama.length < 3)
        return res.status(400).json({ pesan: "Nama alumni minimal 3 huruf." });

      const hasil = await tanya(
        `update alumni set nama = $3, nis = $4, tahun_lulus = $5, pekerjaan = $6, instansi = $7,
                            kota = $8, telepon = $9, catatan = $10, diperbarui = now()
          where id = $1 and unit_id = $2`,
        [
          req.params.id,
          sesi.unit_id,
          isian.nama,
          isian.nis,
          isian.tahun_lulus,
          isian.pekerjaan,
          isian.instansi,
          isian.kota,
          isian.telepon,
          isian.catatan,
        ],
      );
      if (hasil.rowCount === 0)
        return res.status(404).json({ pesan: "Alumni tidak ditemukan pada sekolah ini." });

      res.json({ ok: true, total: await hitungAlumni(sesi.unit_id) });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /**
   * Hapus satu nama dari daftar alumni.
   *
   * Daftar alumni diselaraskan otomatis dengan data siswa setiap kali dibuka, jadi
   * baris yang benar-benar dihapus akan langsung muncul lagi. Karena itu barisnya
   * dinonaktifkan, bukan dihapus: namanya hilang dari daftar dan dari statistik, dan
   * penyelarasan otomatis tidak memasukkannya kembali.
   */
  app.delete("/api/unit/sekolah/alumni/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const hasil = await tanya(
        "update alumni set aktif = false, diperbarui = now() where id = $1 and unit_id = $2 and aktif",
        [req.params.id, sesi.unit_id],
      );
      if (hasil.rowCount === 0)
        return res.status(404).json({ pesan: "Alumni tidak ditemukan pada sekolah ini." });

      res.json({
        ok: true,
        total: await hitungAlumni(sesi.unit_id),
        pesan: "Nama dihapus dari daftar alumni dan tidak akan muncul kembali otomatis.",
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /**
   * Selaraskan daftar alumni dengan data siswa. Siswa yang berstatus lulus tetapi belum
   * tercatat sebagai alumni — biasanya karena dulu masih ada tunggakan yang kini sudah
   * lunas — dimasukkan sekaligus, selama tidak ada tagihan yang masih terbuka.
   */
  app.post("/api/unit/sekolah/alumni/selaraskan", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const { rows } = await tanya(
        `select s.id, s.nis, s.nama, s.jenjang_id, s.unit_id, s.wali_telepon
           from santri s
          where s.unit_id = $1 and s.status = 'lulus'
            and not exists (select 1 from alumni a where a.santri_id = s.id)
            and not exists (select 1 from tagihan t
                             where t.santri_id = s.id and t.status in ('belum', 'menunggu'))
          order by s.nama`,
        [sesi.unit_id],
      );

      const totalAlumni = await hitungAlumni(sesi.unit_id);

      if (rows.length === 0)
        return res.json({
          ok: true,
          ditambah: 0,
          nama: [],
          totalAlumni,
          pesan:
            "Tidak ada yang perlu ditambahkan. Semua siswa lulus tanpa tunggakan sudah tercatat sebagai alumni.",
        });

      const tahun = new Date().getFullYear();
      for (const s of rows) {
        await tanya(
          `insert into alumni (id, nis, nama, jenjang_id, unit_id, tahun_lulus, telepon, santri_id, aktif)
           values ($1,$2,$3,$4,$5,$6,$7,$8,true)
           on conflict (santri_id) do update set aktif = true, diperbarui = now()`,
          [`al-${s.id}`, s.nis, s.nama, s.jenjang_id, s.unit_id, tahun, s.wali_telepon, s.id],
        );
      }

      res.json({
        ok: true,
        ditambah: rows.length,
        nama: rows.map((s) => s.nama),
        totalAlumni: await hitungAlumni(sesi.unit_id),
        pesan: `${rows.length} siswa lulus dimasukkan ke daftar alumni (tahun lulus diisi ${tahun}, bisa diubah dari borang alumni).`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /** Pindahkan siswa menjadi alumni: status siswa jadi lulus, datanya masuk daftar alumni. */
  app.post("/api/unit/sekolah/siswa/:id/lulus", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const siswa = await satu(
        `select id, nama, nis, kelas, jenjang_id, unit_id, wali_nama, wali_telepon, status
           from santri where id = $1 and unit_id = $2`,
        [req.params.id, sesi.unit_id],
      );
      if (!siswa) return res.status(404).json({ pesan: "Siswa tidak ditemukan pada sekolah ini." });

      const tahun = angkaBulat(req.body?.tahunLulus, null) ?? new Date().getFullYear();
      const id = `al-${siswa.id}`;

      /* Data hanya masuk daftar alumni bila tidak ada tunggakan. Siswa yang masih punya
         tunggakan tetap ditandai lulus, lalu ditahan di menu Tunggakan & Lunas Admin Tata Usaha. */
      const tunggakan = (await satu(
        `select count(*)::int as jumlah, coalesce(sum(t.jumlah), 0) as nominal
             from tagihan t where t.santri_id = $1 and t.status in ('belum', 'menunggu')`,
        [siswa.id],
      )) || { jumlah: 0, nominal: 0 };

      if (Number(tunggakan.nominal) > 0) {
        await tanya(
          "update santri set status = 'lulus', diperbarui = now() where id = $1 and unit_id = $2",
          [siswa.id, sesi.unit_id],
        );
        return res.json({
          ok: true,
          masukAlumni: false,
          pesan: `Status ${siswa.nama} menjadi lulus, tetapi datanya belum masuk daftar alumni karena masih ada tunggakan Rp${Math.round(Number(tunggakan.nominal)).toLocaleString("id-ID")} pada ${tunggakan.jumlah} tagihan. Selesaikan lewat menu Tunggakan & Lunas di Admin Tata Usaha.`,
          siswa: { id: siswa.id, nama: siswa.nama, status: "lulus" },
          ringkasan: await hitungSiswa(sesi.unit_id),
          totalAlumni: await hitungAlumni(sesi.unit_id),
        });
      }

      await tanya(
        `insert into alumni (id, nis, nama, jenjang_id, unit_id, tahun_lulus, pekerjaan, instansi, kota, telepon, catatan, santri_id, aktif)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,true)
         on conflict (santri_id) do update set
           nama = excluded.nama,
           nis = excluded.nis,
           tahun_lulus = excluded.tahun_lulus,
           pekerjaan = excluded.pekerjaan,
           instansi = excluded.instansi,
           kota = excluded.kota,
           telepon = excluded.telepon,
           catatan = excluded.catatan,
           aktif = true,
           diperbarui = now()`,
        [
          id,
          siswa.nis,
          siswa.nama,
          siswa.jenjang_id,
          siswa.unit_id,
          tahun,
          rapikan(req.body?.pekerjaan, 60),
          rapikan(req.body?.instansi, 90),
          rapikan(req.body?.kota, 60),
          rapikan(req.body?.telepon, 30) ?? siswa.wali_telepon,
          rapikan(req.body?.catatan, 300),
          siswa.id,
        ],
      );

      await tanya(
        "update santri set status = 'lulus', diperbarui = now() where id = $1 and unit_id = $2",
        [siswa.id, sesi.unit_id],
      );

      res.json({
        ok: true,
        masukAlumni: true,
        pesan:
          siswa.status === "lulus"
            ? `${siswa.nama} sudah berstatus lulus, dan namanya kini masuk daftar alumni.`
            : `${siswa.nama} dipindahkan ke daftar alumni.`,
        siswa: { id: siswa.id, nama: siswa.nama, status: "lulus" },
        ringkasan: await hitungSiswa(sesi.unit_id),
        totalAlumni: await hitungAlumni(sesi.unit_id),
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });
  /* ------------------------------ nilai & tahfidz ------------------------------ */

  /**
   * Nilai rapor dan catatan tahfidz milik satu siswa/mahasiswa.
   *
   * Semua isian disimpan lebih dulu sebagai rancangan (terbit = false) sehingga portal wali
   * belum melihatnya. Setelah petugas menekan Terbitkan, baris itu tampil di portal wali dan
   * notifikasi push dikirim ke HP wali yang sedang terikat pada siswa tersebut.
   */
  const santriMilikUnit = async (sesi, santriId, res) => {
    const s = await satu(
      `select s.id, s.nama, s.kelas, s.program, s.unit_id, s.jenjang_id, s.status,
              u.nama as unit_nama,
              coalesce(j.singkatan, j.nama, '') as jenjang, j.slug as jenjang_slug, j.nama as jenjang_nama
         from santri s
         left join unit_pendidikan u on u.id = s.unit_id
         left join jenjang j on j.id = s.jenjang_id
        where s.id = $1 and s.unit_id = $2`,
      [String(santriId ?? ""), sesi.unit_id],
    );
    if (!s) {
      res.status(404).json({ pesan: "Siswa tidak ditemukan pada sekolah ini." });
      return null;
    }
    return s;
  };

  /** Semester yang sedang berjalan, dipakai sebagai nilai bawaan saat menambah nilai. */
  const semesterBerjalan = async () => {
    const ta = await satu(
      "select nama, semester from tahun_ajaran where aktif order by mulai desc nulls last limit 1",
    );
    if (!ta) return "";
    return [ta.semester, ta.nama].filter(Boolean).join(" ").trim();
  };

  /**
   * Semester seorang peserta dibaca dari kelasnya (menu Kelas).
   *
   * Di kampus, kelas diisi angka semester ("1", "2", …) sehingga kelas "1" berarti
   * mahasiswa itu sedang menempuh semester 1. Nama kelas lain yang memuat angka
   * (mis. "PAI 3A") terbaca sebagai semester 3. Nama kelas tanpa angka 1–8 dianggap
   * tidak memakai semester, dan semester itu memang hanya dipakai jenjang kampus.
   */
  const semesterDariKelas = (kelas) => {
    for (const bagian of String(kelas ?? "").match(/\d+/g) ?? []) {
      const n = Number.parseInt(bagian, 10);
      if (n >= 1 && n <= 8) return n;
    }
    return null;
  };

  /** Jenjang perguruan tinggi — satu-satunya jenjang yang memakai semester & prodi. */
  const jenjangKampus = (s) => {
    const slug = String(s?.jenjang_slug ?? "")
      .trim()
      .toLowerCase();
    return slug === "pt" || /tinggi|kampus/i.test(String(s?.jenjang_nama ?? ""));
  };

  /** Program studi seorang mahasiswa, dibaca dari kolom program pada data peserta. */
  const prodiSantri = async (jenjangId, program) => {
    const kunci = String(program ?? "").trim();
    if (!jenjangId || !kunci) return null;
    const r = await satu(
      `select id, nama from jurusan
        where jenjang_id = $1
          and (lower(slug) = lower($2) or lower(singkatan) = lower($2) or lower(nama) = lower($2))
        limit 1`,
      [jenjangId, kunci],
    );
    return r ? { id: r.id, nama: r.nama ?? "" } : null;
  };

  /**
   * Lingkup mata kuliah satu peserta.
   *
   * Mata kuliah dikelompokkan menurut semester dan program studi pada menu Mata
   * Kuliah, sedangkan semester & program studi mahasiswa dibaca dari kelas dan
   * programnya pada menu Kelas. Menu Nilai memakai lingkup ini supaya pilihan mata
   * kuliahnya hanya yang sesuai semester & prodi mahasiswa tersebut, bukan seluruh
   * mata kuliah jenjang. `saring` menyala hanya pada jenjang kampus; pada sekolah
   * dan madrasah daftarnya tetap seperti sebelumnya.
   */
  const lingkupNilai = async (s, semua = false) => {
    const kampus = jenjangKampus(s);
    const semester = kampus ? semesterDariKelas(s.kelas) : null;
    const prodi = kampus ? await prodiSantri(s.jenjang_id, s.program) : null;
    return {
      kampus,
      semua: semua === true,
      saring: kampus && semua !== true,
      kelas: s.kelas ?? "",
      semester,
      prodi,
    };
  };

  /** Penanda "tampilkan semua mata kuliah" dari badan permintaan. */
  const semuaDiminta = (body) => body?.semua === true || String(body?.semua ?? "") === "1";

  /** Semester yang sedang dibuka lewat kartu semester 1–8 (null bila tidak dipilih). */
  const semesterKeDiminta = (nilai) => {
    const n = Number(nilai);
    return Number.isInteger(n) && n >= 1 && n <= 8 ? n : null;
  };

  const nilaiSah = (nilai) => {
    const n = Number(String(nilai ?? "").replace(",", "."));
    if (!Number.isFinite(n) || n < 0 || n > 100) return null;
    return Math.round(n * 100) / 100;
  };

  /**
   * Predikat otomatis dari angka nilai (dipakai menu Nilai dan semua isian nilai):
   * di bawah 50 E, 50–59 D, 60–69 C, 70–84 B, 85–100 A.
   */
  const predikatDari = (nilai) => {
    if (nilai >= 85) return "A";
    if (nilai >= 70) return "B";
    if (nilai >= 60) return "C";
    if (nilai >= 50) return "D";
    return "E";
  };

  /**
   * Peta kunci program studi (slug, singkatan, nama) → id.
   *
   * Kolom `program` pada data mahasiswa berisi salah satu dari ketiganya, jadi peta ini
   * yang dipakai untuk mengenali prodi seorang mahasiswa tanpa bertanya ke database
   * berkali-kali.
   */
  const petaProdi = async (jenjangId) => {
    const prodi = await tanya(
      "select id, slug, singkatan, nama from jurusan where jenjang_id = $1",
      [jenjangId],
    );
    const peta = new Map();
    for (const p of prodi.rows) {
      for (const kunci of [p.slug, p.singkatan, p.nama]) {
        const teks = String(kunci ?? "")
          .trim()
          .toLowerCase();
        if (teks) peta.set(teks, p.id);
      }
    }
    return peta;
  };

  /** Satu baris daftar mata kuliah pada alur nilai kampus. */
  const barisMapelNilai = (m) => ({
    id: m.id,
    nama: m.nama ?? "",
    kode: m.kode ?? "",
    semester: angka(m.semester),
    sks: angka(m.sks),
    kelompok: m.kelompok ?? "",
    jurusan: m.jurusan_nama ?? "",
    /** Berapa nilai yang sudah tersimpan untuk mata kuliah ini. */
    jumlahNilai: angka(m.jumlah_nilai),
    jumlahTerbit: angka(m.jumlah_terbit),
  });

  const keTanggalIso = (nilai) => {
    if (!nilai) return null;
    if (typeof nilai === "string") return nilai.slice(0, 10);
    const d = new Date(nilai);
    if (Number.isNaN(d.getTime())) return null;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  /**
   * Mencari mata pelajaran/mata kuliah yang sudah terdaftar pada jenjang unit ini.
   * Daftarnya didata lewat menu Mata Pelajaran, jadi isian nilai selalu memakai
   * mata pelajaran yang sama dan tidak membuat nama baru yang berbeda-beda.
   */
  const mapelTerdaftar = async (jenjangId, mapelId, namaMapel) => {
    const idDikenal = rapikan(mapelId, 60);
    if (idDikenal) {
      const ada = await satu(
        "select id, nama from mata_pelajaran where id = $1 and jenjang_id = $2",
        [idDikenal, jenjangId],
      );
      if (ada) return ada;
    }
    const nama = rapikan(namaMapel, 80);
    if (!nama) return null;
    return satu(
      "select id, nama from mata_pelajaran where jenjang_id = $1 and lower(nama) = lower($2)",
      [jenjangId, nama],
    );
  };

  const barisNilai = (r) => ({
    id: r.id,
    mapelId: r.mapel_id ?? "",
    mapel: r.mapel ?? "",
    /* Semester mata kuliah menurut menu Mata Kuliah (0 bila belum diisi). */
    mapelSemester: angka(r.mapel_semester),
    semester: r.semester ?? "",
    nilai: Number(r.nilai) || 0,
    predikat: r.predikat ?? "",
    terbit: r.terbit === true,
    terbitPada: r.terbit_pada ? new Date(r.terbit_pada).toISOString() : null,
    diperbarui: r.diperbarui ? new Date(r.diperbarui).toISOString() : null,
  });

  const barisSetoran = (r) => ({
    id: r.id,
    tanggal: keTanggalIso(r.tanggal),
    juz: r.juz ?? null,
    surah: r.surah ?? null,
    ayatMulai: r.ayat_mulai ?? null,
    ayatSelesai: r.ayat_selesai ?? null,
    /* Berapa ayat yang disetor pada rentang itu. */
    jumlahAyat:
      r.ayat_mulai && r.ayat_selesai && r.ayat_selesai >= r.ayat_mulai
        ? r.ayat_selesai - r.ayat_mulai + 1
        : null,
    materi: r.materi ?? "",
    jenis: r.jenis ?? "",
    penilai: r.penilai ?? "",
    nilai: r.nilai ?? "",
    catatan: r.catatan ?? "",
    terbit: r.terbit === true,
    terbitPada: r.terbit_pada ? new Date(r.terbit_pada).toISOString() : null,
  });

  /**
   * Seluruh nilai & catatan tahfidz satu peserta, termasuk yang belum diterbitkan.
   *
   * `semesterKe` adalah kartu semester 1–8 yang sedang dibuka pada halaman mahasiswa:
   * nilai yang pernah disimpan tetap tersimpan, jadi semester yang sudah dilalui bisa
   * dibuka kembali kapan saja. `semua` membuka seluruh mata kuliah tanpa melihat semester.
   * Tanpa keduanya, pilihan mata kuliah mengikuti semester mahasiswa (dari kelasnya) dan
   * program studinya.
   */
  const muatanNilai = async (s, semua = false, semesterKe = null) => {
    /* Seluruh nilai peserta dari semua semester — dipakai juga untuk rekap kartu semester. */
    const nilai = await tanya(
      `select n.id, n.mapel_id, n.semester, n.nilai, n.predikat, n.terbit, n.terbit_pada, n.diperbarui,
              m.nama as mapel, m.semester as mapel_semester
         from nilai n
         join mata_pelajaran m on m.id = n.mapel_id
        where n.santri_id = $1
        order by m.semester nulls last, m.nama`,
      [s.id],
    );
    /*
     * Hanya mata pelajaran/mata kuliah yang terdaftar pada jenjang unit ini (menu Mata
     * Pelajaran/Mata Kuliah). Pada jenjang kampus, daftarnya dipersempit ke semester dan
     * program studi peserta — dibaca dari kelas & programnya pada menu Kelas — supaya
     * menu Nilai tidak memuat seluruh mata kuliah jenjang. Mata kuliah yang belum punya
     * semester/prodi (data lama) dan MKU (tanpa prodi) tetap ditampilkan.
     */
    const lingkup = await lingkupNilai(s, semua);
    /*
     * Semester yang dipakai daftar mata kuliah: kartu yang diklik, atau semester
     * mahasiswa itu sendiri (dari kelasnya). Mata kuliah yang belum berisi semester tetap
     * ditampilkan pada semester mana pun supaya tidak ada mata kuliah yang tak terjangkau.
     */
    const semesterDilihat = semua ? null : (semesterKe ?? lingkup.semester);
    const mapel = await tanya(
      `select m.id, m.nama, m.semester, m.sks, m.kelompok, j.nama as jurusan_nama
         from mata_pelajaran m
         left join jurusan j on j.id = m.jurusan_id
        where m.aktif and m.jenjang_id = $1
          and ($2::smallint is null or m.semester is null or m.semester = $2)
          /*
           * Mata kuliah milik prodi lain tidak ditampilkan. MKU hanya muncul pada prodi
           * yang dipilih di menu Mata Kuliah; daftar kosong berarti semua prodi (data lama).
           */
          and (
            $3::text is null
            or m.jurusan_id = $3
            or (
              m.jurusan_id is null
              and (
                m.jurusan_ids is null
                or m.jurusan_ids = '[]'::jsonb
                or m.jurusan_ids @> to_jsonb($3::text)
              )
            )
          )
        order by m.semester nulls last, m.kelompok nulls last, m.nama`,
      [
        s.jenjang_id,
        lingkup.saring ? semesterDilihat : null,
        lingkup.saring ? (lingkup.prodi?.id ?? null) : null,
      ],
    );

    /*
     * Rekap kartu semester: berapa mata kuliah, berapa nilai yang sudah tersimpan, dan
     * berapa yang sudah terbit pada tiap semester. Dihitung dari mata kuliah program studi
     * mahasiswa ini, sehingga kartu semester selalu sejalan dengan tabelnya.
     */
    const rekap = await tanya(
      `select m.semester as semester,
              count(distinct m.id)::int as jumlah_mapel,
              count(n.id)::int as jumlah_nilai,
              (count(n.id) filter (where n.terbit))::int as jumlah_terbit
         from mata_pelajaran m
         left join nilai n on n.mapel_id = m.id and n.santri_id = $1
        where m.aktif and m.jenjang_id = $2
          /*
           * Mata kuliah milik prodi lain tidak ditampilkan. MKU hanya muncul pada prodi
           * yang dipilih di menu Mata Kuliah; daftar kosong berarti semua prodi (data lama).
           */
          and (
            $3::text is null
            or m.jurusan_id = $3
            or (
              m.jurusan_id is null
              and (
                m.jurusan_ids is null
                or m.jurusan_ids = '[]'::jsonb
                or m.jurusan_ids @> to_jsonb($3::text)
              )
            )
          )
        group by m.semester`,
      [s.id, s.jenjang_id, lingkup.saring ? (lingkup.prodi?.id ?? null) : null],
    );
    const petaRekap = new Map(rekap.rows.map((r) => [Number(r.semester) || 0, r]));
    const tanpaSemester = petaRekap.get(0) ?? null;
    const kartuSemester = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
      const r = petaRekap.get(n) ?? null;
      return {
        semester: n,
        mapel: angka(r?.jumlah_mapel),
        nilai: angka(r?.jumlah_nilai),
        terbit: angka(r?.jumlah_terbit),
      };
    });
    const setoran = await tanya(
      `select id, tanggal, juz, surah, ayat_mulai, ayat_selesai, materi, jenis, penilai, nilai, catatan, terbit, terbit_pada
         from setoran_tahfidz
        where santri_id = $1
        order by tanggal desc nulls last, diperbarui desc
        limit 200`,
      [s.id],
    );

    const daftarNilai = nilai.rows.map(barisNilai);
    const daftarSetoran = setoran.rows.map(barisSetoran);
    return {
      siswa: {
        id: s.id,
        nama: s.nama,
        kelas: s.kelas ?? "",
        jenjang: s.jenjang ?? "",
      },
      /* Pilihan mata kuliah pada menu Nilai, sudah mengikuti lingkup peserta ini. */
      mapel: mapel.rows.map((m) => ({
        id: m.id,
        nama: m.nama,
        /* Semester mata kuliah (0 bila tidak dipakai), dipakai sebagai keterangan pilihan. */
        semester: angka(m.semester),
        /* Bobot SKS (0 bila belum diisi), tampil pada tabel nilai dan kartu hasil studi. */
        sks: angka(m.sks),
        /* Program studi pemilik mata kuliah; kosong untuk MKU dan jenjang tanpa prodi. */
        jurusan: m.jurusan_nama ?? "",
      })),
      lingkup: { ...lingkup, semesterDilihat },
      /* Rekap per semester untuk kartu semester 1–8 pada halaman mahasiswa. */
      semester: kartuSemester,
      /* Mata kuliah yang belum berisi semester pada menu Mata Kuliah. */
      mapelTanpaSemester: angka(tanpaSemester?.jumlah_mapel),
      nilai: daftarNilai,
      /* Tahfidz hanya berisi catatan setoran; capaian/target tidak dipakai lagi. */
      tahfidz: { setoran: daftarSetoran },
      ringkas: {
        nilai: {
          jumlah: daftarNilai.length,
          terbit: daftarNilai.filter((n) => n.terbit).length,
          menunggu: daftarNilai.filter((n) => !n.terbit).length,
        },
        tahfidz: {
          setoran: daftarSetoran.length,
          menunggu: daftarSetoran.filter((t) => !t.terbit).length,
        },
      },
    };
  };

  /**
   * Kirim notifikasi ke HP wali siswa ini memakai kalimat baku dari modul notifikasiWali,
   * supaya isinya sama dengan peristiwanya dan menyebut nama lengkap peserta.
   */
  const beriTahuWali = async (s, buatPesan) => {
    try {
      return await push.kirimKeSantri(s.id, buatPesan(s));
    } catch (e) {
      console.error("Notifikasi push gagal:", e.message);
      return null;
    }
  };

  const catatanPengiriman = pesanWali.catatanPengiriman;

  /**
   * Daftar mahasiswa untuk alur menu Nilai di kampus: program studi → semester → mahasiswa.
   *
   * Semester tiap mahasiswa dibaca dari kelasnya (menu Kelas) dan program studinya dari
   * kolom program pada data mahasiswa — sama seperti penyaringan mata kuliah pada
   * muatanNilai, sehingga daftar ini dan pilihan mata kuliahnya selalu sejalan. Hanya
   * peserta berstatus aktif/calon yang didaftar, beserta berapa nilainya sudah tersimpan.
   */
  app.get("/api/unit/sekolah/nilai/lingkup", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const unit = await satu(
        `select u.jenjang_id, j.slug as jenjang_slug, j.nama as jenjang_nama
           from unit_pendidikan u
           left join jenjang j on j.id = u.jenjang_id
          where u.id = $1`,
        [sesi.unit_id],
      );
      const jenjang = unit?.jenjang_id ?? null;

      const prodi = await tanya(
        "select id, slug, singkatan, nama from jurusan where jenjang_id = $1 order by urutan nulls last, nama",
        [jenjang],
      );
      /* Kolom program pada data mahasiswa berisi slug prodi (kadang singkatan/nama). */
      const kunciProdi = new Map();
      for (const p of prodi.rows) {
        for (const kunci of [p.slug, p.singkatan, p.nama]) {
          const teks = String(kunci ?? "")
            .trim()
            .toLowerCase();
          if (teks) kunciProdi.set(teks, p.id);
        }
      }

      const { rows } = await tanya(
        `select s.id, s.nama, s.kelas, s.program,
                coalesce(g.jumlah, 0) as jumlah_nilai, coalesce(g.terbit, 0) as jumlah_terbit
           from santri s
           left join (
                select santri_id, count(*)::int as jumlah,
                       (count(*) filter (where terbit))::int as terbit
                  from nilai
                 group by santri_id
                ) g on g.santri_id = s.id
          where s.unit_id = $1 and s.status in ('aktif', 'calon')
          order by s.nama
          limit 2000`,
        [sesi.unit_id],
      );

      res.json({
        ok: true,
        kampus: jenjangKampus({
          jenjang_slug: unit?.jenjang_slug,
          jenjang_nama: unit?.jenjang_nama,
        }),
        prodi: prodi.rows.map((p) => ({ id: p.id, nama: p.nama ?? "" })),
        siswa: rows.map((r) => ({
          id: r.id,
          nama: r.nama ?? "",
          kelas: r.kelas ?? "",
          /* Daftar semester yang dipakai halaman: angka semester dari kelas. */
          semester: semesterDariKelas(r.kelas),
          prodiId:
            kunciProdi.get(
              String(r.program ?? "")
                .trim()
                .toLowerCase(),
            ) ?? "",
          jumlahNilai: angka(r.jumlah_nilai),
          jumlahTerbit: angka(r.jumlah_terbit),
        })),
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /**
   * Daftar mata kuliah satu program studi pada satu semester.
   *
   * Ini titik awal alur menu Nilai di kampus yang baru: program studi → semester →
   * mata kuliah. Hanya mata kuliah aktif yang semesternya sama yang didaftar, ditambah
   * MKU yang dipilih untuk prodi itu di menu Mata Kuliah.
   */
  app.get("/api/unit/sekolah/nilai/mapel", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const unit = await satu("select u.jenjang_id from unit_pendidikan u where u.id = $1", [
        sesi.unit_id,
      ]);
      const jenjang = unit?.jenjang_id ?? null;
      const semester = semesterKeDiminta(req.query?.semester);
      const prodiId = rapikan(req.query?.prodi, 60);
      if (!semester) return res.status(400).json({ pesan: "Pilih semester lebih dulu." });

      const { rows } = await tanya(
        `select m.id, m.nama, m.kode, m.semester, m.sks, m.kelompok, j.nama as jurusan_nama,
                coalesce(n.jumlah, 0) as jumlah_nilai, coalesce(n.terbit, 0) as jumlah_terbit
           from mata_pelajaran m
           left join jurusan j on j.id = m.jurusan_id
           left join (
                select mapel_id, count(*)::int as jumlah,
                       (count(*) filter (where terbit))::int as terbit
                  from nilai
                 group by mapel_id
                ) n on n.mapel_id = m.id
          where m.aktif and m.jenjang_id = $1 and m.semester = $2
            and (
              $3::text is null
              or m.jurusan_id = $3
              or (
                m.jurusan_id is null
                and (
                  m.jurusan_ids is null
                  or m.jurusan_ids = '[]'::jsonb
                  or m.jurusan_ids @> to_jsonb($3::text)
                )
              )
            )
          order by m.kelompok nulls last, m.nama`,
        [jenjang, semester, prodiId],
      );

      /*
       * Mata kuliah yang belum berisi semester tidak bisa muncul di semester mana pun.
       * Jumlahnya dilaporkan supaya petugas tahu harus melengkapinya di menu Mata Kuliah.
       */
      const lepas = await satu(
        `select count(*)::int as jumlah
           from mata_pelajaran m
          where m.aktif and m.jenjang_id = $1 and m.semester is null
            and (
              $2::text is null
              or m.jurusan_id = $2
              or (
                m.jurusan_id is null
                and (
                  m.jurusan_ids is null
                  or m.jurusan_ids = '[]'::jsonb
                  or m.jurusan_ids @> to_jsonb($2::text)
                )
              )
            )`,
        [jenjang, prodiId],
      );

      res.json({
        ok: true,
        semester,
        prodi: prodiId,
        /* Tahun ajaran/semester berjalan: dipakai kop berkas daftar nilai. */
        tahunAkademik: await semesterBerjalan(),
        mapel: rows.map(barisMapelNilai),
        tanpaSemester: angka(lepas?.jumlah),
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /**
   * Isi satu mata kuliah: mahasiswa program studi itu pada semester tersebut, beserta
   * nilai yang sudah tersimpan. Nilai terbaru tiap mahasiswa yang ditampilkan.
   */
  app.get("/api/unit/sekolah/nilai/mapel/:mapelId", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const unit = await satu(
        `select u.jenjang_id, j.slug as jenjang_slug, j.nama as jenjang_nama
           from unit_pendidikan u
           left join jenjang j on j.id = u.jenjang_id
          where u.id = $1`,
        [sesi.unit_id],
      );
      const jenjang = unit?.jenjang_id ?? null;

      const mapel = await satu(
        `select m.id, m.nama, m.kode, m.semester, m.sks, m.kelompok, m.jurusan_id,
                coalesce(j.nama, '') as jurusan_nama
           from mata_pelajaran m
           left join jurusan j on j.id = m.jurusan_id
          where m.id = $1 and m.jenjang_id = $2`,
        [String(req.params.mapelId), jenjang],
      );
      if (!mapel) {
        return res.status(404).json({ pesan: "Mata kuliah tidak ditemukan pada jenjang ini." });
      }

      const semester = semesterKeDiminta(req.query?.semester) ?? (angka(mapel.semester) || null);
      const prodiId = rapikan(req.query?.prodi, 60) ?? mapel.jurusan_id ?? null;

      const kunciProdi = await petaProdi(jenjang);
      const { rows } = await tanya(
        `select s.id, s.nama, s.nis, s.kelas, s.program,
                n.nilai, n.predikat, n.terbit
           from santri s
           left join lateral (
                select nl.nilai, nl.predikat, nl.terbit
                  from nilai nl
                 where nl.santri_id = s.id and nl.mapel_id = $1
                 order by nl.diperbarui desc nulls last, nl.id
                 limit 1
                ) n on true
          where s.unit_id = $2 and s.status in ('aktif', 'calon')
          order by s.nama
          limit 2000`,
        [mapel.id, sesi.unit_id],
      );

      const daftar = rows
        .map((r) => ({
          id: r.id,
          nama: r.nama ?? "",
          nis: r.nis ?? "",
          kelas: r.kelas ?? "",
          prodiId:
            kunciProdi.get(
              String(r.program ?? "")
                .trim()
                .toLowerCase(),
            ) ?? "",
          semester: semesterDariKelas(r.kelas),
          nilai: r.nilai === null || r.nilai === undefined ? null : Number(r.nilai),
          predikat: r.predikat ?? "",
          terbit: r.terbit === true,
        }))
        /* Hanya mahasiswa prodi & semester yang dipilih — sesuai nama mata kuliahnya. */
        .filter(
          (r) =>
            (prodiId ? r.prodiId === prodiId : true) && (semester ? r.semester === semester : true),
        );

      res.json({
        ok: true,
        kampus: jenjangKampus({
          jenjang_slug: unit?.jenjang_slug,
          jenjang_nama: unit?.jenjang_nama,
        }),
        semester,
        prodi: prodiId ? { id: prodiId, nama: mapel.jurusan_nama ?? "" } : null,
        mapel: barisMapelNilai({ ...mapel, jumlah_nilai: 0, jumlah_terbit: 0 }),
        santri: daftar.map((r) => ({
          id: r.id,
          nama: r.nama,
          nis: r.nis,
          kelas: r.kelas,
          nilai:
            r.nilai === null
              ? null
              : { nilai: r.nilai, predikat: r.predikat || predikatDari(r.nilai), terbit: r.terbit },
        })),
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /**
   * Simpan nilai satu mata kuliah untuk banyak mahasiswa sekaligus.
   *
   * Predikat dihitung otomatis dari angkanya (A ≥ 85, B ≥ 70, C ≥ 60, D ≥ 50, E < 50).
   * Baris tanpa nilai sah dilewati dan dilaporkan, bukan menggagalkan seluruh isian.
   * Seperti isian lama, nilai yang disimpan kembali berstatus belum terbit.
   */
  app.post("/api/unit/sekolah/nilai/mapel/:mapelId", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const unit = await satu("select u.jenjang_id from unit_pendidikan u where u.id = $1", [
        sesi.unit_id,
      ]);
      const mapel = await satu(
        "select id, nama from mata_pelajaran where id = $1 and jenjang_id = $2",
        [String(req.params.mapelId), unit?.jenjang_id ?? null],
      );
      if (!mapel) {
        return res.status(404).json({ pesan: "Mata kuliah tidak ditemukan pada jenjang ini." });
      }

      const daftar = Array.isArray(req.body?.baris) ? req.body.baris.slice(0, 300) : [];
      if (daftar.length === 0)
        return res.status(400).json({ pesan: "Belum ada nilai yang diisi." });

      const semester = rapikan(req.body?.semester, 60) ?? (await semesterBerjalan()) ?? "";
      let tersimpan = 0;
      const dilewati = [];

      for (const b of daftar) {
        const santriId = rapikan(b?.santriId, 60);
        const angkaNilai = nilaiSah(b?.nilai);
        if (!santriId || angkaNilai === null) {
          dilewati.push({ santriId, alasan: "nilai harus angka 0–100" });
          continue;
        }
        const punya = await satu("select id from santri where id = $1 and unit_id = $2", [
          santriId,
          sesi.unit_id,
        ]);
        if (!punya) {
          dilewati.push({ santriId, alasan: "mahasiswa bukan milik unit ini" });
          continue;
        }
        await tanya(
          `insert into nilai (santri_id, mapel_id, semester, nilai, predikat, terbit, terbit_pada, diperbarui)
           values ($1, $2, $3, $4, $5, false, null, now())
           on conflict (santri_id, mapel_id, semester) do update
             set nilai = excluded.nilai, predikat = excluded.predikat,
                 terbit = false, terbit_pada = null, diperbarui = now()`,
          [santriId, mapel.id, semester, angkaNilai, predikatDari(angkaNilai)],
        );
        tersimpan += 1;
      }

      res.json({
        ok: true,
        tersimpan,
        dilewati,
        pesan: tersimpan
          ? `${tersimpan} nilai ${mapel.nama} disimpan. Tekan Terbitkan agar tampil di portal wali.`
          : "Tidak ada nilai yang tersimpan.",
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /** Terbitkan seluruh nilai satu mata kuliah, lalu beri tahu HP wali tiap mahasiswanya. */
  app.post("/api/unit/sekolah/nilai/mapel/:mapelId/terbit", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const unit = await satu("select u.jenjang_id from unit_pendidikan u where u.id = $1", [
        sesi.unit_id,
      ]);
      const mapel = await satu(
        "select id, nama from mata_pelajaran where id = $1 and jenjang_id = $2",
        [String(req.params.mapelId), unit?.jenjang_id ?? null],
      );
      if (!mapel) {
        return res.status(404).json({ pesan: "Mata kuliah tidak ditemukan pada jenjang ini." });
      }

      const hasil = await tanya(
        `update nilai n set terbit = true, terbit_pada = now()
           from santri s
          where s.id = n.santri_id and s.unit_id = $1 and n.mapel_id = $2 and n.terbit = false
          returning n.id, n.santri_id, n.semester`,
        [sesi.unit_id, mapel.id],
      );
      const baris = hasil.rows ?? [];
      if (baris.length === 0) {
        return res.json({ ok: true, jumlah: 0, pesan: "Tidak ada nilai baru untuk diterbitkan." });
      }

      /* Kumpulkan per mahasiswa supaya tiap wali menerima satu pesan. */
      const perSantri = new Map();
      for (const b of baris) {
        const kunci = b.santri_id;
        const isi = perSantri.get(kunci) ?? { jumlah: 0, semester: b.semester ?? "" };
        isi.jumlah += 1;
        perSantri.set(kunci, isi);
      }
      const idSantri = [...perSantri.keys()];
      const nama = await tanya("select id, nama from santri where id = any($1::text[])", [
        idSantri,
      ]);
      let terkirim = 0;
      for (const s of nama.rows) {
        const isi = perSantri.get(s.id);
        const hasilKirim = await beriTahuWali({ id: s.id, nama: s.nama }, (peserta) =>
          pesanWali.nilaiTerbit({
            santri: peserta,
            jumlah: isi?.jumlah ?? 0,
            semester: isi?.semester ?? "",
          }),
        );
        if (hasilKirim) terkirim += 1;
      }

      res.json({
        ok: true,
        jumlah: baris.length,
        mahasiswa: perSantri.size,
        pesan: `${baris.length} nilai ${mapel.nama} diterbitkan untuk ${perSantri.size} mahasiswa dan sudah tampil di portal wali.`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.get("/api/unit/sekolah/nilai/:santriId", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const s = await santriMilikUnit(sesi, req.params.santriId, res);
      if (!s) return;
      /* `semua=1` membuka seluruh mata kuliah, bukan hanya lingkup semester & prodi peserta. */
      const semua = String(req.query?.semua ?? "") === "1";
      res.json({
        ok: true,
        semesterBerjalan: await semesterBerjalan(),
        ...(await muatanNilai(s, semua, semesterKeDiminta(req.query?.semester))),
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /** Tambah atau perbarui satu nilai. Isian baru selalu berstatus belum terbit. */
  app.post("/api/unit/sekolah/nilai", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const s = await santriMilikUnit(sesi, req.body?.santriId, res);
      if (!s) return;

      const angka = nilaiSah(req.body?.nilai);
      if (angka === null)
        return res.status(400).json({ pesan: "Nilai harus berupa angka 0 sampai 100." });
      const mapel = await mapelTerdaftar(s.jenjang_id, req.body?.mapelId, req.body?.mapel);
      if (!mapel) {
        return res.status(400).json({
          pesan:
            "Mata pelajaran belum terdaftar pada jenjang ini. Tambahkan dulu pada menu Mata Pelajaran.",
        });
      }

      const semester = rapikan(req.body?.semester, 60) ?? (await semesterBerjalan()) ?? "";
      const predikat = rapikan(req.body?.predikat, 8) ?? predikatDari(angka);

      await tanya(
        `insert into nilai (santri_id, mapel_id, semester, nilai, predikat, terbit, terbit_pada, diperbarui)
         values ($1, $2, $3, $4, $5, false, null, now())
         on conflict (santri_id, mapel_id, semester) do update
           set nilai = excluded.nilai, predikat = excluded.predikat,
               terbit = false, terbit_pada = null, diperbarui = now()`,
        [s.id, mapel.id, semester, angka, predikat],
      );

      res.json({
        ok: true,
        ...(await muatanNilai(s, semuaDiminta(req.body), semesterKeDiminta(req.body?.semesterKe))),
        pesan: `Nilai ${mapel.nama} untuk ${s.nama} disimpan. Tekan Terbitkan nilai agar tampil di portal wali.`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /**
   * Simpan banyak nilai sekaligus — satu baris untuk setiap mata kuliah pada tabel menu
   * Nilai di kampus, sehingga satu mahasiswa bisa diisi seluruh mata kuliahnya sekali
   * jalan tanpa membuka satu per satu.
   *
   * Baris tanpa nilai atau dengan nilai tidak sah dilewati dan dilaporkan, bukan
   * menggagalkan seluruh isian. Seperti isian satu per satu, nilai yang disimpan selalu
   * kembali berstatus belum terbit sampai tombol Terbitkan ditekan.
   */
  app.post("/api/unit/sekolah/nilai/banyak", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const s = await santriMilikUnit(sesi, req.body?.santriId, res);
      if (!s) return;

      const daftar = Array.isArray(req.body?.baris) ? req.body.baris.slice(0, 60) : [];
      if (daftar.length === 0)
        return res.status(400).json({ pesan: "Belum ada nilai yang diisi." });

      const semester = rapikan(req.body?.semester, 60) ?? (await semesterBerjalan()) ?? "";
      let tersimpan = 0;
      const dilewati = [];

      for (const b of daftar) {
        const sebutanBaris = rapikan(b?.nama, 80) ?? "Mata kuliah";
        const angkaNilai = nilaiSah(b?.nilai);
        if (angkaNilai === null) {
          dilewati.push({ nama: sebutanBaris, alasan: "nilai harus angka 0–100" });
          continue;
        }
        const mapel = await mapelTerdaftar(s.jenjang_id, b?.mapelId, b?.nama);
        if (!mapel) {
          dilewati.push({ nama: sebutanBaris, alasan: "belum terdaftar pada jenjang ini" });
          continue;
        }
        const predikat = rapikan(b?.predikat, 8) ?? predikatDari(angkaNilai);
        await tanya(
          `insert into nilai (santri_id, mapel_id, semester, nilai, predikat, terbit, terbit_pada, diperbarui)
           values ($1, $2, $3, $4, $5, false, null, now())
           on conflict (santri_id, mapel_id, semester) do update
             set nilai = excluded.nilai, predikat = excluded.predikat,
                 terbit = false, terbit_pada = null, diperbarui = now()`,
          [s.id, mapel.id, semester, angkaNilai, predikat],
        );
        tersimpan += 1;
      }

      res.json({
        ok: true,
        tersimpan,
        dilewati,
        ...(await muatanNilai(s, semuaDiminta(req.body), semesterKeDiminta(req.body?.semesterKe))),
        pesan: tersimpan
          ? `${tersimpan} nilai ${s.nama} disimpan. Tekan Terbitkan nilai agar tampil di portal wali.`
          : "Tidak ada nilai yang tersimpan.",
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.put("/api/unit/sekolah/nilai/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const baris = await satu(
        `select n.id, n.santri_id from nilai n join santri s on s.id = n.santri_id
          where n.id = $1 and s.unit_id = $2`,
        [String(req.params.id), sesi.unit_id],
      );
      if (!baris) return res.status(404).json({ pesan: "Nilai tidak ditemukan pada sekolah ini." });
      const s = await santriMilikUnit(sesi, baris.santri_id, res);
      if (!s) return;

      const angka = nilaiSah(req.body?.nilai);
      if (angka === null)
        return res.status(400).json({ pesan: "Nilai harus berupa angka 0 sampai 100." });
      const predikat = rapikan(req.body?.predikat, 8) ?? predikatDari(angka);
      const semester = rapikan(req.body?.semester, 60);

      await tanya(
        `update nilai
            set nilai = $2, predikat = $3, semester = coalesce($4, semester),
                terbit = false, terbit_pada = null, diperbarui = now()
          where id = $1`,
        [baris.id, angka, predikat, semester],
      );

      res.json({
        ok: true,
        ...(await muatanNilai(s, semuaDiminta(req.body), semesterKeDiminta(req.body?.semesterKe))),
        pesan:
          "Nilai diperbarui dan perlu diterbitkan kembali agar perubahan tampil di portal wali.",
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.delete("/api/unit/sekolah/nilai/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const baris = await satu(
        `select n.id, n.santri_id from nilai n join santri s on s.id = n.santri_id
          where n.id = $1 and s.unit_id = $2`,
        [String(req.params.id), sesi.unit_id],
      );
      if (!baris) return res.status(404).json({ pesan: "Nilai tidak ditemukan pada sekolah ini." });
      const s = await santriMilikUnit(sesi, baris.santri_id, res);
      if (!s) return;

      await tanya("delete from nilai where id = $1", [baris.id]);
      res.json({
        ok: true,
        ...(await muatanNilai(s, semuaDiminta(req.body), semesterKeDiminta(req.body?.semesterKe))),
        pesan: "Nilai dihapus.",
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /** Terbitkan seluruh nilai yang belum terbit, lalu beri tahu HP wali siswa ini. */
  app.post("/api/unit/sekolah/nilai/terbit", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const s = await santriMilikUnit(sesi, req.body?.santriId, res);
      if (!s) return;

      const hasil = await tanya(
        `update nilai set terbit = true, terbit_pada = now()
          where santri_id = $1 and terbit = false
          returning id`,
        [s.id],
      );
      const jumlah = hasil.rowCount ?? 0;
      if (jumlah === 0) {
        return res.json({
          ok: true,
          jumlah: 0,
          ...(await muatanNilai(
            s,
            semuaDiminta(req.body),
            semesterKeDiminta(req.body?.semesterKe),
          )),
          pesan: "Tidak ada nilai baru untuk diterbitkan.",
        });
      }

      /* Wali diberi tahu nilai mana yang sudah terbit, lengkap dengan nama peserta. */
      const semester = await satu(
        `select n.semester from nilai n where n.santri_id = $1 and n.semester is not null
          order by n.terbit_pada desc nulls last limit 1`,
        [s.id],
      );
      const notifikasi = await beriTahuWali(s, (peserta) =>
        pesanWali.nilaiTerbit({ santri: peserta, jumlah, semester: semester?.semester ?? "" }),
      );

      res.json({
        ok: true,
        jumlah,
        notifikasi: notifikasi
          ? { perangkat: notifikasi.perangkat, terkirim: notifikasi.terkirim }
          : null,
        ...(await muatanNilai(s, semuaDiminta(req.body), semesterKeDiminta(req.body?.semesterKe))),
        pesan: `Nilai ${s.nama} diterbitkan dan sudah tampil di portal wali.${catatanPengiriman(notifikasi)}`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /* -------------------------------- tahfidz -------------------------------- */

  /** Catat satu setoran hafalan: surat, rentang ayat, jenis, penilai. */
  app.post("/api/unit/sekolah/tahfidz", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const s = await santriMilikUnit(sesi, req.body?.santriId, res);
      if (!s) return;

      /* Surat dan ayat setoran diperiksa terhadap jumlah ayat surat yang bersangkutan. */
      const pilihan = periksaSetoran({
        surah: req.body?.surah,
        ayatMulai: req.body?.ayatMulai,
        ayatSelesai: req.body?.ayatSelesai,
      });
      if (!pilihan.sah) return res.status(400).json({ pesan: pilihan.pesan });

      const materi =
        rapikan(req.body?.materi, 160) ??
        `Surat ke-${pilihan.surah} ayat ${pilihan.mulai}–${pilihan.selesai}`;

      await tanya(
        `insert into setoran_tahfidz (id, santri_id, tanggal, juz, surah, ayat_mulai, ayat_selesai, materi, jenis, penilai, nilai, catatan, terbit, terbit_pada, diperbarui)
         values ($1, $2, coalesce($3::date, current_date), $4, $5, $6, $7, $8, $9, $10, $11, $12, false, null, now())`,
        [
          `st-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
          s.id,
          tanggalSah(req.body?.tanggal),
          angkaBulat(req.body?.juz, null),
          pilihan.surah,
          pilihan.mulai,
          pilihan.selesai,
          materi,
          rapikan(req.body?.jenis, 40) ?? "Setoran Baru",
          rapikan(req.body?.penilai, 120) ?? "",
          rapikan(req.body?.nilai, 40) ?? "",
          rapikan(req.body?.catatan, 200),
        ],
      );

      res.json({
        ok: true,
        ...(await muatanNilai(s)),
        pesan: `Setoran ${materi} dicatat (${pilihan.ayat} ayat). Tekan Terbitkan tahfidz agar tampil di portal wali.`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.delete("/api/unit/sekolah/tahfidz/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const baris = await satu(
        `select t.id, t.santri_id from setoran_tahfidz t join santri s on s.id = t.santri_id
          where t.id = $1 and s.unit_id = $2`,
        [String(req.params.id), sesi.unit_id],
      );
      if (!baris)
        return res.status(404).json({ pesan: "Setoran tidak ditemukan pada sekolah ini." });
      const s = await santriMilikUnit(sesi, baris.santri_id, res);
      if (!s) return;

      await tanya("delete from setoran_tahfidz where id = $1", [baris.id]);
      res.json({ ok: true, ...(await muatanNilai(s)), pesan: "Setoran tahfidz dihapus." });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /** Terbitkan catatan setoran tahfidz, lalu beri tahu HP wali siswa ini. */
  app.post("/api/unit/sekolah/tahfidz/terbit", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const s = await santriMilikUnit(sesi, req.body?.santriId, res);
      if (!s) return;

      const setoran = await tanya(
        `update setoran_tahfidz set terbit = true, terbit_pada = now()
          where santri_id = $1 and terbit = false
          returning id`,
        [s.id],
      );
      const jumlahSetoran = setoran.rowCount ?? 0;
      if (jumlahSetoran === 0) {
        return res.json({
          ok: true,
          jumlah: 0,
          ...(await muatanNilai(s)),
          pesan: "Tidak ada catatan setoran baru untuk diterbitkan.",
        });
      }

      const notifikasi = await beriTahuWali(s, (peserta) =>
        pesanWali.tahfidzTerbit({ santri: peserta, jumlahSetoran }),
      );

      res.json({
        ok: true,
        jumlah: jumlahSetoran,
        notifikasi: notifikasi
          ? { perangkat: notifikasi.perangkat, terkirim: notifikasi.terkirim }
          : null,
        ...(await muatanNilai(s)),
        pesan: `Catatan setoran ${s.nama} diterbitkan dan sudah tampil di portal wali.${catatanPengiriman(notifikasi)}`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });
  /* ----------------------------- mata pelajaran ----------------------------- */

  /**
   * Pendataan mata pelajaran / mata kuliah pada jenjang unit ini.
   *
   * Daftar ini dipakai menu Nilai sebagai pilihan, sehingga nama mata pelajaran tetap
   * seragam. Mata pelajaran yang sudah dipakai pada sebuah nilai tidak dapat dihapus
   * sebelum nilainya dibersihkan, agar nilai peserta didik tidak ikut terhapus.
   */
  const jenjangUnit = async (unitId) =>
    (await satu("select jenjang_id from unit_pendidikan where id = $1", [unitId]))?.jenjang_id ??
    null;

  /** Jenis mata kuliah dibaca dari kodenya: MKU = umum, MKP = milik satu prodi. */
  const jenisMapelDariKode = (kode) => {
    const k = String(kode ?? "")
      .trim()
      .toUpperCase();
    if (k.startsWith("MKU")) return "MKU";
    if (k.startsWith("MKP")) return "MKP";
    return "";
  };

  /**
   * Program studi yang dipilih untuk sebuah MKU (larik id dari borang).
   *
   * Hanya id milik jenjang ini yang diterima. Larik kosong berarti MKU berlaku pada
   * semua program studi — sama dengan perilaku sebelum pilihan prodi ditambahkan.
   */
  const idsProdiSah = async (jenjangId, nilai) => {
    const diminta = Array.isArray(nilai) ? nilai.map((x) => String(x).trim()).filter(Boolean) : [];
    if (diminta.length === 0 || !jenjangId) return [];
    const { rows } = await tanya("select id from jurusan where jenjang_id = $1 and id = any($2)", [
      jenjangId,
      diminta,
    ]);
    return rows.map((r) => r.id);
  };

  /** Bobot SKS 1–12; null bila kosong atau di luar rentang itu. */
  const sksMapel = (nilai) => {
    const n = Number(nilai);
    return Number.isInteger(n) && n >= 1 && n <= 12 ? n : null;
  };

  /** Semester 1–8; null bila kosong atau jenjang ini tidak memakai semester. */
  const semesterMapel = (nilai) => {
    const n = Number(nilai);
    return Number.isInteger(n) && n >= 1 && n <= 8 ? n : null;
  };

  const barisMapel = (r) => ({
    id: r.id,
    nama: r.nama ?? "",
    kode: r.kode ?? "",
    kelompok: r.kelompok ?? "",
    /** Program studi (jurusan) pemilik mata kuliah; kosong bila jenjang tanpa jurusan. */
    jurusanId: r.jurusan_id ?? "",
    jurusan: r.jurusan_nama ?? "",
    /** Program studi yang memakai sebuah MKU; kosong berarti semua prodi. */
    jurusanIds: Array.isArray(r.jurusan_ids) ? r.jurusan_ids.map((x) => String(x)) : [],
    /** "MKU" (umum, semua prodi), "MKP" (satu prodi), atau "" bila kodenya biasa. */
    jenis: jenisMapelDariKode(r.kode),
    /** Semester tempat mata kuliah ditawarkan; 0 bila belum diisi. */
    semester: angka(r.semester),
    /** Bobot SKS; 0 berarti belum diisi. */
    sks: angka(r.sks),
    aktif: r.aktif !== false,
    jumlahNilai: angka(r.jumlah_nilai),
    jumlahTerbit: angka(r.jumlah_terbit),
  });

  /** Program studi pada jenjang unit ini — pilihan wajib sebelum mata kuliah didata. */
  const daftarProgramJenjang = async (jenjangId) => {
    if (!jenjangId) return [];
    const { rows } = await tanya(
      "select id, nama from jurusan where jenjang_id = $1 order by urutan nulls last, nama",
      [jenjangId],
    );
    return rows.map((r) => ({ id: r.id, nama: r.nama ?? "" }));
  };

  const daftarMapel = async (unitId, jenjangId) => {
    const { rows } = await tanya(
      `select m.id, m.nama, m.kode, m.kelompok, m.semester, m.sks, m.aktif, m.jurusan_id, m.jurusan_ids,
              j.nama as jurusan_nama,
              (select count(*)::int from nilai n join santri s on s.id = n.santri_id
                where n.mapel_id = m.id and s.unit_id = $1) as jumlah_nilai,
              (select count(*)::int from nilai n join santri s on s.id = n.santri_id
                where n.mapel_id = m.id and s.unit_id = $1 and n.terbit) as jumlah_terbit
         from mata_pelajaran m
         left join jurusan j on j.id = m.jurusan_id
        where m.jenjang_id = $2
        order by m.semester nulls last, j.urutan nulls last, j.nama nulls last, m.kelompok nulls last, m.nama`,
      [unitId, jenjangId],
    );
    return rows.map(barisMapel);
  };

  /**
   * Program studi yang dipilih borang. Pada jenjang yang punya jurusan (MA, kampus),
   * program wajib dipilih lebih dahulu; jenjang tanpa jurusan (RA, MI, MDT, MTs)
   * menyimpan mata pelajarannya tanpa program.
   */
  const programDipilih = async (jenjangId, nilai) => {
    const program = await daftarProgramJenjang(jenjangId);
    if (program.length === 0) return { program, id: null };
    const dipilih = rapikan(nilai, 60);
    if (!dipilih) {
      return {
        program,
        id: null,
        pesan: "Pilih program studi terlebih dahulu sebelum menambah mata kuliah.",
      };
    }
    if (!program.some((p) => p.id === dipilih)) {
      return { program, id: null, pesan: "Program studi yang dipilih bukan milik jenjang ini." };
    }
    return { program, id: dipilih };
  };

  /**
   * Program studi untuk sebuah mata pelajaran/mata kuliah.
   *
   * MKU (mata kuliah umum) sengaja disimpan tanpa program studi: satu baris data
   * dipakai bersama oleh semua prodi. MKP dan kode biasa tetap memakai aturan lama,
   * yaitu program wajib dipilih pada jenjang yang punya prodi.
   */
  const programMapel = async (jenjangId, kode, jurusanId, jurusanIds) => {
    if (jenisMapelDariKode(kode) === "MKU") {
      return {
        program: await daftarProgramJenjang(jenjangId),
        id: null,
        /* Prodi yang memakai MKU ini; kosong berarti semua prodi. */
        ids: await idsProdiSah(jenjangId, jurusanIds),
      };
    }
    const lama = await programDipilih(jenjangId, jurusanId);
    return { ...lama, ids: null };
  };

  /** Keterangan prodi pemakai MKU untuk pesan jawaban. */
  const keteranganProdi = (program, ids) => {
    const nama = (ids ?? []).map((id) => program.find((p) => p.id === id)?.nama).filter(Boolean);
    if (nama.length === 0) return "semua program studi";
    return nama.length <= 3
      ? nama.join(", ")
      : `${nama.slice(0, 3).join(", ")}, dan ${nama.length - 3} prodi lain`;
  };

  app.get("/api/unit/sekolah/mapel", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const jenjang = await jenjangUnit(sesi.unit_id);
      res.json({
        ok: true,
        mapel: await daftarMapel(sesi.unit_id, jenjang),
        jurusan: await daftarProgramJenjang(jenjang),
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.post("/api/unit/sekolah/mapel", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;

      const nama = rapikan(req.body?.nama, 80);
      if (!nama) return res.status(400).json({ pesan: "Nama mata pelajaran belum diisi." });
      const jenjang = await jenjangUnit(sesi.unit_id);

      const kode = rapikan(req.body?.kode, 20);
      const jenis = jenisMapelDariKode(kode);
      const semester = semesterMapel(req.body?.semester);
      const sks = sksMapel(req.body?.sks);

      /* MKU memilih prodi pemakainya; MKP dan kode biasa wajib memilih satu prodi. */
      const program = await programMapel(jenjang, kode, req.body?.jurusanId, req.body?.jurusanIds);
      if (program.pesan)
        return res.status(400).json({ pesan: program.pesan, jurusan: program.program });
      const namaProgram = program.program.find((p) => p.id === program.id)?.nama ?? null;

      const sama = await satu(
        "select id from mata_pelajaran where jenjang_id = $1 and lower(nama) = lower($2)",
        [jenjang, nama],
      );
      if (sama) return res.status(400).json({ pesan: `Mata pelajaran "${nama}" sudah terdaftar.` });

      if (kode) {
        const kodeSama = await satu(
          "select nama from mata_pelajaran where jenjang_id = $1 and upper(kode) = upper($2)",
          [jenjang, kode],
        );
        if (kodeSama)
          return res
            .status(400)
            .json({ pesan: `Kode ${kode} sudah dipakai oleh "${kodeSama.nama}".` });
      }

      const id = `mp-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
      await tanya(
        `insert into mata_pelajaran (id, nama, kode, jenjang_id, jurusan_id, jurusan_ids, kelompok, aktif, semester, sks)
         values ($1, $2, $3, $4, $5, $6, $7, true, $8, $9)`,
        [
          id,
          nama,
          kode,
          jenjang,
          program.id,
          program.ids && program.ids.length > 0 ? JSON.stringify(program.ids) : null,
          rapikan(req.body?.kelompok, 40),
          semester,
          sks,
        ],
      );

      res.json({
        ok: true,
        id,
        mapel: await daftarMapel(sesi.unit_id, jenjang),
        jurusan: program.program,
        pesan:
          jenis === "MKU"
            ? `Mata kuliah ${nama} ditambahkan sebagai MKU untuk ${keteranganProdi(program.program, program.ids)}.`
            : namaProgram
              ? `Mata pelajaran ${nama} ditambahkan pada program ${namaProgram}.`
              : `Mata pelajaran ${nama} ditambahkan dan siap dipakai pada menu Nilai.`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  /**
   * Tambah banyak mata pelajaran/mata kuliah sekaligus dari tabel pada menu Mata
   * Pelajaran/Mata Kuliah.
   *
   * Seluruh baris disimpan pada satu program studi yang dipilih lebih dahulu (pada
   * jenjang yang punya program studi). Baris kosong dilewati; nama yang sudah
   * terdaftar — di basis data maupun ganda di dalam tabel — dilaporkan sebagai
   * "dilewati" dan tidak menggagalkan baris lainnya, supaya satu nama kembar tidak
   * membatalkan seluruh isian.
   */
  app.post("/api/unit/sekolah/mapel/banyak", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const jenjang = await jenjangUnit(sesi.unit_id);
      const semesterUmum = semesterMapel(req.body?.semester);

      /* Penyebutan mengikuti jenjangnya: mata kuliah pada perguruan tinggi. */
      const jenjangRow = await satu("select slug, nama from jenjang where id = $1", [
        jenjang,
      ]).catch(() => null);
      const kampus =
        String(jenjangRow?.slug ?? "").toLowerCase() === "pt" ||
        /tinggi|kampus/i.test(String(jenjangRow?.nama ?? ""));
      const sebutan = kampus ? "Mata kuliah" : "Mata pelajaran";

      const baris = Array.isArray(req.body?.baris) ? req.body.baris.slice(0, 100) : [];

      /* Baris MKU tidak butuh program studi; baris lain tetap wajib memilihnya. */
      const program = await programDipilih(jenjang, req.body?.jurusanId);
      const adaNonMku = baris.some((b) => jenisMapelDariKode(b?.kode) !== "MKU");
      if (program.pesan && adaNonMku) {
        return res.status(400).json({ pesan: program.pesan, jurusan: program.program });
      }
      const namaProgram = program.program.find((p) => p.id === program.id)?.nama ?? null;

      const { rows: adaRows } = await tanya(
        "select lower(nama) as nama from mata_pelajaran where jenjang_id = $1",
        [jenjang],
      );
      const sudahAda = new Set(adaRows.map((r) => String(r.nama ?? "").trim()));

      const ditambah = [];
      const dilewati = [];
      for (const b of baris) {
        const nama = rapikan(b?.nama, 80);
        if (!nama) continue;
        const kunci = nama.toLowerCase();
        if (sudahAda.has(kunci)) {
          dilewati.push({ nama, alasan: "sudah terdaftar" });
          continue;
        }
        const kode = rapikan(b?.kode, 20);
        const jenis = jenisMapelDariKode(kode);
        const semester = semesterMapel(b?.semester) ?? semesterUmum;

        /* Baris non-MKU harus punya program studi pada jenjang yang punya prodi. */
        if (jenis !== "MKU" && program.program.length > 0 && !program.id) {
          dilewati.push({ nama, alasan: "program studi belum dipilih" });
          continue;
        }
        if (kode) {
          const kodeSama = await satu(
            "select id from mata_pelajaran where jenjang_id = $1 and upper(kode) = upper($2)",
            [jenjang, kode],
          );
          if (kodeSama) {
            dilewati.push({ nama, alasan: `kode ${kode} sudah dipakai` });
            continue;
          }
        }

        const id = `mp-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}${ditambah.length}`;
        await tanya(
          `insert into mata_pelajaran (id, nama, kode, jenjang_id, jurusan_id, jurusan_ids, kelompok, aktif, semester, sks)
           values ($1, $2, $3, $4, $5, $6, $7, true, $8, $9)`,
          [
            id,
            nama,
            kode,
            jenjang,
            jenis === "MKU" ? null : program.id,
            /* Baris MKU pada tabel berlaku untuk prodi yang sedang dibuka. */
            jenis === "MKU" && program.id ? JSON.stringify([program.id]) : null,
            rapikan(b?.kelompok, 40),
            semester,
            sksMapel(b?.sks),
          ],
        );
        sudahAda.add(kunci);
        ditambah.push(nama);
      }

      if (ditambah.length === 0 && dilewati.length === 0) {
        return res.status(400).json({
          pesan: `Belum ada baris yang diisi. Isi nama ${kampus ? "mata kuliah" : "mata pelajaran"} lebih dahulu.`,
          jurusan: program.program,
        });
      }

      const bagian = [];
      if (ditambah.length > 0) {
        bagian.push(`${ditambah.length} ${kampus ? "mata kuliah" : "mata pelajaran"} ditambahkan`);
      }
      if (dilewati.length > 0) {
        const namaLewat = dilewati
          .slice(0, 3)
          .map((d) => d.nama)
          .join(", ");
        bagian.push(
          `${dilewati.length} dilewati karena sudah terdaftar (${namaLewat}${dilewati.length > 3 ? ", dll." : ""})`,
        );
      }

      res.json({
        ok: true,
        ditambah: ditambah.length,
        dilewati,
        mapel: await daftarMapel(sesi.unit_id, jenjang),
        jurusan: program.program,
        pesan: `${bagian.join("; ")}${namaProgram ? ` pada program ${namaProgram}` : ""}.`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.put("/api/unit/sekolah/mapel/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const jenjang = await jenjangUnit(sesi.unit_id);
      const mapel = await satu(
        "select id, nama, kode, sks from mata_pelajaran where id = $1 and jenjang_id = $2",
        [String(req.params.id), jenjang],
      );
      if (!mapel)
        return res.status(404).json({ pesan: "Mata pelajaran tidak ditemukan pada jenjang ini." });

      const nama = rapikan(req.body?.nama, 80) ?? mapel.nama;
      const kode = req.body?.kode === undefined ? (mapel.kode ?? "") : rapikan(req.body?.kode, 20);
      const jenis = jenisMapelDariKode(kode);
      const semester = semesterMapel(req.body?.semester);
      /* SKS tidak dikirim berarti nilainya tetap seperti tersimpan. */
      const sks = req.body?.sks === undefined ? sksMapel(mapel.sks) : sksMapel(req.body?.sks);
      const sama = await satu(
        "select id from mata_pelajaran where jenjang_id = $1 and lower(nama) = lower($2) and id <> $3",
        [jenjang, nama, mapel.id],
      );
      if (sama) return res.status(400).json({ pesan: `Mata pelajaran "${nama}" sudah terdaftar.` });

      if (kode) {
        const kodeSama = await satu(
          "select id from mata_pelajaran where jenjang_id = $1 and upper(kode) = upper($2) and id <> $3",
          [jenjang, kode, mapel.id],
        );
        if (kodeSama)
          return res.status(400).json({ pesan: `Kode ${kode} sudah dipakai mata pelajaran lain.` });
      }

      /* MKU menyimpan daftar prodi pemakainya; MKP dan kode biasa memakai aturan lama. */
      const program = await programMapel(jenjang, kode, req.body?.jurusanId, req.body?.jurusanIds);
      if (program.pesan)
        return res.status(400).json({ pesan: program.pesan, jurusan: program.program });
      const namaProgram = program.program.find((p) => p.id === program.id)?.nama ?? null;

      await tanya(
        `update mata_pelajaran
            set nama = $2, kode = $3, kelompok = $4, aktif = $5, jurusan_id = $6,
                jurusan_ids = $7, semester = $8, sks = $9
          where id = $1`,
        [
          mapel.id,
          nama,
          kode,
          rapikan(req.body?.kelompok, 40),
          req.body?.aktif === false ? false : true,
          program.id,
          program.ids && program.ids.length > 0 ? JSON.stringify(program.ids) : null,
          semester,
          sks,
        ],
      );

      res.json({
        ok: true,
        mapel: await daftarMapel(sesi.unit_id, jenjang),
        jurusan: program.program,
        pesan:
          jenis === "MKU"
            ? `Mata kuliah ${nama} diperbarui dan berlaku untuk ${keteranganProdi(program.program, program.ids)}.`
            : namaProgram
              ? `Mata pelajaran ${nama} diperbarui pada program ${namaProgram}.`
              : `Mata pelajaran ${nama} diperbarui.`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.delete("/api/unit/sekolah/mapel/:id", async (req, res) => {
    try {
      const sesi = sekolahWajib(req, res);
      if (!sesi) return;
      const jenjang = await jenjangUnit(sesi.unit_id);
      const mapel = await satu(
        "select id, nama from mata_pelajaran where id = $1 and jenjang_id = $2",
        [String(req.params.id), jenjang],
      );
      if (!mapel)
        return res.status(404).json({ pesan: "Mata pelajaran tidak ditemukan pada jenjang ini." });

      const dipakai = await satu(
        `select count(*)::int as n from nilai n join santri s on s.id = n.santri_id
          where n.mapel_id = $1 and s.unit_id = $2`,
        [mapel.id, sesi.unit_id],
      );
      if ((dipakai?.n ?? 0) > 0) {
        return res.status(400).json({
          pesan: `Mata pelajaran ini sudah dipakai pada ${dipakai.n} nilai. Hapus nilainya lebih dahulu pada menu Nilai.`,
        });
      }

      await tanya("delete from mata_pelajaran where id = $1", [mapel.id]);
      res.json({
        ok: true,
        mapel: await daftarMapel(sesi.unit_id, jenjang),
        jurusan: await daftarProgramJenjang(jenjang),
        pesan: `Mata pelajaran ${mapel.nama} dihapus.`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });
};

export default __ekspor;
