// @ts-nocheck
/**
 * Absensi kampus — halaman publik #/absensi/kampus.
 *
 * Absensi dicatat dengan menekan tombol, tanpa pengenalan wajah dan tanpa kamera:
 * petugas memilih nama pada dua pilihan (Dosen dan Staf), menentukan mode kehadiran
 * — offline (hadir di kampus) atau online (hadir daring) — lalu menekan Absen.
 *
 * Server mencatat sekali sehari per orang. Bila satu nama terdaftar sebagai dosen
 * sekaligus staf, kehadirannya dicatat pada kedua baris itu, jadi kolom dosen dan
 * kolom staf pada rekap bulanan sama-sama terisi.
 *
 * Semua rute di bawah publik (tanpa PIN), karena dipakai layar absensi di kampus.
 */
import __mNama from "./lib/namaOrang.js";

/** Mode kehadiran yang dikenal. */
const MODE_SAH = new Set(["offline", "online"]);

const __ekspor = function pasangRuteAbsensiKampus(app, { tanya }) {
  const satu = async (sql, nilai) => (await tanya(sql, nilai)).rows[0] ?? null;

  /* ------------------------------- kolom mode -------------------------------- */
  /*
   * Kolom `mode` ditambahkan sendiri saat pertama dipakai, karena skema database di
   * Lovable Cloud tidak ikut diperbarui lewat repo ini. Aman dijalankan berulang
   * (`if not exists`). Bila database menolak, absensi tetap berjalan dan kehadiran
   * dicatat sebagai offline — jawaban server menyertakan `modeTersimpan: false`.
   */
  let modeSiap = null;
  const pastikanMode = async () => {
    if (modeSiap !== null) return modeSiap;
    try {
      await tanya("alter table absensi_kampus add column if not exists mode text");
      modeSiap = true;
    } catch {
      modeSiap = false;
    }
    return modeSiap;
  };

  /** Teks isian yang sudah dirapikan, atau null. */
  const teks = (nilai) => {
    const s = String(nilai ?? "").trim();
    return s ? s : null;
  };

  /** Mode yang sah: "offline" atau "online". */
  const bacaMode = (nilai) => {
    const m = String(nilai ?? "").trim().toLowerCase();
    return MODE_SAH.has(m) ? m : null;
  };

  /** Sebutan peran: ["dosen", "staf"] → "dosen dan staf". */
  const sebutanPeran = (jenis) => {
    const unik = [...new Set(jenis.map((j) => (j === "staf" ? "staf" : "dosen")))];
    if (unik.length === 0) return "dosen";
    if (unik.length === 1) return unik[0];
    return `${unik.slice(0, -1).join(", ")} dan ${unik[unik.length - 1]}`;
  };

  const tanggalHariIni = () =>
    satu(
      "select (now() at time zone 'Asia/Jakarta')::date::text as tanggal, to_char(now() at time zone 'Asia/Jakarta', 'HH24:MI') as jam",
    );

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

  /** Daftar dosen & staf kampus ini — isi kedua pilihan pada layar absensi. */
  const daftarOrang = async (unitId) => {
    const dosen = await tanya(
      `select id, nama from unit_dosen where unit_id = $1 order by coalesce(urutan, 0), nama`,
      [unitId],
    );
    const staf = await tanya(`select id, nama from unit_staf where unit_id = $1 order by nama`, [unitId]);
    return { dosen: dosen.rows, staf: staf.rows };
  };

  /**
   * Isi kedua dropdown. `kembarStaf`/`kembarDosen` menunjuk baris orang yang sama pada
   * daftar seberang, supaya layar absensi bisa mengisi kolom lainnya secara otomatis
   * begitu satu nama dipilih. Aturan namanya sama dengan saat mencatat kehadiran.
   */
  const pilihanOrang = (orang) => {
    const semua = ratakan(orang);
    const pasangan = (target, jenisLain) => {
      const cocok = semua.find((r) => r.jenis === jenisLain && __mNama.namaSama(r.nama, target.nama));
      return cocok ? String(cocok.id) : null;
    };
    return {
      dosen: orang.dosen.map((o) => ({
        id: String(o.id),
        nama: o.nama ?? "",
        kembarStaf: pasangan(o, "staf"),
      })),
      staf: orang.staf.map((o) => ({
        id: String(o.id),
        nama: o.nama ?? "",
        kembarDosen: pasangan(o, "dosen"),
      })),
    };
  };

  /** Semua orang kampus dalam satu daftar: [{ jenis, id, nama }]. */
  const ratakan = (orang) => [
    ...orang.dosen.map((o) => ({ jenis: "dosen", id: o.id, nama: o.nama ?? "" })),
    ...orang.staf.map((o) => ({ jenis: "staf", id: o.id, nama: o.nama ?? "" })),
  ];

  /**
   * Semua baris yang harus dicatat untuk satu orang.
   *
   * Satu orang bisa didata dua kali di kampus: sekali di menu Dosen, sekali di menu Staf.
   * Keduanya punya id sendiri, jadi kehadirannya perlu dicatat pada keduanya. Nama
   * disamakan dengan aturan lib/namaOrang.js (tanpa gelar, tanda baca, beda huruf).
   */
  const orangSetara = (semua, target) => {
    const hasil = [{ jenis: target.jenis, id: target.id, nama: target.nama }];
    const kunci = (r) => `${r.jenis}:${r.id}`;
    for (const r of semua) {
      if (kunci(r) === kunci(target)) continue;
      if (!__mNama.namaSama(r.nama, target.nama)) continue;
      if (hasil.some((s) => kunci(s) === kunci(r))) continue;
      hasil.push({ jenis: r.jenis, id: r.id, nama: r.nama });
    }
    return hasil;
  };

  const barisAbsensi = (r) => ({
    id: String(r.id),
    nama: r.nama ?? "",
    jenis: r.jenis ?? "dosen",
    /** Jam masuk dalam WIB (HH:MM). */
    jam: r.jam ?? "",
    /** "offline" (hadir di kampus) atau "online" (hadir daring). */
    mode: r.mode === "online" ? "online" : "offline",
  });

  /** Kehadiran hari ini — yang terbaru di atas. */
  const daftarHariIni = async (unitId) => {
    const ada = await pastikanMode();
    const kolom = ada ? "a.mode" : "null::text as mode";
    const { rows } = await tanya(
      `select a.id, a.nama, a.jenis, ${kolom},
              to_char(a.masuk at time zone 'Asia/Jakarta', 'HH24:MI') as jam
         from absensi_kampus a
        where a.unit_id = $1
          and a.tanggal = (now() at time zone 'Asia/Jakarta')::date
        order by a.masuk desc`,
      [unitId],
    );
    return rows.map(barisAbsensi);
  };

  /* ------------------------------ halaman absensi ------------------------------ */

  app.get("/api/absensi/kampus", async (_req, res) => {
    try {
      const unit = await unitKampus();
      if (!unit) return res.status(404).json({ pesan: "Belum ada unit kampus yang aktif." });
      const ada = await pastikanMode();
      const orang = await daftarOrang(unit.id);
      const pilihan = pilihanOrang(orang);
      const hari = await tanggalHariIni();
      res.json({
        ok: true,
        unit: { id: unit.id, nama: unit.nama },
        tanggal: hari?.tanggal ?? null,
        /** Pilihan pada dua dropdown layar absensi (beserta pasangannya, bila ada). */
        dosen: pilihan.dosen,
        staf: pilihan.staf,
        terdaftar: { dosen: orang.dosen.length, staf: orang.staf.length },
        /** false bila kolom mode belum bisa ditambahkan: kehadiran dicatat sebagai offline. */
        modeTersedia: ada,
        hariIni: await daftarHariIni(unit.id),
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });

  app.post("/api/absensi/kampus", async (req, res) => {
    try {
      const unit = await unitKampus();
      if (!unit) return res.status(404).json({ pesan: "Belum ada unit kampus yang aktif." });

      const mode = bacaMode(req.body?.mode);
      if (!mode) {
        return res.status(400).json({ pesan: "Mode kehadiran harus offline (ceklis) atau online." });
      }

      const dosenId = teks(req.body?.dosenId);
      const stafId = teks(req.body?.stafId);
      if (!dosenId && !stafId) {
        return res.status(400).json({ pesan: "Pilih minimal satu nama: dosen atau staf." });
      }

      const orang = await daftarOrang(unit.id);
      const semua = ratakan(orang);

      /** Orang yang dipilih petugas; divalidasi harus terdaftar di kampus ini. */
      const pilihan = [];
      if (dosenId) {
        const d = orang.dosen.find((o) => String(o.id) === dosenId);
        if (!d) return res.status(404).json({ pesan: "Dosen itu tidak terdaftar di kampus ini." });
        pilihan.push({ jenis: "dosen", id: d.id, nama: d.nama ?? "" });
      }
      if (stafId) {
        const s = orang.staf.find((o) => String(o.id) === stafId);
        if (!s) return res.status(404).json({ pesan: "Staf itu tidak terdaftar di kampus ini." });
        pilihan.push({ jenis: "staf", id: s.id, nama: s.nama ?? "" });
      }

      /* Nama yang ada di kedua daftar dicatat pada keduanya — sekali pilih, dua baris. */
      const sasaran = [];
      const kunci = (r) => `${r.jenis}:${r.id}`;
      for (const p of pilihan) {
        for (const r of orangSetara(semua, p)) {
          if (!sasaran.some((s) => kunci(s) === kunci(r))) sasaran.push(r);
        }
      }

      const ada = await pastikanMode();
      const tercatat = [];
      const ulang = [];
      for (const o of sasaran) {
        const masuk = await satu(
          ada
            ? `insert into absensi_kampus (unit_id, jenis, orang_id, nama, skor, mode)
               values ($1, $2, $3, $4, null, $5)
               on conflict (unit_id, jenis, orang_id, tanggal) do nothing
               returning id, to_char(masuk at time zone 'Asia/Jakarta', 'HH24:MI') as jam`
            : `insert into absensi_kampus (unit_id, jenis, orang_id, nama, skor)
               values ($1, $2, $3, $4, null)
               on conflict (unit_id, jenis, orang_id, tanggal) do nothing
               returning id, to_char(masuk at time zone 'Asia/Jakarta', 'HH24:MI') as jam`,
          ada ? [unit.id, o.jenis, o.id, o.nama, mode] : [unit.id, o.jenis, o.id, o.nama],
        );

        if (masuk) {
          tercatat.push({ nama: o.nama, jenis: o.jenis, jam: masuk.jam ?? "", mode: ada ? mode : "offline" });
          continue;
        }

        const lama = await satu(
          `select to_char(masuk at time zone 'Asia/Jakarta', 'HH24:MI') as jam,
                  ${ada ? "mode" : "null::text as mode"}
             from absensi_kampus
            where unit_id = $1 and jenis = $2 and orang_id = $3
              and tanggal = (now() at time zone 'Asia/Jakarta')::date`,
          [unit.id, o.jenis, o.id],
        );
        ulang.push({
          nama: o.nama,
          jenis: o.jenis,
          jam: lama?.jam ?? "",
          mode: lama?.mode === "online" ? "online" : "offline",
        });
      }

      /* Nama orangnya saja — "Ahmad Fauzi" dan "Ahmad Fauzi, S.Pd." adalah satu orang. */
      const namaUnik = [];
      for (const o of sasaran) {
        if (namaUnik.some((n) => __mNama.namaSama(n, o.nama))) continue;
        namaUnik.push(o.nama);
      }
      const peran = sebutanPeran(sasaran.map((o) => o.jenis));
      const label = mode === "online" ? "online" : "offline";
      const jam = tercatat[0]?.jam || ulang[0]?.jam || "";

      let pesan;
      if (tercatat.length === 0) {
        pesan = `${namaUnik.join(", ")} sudah absen hari ini pukul ${jam || "-"} WIB (${ulang[0]?.mode ?? "offline"}).`;
      } else if (namaUnik.length === 1) {
        pesan = `${namaUnik[0]} tercatat ${label} sebagai ${peran} pukul ${jam} WIB.`;
      } else {
        pesan = `${namaUnik.join(", ")} tercatat ${label} pukul ${jam} WIB.`;
      }

      res.json({
        ok: true,
        mode,
        modeTersimpan: ada,
        tercatat,
        ulang,
        jam,
        pesan,
        hariIni: await daftarHariIni(unit.id),
      });
    } catch (e) {
      res.status(500).json({ pesan: e.message });
    }
  });
};

export default __ekspor;
