/**
 * Tautan WhatsApp untuk mengirim pesan ke satu nomor.
 *
 * Tautan `wa.me` diserahkan kepada aplikasi WhatsApp yang dijadikan bawaan di HP, dan pada
 * sebagian HP yang bawaannya WhatsApp Business — sehingga pesan petugas justru terbuka di
 * akun usaha. Karena itu:
 *
 * - Android: memakai tautan `intent://` yang menyebut paket **WhatsApp biasa**
 *   (`com.whatsapp`), dengan cadangan `wa.me` bila aplikasinya tidak terpasang.
 * - iPhone/iPad: memakai skema `whatsapp://send` milik aplikasi WhatsApp.
 * - Komputer: memakai `wa.me` supaya terbuka WhatsApp Web/Desktop.
 *
 * Bila HP tetap membuka aplikasi lain (mis. WhatsApp Business satu-satunya yang terpasang),
 * pesannya bisa disalin lewat `salinTeks()` lalu ditempel di WhatsApp biasa.
 */

/** Nomor WhatsApp siap pakai: 0812… / +62 812… → 62812… */
export function nomorWhatsapp(nomor: string): string {
  const digit = String(nomor ?? "").replace(/[^0-9]/g, "");
  if (!digit) return "";
  if (digit.startsWith("62")) return digit;
  if (digit.startsWith("0")) return `62${digit.slice(1)}`;
  return `62${digit}`;
}

const pesanTeks = (teks?: string) => (teks ? `&text=${encodeURIComponent(teks)}` : "");

/** Tautan WhatsApp ke satu nomor, memakai aplikasi WhatsApp biasa. */
export function tautanWhatsapp(nomor: string, teks?: string): string {
  const digit = nomorWhatsapp(nomor);
  if (!digit) return "";

  const tanya = pesanTeks(teks);
  const web = `https://wa.me/${digit}${tanya ? `?${tanya.slice(1)}` : ""}`;
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;

  /* Tautan intent hanya dikenal peramban berbasis Chromium di Android. */
  if (/Android/i.test(ua) && /Chrome|SamsungBrowser|EdgA|OPR/i.test(ua)) {
    /* Paket com.whatsapp = WhatsApp biasa; WhatsApp Business memakai com.whatsapp.w4b. */
    const isi = `send?phone=${digit}${pesanTeks(teks)}`;
    return (
      `intent://${isi}#Intent;package=com.whatsapp;scheme=whatsapp;` +
      `S.browser_fallback_url=${encodeURIComponent(web)};end`
    );
  }
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return `whatsapp://send?phone=${digit}${pesanTeks(teks)}`;
  }
  return web;
}

/** Salin teks ke papan klip; false bila peramban menolak. */
export async function salinTeks(teks: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(teks);
      return true;
    }
  } catch {
    /* Jatuh ke cara lama di bawah. */
  }
  try {
    const area = document.createElement("textarea");
    area.value = teks;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const berhasil = document.execCommand("copy");
    area.remove();
    return berhasil;
  } catch {
    return false;
  }
}
