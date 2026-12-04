// Modal notifikasi (berhasil / gagal / info) dan bilah progres pemeriksaan, dipakai bersama oleh semua halaman.
import { reactive } from "vue";

export const notice = reactive({ open: false, kind: "ok", title: "", text: "", action: null });
export const progress = reactive({ on: false, title: "", pct: 0, steps: [], at: 0 });

/** Tampilkan modal. kind: ok | warn (ancaman ditemukan) | fail (gagal/error) | info. action: { label, run } opsional. */
export function notify(kind, title, text, action) {
  Object.assign(notice, { open: true, kind, title, text: text || "", action: action || null });
}
export const closeNotice = () => { notice.open = false; };

const sleep = ms => new Promise(r => setTimeout(r, ms));

/**
 * Jalankan pekerjaan async sambil menampilkan progres bertahap.
 * Setiap langkah selalu terlihat sebentar (agar pemeriksaan bisa diikuti), lalu selesai begitu pekerjaan rampung.
 */
export async function withProgress(title, steps, fn) {
  Object.assign(progress, { on: true, title, pct: 3, steps, at: 0 });
  let done = false, result, err;
  const job = Promise.resolve().then(fn).then(r => { result = r; }, e => { err = e; }).finally(() => { done = true; });
  try {
    for (let i = 0; i < steps.length; i++) {
      progress.at = i; progress.pct = Math.max(progress.pct, Math.round((i / steps.length) * 100) + 4);
      await sleep(done ? 300 : 650);
      // langkah terakhir menunggu pekerjaan selesai, bilah merayap pelan
      while (!done && i === steps.length - 1) { await sleep(180); progress.pct = Math.min(96, progress.pct + 1); }
    }
    await job;
    progress.at = steps.length; progress.pct = 100;
    await sleep(420);
  } finally {
    progress.on = false;
  }
  if (err) throw err;
  return result;
}
