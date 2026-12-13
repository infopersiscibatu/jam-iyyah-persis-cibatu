// @ts-nocheck
/**
 * Absensi wajah kampus — halaman publik #/absensi/kampus.
 *
 * Halaman itu membuka kamera, menghitung sidik wajah (128 angka) di peramban, lalu
 * mengirim sidiknya ke sini. Server membandingkannya dengan sidik wajah dosen/staf
 * yang tersimpan (menu Dosen & Staf di Admin Kampus) dan mencatat kehadiran sekali
 * sehari. Sidik wajah asli tidak pernah dikirim balik ke peramban.
 *
 * Semua rute di bawah publik (tanpa PIN), karena dipakai layar absensi di kampus.
 */
import __mNama from "./lib/namaOrang.js";

const __ekspor = function pasangRuteAbsensiKampus(app, { tanya }) {
  /** Jarak maksimum agar dua wajah dianggap orang yang sama (0 = identik). */
  const BATAS_JARAK = 0.5;
  const PANJANG_SIDIK = 128;

  const satu = async (sql, nilai) => (await tanya(sql, nilai)).rows[0] ?? null;

  /** Sidik wajah dari peramban: larik 128 angka berhingga. */
  const bacaSidik = (nilai) => {
    if (!Array.isArray(nilai) || nilai.length !== PANJANG_SIDIK) return null;
    const angka = nilai.map((x) => Number(x));
    return angka.every((x) => Number.isFinite(x)) ? angka : null;
  };

  /** Sebutan peran: ["dosen", "staf"] → "dosen dan staf". */
  const sebutanPeran = (jenis) => {
    const unik = [...new Set(jenis.map((j) => (j === "staf" ? "staf" : "dosen")))];
    if (unik.length === 0) return "dosen";
    if (unik.length === 1) return unik[0];
    return `${unik.slice(0, -1).join(", ")} dan ${unik[unik.length - 1]}`;
  };

  /**
   * Semua baris dosen/staf di unit ini yang namanya sama dengan orang yang dikenali.
   *
   * Satu orang bisa didata dua kali di kampus: sekali di menu Dosen, sekali di menu Staf.
   * Keduanya punya id sendiri, jadi kehadirannya perlu dicatat pada keduanya. Baris yang
   * wajahnya dikenali ditaruh paling depan.
   */
  const orangSetara = async (unitId, orang) => {
    const { rows } = await tanya(
      `select q.jenis, q.id, q.nama
         from (select 'dosen' as jenis, id, nama from unit_dosen where unit_id = $1
               union all
               select 'staf' as jenis, id, nama from unit_staf where unit_id = $1) q`,
      [unitId],
    );

    const semua = [];
    const kunci = (r) => `${r.jenis}:${r.id}`;
    /* Baris yang dikenali selalu ikut, walau namanya tersimpan berbeda sedikit. */
    semua.push({ jenis: orang.jenis, id: orang.id, nama: orang.nama });
    for (const r of rows) {
      if (kunci(r) === kunci(orang)) continue;
      if (!__mNama.namaSama(r.nama, orang.nama)) continue;
      if (semua.some((s) => kunci(s) === kunci(r))) continue;
      semua.push({ jenis: r.jenis, id: r.id, nama: r.nama });
    }
    return semua;
  };

  const jarakSidik = (a, b) => {
    if (!Array.isArray(a) || a.length !== b.length) return Infinity;
    let total = 0;
    for (let i = 0; i < a.length; i += 1) {
      const selisih = Number(a[i]) - b[i];
      total += selisih * selisih;
    }
    return Math.sqrt(total);
  };

  const tanggalHariIni = () =>
    satu("select (now() at time zone 'Asia/Jakarta')::date::text as tanggal, to_char(now() at time zone 'Asia/Jakarta', 'HH24:MI') as jam");

  /** Unit kampus yang dipakai layar absensi: jenjang perguruan tinggi lebih dahulu. */
  const unitKampus = async () =>
    (await satu(
      `select u.id, u.nama
         from unit_pendidikan u
         join jenjang j on j.id = u.jenjang_id
        where u.aktif
        order by (lower(j.slug) = 'pt') desc, u.nama
        limit 1`,
    )) ?? null;

  const barisAbsensi = (r) => ({
    id: String(r.id),
    nama: r.nama ?? "",
    jenis: r.jenis ?? "dosen",
    /** Jam masuk dalam WIB (HH:MM). */
    jam: r.jam ?? "",
    skor: r.skor === null || r.skor === undefined ? null : Number(r.skor),
  });

  const daftarHariIni = async (unitId) => {
    const { rows } = await tanya(
      `select a.id, a.nama, a.jenis, a.skor,
              to_char(a.masuk at time zone 'Asia/Jakarta', 'HH24:MI') as jam
         from absensi_kampus a
        where a.unit_id = $1
          and a.tanggal = (now() at time zone 'Asia/Jakarta')::date
        order by a.masuk desc`,
      [unitId],
    );
    return rows.map(barisAbsensi);
  };

  const ringkasWajah = async (unitId) =>
    satu(
      `select
         (select count(*)::int from unit_dosen where unit_id = $1) as dosen,
         (select count(*)::int from unit_staf where unit_id = $1) as staf,
         (select count(*)::int from unit_dosen where unit_id = $1 and wajah is not null) as dosen_wajah,
         (select count(*)::int from unit_staf where unit_id = $1 and wajah is not null) as staf_wajah`,
      [unitId],
    );

  /* ------------------------------ halaman absensi ------------------------------ */

  app.get("/api/absensi/kampus", async (_req, res) => {
    try {
      const unit = await unitKampus();
      if (!unit) return res.status(404).json({ pesan: "Belum ada unit kampus yang aktif." });
      const ringkas = await ringkasWajah(unit.id);
      const hari = await tanggalHariIni();
      res.json({
        ok: true,
        unit: { id: unit.id, nama: unit.nama },
        tanggal: hari?.tanggal ?? null,
        hariIni: await daftarHariIni(unit.id),
        terdaftar: {
          dosen: Number(ringkas?.dosen ?? 0),
          staf: Number(ringkas?.staf ?? 0),
          berwajah: Number(ringkas?.dosen_wajah ?? 0) + Number(ringkas?.staf_wajah ?? 0),
        },
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.post("/api/absensi/kampus", async (req, res) => {
    try {
      const unit = await unitKampus();
      if (!unit) return res.status(404).json({ pesan: "Belum ada unit kampus yang aktif." });

      const sidik = bacaSidik(req.body?.sidik);
      if (!sidik) return res.status(400).json({ pesan: "Sidik wajah tidak terbaca. Ulangi pengambilan wajah." });

      const { rows } = await tanya(
        `select 'dosen' as jenis, id, nama, wajah from unit_dosen where unit_id = $1 and wajah is not null
         union all
         select 'staf' as jenis, id, nama, wajah from unit_staf where unit_id = $1 and wajah is not null`,
        [unit.id],
      );
      if (rows.length === 0) {
        return res.status(400).json({
          ok: false,
          cocok: false,
          pesan: "Belum ada wajah dosen atau staf yang tersimpan. Simpan wajah lebih dahulu pada menu Dosen/Staf di Admin Kampus.",
        });
      }

      /* Data lama bisa tersimpan sebagai teks JSON; samakan bentuknya lebih dahulu. */
      const bacaTersimpan = (nilai) => {
        if (Array.isArray(nilai)) return nilai.map((x) => Number(x));
        if (typeof nilai === "string") {
          try {
            const urai = JSON.parse(nilai);
            return Array.isArray(urai) ? urai.map((x) => Number(x)) : null;
          } catch {
            return null;
          }
        }
        return null;
      };

      let terbaik = null;
      for (const baris of rows) {
        const jarak = jarakSidik(sidik, bacaTersimpan(baris.wajah));
        if (!terbaik || jarak < terbaik.jarak) terbaik = { baris, jarak };
      }

      if (!terbaik || terbaik.jarak > BATAS_JARAK) {
        return res.json({
          ok: true,
          cocok: false,
          pesan: "Wajah belum dikenali. Pastikan pencahayaan cukup dan wajah menghadap kamera.",
        });
      }

      const orang = terbaik.baris;
      const skor = Number(terbaik.jarak.toFixed(4));

      /* Catat kehadiran untuk setiap baris bernama sama (dosen sekaligus staf). */
      const setara = await orangSetara(unit.id, orang);
      const baru = [];
      const sudahAda = [];
      for (const o of setara) {
        const masuk = await satu(
          `insert into absensi_kampus (unit_id, jenis, orang_id, nama, skor)
           values ($1, $2, $3, $4, $5)
           on conflict (unit_id, jenis, orang_id, tanggal) do nothing
           returning id, to_char(masuk at time zone 'Asia/Jakarta', 'HH24:MI') as jam`,
          [unit.id, o.jenis, o.id, o.nama, skor],
        );
        if (masuk) {
          baru.push({ jenis: o.jenis, jam: masuk.jam ?? "" });
          continue;
        }
        const lama = await satu(
          `select to_char(masuk at time zone 'Asia/Jakarta', 'HH24:MI') as jam
             from absensi_kampus
            where unit_id = $1 and jenis = $2 and orang_id = $3
              and tanggal = (now() at time zone 'Asia/Jakarta')::date`,
          [unit.id, o.jenis, o.id],
        );
        sudahAda.push({ jenis: o.jenis, jam: lama?.jam ?? "" });
      }

      const jenisTercatat = [...new Set(setara.map((o) => o.jenis))];
      const peran = sebutanPeran(jenisTercatat);
      const jam = baru[0]?.jam || sudahAda[0]?.jam || "";

      if (baru.length === 0) {
        return res.json({
          ok: true,
          cocok: true,
          sudah: true,
          nama: orang.nama,
          jenis: orang.jenis,
          jenisTercatat,
          jam,
          skor,
          pesan: `${orang.nama} sudah absen hari ini pukul ${jam || "-"} WIB sebagai ${peran}.`,
        });
      }

      res.json({
        ok: true,
        cocok: true,
        sudah: false,
        nama: orang.nama,
        jenis: orang.jenis,
        jenisTercatat,
        jam,
        skor,
        hariIni: await daftarHariIni(unit.id),
        pesan: `Absensi ${orang.nama} tercatat sebagai ${peran} pukul ${jam} WIB.`,
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });
};

export default __ekspor;
